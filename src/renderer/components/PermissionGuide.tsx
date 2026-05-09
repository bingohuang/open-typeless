import React from 'react';
import { SystemPermissionType } from '@shared/types';

interface PermissionGuideProps {
  permission: SystemPermissionType;
  status: 'denied' | 'restricted';
  onOpenSettings: () => void;
}

const PermissionGuide: React.FC<PermissionGuideProps> = ({ permission, status, onOpenSettings }) => {
  const getPermissionInfo = () => {
    switch (permission) {
      case SystemPermissionType.MICROPHONE:
        return {
          title: '需要麦克风权限',
          description: '为了进行语音识别，需要访问您的麦克风。请在系统偏好设置中开启麦克风权限。',
          steps: [
            '点击下方按钮打开系统偏好设置',
            '找到 "隐私与安全性" > "麦克风"',
            '找到 "Open Typeless" 并开启权限',
            '重启应用以生效'
          ],
          icon: '🎤'
        };
      case SystemPermissionType.ACCESSIBILITY:
        return {
          title: '需要辅助功能权限',
          description: '为了实现全局快捷键和自动粘贴功能，需要授予辅助功能权限。',
          steps: [
            '点击下方按钮打开系统偏好设置',
            '找到 "隐私与安全性" > "辅助功能"',
            '找到 "Open Typeless" 并开启权限',
            '重启应用以生效'
          ],
          icon: '⌨️'
        };
      default:
        return {
          title: '需要权限',
          description: '应用需要您的授权才能正常工作。',
          steps: [],
          icon: '🔒'
        };
    }
  };

  const info = getPermissionInfo();

  return (
    <div className="permission-guide">
      <div className="permission-icon">{info.icon}</div>
      <h3 className="permission-title">{info.title}</h3>
      <p className="permission-description">{info.description}</p>

      {info.steps.length > 0 && (
        <div className="permission-steps">
          <h4>操作步骤：</h4>
          <ol>
            {info.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      <button className="permission-btn" onClick={onOpenSettings}>
        打开系统设置
      </button>

      <style>{`
        .permission-guide {
          padding: 24px;
          border-radius: 16px;
          background: var(--bg-secondary);
          border: 1px solid var(--border-color);
          max-width: 400px;
          text-align: center;
          animation: fadeIn 0.3s ease;
        }

        .permission-icon {
          font-size: 48px;
          margin-bottom: 16px;
        }

        .permission-title {
          font-size: 18px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 12px;
        }

        .permission-description {
          font-size: 14px;
          color: var(--text-secondary);
          line-height: 1.5;
          margin-bottom: 20px;
        }

        .permission-steps {
          text-align: left;
          margin-bottom: 24px;
          padding: 16px;
          background: var(--bg-tertiary);
          border-radius: 12px;
        }

        .permission-steps h4 {
          font-size: 14px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 8px;
        }

        .permission-steps ol {
          margin-left: 20px;
          color: var(--text-secondary);
          font-size: 13px;
          line-height: 1.6;
        }

        .permission-steps li {
          margin-bottom: 4px;
        }

        .permission-btn {
          background: var(--accent-blue);
          color: white;
          padding: 12px 24px;
          font-size: 14px;
          font-weight: 500;
          border-radius: 8px;
          width: 100%;
        }

        .permission-btn:hover {
          background: #0066cc;
        }
      `}</style>
    </div>
  );
};

export default PermissionGuide;
