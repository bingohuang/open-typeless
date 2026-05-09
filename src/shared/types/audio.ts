/**
 * 音频模块类型定义
 */

/**
 * 音频采集状态
 */
export enum AudioCaptureState {
  IDLE = 'idle',
  INITIALIZING = 'initializing',
  CAPTURING = 'capturing',
  STOPPING = 'stopping',
  ERROR = 'error',
}

/**
 * 音频格式配置
 */
export interface AudioFormat {
  sampleRate: number;
  channelCount: number;
  bitsPerSample: number;
  isSigned: boolean;
  isBigEndian: boolean;
}

/**
 * 音频数据块
 */
export interface AudioChunk {
  data: Buffer;
  timestamp: number;
  format: AudioFormat;
}

/**
 * 音量信息
 */
export interface VolumeInfo {
  level: number; // 0-100
  timestamp: number;
}

/**
 * 权限状态
 */
export enum PermissionStatus {
  NOT_DETERMINED = 'not-determined',
  GRANTED = 'granted',
  DENIED = 'denied',
  RESTRICTED = 'restricted',
}

/**
 * 音频错误类型
 */
export enum AudioErrorType {
  PERMISSION_DENIED = 'permission_denied',
  PERMISSION_RESTRICTED = 'permission_restricted',
  NO_MICROPHONE_FOUND = 'no_microphone_found',
  CAPTURE_FAILED = 'capture_failed',
  FORMAT_CONVERSION_FAILED = 'format_conversion_failed',
  ALREADY_CAPTURING = 'already_capturing',
  NOT_CAPTURING = 'not_capturing',
  UNKNOWN_ERROR = 'unknown_error',
}

/**
 * 音频错误
 */
export interface AudioError {
  type: AudioErrorType;
  message: string;
  details?: unknown;
}

/**
 * 音频采集配置
 */
export interface AudioCaptureConfig {
  targetSampleRate?: number;
  targetChannelCount?: number;
  targetBitsPerSample?: number;
  // 音量检测相关
  volumeSmoothingFactor?: number; // 0-1，越高越平滑
  volumeUpdateInterval?: number; // 毫秒，音量更新频率
  // 分片大小
  chunkSizeMs?: number; // 毫秒，每个音频块的时长
}

/**
 * 默认配置
 */
export const DEFAULT_AUDIO_CONFIG: Required<AudioCaptureConfig> = {
  targetSampleRate: 16000,
  targetChannelCount: 1,
  targetBitsPerSample: 16,
  volumeSmoothingFactor: 0.8,
  volumeUpdateInterval: 100,
  chunkSizeMs: 100,
};

/**
 * 火山引擎ASR要求的音频格式
 */
export const VOLC_ASR_FORMAT: AudioFormat = {
  sampleRate: 16000,
  channelCount: 1,
  bitsPerSample: 16,
  isSigned: true,
  isBigEndian: false,
};
