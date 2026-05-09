import { BrowserWindow, ipcMain } from 'electron';
import { RecordingState, AppError, AppConfig } from '../../../shared/types';
import { RECORDING_CHANNEL } from '../../../shared/constants/channels';
import { ASRService } from '../services/asr';
import { getAudioCaptureService } from '../services/audio';
import { pasteService } from '../services/system';
import { VolumeInfo, AudioChunk, PermissionStatus, AudioError } from '../../../shared/types/audio';
import { ASRResult } from '../../../shared/types/asr';

/**
 * 录音工作流服务
 * 负责协调快捷键、音频采集、ASR识别、系统粘贴的完整流程
 */
export class RecordingWorkflow {
  private static instance: RecordingWorkflow;
  private mainWindow: BrowserWindow | null = null;
  private state: RecordingState = RecordingState.IDLE;
  private asrService: ASRService;
  private audioCaptureService = getAudioCaptureService();
  private config: AppConfig | null = null;
  private currentVolume: number = 0;
  private startTime: number = 0;
  private durationTimer: NodeJS.Timeout | null = null;
  private temporaryResult: string = '';
  private finalResult: string = '';
  private retryCount: number = 0;
  private maxRetries: number = 2;

  private constructor() {
    this.asrService = new ASRService();
    this.setupIpcHandlers();
    this.setupAudioEventListeners();
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): RecordingWorkflow {
    if (!RecordingWorkflow.instance) {
      RecordingWorkflow.instance = new RecordingWorkflow();
    }
    return RecordingWorkflow.instance;
  }

  /**
   * 初始化工作流
   */
  public initialize(mainWindow: BrowserWindow, config: AppConfig): void {
    this.mainWindow = mainWindow;
    this.config = config;
  }

  /**
   * 更新配置
   */
  public updateConfig(config: AppConfig): void {
    this.config = config;
  }

  /**
   * 切换录音状态
   * 快捷键触发时调用
   */
  public async toggleRecording(): Promise<void> {
    if (this.state === RecordingState.IDLE || this.state === RecordingState.ERROR) {
      await this.startRecording();
    } else if (this.state === RecordingState.RECORDING) {
      await this.stopRecording();
    }
  }

  /**
   * 开始录音流程
   */
  public async startRecording(): Promise<void> {
    if (this.state === RecordingState.RECORDING || this.state === RecordingState.PROCESSING) {
      console.log('已经在录音或处理中，忽略重复请求');
      return;
    }

    if (!this.config) {
      this.handleError({
        code: 'CONFIG_NOT_FOUND',
        message: '应用未配置，请先在设置中填写火山引擎 API 密钥',
      });
      return;
    }

    if (!this.config.volcengineAppKey || !this.config.volcengineAccessKey) {
      this.handleError({
        code: 'MISSING_API_KEY',
        message: '请先在设置中填写火山引擎 AppKey 和 AccessKey',
      });
      return;
    }

    try {
      // 检查麦克风权限
      const permissionStatus = await this.audioCaptureService.checkPermission();
      if (permissionStatus !== PermissionStatus.GRANTED) {
        const granted = await this.audioCaptureService.requestPermission();
        if (!granted) {
          this.handleError({
            code: 'PERMISSION_DENIED',
            message: '麦克风权限被拒绝，请在系统偏好设置中开启',
          });
          return;
        }
      }

      // 初始化ASR服务
      await this.asrService.init({
        appKey: this.config.volcengineAppKey,
        accessKey: this.config.volcengineAccessKey,
        sampleRate: 16000,
        channels: 1,
        enablePunctuation: true,
        enableITN: true,
      });

      // 重置状态
      this.temporaryResult = '';
      this.finalResult = '';
      this.retryCount = 0;
      this.startTime = Date.now();

      // 更新状态为录音中
      this.updateState(RecordingState.RECORDING);

      // 启动时长计时器
      this.startDurationTimer();

      // 显示浮窗
      this.showFloatingWindow();

      // 开始ASR识别会话
      await this.asrService.startRecording({
        onResult: this.handleAsrResult.bind(this),
        onError: this.handleAsrError.bind(this),
        onComplete: this.handleAsrComplete.bind(this),
        onConnect: () => console.log('ASR服务连接成功'),
        onDisconnect: (code, reason) => console.log(`ASR服务断开连接: ${code} - ${reason}`),
      });

      // 开始音频采集
      const captureStarted = await this.audioCaptureService.startCapture();
      if (!captureStarted) {
        throw new Error('音频采集启动失败');
      }

    } catch (error: any) {
      console.error('开始录音失败:', error);
      this.handleError({
        code: 'START_RECORDING_FAILED',
        message: error.message || '开始录音失败',
        details: error,
      });
    }
  }

