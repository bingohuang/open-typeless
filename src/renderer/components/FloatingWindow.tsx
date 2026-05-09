import React, { useState, useEffect, useRef } from 'react';
import { RecordingState } from '@shared/types';
import VolumeWave from './VolumeWave';

interface FloatingWindowProps {
  state: RecordingState;
  volume: number;
  duration: number; // 秒
  temporaryResult: string;
  finalResult: string;
  onCancel: () => void;
  onStop: () => void;
  onRetry: () => void;
}

const FloatingWindow: React.FC<FloatingWindowProps> = ({
  state,
  volume,
  duration,
  temporaryResult,
  finalResult,
  onCancel,
  onStop,
  onRetry
}) => {
  const [position, setPosition] = useState({ x: window.innerWidth / 2, y: window.innerHeight - 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);

  // 格式化时长为 MM:SS
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 拖拽处理
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return; // 点击按钮时不触发拖拽
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;

      let newX = e.clientX - dragOffset.x;
      let newY = e.clientY - dragOffset.y;

      // 边界检测，确保窗口不会拖到屏幕外
      if (windowRef.current) {
        const width = windowRef.current.offsetWidth;
        const height = windowRef.current.offsetHeight;
        newX = Math.max(width / 2, Math.min(newX, window.innerWidth - width / 2));
        newY = Math.max(height / 2, Math.min(newY, window.innerHeight - height / 2));
      }

      setPosition({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  const getStateInfo = () => {
    switch (state) {
      case RecordingState.IDLE:
        return {
          title: '准备就绪',
          icon: '🎤',
          color: 'var(--text-secondary)'
        };
      case RecordingState.RECORDING:
        return {
          title: '录音中...',
          icon: '🔴',
          color: 'var(--accent-red)'
        };
      case RecordingState.PROCESSING:
        return {
          title: '识别中...',
          icon: '⚙️',
          color: 'var(--accent-orange)'
        };
      case RecordingState.ERROR:
        return {
          title: '识别错误',
          icon: '❌',
          color: 'var(--accent-red)'
        };
      default:
        return {
          title: '准备就绪',
          icon: '🎤',
          color: 'var(--text-secondary)'
        };
    }
  };

  const stateInfo = getStateInfo();
  const showResult = temporaryResult || finalResult;

  return (
    <div
      ref={windowRef}
      className={`floating-window ${isDragging ? 'dragging' : ''}`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      onMouseDown={handleMouseDown}
    >
      {/* 窗口头部 */}
      <div className="window-header">
        <div className="state-indicator">
          <span className="state-icon">{stateInfo.icon}</span>
          <span className="state-text" style={{ color: stateInfo.color }}>
            {stateInfo.title}
          </span>
        </div>
        {state === RecordingState.RECORDING && (
          <div className="duration">
            <span className="pulse">●</span>
            {formatDuration(duration)}
          </div>
        )}
      </div>

      {/* 内容区域 */}
      <div className="window-content">
        {state === RecordingState.RECORDING && (
          <div className="recording-content">
            <div className="volume-section">
              <VolumeWave volume={volume} />
            </div>
            {showResult && (
              <div className="result-section">
                <p className={`result-text ${!finalResult ? 'temporary' : ''}`}>
                  {finalResult || temporaryResult}
                </p>
              </div>
            )}
          </div>
        )}

        {state === RecordingState.PROCESSING && (
          <div className="processing-content">
            <div className="spinner"></div>
            <p className="processing-text">正在识别语音，请稍候...</p>
            {showResult && (
              <p className="partial-result">{temporaryResult}</p>
            )}
          </div>
        )}

        {state === RecordingState.ERROR && (
          <div className="error-content">
            <p className="error-text">识别失败，请重试</p>
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <div className="window-actions">
        <button className="action-btn cancel-btn" onClick={onCancel}>
          取消
        </button>
        {state === RecordingState.ERROR ? (
          <button className="action-btn retry-btn" onClick={onRetry}>
            重试
          </button>
        ) : (
          <button className="action-btn stop-btn" onClick={onStop}>
            {state === RecordingState.PROCESSING ? '完成' : '停止'}
          </button>
        )}
      </div>

      <style>{`
        .floating-window {
          position: fixed;
          transform: translate(-50%, -50%);
          width: 420px;
          background: var(--bg-primary);
          border-radius: 16px;
          box-shadow: 0 8px 32px var(--shadow-color);
          backdrop-filter: var(--blur-effect);
          border: 1px solid var(--border-color);
          overflow: hidden;
          cursor: move;
          z-index: 999;
          animation: fadeIn 0.3s ease;
          transition: box-shadow 0.2s ease;
        }

        .floating-window.dragging {
          box-shadow: 0 12px 48px var(--shadow-color);
          cursor: grabbing;
        }

        .window-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          border-bottom: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .state-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .state-icon {
          font-size: 16px;
        }

        .state-text {
          font-size: 14px;
          font-weight: 600;
        }

        .duration {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 14px;
          font-weight: 500;
          color: var(--text-secondary);
          font-variant-numeric: tabular-nums;
        }

        .duration .pulse {
          color: var(--accent-red);
          animation: pulse 1.5s ease-in-out infinite;
        }

        .window-content {
          padding: 20px;
          min-height: 80px;
        }

        .recording-content {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .volume-section {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .result-section {
          max-height: 120px;
          overflow-y: auto;
        }

        .result-text {
          font-size: 15px;
          line-height: 1.5;
          color: var(--text-primary);
          word-break: break-word;
        }

        .result-text.temporary {
          color: var(--text-secondary);
          font-style: italic;
        }

        .processing-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          text-align: center;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--bg-tertiary);
          border-top-color: var(--accent-blue);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .processing-text {
          font-size: 14px;
          color: var(--text-secondary);
        }

        .partial-result {
          font-size: 13px;
          color: var(--text-tertiary);
          margin-top: 8px;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .error-content {
          text-align: center;
        }

        .error-text {
          font-size: 14px;
          color: var(--accent-red);
        }

        .window-actions {
          display: flex;
          gap: 12px;
          padding: 16px 20px;
          border-top: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .action-btn {
          flex: 1;
          padding: 10px 16px;
          font-size: 14px;
          font-weight: 500;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .cancel-btn {
          background: var(--bg-tertiary);
          color: var(--text-primary);
        }

        .cancel-btn:hover {
          background: var(--text-tertiary);
          color: white;
        }

        .stop-btn {
          background: var(--accent-red);
          color: white;
        }

        .stop-btn:hover {
          background: #e0352b;
        }

        .retry-btn {
          background: var(--accent-blue);
          color: white;
        }

        .retry-btn:hover {
          background: #0066cc;
        }

        @media (prefers-color-scheme: dark) {
          .floating-window {
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
          }
        }
      `}</style>
    </div>
  );
};

export default FloatingWindow;
