import { app, globalShortcut, systemPreferences } from 'electron';
import { exec } from 'child_process';
import {
  IShortcutService,
  ShortcutConfig,
  ShortcutPressedCallback,
  ShortcutRegistrationResult,
  DEFAULT_SHORTCUTS,
  ShortcutErrorCode,
} from '../../../shared/types/shortcut';

/**
 * 全局快捷键服务实现
 * 基于 Electron globalShortcut 模块实现
 */
export class ShortcutService implements IShortcutService {
  private static instance: ShortcutService;

  /** 已注册的快捷键配置映射 */
  private registeredShortcuts: Map<string, ShortcutConfig> = new Map();

  /** 快捷键触发回调列表 */
  private callbacks: Set<ShortcutPressedCallback> = new Set();

  /** 是否已初始化 */
  private initialized = false;

  private constructor() {
    // 应用退出时自动注销所有快捷键
    app.on('will-quit', () => {
      this.unregisterAll();
    });
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): ShortcutService {
    if (!ShortcutService.instance) {
      ShortcutService.instance = new ShortcutService();
    }
    return ShortcutService.instance;
  }

  /**
   * 初始化服务
   */
  public async init(): Promise<void> {
    if (this.initialized) return;

    // 检查 macOS 辅助功能权限
    if (process.platform === 'darwin') {
      const isTrusted = systemPreferences.isTrustedAccessibilityClient(false);
      if (!isTrusted) {
        console.warn('应用未获得辅助功能权限，全局快捷键可能无法正常工作');
      }
    }

    this.initialized = true;
  }

  /**
   * 注册所有默认快捷键
   */
  public async registerAll(): Promise<ShortcutRegistrationResult[]> {
    if (!this.initialized) {
      await this.init();
    }

    const results: ShortcutRegistrationResult[] = [];

    for (const shortcut of DEFAULT_SHORTCUTS) {
      if (shortcut.defaultEnabled) {
        const result = await this.registerShortcut(shortcut);
        results.push(result);
      }
    }

    return results;
  }

  /**
   * 注册单个快捷键
   */
  public async registerShortcut(shortcut: ShortcutConfig): Promise<ShortcutRegistrationResult> {
    if (!this.initialized) {
      await this.init();
    }

    try {
      // 检查快捷键是否已被注册
      if (globalShortcut.isRegistered(shortcut.accelerator)) {
        return {
          success: false,
          error: ShortcutErrorCode.ALREADY_REGISTERED,
          shortcutId: shortcut.id,
          accelerator: shortcut.accelerator,
        };
      }

      // 注册快捷键
      const success = globalShortcut.register(shortcut.accelerator, () => {
        this.handleShortcutPressed(shortcut.id, shortcut.accelerator);
      });

      if (success) {
        this.registeredShortcuts.set(shortcut.id, shortcut);
        return {
          success: true,
          shortcutId: shortcut.id,
          accelerator: shortcut.accelerator,
        };
      } else {
        return {
          success: false,
          error: ShortcutErrorCode.INVALID_ACCELERATOR,
          shortcutId: shortcut.id,
          accelerator: shortcut.accelerator,
        };
      }
    } catch (error: unknown) {
      console.error('注册快捷键失败:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);

      // 检查是否是权限问题
      if (process.platform === 'darwin' && errorMessage.includes('permission')) {
        return {
          success: false,
          error: ShortcutErrorCode.PERMISSION_DENIED,
          shortcutId: shortcut.id,
          accelerator: shortcut.accelerator,
        };
      }

      return {
        success: false,
        error: ShortcutErrorCode.UNKNOWN_ERROR,
        shortcutId: shortcut.id,
        accelerator: shortcut.accelerator,
      };
    }
  }

  /**
   * 注销单个快捷键
   */
  public unregisterShortcut(shortcutId: string): boolean {
    const shortcut = this.registeredShortcuts.get(shortcutId);
    if (!shortcut) {
      return false;
    }

    try {
      globalShortcut.unregister(shortcut.accelerator);
      this.registeredShortcuts.delete(shortcutId);
      return true;
    } catch (error) {
      console.error('注销快捷键失败:', error);
      return false;
    }
  }

  /**
   * 注销所有快捷键
   */
  public unregisterAll(): void {
    try {
      globalShortcut.unregisterAll();
      this.registeredShortcuts.clear();
    } catch (error) {
      console.error('注销所有快捷键失败:', error);
    }
  }

  /**
   * 检查快捷键是否已注册
   */
  public isRegistered(accelerator: string): boolean {
    return globalShortcut.isRegistered(accelerator);
  }

  /**
   * 获取所有已注册的快捷键
   */
  public getRegisteredShortcuts(): ShortcutConfig[] {
    return Array.from(this.registeredShortcuts.values());
  }

  /**
   * 设置快捷键触发回调
   */
  public onShortcutPressed(callback: ShortcutPressedCallback): void {
    this.callbacks.add(callback);
  }

  /**
   * 移除快捷键触发回调
   */
  public offShortcutPressed(callback: ShortcutPressedCallback): void {
    this.callbacks.delete(callback);
  }

  /**
   * 处理快捷键触发事件
   */
  private handleShortcutPressed(shortcutId: string, accelerator: string): void {
    console.log(`快捷键触发: ${shortcutId} (${accelerator})`);

    // 通知所有回调
    for (const callback of this.callbacks) {
      try {
        callback(shortcutId, accelerator);
      } catch (error) {
        console.error('快捷键回调执行失败:', error);
      }
    }
  }

  /**
   * 检查 macOS 辅助功能权限
   * @param prompt 是否弹出权限申请提示
   * @returns 是否有权限
   */
  public checkAccessibilityPermission(prompt = false): boolean {
    if (process.platform !== 'darwin') {
      return true;
    }

    return systemPreferences.isTrustedAccessibilityClient(prompt);
  }

  /**
   * 打开系统偏好设置的辅助功能权限页面
   */
  public openAccessibilityPreferences(): void {
    if (process.platform !== 'darwin') {
      return;
    }

    exec(
      'open x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
      (error: Error | null) => {
        if (error) {
          console.error('打开辅助功能偏好设置失败:', error);
        }
      }
    );
  }
}

// 导出单例实例
export const shortcutService = ShortcutService.getInstance();
