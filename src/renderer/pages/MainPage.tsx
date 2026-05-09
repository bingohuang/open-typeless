import React, { useState, useEffect, useCallback } from 'react';
import FloatingWindow from '../components/FloatingWindow';
import PermissionGuide from '../components/PermissionGuide';
import { useToast } from '../components/Toast';
import { RecordingState, AppError } from '@shared/types';
import { RECORDING_CHANNEL } from '@shared/constants/channels';

interface RecordingStateData {
  state: RecordingState;
  volume: number;
  duration: number;
  temporaryResult: string;
  finalResult: string;
}

const MainPage: React.FC = () => {
  const [recordingState, setRecordingState] = useState<RecordingStateData>({
    state: RecordingState.IDLE,
    volume: 0,
    duration: 0,
    temporaryResult: '',
    finalResult: '',
  });
  const [showPermissionGuide, setShowPermissionGuide] = useState(false);
  const { showToast } = useToast();

  // 监听录音状态变化
  useEffect(() => {
    const handleStateChange = (_event: any, data: RecordingStateData) => {
      setRecordingState(data);
    };

    const handleError = (_event: any, error: AppError) => {
      console.error('录音错误:', error);
      showToast(error.message, 'error');

      // 如果是权限相关错误，显示权限引导
      if (error.code === 'PERMISSION_DENIED' || error.code === 'PASTE_PERMISSION_DENIED') {
        setShowPermissionGuide(true);
      }
    };

    // 注册事件监听
    window.electron.ipcRenderer.on(RECORDING_CHANNEL.STATE_CHANGED, handleStateChange);
    window.electron.ipcRenderer.on(RECORDING_CHANNEL.ERROR, handleError);

    // 清理事件监听
    return () => {
      window.electron.ipcRenderer.removeListener(RECORDING_CHANNEL.STATE_CHANGED, handleStateChange);
      window.electron.ipcRenderer.removeListener(RECORDING_CHANNEL.ERROR, handleError);
    };
  }, [showToast]);

  // 取消录音
  const handleCancel = useCallback(() => {
    window.electron.ipcRenderer.send(RECORDING_CHANNEL.CANCEL);
  }, []);

  // 停止录音
  const handleStop = useCallback(() => {
    window.electron.ipcRenderer.send(RECORDING_CHANNEL.STOP);
  }, []);

  // 重试录音
  const handleRetry = useCallback(() => {
    window.electron.ipcRenderer.send(RECORDING_CHANNEL.START);
  }, []);

  // 关闭权限引导
  const handleClosePermissionGuide = useCallback(() => {
    setShowPermissionGuide(false);
  }, []);

  // 如果状态是空闲，不显示任何内容
  if (recordingState.state === RecordingState.IDLE && !showPermissionGuide) {
    return null;
  }

  return (
    <div className="main-page">
      {/* 权限引导弹窗 */}
      {showPermissionGuide && (
        <PermissionGuide onClose={handleClosePermissionGuide} />
      )}

      {/* 录音浮窗 */}
      {recordingState.state !== RecordingState.IDLE && (
        <FloatingWindow
          state={recordingState.state}
          volume={recordingState.volume}
          duration={recordingState.duration}
          temporaryResult={recordingState.temporaryResult}
          finalResult={recordingState.finalResult}
          onCancel={handleCancel}
          onStop={handleStop}
          onRetry={handleRetry}
        />
      )}

      <style>{`
        .main-page {
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          background: transparent;
          user-select: none;
        }
      `}</style>
    </div>
  );
};

export default MainPage;