  /**
   * 停止录音流程
   */
  public async stopRecording(): Promise<void> {
    if (this.state !== RecordingState.RECORDING) {
      return;
    }

    try {
      // 更新状态为处理中
      this.updateState(RecordingState.PROCESSING);

      // 停止音频采集
      await this.audioCaptureService.stopCapture();

      // 停止ASR识别，等待最终结果
      await this.asrService.stopRecording();

    } catch (error: any) {
      console.error('停止录音失败:', error);
      this.handleError({
        code: 'STOP_RECORDING_FAILED',
        message: error.message || '停止录音失败',
        details: error,
      });
    }
  }

  /**
   * 取消录音流程
   */
  public async cancelRecording(): Promise<void> {
    try {
      // 停止音频采集
      if (this.audioCaptureService.isCapturing()) {
        await this.audioCaptureService.stopCapture();
      }

      // 取消ASR识别
      if (this.asrService.isRecording()) {
        this.asrService.cancelRecording();
      }

      // 清理资源
      this.cleanup();

      // 隐藏浮窗
      this.hideFloatingWindow();

    } catch (error: any) {
      console.error('取消录音失败:', error);
    }
  }

  /**
   * 重试识别
   */
  public async retryRecording(): Promise<void> {
    if (this.retryCount >= this.maxRetries) {
      this.handleError({
        code: 'MAX_RETRIES_EXCEEDED',
        message: '重试次数过多，请检查网络连接后再试',
      });
      return;
    }

    this.retryCount++;
    await this.startRecording();
  }

  /**
   * 设置IPC消息处理器
   */
  private setupIpcHandlers(): void {
    // 来自渲染进程的控制命令
    ipcMain.on(RECORDING_CHANNEL.START, () => this.startRecording());
    ipcMain.on(RECORDING_CHANNEL.STOP, () => this.stopRecording());
    ipcMain.on(RECORDING_CHANNEL.CANCEL, () => this.cancelRecording());
  }

  /**
   * 设置音频事件监听器
   */
  private setupAudioEventListeners(): void {
    // 音频数据事件
    this.audioCaptureService.on('audioData', (chunk: AudioChunk) => {
      if (this.state === RecordingState.RECORDING && this.asrService.isRecording()) {
        try {
          this.asrService.sendAudioData(chunk.data);
        } catch (error) {
          console.error('发送音频数据失败:', error);
        }
      }
    });

    // 音量变化事件
    this.audioCaptureService.on('volumeChange', (volumeInfo: VolumeInfo) => {
      this.currentVolume = volumeInfo.level;
      this.sendStateUpdate();
    });

    // 音频错误事件
    this.audioCaptureService.on('error', (error: AudioError) => {
      console.error('音频采集错误:', error);
      this.handleError({
        code: error.type,
        message: error.message,
        details: error.details,
      });
    });
  }

  /**
   * 处理ASR识别结果
   */
  private handleAsrResult(result: ASRResult): void {
    if (result.isFinal) {
      this.finalResult = result.text;
    } else {
      this.temporaryResult = result.text;
    }
    this.sendStateUpdate();
  }

  /**
   * 处理ASR错误
   */
  private handleAsrError(error: any): void {
    console.error('ASR识别错误:', error);
    this.handleError({
      code: error.code || 'ASR_ERROR',
      message: error.message || '语音识别失败',
      details: error,
    });
  }

