import React, { useState, useEffect } from 'react';
import { AppConfig } from '@shared/types';
import { toastManager } from '../components/Toast';

interface SettingsPageProps {
  onClose: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'general' | 'about'>('general');
  const [config, setConfig] = useState<AppConfig>({
    volcengineAppKey: '',
    volcengineAccessKey: '',
    shortcut: 'Command+Shift+A',
    autoPaste: true
  });
  const [isSaving, setIsSaving] = useState(false);
  const [showKeys, setShowKeys] = useState({
    appKey: false,
    accessKey: false
  });

  // 加载配置
  useEffect(() => {
    const loadConfig = async () => {
      try {
        if (window.electronAPI?.config?.get) {
          const savedConfig = await window.electronAPI.config.get();
          setConfig(savedConfig);
        }
      } catch (error) {
        console.error('加载配置失败:', error);
      }
    };

    loadConfig();
  }, []);

  // 保存配置
  const handleSave = async () => {
    try {
      setIsSaving(true);

      // 验证必填字段
      if (!config.volcengineAppKey.trim() || !config.volcengineAccessKey.trim()) {
        toastManager.error('请填写完整的火山引擎 API 配置');
        return;
      }

      if (window.electronAPI?.config?.set) {
        await window.electronAPI.config.set(config);
        await window.electronAPI.config.save();
        toastManager.success('配置保存成功');
        onClose();
      }
    } catch (error) {
      console.error('保存配置失败:', error);
      toastManager.error('保存配置失败，请重试');
    } finally {
      setIsSaving(false);
    }
  };

