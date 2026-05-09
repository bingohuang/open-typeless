import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { systemPreferences } from 'electron';
import { AudioCaptureService } from './AudioCaptureService';
import {
  AudioCaptureState,
  PermissionStatus,
  AudioErrorType,
  VOLC_ASR_FORMAT,
} from '../../../shared/types/audio';

// Mock Electron modules
vi.mock('electron', () => ({
  systemPreferences: {
    getMediaAccessStatus: vi.fn(),
    askForMediaAccess: vi.fn(),
  },
  ipcMain: {
    handle: vi.fn(),
    removeHandler: vi.fn(),
  },
}));

// Mock Web Audio API
class MockMediaStream {
  tracks = [{ stop: vi.fn() }];
  getTracks() {
    return this.tracks;
  }
}

class MockScriptProcessor {
  onaudioprocess: any = null;
  disconnect = vi.fn();
}

class MockAudioContext {
  sampleRate = 16000;
  destination = {};
  createScriptProcessor = vi.fn(() => new MockScriptProcessor());
  createMediaStreamSource = vi.fn(() => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  }));
  close = vi.fn();
}

// Mock navigator.mediaDevices
Object.defineProperty(global.navigator, 'mediaDevices', {
  value: {
    getUserMedia: vi.fn(),
  },
  writable: true,
});

Object.defineProperty(global.window, 'AudioContext', {
  value: MockAudioContext,
  writable: true,
});

describe('AudioCaptureService', () => {
  let audioService: AudioCaptureService;

  beforeEach(() => {
    vi.clearAllMocks();
    audioService = new AudioCaptureService({
      chunkSizeMs: 100,
      volumeUpdateInterval: 100,
    });
  });

  afterEach(async () => {
    await audioService.destroy();
  });

  describe('权限管理', () => {
    it('应该正确检查麦克风权限', async () => {
      (systemPreferences.getMediaAccessStatus as vi.Mock).mockReturnValue(PermissionStatus.GRANTED);

      const status = await audioService.checkPermission();
      expect(status).toBe(PermissionStatus.GRANTED);
      expect(systemPreferences.getMediaAccessStatus).toHaveBeenCalledWith('microphone');
    });

    it('应该正确申请麦克风权限', async () => {
      (systemPreferences.getMediaAccessStatus as vi.Mock).mockReturnValue(PermissionStatus.NOT_DETERMINED);
      (systemPreferences.askForMediaAccess as vi.Mock).mockResolvedValue(true);

      const granted = await audioService.requestPermission();
      expect(granted).toBe(true);
      expect(systemPreferences.askForMediaAccess).toHaveBeenCalledWith('microphone');
    });

    it('当权限被拒绝时应该返回false并发送错误事件', async () => {
      (systemPreferences.getMediaAccessStatus as vi.Mock).mockReturnValue(PermissionStatus.DENIED);

      const errorSpy = vi.fn();
      audioService.on('error', errorSpy);

      const granted = await audioService.requestPermission();
      expect(granted).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
        type: AudioErrorType.PERMISSION_DENIED,
      }));
    });
  });

  describe('音频采集', () => {
    beforeEach(() => {
      (systemPreferences.getMediaAccessStatus as vi.Mock).mockReturnValue(PermissionStatus.GRANTED);
      (navigator.mediaDevices.getUserMedia as vi.Mock).mockResolvedValue(new MockMediaStream());
    });

    it('应该能够开始采集音频', async () => {
      const stateChangeSpy = vi.fn();
      audioService.on('stateChange', stateChangeSpy);

      const result = await audioService.startCapture();
      expect(result).toBe(true);
      expect(audioService.isCapturing()).toBe(true);
      expect(audioService.getState()).toBe(AudioCaptureState.CAPTURING);
      expect(stateChangeSpy).toHaveBeenCalledWith(AudioCaptureState.INITIALIZING, AudioCaptureState.IDLE);
      expect(stateChangeSpy).toHaveBeenCalledWith(AudioCaptureState.CAPTURING, AudioCaptureState.INITIALIZING);
    });

    it('应该能够停止采集音频', async () => {
      await audioService.startCapture();
      const result = await audioService.stopCapture();
      expect(result).not.toBeNull();
      expect(audioService.isCapturing()).toBe(false);
      expect(audioService.getState()).toBe(AudioCaptureState.IDLE);
    });

    it('重复开始采集应该返回错误', async () => {
      await audioService.startCapture();
      const errorSpy = vi.fn();
      audioService.on('error', errorSpy);

      const result = await audioService.startCapture();
      expect(result).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
        type: AudioErrorType.ALREADY_CAPTURING,
      }));
    });

    it('没有采集时停止应该返回错误', async () => {
      const errorSpy = vi.fn();
      audioService.on('error', errorSpy);

      const result = await audioService.stopCapture();
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
        type: AudioErrorType.NOT_CAPTURING,
      }));
    });
  });

  describe('音频处理', () => {
    it('应该正确将Float32转换为16位PCM', () => {
      const float32Array = new Float32Array([0, 0.5, -0.5, 1, -1]);
      // @ts-ignore - 访问私有方法进行测试
      const buffer = audioService.float32ToInt16(float32Array);

      expect(buffer.length).toBe(10); // 5个样本 * 2字节
      expect(buffer.readInt16LE(0)).toBe(0);
      expect(buffer.readInt16LE(2)).toBe(0x3FFF); // 0.5 * 32767 = 16383.5 → 16383
      expect(buffer.readInt16LE(4)).toBe(-0x4000); // -0.5 * 32768 = -16384
      expect(buffer.readInt16LE(6)).toBe(0x7FFF); // 1.0 * 32767 = 32767
      expect(buffer.readInt16LE(8)).toBe(-0x8000); // -1.0 * 32768 = -32768
    });

    it('应该正确计算音量', async () => {
      await audioService.startCapture();

      const volumeSpy = vi.fn();
      audioService.on('volumeChange', volumeSpy);

      // 模拟音频数据
      const channelData = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        channelData[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / 16000);
      }

      // @ts-ignore - 访问私有方法
      audioService.calculateVolume(channelData);

      // 音量应该在合理范围内
      expect(volumeSpy).toHaveBeenCalledWith(expect.objectContaining({
        level: expect.any(Number),
      }));
      expect(volumeSpy.mock.calls[0][0].level).toBeGreaterThan(0);
      expect(volumeSpy.mock.calls[0][0].level).toBeLessThanOrEqual(100);
    });
  });

  describe('格式合规性', () => {
    it('输出的音频格式应该符合火山引擎ASR要求', async () => {
      await audioService.startCapture();

      const audioDataSpy = vi.fn();
      audioService.on('audioData', audioDataSpy);

      // 模拟音频处理
      // @ts-ignore
      const mockBuffer = Buffer.alloc(3200); // 100ms @ 16kHz 16bit 单声道
      // @ts-ignore
      audioService.processAudioChunk(mockBuffer);

      expect(audioDataSpy).toHaveBeenCalledWith(expect.objectContaining({
        format: VOLC_ASR_FORMAT,
        data: expect.any(Buffer),
      }));

      // 每个块应该是 16000Hz * 0.1s * 2字节 = 3200字节
      expect(audioDataSpy.mock.calls[0][0].data.length).toBe(3200);
    });
  });
});
