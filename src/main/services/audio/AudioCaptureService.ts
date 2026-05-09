import { systemPreferences } from 'electron';
import { EventEmitter } from 'events';
import { promisify } from 'util';
import { exec } from 'child_process';
import {
  AudioCaptureState,
  AudioFormat,
  AudioChunk,
  VolumeInfo,
  PermissionStatus,
  AudioErrorType,
  AudioError,
  AudioCaptureConfig,
  DEFAULT_AUDIO_CONFIG,
  VOLC_ASR_FORMAT,
} from '../../../shared/types/audio';

const execAsync = promisify(exec);

/**
 * 音频采集服务
 * 负责麦克风权限管理、音频采集、格式转换、音量检测
 */
export class AudioCaptureService extends EventEmitter {
  private state: AudioCaptureState = AudioCaptureState.IDLE;
  private config: Required<AudioCaptureConfig>;
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private inputNode: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private audioChunks: Buffer[] = [];
  private volumeLevel: number = 0;
  private lastVolumeUpdate: number = 0;
  private processingBuffer: Buffer[] = [];
  private accumulatedBytes: number = 0;
  private bytesPerChunk: number;

  constructor(config?: AudioCaptureConfig) {
    super();
    this.config = { ...DEFAULT_AUDIO_CONFIG, ...config };

    // 计算每个音频块的字节数
    const bytesPerSample = this.config.targetBitsPerSample / 8;
    const samplesPerSecond = this.config.targetSampleRate * this.config.targetChannelCount;
    this.bytesPerChunk = Math.floor(samplesPerSecond * (this.config.chunkSizeMs / 1000) * bytesPerSample);
  }

  /**
   * 获取当前状态
   */
  public getState(): AudioCaptureState {
    return this.state;
  }

  /**
   * 是否正在采集
   */
  public isCapturing(): boolean {
    return this.state === AudioCaptureState.CAPTURING;
  }

  /**
   * 检查麦克风权限
   */
  public async checkPermission(): Promise<PermissionStatus> {
    if (process.platform !== 'darwin') {
      return PermissionStatus.GRANTED;
    }

    try {
      const status = systemPreferences.getMediaAccessStatus('microphone');
      return status as PermissionStatus;
    } catch (error) {
      console.error('检查麦克风权限失败:', error);
      return PermissionStatus.UNKNOWN_ERROR;
    }
  }

  /**
   * 申请麦克风权限
   */
  public async requestPermission(): Promise<boolean> {
    if (process.platform !== 'darwin') {
      return true;
    }

    try {
      const status = await this.checkPermission();

      if (status === PermissionStatus.GRANTED) {
        return true;
      }

      if (status === PermissionStatus.DENIED || status === PermissionStatus.RESTRICTED) {
        // 权限已被拒绝或限制，引导用户手动设置
        this.emitError(AudioErrorType.PERMISSION_DENIED,
          '麦克风权限已被拒绝，请在系统偏好设置 > 安全性与隐私 > 隐私中开启麦克风权限');
        return false;
      }

      // 申请权限
      const granted = await systemPreferences.askForMediaAccess('microphone');

      if (!granted) {
        this.emitError(AudioErrorType.PERMISSION_DENIED, '用户拒绝了麦克风权限');
      }

      return granted;
    } catch (error) {
      console.error('申请麦克风权限失败:', error);
      this.emitError(AudioErrorType.UNKNOWN_ERROR, '申请麦克风权限失败', error);
      return false;
    }
  }

  /**
   * 打开系统麦克风权限设置
   */
  public async openPermissionSettings(): Promise<void> {
    if (process.platform !== 'darwin') {
      return;
    }

    try {
      await execAsync('open x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
    } catch (error) {
      console.error('打开权限设置失败:', error);
    }
  }

  /**
   * 开始音频采集
   */
  public async startCapture(): Promise<boolean> {
    if (this.state === AudioCaptureState.CAPTURING) {
      this.emitError(AudioErrorType.ALREADY_CAPTURING, '已经在采集音频中');
      return false;
    }

    // 检查权限
    const permissionStatus = await this.checkPermission();
    if (permissionStatus !== PermissionStatus.GRANTED) {
      const granted = await this.requestPermission();
      if (!granted) {
        return false;
      }
    }

    try {
      this.setState(AudioCaptureState.INITIALIZING);
      this.audioChunks = [];
      this.processingBuffer = [];
      this.accumulatedBytes = 0;

      // 获取麦克风流
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.targetSampleRate,
          channelCount: this.config.targetChannelCount,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      // 创建音频上下文用于处理
      const AudioContextConstructor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioContextConstructor({
        sampleRate: this.config.targetSampleRate,
      });

      this.inputNode = this.audioContext.createMediaStreamSource(this.stream);

      // 创建脚本处理器用于音量检测和原始数据采集
      const bufferSize = 4096;
      this.scriptProcessor = this.audioContext.createScriptProcessor(bufferSize, 1, 1);

      this.scriptProcessor.onaudioprocess = (event: AudioProcessingEvent) => {
        const inputBuffer = event.inputBuffer;
        const channelData = inputBuffer.getChannelData(0);

        // 计算音量
        this.calculateVolume(channelData);

        // 转换为16位PCM
        const pcmBuffer = this.float32ToInt16(channelData);

        // 处理音频块，按照配置的chunkSizeMs切分
        this.processAudioChunk(pcmBuffer);
      };

      // 连接节点
      this.inputNode.connect(this.scriptProcessor);
      this.scriptProcessor.connect(this.audioContext.destination);

      this.setState(AudioCaptureState.CAPTURING);
      return true;

    } catch (error: any) {
      console.error('开始音频采集失败:', error);

      if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        this.emitError(AudioErrorType.NO_MICROPHONE_FOUND, '未找到可用的麦克风设备');
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        this.emitError(AudioErrorType.PERMISSION_DENIED, '麦克风权限被拒绝');
      } else {
        this.emitError(AudioErrorType.CAPTURE_FAILED, '音频采集失败', error);
      }

      this.setState(AudioCaptureState.ERROR);
      return false;
    }
  }

