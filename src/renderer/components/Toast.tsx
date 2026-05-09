import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  type?: ToastType;
  duration?: number;
  onClose: () => void;
}

interface ToastContainerProps {
  children: React.ReactNode;
}

const ToastContainer: React.FC<ToastContainerProps> = ({ children }) => {
  return createPortal(
    <div className="toast-container">
      {children}
      <style>{`
        .toast-container {
          position: fixed;
          top: 20px;
          right: 20px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          gap: 12px;
          pointer-events: none;
        }
      `}</style>
    </div>,
    document.body
  );
};

const Toast: React.FC<ToastProps> = ({ message, type = 'info', duration = 3000, onClose }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 300); // 等待淡出动画完成
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const getIcon = () => {
    switch (type) {
      case 'success':
        return '✅';
      case 'error':
        return '❌';
      case 'warning':
        return '⚠️';
      case 'info':
      default:
        return 'ℹ️';
    }
  };

  const getBgColor = () => {
    switch (type) {
      case 'success':
        return 'rgba(52, 199, 89, 0.9)';
      case 'error':
        return 'rgba(255, 59, 48, 0.9)';
      case 'warning':
        return 'rgba(255, 149, 0, 0.9)';
      case 'info':
      default:
        return 'rgba(0, 122, 255, 0.9)';
    }
  };

  if (!isVisible) return null;

  return (
    <ToastContainer>
      <div className="toast" style={{ backgroundColor: getBgColor() }}>
        <span className="toast-icon">{getIcon()}</span>
        <span className="toast-message">{message}</span>
      </div>
      <style>{`
        .toast {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 16px;
          border-radius: 12px;
          color: white;
          font-size: 14px;
          font-weight: 500;
          box-shadow: 0 4px 12px var(--shadow-color);
          backdrop-filter: var(--blur-effect);
          animation: fadeIn 0.3s ease forwards, fadeOut 0.3s ease ${duration - 300}ms forwards;
          min-width: 200px;
          max-width: 400px;
          pointer-events: auto;
        }

        .toast-icon {
          font-size: 16px;
        }

        .toast-message {
          flex: 1;
          line-height: 1.4;
        }
      `}</style>
    </ToastContainer>
  );
};

// Toast 管理器
class ToastManager {
  private setToast: React.Dispatch<React.SetStateAction<{ id: number; message: string; type: ToastType }[]>> = () => {};
  private idCounter = 0;

  setToastSetter(setter: React.Dispatch<React.SetStateAction<{ id: number; message: string; type: ToastType }[]>>) {
    this.setToast = setter;
  }

  show(message: string, type: ToastType = 'info', duration?: number) {
    const id = this.idCounter++;
    this.setToast(prev => [...prev, { id, message, type }]);

    if (duration) {
      setTimeout(() => {
        this.remove(id);
      }, duration);
    }

    return id;
  }

  success(message: string, duration?: number) {
    return this.show(message, 'success', duration);
  }

  error(message: string, duration?: number) {
    return this.show(message, 'error', duration);
  }

  warning(message: string, duration?: number) {
    return this.show(message, 'warning', duration);
  }

  info(message: string, duration?: number) {
    return this.show(message, 'info', duration);
  }

  remove(id: number) {
    this.setToast(prev => prev.filter(toast => toast.id !== id));
  }
}

export const toastManager = new ToastManager();

// Toast Provider 组件
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<{ id: number; message: string; type: ToastType }[]>([]);

  useEffect(() => {
    toastManager.setToastSetter(setToasts);
  }, []);

  const handleClose = (id: number) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };

  return (
    <>
      {children}
      <ToastContainer>
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => handleClose(toast.id)}
          />
        ))}
      </ToastContainer>
    </>
  );
};

export default Toast;
