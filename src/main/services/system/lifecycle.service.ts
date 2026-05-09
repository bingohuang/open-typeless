import { app, BrowserWindow } from 'electron';
import AutoLaunch from 'auto-launch';
import { AutoLaunchConfig } from '../../../shared/types/system';

/**
 * 应用生命周期管理服务
 * 处理应用的启动、退出、后台运行、开机启动等
 */
export class LifecycleService {
  private static instance: LifecycleService;
  private autoLauncher: AutoLaunch | null = null;
  private mainWindow: BrowserWindow | null = null;

  private constructor() {
    if (process.platform === 'darwin') {
      this.autoLauncher = new AutoLaunch({
        name: app.getName(),
        path: app.getPath('exe'),
      });
    }
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): LifecycleService {
    if (!LifecycleService.instance) {
      LifecycleService.instance = new LifecycleService();
    }
    return LifecycleService.instance;
  }

  /**
   * 初始化生命周期管理
   * @param mainWindow 主窗口实例
   */
  public initialize(mainWindow: BrowserWindow): void {
    this.mainWindow = mainWindow;

    // 处理窗口关闭事件（默认隐藏到菜单栏，不退出）
    mainWindow.on('close', (event) => {
      if (!app.isQuiting) {
        event.preventDefault();
        mainWindow.hide();
      }
      return false;
    });

    // 应用激活时显示窗口
    app.on('activate', () => {
      if (mainWindow) {
        mainWindow.show();
      }
    });

    // 应用将要退出时清理资源
    app.on('will-quit', () => {
      this.cleanup();
    });
  }

  /**
   * 获取主窗口实例
   */
  public getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  /**
   * 显示主窗口
   */
  public showMainWindow(): void {
    if (this.mainWindow) {
      this.mainWindow.show();
      this.mainWindow.focus();
    }
  }

  /**
   * 隐藏主窗口
   */
  public hideMainWindow(): void {
    if (this.mainWindow) {
      this.mainWindow.hide();
    }
  }

  /**
   * 切换主窗口显示状态
   */
  public toggleMainWindow(): void {
    if (this.mainWindow) {
      if (this.mainWindow.isVisible()) {
        this.mainWindow.hide();
      } else {
        this.mainWindow.show();
        this.mainWindow.focus();
      }
    }
  }

  /**
   * 获取开机启动配置
   */
  public async getAutoLaunchConfig(): Promise<AutoLaunchConfig> {
    if (!this.autoLauncher) {
      return { enabled: false };
    }

    try {
      const enabled = await this.autoLauncher.isEnabled();
      return { enabled };
    } catch (error) {
      console.error('获取开机启动配置失败:', error);
      return { enabled: false };
    }
  }

  /**
   * 设置开机启动配置
   * @param config 开机启动配置
   */
  public async setAutoLaunchConfig(config: AutoLaunchConfig): Promise<boolean> {
    if (!this.autoLauncher) {
      return false;
    }

    try {
      const currentEnabled = await this.autoLauncher.isEnabled();

      if (config.enabled && !currentEnabled) {
        await this.autoLauncher.enable();
      } else if (!config.enabled && currentEnabled) {
        await this.autoLauncher.disable();
      }

      return true;
    } catch (error) {
      console.error('设置开机启动配置失败:', error);
      return false;
    }
  }

  /**
   * 退出应用
   */
  public quit(): void {
    app.isQuiting = true;
    app.quit();
  }

  /**
   * 重启应用
   */
  public restart(): void {
    app.relaunch();
    app.quit();
  }

  /**
   * 清理资源
   */
  private cleanup(): void {
    // 这里可以添加需要清理的资源
    console.log('应用退出，清理资源');
  }
}

// 扩展 Electron App 类型，添加 isQuiting 标志
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Electron {
    interface App {
      isQuiting: boolean;
    }
  }
}

app.isQuiting = false;

// 导出单例实例
export const lifecycleService = LifecycleService.getInstance();
