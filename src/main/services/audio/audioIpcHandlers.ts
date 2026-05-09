import { ipcMain } from 'electron';
import { getAudioCaptureService } from './AudioCaptureService';
import {
  AUDIO_CAPTURE_CHECK_PERMISSION,
  AUDIO_CAPTURE_REQUEST_PERMISSION,
  AUDIO_CAPTURE_START,
  AUDIO_CAPTURE_STOP,
  AUDIO_CAPTURE_IS_CAPTURING,
  AUDIO_CAPTURE_GET_STATE,
  AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS,
} from '../../../shared/constants/channels';
import { AudioCaptureState, PermissionStatus } from '../../../shared/types/audio';

const audioService = getAudioCaptureService();

/**
 * 注册音频IPC处理器
 */
export function registerAudioIpcHandlers(): void {
  // 检查权限
  ipcMain.handle(AUDIO_CAPTURE_CHECK_PERMISSION, async (): Promise<PermissionStatus> => {
    return audioService.checkPermission();
  });

  // 申请权限
  ipcMain.handle(AUDIO_CAPTURE_REQUEST_PERMISSION, async (): Promise<boolean> => {
    return audioService.requestPermission();
  });

  // 打开权限设置
  ipcMain.handle(AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS, async (): Promise<void> => {
    return audioService.openPermissionSettings();
  });

  // 开始采集
  ipcMain.handle(AUDIO_CAPTURE_START, async (): Promise<boolean> => {
    return audioService.startCapture();
  });

  // 停止采集
  ipcMain.handle(AUDIO_CAPTURE_STOP, async (): Promise<Buffer | null> => {
    return audioService.stopCapture();
  });

  // 是否正在采集
  ipcMain.handle(AUDIO_CAPTURE_IS_CAPTURING, async (): Promise<boolean> => {
    return audioService.isCapturing();
  });

  // 获取状态
  ipcMain.handle(AUDIO_CAPTURE_GET_STATE, async (): Promise<AudioCaptureState> => {
    return audioService.getState();
  });
}

/**
 * 移除音频IPC处理器
 */
export function removeAudioIpcHandlers(): void {
  ipcMain.removeHandler(AUDIO_CAPTURE_CHECK_PERMISSION);
  ipcMain.removeHandler(AUDIO_CAPTURE_REQUEST_PERMISSION);
  ipcMain.removeHandler(AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS);
  ipcMain.removeHandler(AUDIO_CAPTURE_START);
  ipcMain.removeHandler(AUDIO_CAPTURE_STOP);
  ipcMain.removeHandler(AUDIO_CAPTURE_IS_CAPTURING);
  ipcMain.removeHandler(AUDIO_CAPTURE_GET_STATE);
}