  const handleInputChange = (key: keyof AppConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="settings-page">
      {/* 头部 */}
      <div className="settings-header">
        <h1>设置</h1>
        <button className="close-btn" onClick={onClose}>
          ✕
        </button>
      </div>

      {/* 标签页导航 */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          通用设置
        </button>
        <button
          className={`tab-btn ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          关于
        </button>
      </div>

      {/* 内容区域 */}
      <div className="settings-content">
        {activeTab === 'general' && (
          <div className="general-settings">
            <section className="settings-section">
              <h3>火山引擎 API 配置</h3>
              <p className="section-description">
                配置火山引擎语音识别服务的 API 密钥，您可以在火山引擎控制台获取这些信息。
              </p>

              <div className="form-group">
                <label htmlFor="appKey">App Key</label>
                <div className="input-with-toggle">
                  <input
                    id="appKey"
                    type={showKeys.appKey ? 'text' : 'password'}
                    value={config.volcengineAppKey}
                    onChange={(e) => handleInputChange('volcengineAppKey', e.target.value)}
                    placeholder="请输入 App Key"
                  />
                  <button
                    type="button"
                    className="toggle-btn"
                    onClick={() => setShowKeys(prev => ({ ...prev, appKey: !prev.appKey }))}
                  >
                    {showKeys.appKey ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="accessKey">Access Key</label>
                <div className="input-with-toggle">
                  <input
                    id="accessKey"
                    type={showKeys.accessKey ? 'text' : 'password'}
                    value={config.volcengineAccessKey}
                    onChange={(e) => handleInputChange('volcengineAccessKey', e.target.value)}
                    placeholder="请输入 Access Key"
                  />
                  <button
                    type="button"
                    className="toggle-btn"
                    onClick={() => setShowKeys(prev => ({ ...prev, accessKey: !prev.accessKey }))}
                  >
                    {showKeys.accessKey ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
            </section>

            <section className="settings-section">
              <h3>快捷键设置</h3>
              <p className="section-description">
                全局唤起录音的快捷键（目前版本暂不支持自定义，后续版本会开放）。
              </p>

              <div className="form-group">
                <label>录音快捷键</label>
                <div className="shortcut-display">
                  <span className="shortcut-key">⌘</span>
                  <span className="shortcut-key">⇧</span>
                  <span className="shortcut-key">A</span>
                </div>
              </div>
            </section>

            <section className="settings-section">
              <h3>其他设置</h3>
              <div className="form-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={config.autoPaste}
                    onChange={(e) => handleInputChange('autoPaste', e.target.checked)}
                  />
                  <span className="checkbox-label">识别完成后自动粘贴到当前输入框</span>
                </label>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="about-settings">
            <div className="app-info">
              <div className="app-icon">🎤</div>
              <h2>Open Typeless</h2>
              <p className="app-version">版本 1.0.0</p>
              <p className="app-description">
                基于火山引擎 ASR 技术的 macOS 语音输入工具，让您的输入更高效。
              </p>
            </div>

            <div className="links-section">
              <h3>相关链接</h3>
              <div className="link-items">
                <a
                  href="https://github.com/bingohuang/open-typeless"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-item"
                >
                  <span>GitHub 仓库</span>
                  <span>↗️</span>
                </a>
                <a
                  href="https://www.volcengine.com/product/asr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-item"
                >
                  <span>火山引擎 ASR 服务</span>
                  <span>↗️</span>
                </a>
              </div>
            </div>

            <div className="copyright">
              <p>© 2024 Open Typeless. 基于 MIT 许可证开源。</p>
            </div>
          </div>
        )}
      </div>

      {/* 底部操作按钮 */}
      <div className="settings-footer">
        <button className="footer-btn cancel-btn" onClick={onClose}>
          取消
        </button>
        <button
          className="footer-btn save-btn"
          onClick={handleSave}
          disabled={isSaving}
        >
          {isSaving ? '保存中...' : '保存'}
        </button>
      </div>

      <style>{`
        .settings-page {
          width: 600px;
          min-height: 500px;
          max-height: 80vh;
          background: var(--bg-primary);
          border-radius: 16px;
          box-shadow: 0 8px 32px var(--shadow-color);
          backdrop-filter: var(--blur-effect);
          border: 1px solid var(--border-color);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: fadeIn 0.3s ease;
        }

        .settings-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 24px;
          border-bottom: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .settings-header h1 {
          font-size: 20px;
          font-weight: 600;
          color: var(--text-primary);
          margin: 0;
        }

        .close-btn {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--bg-tertiary);
          color: var(--text-secondary);
          font-size: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
        }

        .close-btn:hover {
          background: var(--accent-red);
          color: white;
        }

        .tabs {
          display: flex;
          padding: 16px 24px 0;
          gap: 8px;
          border-bottom: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .tab-btn {
          padding: 8px 16px;
          border-radius: 8px 8px 0 0;
          background: transparent;
          color: var(--text-secondary);
          font-size: 14px;
          font-weight: 500;
          margin-bottom: -1px;
          border-bottom: 2px solid transparent;
        }

        .tab-btn:hover {
          color: var(--text-primary);
        }

        .tab-btn.active {
          color: var(--accent-blue);
          border-bottom-color: var(--accent-blue);
          background: var(--bg-primary);
        }

        .settings-content {
          flex: 1;
          padding: 24px;
          overflow-y: auto;
        }

        .settings-section {
          margin-bottom: 32px;
        }

        .settings-section h3 {
          font-size: 16px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 8px;
        }

        .section-description {
          font-size: 13px;
          color: var(--text-secondary);
          line-height: 1.5;
          margin-bottom: 16px;
        }

        .form-group {
          margin-bottom: 20px;
        }

        .form-group label {
          display: block;
          font-size: 14px;
          font-weight: 500;
          color: var(--text-primary);
          margin-bottom: 8px;
        }

        .form-group input[type="text"],
        .form-group input[type="password"] {
          width: 100%;
          padding: 10px 12px;
          font-size: 14px;
        }

        .input-with-toggle {
          position: relative;
        }

        .toggle-btn {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          font-size: 16px;
          padding: 4px;
          cursor: pointer;
        }

        .shortcut-display {
          display: flex;
          gap: 6px;
        }

        .shortcut-key {
          padding: 8px 12px;
          background: var(--bg-tertiary);
          border-radius: 6px;
          font-size: 14px;
          font-weight: 500;
          color: var(--text-primary);
          font-family: monospace;
        }

        .checkbox-group label {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-weight: normal;
        }

        .checkbox-group input[type="checkbox"] {
          width: 18px;
          height: 18px;
          cursor: pointer;
        }

        .checkbox-label {
          font-size: 14px;
          color: var(--text-primary);
        }

        /* About 页面样式 */
        .about-settings {
          text-align: center;
        }

        .app-info {
          margin-bottom: 32px;
        }

        .app-icon {
          font-size: 64px;
          margin-bottom: 16px;
        }

        .app-info h2 {
          font-size: 24px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 8px;
        }

        .app-version {
          font-size: 14px;
          color: var(--text-secondary);
          margin-bottom: 12px;
        }

        .app-description {
          font-size: 14px;
          color: var(--text-secondary);
          line-height: 1.5;
          max-width: 400px;
          margin: 0 auto;
        }

        .links-section {
          margin-bottom: 32px;
          text-align: left;
        }

        .links-section h3 {
          font-size: 16px;
          font-weight: 600;
          color: var(--text-primary);
          margin-bottom: 16px;
        }

        .link-items {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .link-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          background: var(--bg-secondary);
          border-radius: 8px;
          color: var(--text-primary);
          text-decoration: none;
          font-size: 14px;
          transition: background-color 0.2s ease;
        }

        .link-item:hover {
          background: var(--bg-tertiary);
        }

        .copyright {
          font-size: 12px;
          color: var(--text-tertiary);
          padding-top: 16px;
          border-top: 1px solid var(--border-color);
        }

        .settings-footer {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          padding: 16px 24px;
          border-top: 1px solid var(--border-color);
          background: var(--bg-secondary);
        }

        .footer-btn {
          padding: 10px 20px;
          font-size: 14px;
          font-weight: 500;
          border-radius: 8px;
        }

        .cancel-btn {
          background: var(--bg-tertiary);
          color: var(--text-primary);
        }

        .cancel-btn:hover {
          background: var(--text-tertiary);
          color: white;
        }

        .save-btn {
          background: var(--accent-blue);
          color: white;
        }

        .save-btn:hover:not(:disabled) {
          background: #0066cc;
        }

        .save-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        @media (prefers-color-scheme: dark) {
          .settings-page {
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
          }
        }
      `}</style>
    </div>
  );
};

export default SettingsPage;
