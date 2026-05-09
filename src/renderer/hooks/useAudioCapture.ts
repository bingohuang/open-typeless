import { useState, useEffect, useCallback } from 'react';
import { ipcRenderer } from 'electron';
import {
  AudioCaptureState,
  AudioChunk,
  VolumeInfo,
  AudioError,
  PermissionStatus,
} from '../../shared/types/audio';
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
} from '../../shared/constants/channels';

/**
 * 音频采集Hook
 * 提供渲染进程对音频采集服务的访问
 */
export function useAudioCapture() {
  const [state, setState] = useState<AudioCaptureState>(AudioCaptureState.IDLE);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0);
  const [error, setError] = useState<AudioError | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>(PermissionStatus.NOT_DETERMINED);

  // 检查权限
  const checkPermission = useCallback(async (): Promise<PermissionStatus> => {
    const status = await ipcRenderer.invoke(AUDIO_CAPTURE_CHECK_PERMISSION);
    setPermissionStatus(status);
    return status;
  }, []);

  // 申请权限
  const requestPermission = useCallback(async (): Promise<boolean> => {
    const granted = await ipcRenderer.invoke(AUDIO_CAPTURE_REQUEST_PERMISSION);
    await checkPermission();
    return granted;
  }, [checkPermission]);

  // 打开权限设置
  const openPermissionSettings = useCallback(async (): Promise<void> => {
    await ipcRenderer.invoke(AUDIO_CAPTURE_OPEN_PERMISSION_SETTINGS);
  }, []);

  // 开始采集
  const startCapture = useCallback(async (): Promise<boolean> => {
    setError(null);
    const result = await ipcRenderer.invoke(AUDIO_CAPTURE_START);
    await checkPermission();
    return result;
  }, [checkPermission]);

  // 停止采集
  const stopCapture = useCallback(async (): Promise<Buffer | null> => {
    const result = await ipcRenderer.invoke(AUDIO_CAPTURE_STOP);
    return result;
  }, []);

  // 获取状态
  const getState = useCallback(async (): Promise<AudioCaptureState> => {
    const currentState = await ipcRenderer.invoke(AUDIO_CAPTURE_GET_STATE);
    setState(currentState);
    return currentState;
  }, []);

  // 检查是否正在采集
  const checkIsCapturing = useCallback(async (): Promise<boolean> => {
    const capturing = await ipcRenderer.invoke(AUDIO_CAPTURE_IS_CAPTURING);
    setIsCapturing(capturing);
    return capturing;
  }, []);

  // 事件监听
  useEffect(() => {
    // 音频数据事件
    const handleAudioData = (_: Electron.IpcRendererEvent, data: AudioChunk) => {
      // 可以在这里处理音频数据，比如发送给ASR服务
      console.debug('收到音频数据:', data.data.length, 'bytes');
    };

    // 音量变化事件
    const handleVolumeChange = (_: Electron.IpcRendererEvent, volumeInfo: VolumeInfo) => {
      setVolume(volumeInfo.level);
    };

    // 错误事件
    const handleError = (_: Electron.IpcRendererEvent, audioError: AudioError) => {
      setError(audioError);
      console.error('音频采集错误:', audioError);
    };

    // 状态变化事件
    const handleStateChange = (_: Electron.IpcRendererEvent, newState: AudioCaptureState, oldState: AudioCaptureState) => {
      setState(newState);
      setIsCapturing(newState === AudioCaptureState.CAPTURING);
      console.debug('音频状态变化:', oldState, '->', newState);
    };

    // 注册事件监听
    ipcRenderer.on(AUDIO_CAPTURE_ON_AUDIO_DATA, handleAudioData);
    ipcRenderer.on(AUDIO_CAPTURE_ON_VOLUME_CHANGE, handleVolumeChange);
    ipcRenderer.on(AUDIO_CAPTURE_ON_ERROR, handleError);
    ipcRenderer.on(AUDIO_CAPTURE_ON_STATE_CHANGE, handleStateChange);

    // 初始化状态
    checkIsCapturing();
    getState();
    checkPermission();

    // 清理事件监听
    return () => {
      ipcRenderer.removeListener(AUDIO_CAPTURE_ON_AUDIO_DATA, handleAudioData);
      ipcRenderer.removeListener(AUDIO_CAPTURE_ON_VOLUME_CHANGE, handleVolumeChange);
      ipcRenderer.removeListener(AUDIO_CAPTURE_ON_ERROR, handleError);
      ipcRenderer.removeListener(AUDIO_CAPTURE_ON_STATE_CHANGE, handleStateChange);
    };
  }, [checkIsCapturing, getState, checkPermission]);

  return {
    // 状态
    state,
    isCapturing,
    volume,
    error,
    permissionStatus,

    // 方法
    checkPermission,
    requestPermission,
    openPermissionSettings,
    startCapture,
    stopCapture,
    getState,
    checkIsCapturing,

    // 便捷状态检查
    isIdle: state === AudioCaptureState.IDLE,
    isInitializing: state === AudioCaptureState.INITIALIZING,
    isStopping: state === AudioCaptureState.STOPPING,
    hasError: state === AudioCaptureState.ERROR,
    hasPermission: permissionStatus === PermissionStatus.GRANTED,
    permissionDenied: permissionStatus === PermissionStatus.DENIED,
    permissionRestricted: permissionStatus === PermissionStatus.RESTRICTED,
  };
}
