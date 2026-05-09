// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
import { contextBridge, ipcRenderer } from 'electron';
import {
  AUDIO_CAPTURE_CHECK_PERMISSION,
  AUDIO_CAPTURE_REQUEST_PERMISSION,
  AUDIO_CAPTURE_START,
  AUDIO_CAPTURE_STOP,
  AUDIO_CAPTURE_IS_CAPTURING,
  AUDIO_CAPTURE_GET_STATE,
  AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS,
  AUDIO_CAPTURE_ON_AUDIO_DATA,
  AUDIO_CAPTURE_ON_VOLUME_CHANGE,
  AUDIO_CAPTURE_ON_ERROR,
  AUDIO_CAPTURE_ON_STATE_CHANGE,
  RECORDING_CHANNEL,
  CONFIG_CHANNEL,
  SYSTEM_CHANNEL,
} from '../shared/constants/channels';
import { AppConfig, RecordingState } from '../shared/types';

// 音频采集 API
contextBridge.exposeInMainWorld('audioCapture', {
  // 方法
  checkPermission: () => ipcRenderer.invoke(AUDIO_CAPTURE_CHECK_PERMISSION),
  requestPermission: () => ipcRenderer.invoke(AUDIO_CAPTURE_REQUEST_PERMISSION),
  openPermissionSettings: () => ipcRenderer.invoke(AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS),
  startCapture: () => ipcRenderer.invoke(AUDIO_CAPTURE_START),
  stopCapture: () => ipcRenderer.invoke(AUDIO_CAPTURE_STOP),
  isCapturing: () => ipcRenderer.invoke(AUDIO_CAPTURE_IS_CAPTURING),
  getState: () => ipcRenderer.invoke(AUDIO_CAPTURE_GET_STATE),

  // 事件监听
  onAudioData: (callback: (data: any) => void) => {
    ipcRenderer.on(AUDIO_CAPTURE_ON_AUDIO_DATA, (_, data) => callback(data));
  },
  onVolumeChange: (callback: (volume: number) => void) => {
    ipcRenderer.on(AUDIO_CAPTURE_ON_VOLUME_CHANGE, (_, volume) => callback(volume));
  },
  onError: (callback: (error: any) => void) => {
    ipcRenderer.on(AUDIO_CAPTURE_ON_ERROR, (_, error) => callback(error));
  },
  onStateChange: (callback: (newState: any, oldState: any) => void) => {
    ipcRenderer.on(AUDIO_CAPTURE_ON_STATE_CHANGE, (_, newState, oldState) => callback(newState, oldState));
  },

  // 移除事件监听
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners(AUDIO_CAPTURE_ON_AUDIO_DATA);
    ipcRenderer.removeAllListeners(AUDIO_CAPTURE_ON_VOLUME_CHANGE);
    ipcRenderer.removeAllListeners(AUDIO_CAPTURE_ON_ERROR);
    ipcRenderer.removeAllListeners(AUDIO_CAPTURE_ON_STATE_CHANGE);
  },
});

// 录音相关 API
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer: {
    send: (channel: string, ...args: any[]) => ipcRenderer.send(channel, ...args),
    on: (channel: string, listener: (...args: any[]) => void) => {
      ipcRenderer.on(channel, listener);
    },
    removeListener: (channel: string, listener: (...args: any[]) => void) => {
      ipcRenderer.removeListener(channel, listener);
    },
    removeAllListeners: (channel: string) => {
      ipcRenderer.removeAllListeners(channel);
    },
    invoke: (channel: string, ...args: any[]) => ipcRenderer.invoke(channel, ...args),
  },
});

contextBridge.exposeInMainWorld('electronAPI', {
  recording: {
    start: (audioData: ArrayBuffer) => ipcRenderer.invoke(RECORDING_CHANNEL.START, audioData),
    stop: () => ipcRenderer.invoke(RECORDING_CHANNEL.STOP),
    cancel: () => ipcRenderer.invoke(RECORDING_CHANNEL.CANCEL),
    onStateChanged: (callback: (state: RecordingState) => void) => {
      ipcRenderer.on(RECORDING_CHANNEL.STATE_CHANGED, (_, state) => callback(state));
    },
    onResultReceived: (callback: (result: string, isFinal: boolean) => void) => {
      ipcRenderer.on(RECORDING_CHANNEL.RESULT_RECEIVED, (_, result, isFinal) => callback(result, isFinal));
    },
    onError: (callback: (error: { code: string; message: string }) => void) => {
      ipcRenderer.on(RECORDING_CHANNEL.ERROR, (_, error) => callback(error));
    },
    removeAllListeners: () => {
      ipcRenderer.removeAllListeners(RECORDING_CHANNEL.STATE_CHANGED);
      ipcRenderer.removeAllListeners(RECORDING_CHANNEL.RESULT_RECEIVED);
      ipcRenderer.removeAllListeners(RECORDING_CHANNEL.ERROR);
    }
  },

  config: {
    get: (): Promise<AppConfig> => ipcRenderer.invoke(CONFIG_CHANNEL.GET),
    set: (config: Partial<AppConfig>): Promise<void> => ipcRenderer.invoke(CONFIG_CHANNEL.SET, config),
    save: (): Promise<void> => ipcRenderer.invoke(CONFIG_CHANNEL.SAVE),
  },

  system: {
    pasteText: (text: string): Promise<boolean> => ipcRenderer.invoke(SYSTEM_CHANNEL.PASTE_TEXT, text),
    openSettings: (): Promise<void> => ipcRenderer.invoke(SYSTEM_CHANNEL.OPEN_SETTINGS),
    quitApp: (): Promise<void> => ipcRenderer.invoke(SYSTEM_CHANNEL.QUIT_APP),
    checkPermission: (permissionType: string): Promise<string> => ipcRenderer.invoke('system:checkPermission', permissionType),
    openPermissionSettings: (permissionType: string): Promise<void> => ipcRenderer.invoke('system:openPermissionSettings', permissionType),
  }
});

