// 全局公共类型定义

/**
 * 应用配置类型
 */
export interface AppConfig {
  volcengineAppKey: string;
  volcengineAccessKey: string;
  shortcut: string;
  autoPaste: boolean;
}

/**
 * 录音状态枚举 (别名，保持兼容性)
 */
export enum RecordingState {
  IDLE = 'idle',
  RECORDING = 'recording',
  PROCESSING = 'processing',
  ERROR = 'error',
}

// Re-export ASR types
export type {
  AsrConfig,
  AsrMessage,
  AsrResult,
  AsrErrorMessage,
  AsrConnectionState,
} from './asr';

// Re-export Audio types
export type {
  AudioChunk,
  AudioFormat,
  AudioDevice,
} from './audio';

// Re-export System types
export type {
  ClipboardResult,
  PasteResult,
  AutoLaunchConfig,
  SystemInfo,
} from './system';

export {
  AppState,
  MenuItemId,
  SystemPermissionType,
  PermissionStatus,
} from './system';

/**
 * 错误信息类型
 */
export interface AppError {
  code: string;
  message: string;
  details?: unknown;
}
