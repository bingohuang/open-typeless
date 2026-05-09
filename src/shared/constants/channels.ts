// IPC 通信通道常量定义

/**
 * 录音控制相关通道
 */
export const RECORDING_CHANNEL = {
  START: 'recording:start',
  STOP: 'recording:stop',
  CANCEL: 'recording:cancel',
  STATE_CHANGED: 'recording:state-changed',
  RESULT_RECEIVED: 'recording:result-received',
  ERROR: 'recording:error',
} as const;

/**
 * 音频采集相关通道
 */
export const AUDIO_CAPTURE_CHECK_PERMISSION = 'audio:capture:check-permission';
export const AUDIO_CAPTURE_REQUEST_PERMISSION = 'audio:capture:request-permission';
export const AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS = 'audio:capture:open-permission-settings';
export const AUDIO_CAPTURE_START = 'audio:capture:start';
export const AUDIO_CAPTURE_STOP = 'audio:capture:stop';
export const AUDIO_CAPTURE_IS_CAPTURING = 'audio:capture:is-capturing';
export const AUDIO_CAPTURE_GET_STATE = 'audio:capture:get-state';
export const AUDIO_CAPTURE_ON_AUDIO_DATA = 'audio:capture:on-audio-data';
export const AUDIO_CAPTURE_ON_VOLUME_CHANGE = 'audio:capture:on-volume-change';
export const AUDIO_CAPTURE_ON_ERROR = 'audio:capture:on-error';
export const AUDIO_CAPTURE_ON_STATE_CHANGE = 'audio:capture:on-state-change';

/**
 * 配置管理相关通道
 */
export const CONFIG_CHANNEL = {
  GET: 'config:get',
  SET: 'config:set',
  SAVE: 'config:save',
} as const;

/**
 * 系统操作相关通道
 */
export const SYSTEM_CHANNEL = {
  PASTE_TEXT: 'system:paste-text',
  OPEN_SETTINGS: 'system:open-settings',
  QUIT_APP: 'system:quit-app',
} as const;