  /**
   * 处理ASR识别完成
   */
  private async handleAsrComplete(): Promise<void> {
    try {
      const finalText = this.finalResult || this.temporaryResult;

      if (!finalText.trim()) {
        this.handleError({
          code: 'EMPTY_RESULT',
          message: '未识别到语音内容，请重试',
        });
        return;
      }

      // 自动粘贴到当前激活窗口
      if (this.config?.autoPaste) {
        const pasteResult = await pasteService.pasteText(finalText);
        if (!pasteResult.success && pasteResult.needPermission) {
          this.handleError({
            code: 'PASTE_PERMISSION_DENIED',
            message: '需要辅助功能权限才能自动粘贴，请在系统偏好设置中开启',
          });
          return;
        }
      }

      // 完成流程
      await this.completeWorkflow();

    } catch (error: any) {
      console.error('处理识别结果失败:', error);
      this.handleError({
        code: 'PROCESS_RESULT_FAILED',
        message: error.message || '处理识别结果失败',
        details: error,
      });
    }
  }

  /**
   * 完成工作流
   */
  private async completeWorkflow(): Promise<void> {
    // 清理资源
    this.cleanup();

    // 延迟一小段时间显示最终结果后再隐藏窗口
    await new Promise(resolve => setTimeout(resolve, 500));

    // 隐藏浮窗
    this.hideFloatingWindow();
  }

  /**
   * 处理错误
   */
  private handleError(error: AppError): void {
    console.error('录音流程错误:', error);

    // 清理资源
    this.cleanup();

    // 更新状态为错误
    this.updateState(RecordingState.ERROR);

    // 发送错误事件到渲染进程
    if (this.mainWindow) {
      this.mainWindow.webContents.send(RECORDING_CHANNEL.ERROR, error);
    }
  }

  /**
   * 更新状态并通知渲染进程
   */
  private updateState(newState: RecordingState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.sendStateUpdate();
    }
  }

  /**
   * 发送状态更新到渲染进程
   */
  private sendStateUpdate(): void {
    if (this.mainWindow) {
      const duration = this.startTime > 0 ? Math.floor((Date.now() - this.startTime) / 1000) : 0;

      this.mainWindow.webContents.send(RECORDING_CHANNEL.STATE_CHANGED, {
        state: this.state,
        volume: this.currentVolume,
        duration,
        temporaryResult: this.temporaryResult,
        finalResult: this.finalResult,
      });
    }
  }

  /**
   * 启动时长计时器
   */
  private startDurationTimer(): void {
    this.stopDurationTimer();
    this.durationTimer = setInterval(() => {
      this.sendStateUpdate();
    }, 1000);
  }

  /**
   * 停止时长计时器
   */
  private stopDurationTimer(): void {
    if (this.durationTimer) {
      clearInterval(this.durationTimer);
      this.durationTimer = null;
    }
  }

  /**
   * 显示浮窗
   */
  private showFloatingWindow(): void {
    if (this.mainWindow) {
      // 居中显示窗口
      const { width, height } = this.mainWindow.getBounds();
      const primaryDisplay = require('electron').screen.getPrimaryDisplay();
      const { x, y, width: screenWidth, height: screenHeight } = primaryDisplay.workArea;

      this.mainWindow.setBounds({
        x: Math.floor(x + (screenWidth - width) / 2),
        y: Math.floor(y + (screenHeight - height) / 2),
        width,
        height
      });

      this.mainWindow.show();
      this.mainWindow.setAlwaysOnTop(true);
      this.mainWindow.focus();
    }
  }

  /**
   * 隐藏浮窗
   */
  private hideFloatingWindow(): void {
    if (this.mainWindow) {
      this.mainWindow.hide();
      this.mainWindow.setAlwaysOnTop(false);
    }
  }

  /**
   * 清理资源
   */
  private cleanup(): void {
    this.stopDurationTimer();
    this.currentVolume = 0;
    this.startTime = 0;

    // 重置状态为空闲
    if (this.state !== RecordingState.ERROR) {
      this.state = RecordingState.IDLE;
    }
  }

  /**
   * 销毁工作流
   */
  public destroy(): void {
    this.cleanup();
    this.audioCaptureService.removeAllListeners();
    this.asrService.destroy();
  }
}

// 导出单例实例
export const recordingWorkflow = RecordingWorkflow.getInstance();