  /**
   * 停止音频采集
   */
  public async stopCapture(): Promise<Buffer | null> {
    if (this.state !== AudioCaptureState.CAPTURING) {
      this.emitError(AudioErrorType.NOT_CAPTURING, '当前没有在采集音频');
      return null;
    }

    try {
      this.setState(AudioCaptureState.STOPPING);

      // 停止流
      if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
      }

      // 清理音频上下文
      if (this.scriptProcessor) {
        this.scriptProcessor.disconnect();
        this.scriptProcessor = null;
      }

      if (this.inputNode) {
        this.inputNode.disconnect();
        this.inputNode = null;
      }

      if (this.audioContext) {
        await this.audioContext.close();
        this.audioContext = null;
      }

      // 处理剩余的缓冲区数据
      if (this.accumulatedBytes > 0) {
        const remainingBuffer = Buffer.concat(this.processingBuffer);
        this.emitAudioData(remainingBuffer);
        this.processingBuffer = [];
        this.accumulatedBytes = 0;
      }

      // 合并所有音频块
      const fullBuffer = Buffer.concat(this.audioChunks);

      this.setState(AudioCaptureState.IDLE);
      return fullBuffer;

    } catch (error) {
      console.error('停止音频采集失败:', error);
      this.emitError(AudioErrorType.CAPTURE_FAILED, '停止音频采集失败', error);
      this.setState(AudioCaptureState.ERROR);
      return null;
    }
  }

  /**
   * 计算音量
   */
  private calculateVolume(channelData: Float32Array): void {
    const now = Date.now();
    if (now - this.lastVolumeUpdate < this.config.volumeUpdateInterval) {
      return;
    }

    // 计算RMS音量
    let sum = 0;
    for (let i = 0; i < channelData.length; i++) {
      sum += channelData[i] * channelData[i];
    }
    const rms = Math.sqrt(sum / channelData.length);

    // 转换为0-100的音量级别
    const normalizedVolume = Math.min(100, Math.max(0, Math.round(rms * 100)));

    // 平滑处理
    this.volumeLevel = this.config.volumeSmoothingFactor * this.volumeLevel +
      (1 - this.config.volumeSmoothingFactor) * normalizedVolume;

    // 发射音量变化事件
    const volumeInfo: VolumeInfo = {
      level: Math.round(this.volumeLevel),
      timestamp: now,
    };
    this.emit('volumeChange', volumeInfo);

    this.lastVolumeUpdate = now;
  }

  /**
   * Float32数组转换为16位PCM Buffer
   */
  private float32ToInt16(float32Array: Float32Array): Buffer {
    const int16Array = new Int16Array(float32Array.length);

    for (let i = 0; i < float32Array.length; i++) {
      // 浮点到PCM的转换，限制在-32768到32767之间
      const sample = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    }

    return Buffer.from(int16Array.buffer);
  }

  /**
   * 处理音频块，按照配置的大小切分
   */
  private processAudioChunk(chunk: Buffer): void {
    this.processingBuffer.push(chunk);
    this.accumulatedBytes += chunk.length;

    // 当累积的数据足够一个块时，发射
    while (this.accumulatedBytes >= this.bytesPerChunk) {
      const fullChunk = Buffer.concat(this.processingBuffer);
      const emitBuffer = fullChunk.slice(0, this.bytesPerChunk);

      this.emitAudioData(emitBuffer);

      // 保存剩余的数据
      this.processingBuffer = [fullChunk.slice(this.bytesPerChunk)];
      this.accumulatedBytes = this.processingBuffer[0].length;
    }
  }

  /**
   * 发射音频数据事件
   */
  private emitAudioData(data: Buffer): void {
    this.audioChunks.push(data);

    const audioChunk: AudioChunk = {
      data,
      timestamp: Date.now(),
      format: VOLC_ASR_FORMAT,
    };

    this.emit('audioData', audioChunk);
  }

  /**
   * 发射错误事件
   */
  private emitError(type: AudioErrorType, message: string, details?: unknown): void {
    const error: AudioError = {
      type,
      message,
      details,
    };
    this.emit('error', error);
  }

  /**
   * 更新状态并发射事件
   */
  private setState(newState: AudioCaptureState): void {
    if (this.state !== newState) {
      const oldState = this.state;
      this.state = newState;
      this.emit('stateChange', newState, oldState);
    }
  }

  /**
   * 释放资源
   */
  public async destroy(): Promise<void> {
    if (this.state === AudioCaptureState.CAPTURING) {
      await this.stopCapture();
    }
    this.removeAllListeners();
  }
}

// 导出单例
let audioCaptureService: AudioCaptureService | null = null;

export function getAudioCaptureService(config?: AudioCaptureConfig): AudioCaptureService {
  if (!audioCaptureService) {
    audioCaptureService = new AudioCaptureService(config);
  }
  return audioCaptureService;
}
