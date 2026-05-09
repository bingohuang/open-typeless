/**
 * Electron 全局 API 类型定义
 */

import {
  AudioCaptureState,
  AudioChunk,
  VolumeInfo,
  AudioError,
  PermissionStatus,
} from '../src/shared/types/audio';

declare global {
  interface Window {
    audioCapture: {
      // 方法
      checkPermission: () => Promise<PermissionStatus>;
      requestPermission: () => Promise<boolean>;
      openPermissionSettings: () => Promise<void>;
      startCapture: () => Promise<boolean>;
      stopCapture: () => Promise<Buffer | null>;
      isCapturing: () => Promise<boolean>;
      getState: () => Promise<AudioCaptureState>;

      // 事件监听
      onAudioData: (callback: (data: AudioChunk) => void) => void;
      onVolumeChange: (callback: (volume: VolumeInfo) => void) => void;
      onError: (callback: (error: AudioError) => void) => void;
      onStateChange: (callback: (newState: AudioCaptureState, oldState: AudioCaptureState) => void) => void;

      // 移除事件监听
      removeAllListeners: () => void;
    };
  }
}

export {};
