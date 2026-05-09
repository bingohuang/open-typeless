import { app, Tray, Menu, nativeImage, MenuItemConstructorOptions } from 'electron';
import path from 'path';
import { AppState, MenuItemId } from '../../../shared/types/system';
import { lifecycleService } from './lifecycle.service';

/**
 * 菜单栏服务
 * 管理 macOS 菜单栏图标和上下文菜单
 */
export class TrayService {
  private static instance: TrayService;
  private tray: Tray | null = null;
  private currentState: AppState = AppState.IDLE;
  private icons: Record<AppState, nativeImage> | null = null;

  private constructor() {
    // 单例模式，私有构造函数
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): TrayService {
    if (!TrayService.instance) {
      TrayService.instance = new TrayService();
    }
    return TrayService.instance;
  }

  /**
   * 初始化菜单栏
   */
  public initialize(): void {
    if (process.platform !== 'darwin') {
      console.warn('菜单栏服务仅支持 macOS 平台');
      return;
    }

    try {
      // 加载图标
      this.loadIcons();

      if (!this.icons) {
        throw new Error('图标加载失败');
      }

      // 创建 Tray 实例
      this.tray = new Tray(this.icons[AppState.IDLE]);

      // 设置悬停提示
      this.tray.setToolTip(app.getName());

      // 设置上下文菜单
      this.updateContextMenu();

      // 点击事件
      this.tray.on('click', () => {
        // 点击图标显示主窗口
        lifecycleService.showMainWindow();
      });

      // 右键点击事件
      this.tray.on('right-click', () => {
        this.tray?.popUpContextMenu();
      });

      console.log('菜单栏初始化成功');
    } catch (error) {
      console.error('菜单栏初始化失败:', error);
    }
  }

  /**
   * 更新应用状态，切换图标
   * @param state 新的应用状态
   */
  public updateState(state: AppState): void {
    if (!this.tray || !this.icons || this.currentState === state) {
      return;
    }

    const icon = this.icons[state];
    if (!icon) {
      console.warn(`状态 ${state} 没有对应的图标`);
      return;
    }

    try {
      this.tray.setImage(icon);
      this.currentState = state;

      // 更新菜单中的状态显示
      this.updateContextMenu();
    } catch (error) {
      console.error('更新菜单栏状态失败:', error);
    }
  }

  /**
   * 获取当前应用状态
   */
  public getCurrentState(): AppState {
    return this.currentState;
  }

  /**
   * 设置菜单栏标题（显示在图标旁边的文本）
   * @param title 要显示的标题
   */
  public setTitle(title: string): void {
    if (!this.tray) {
      return;
    }

    try {
      this.tray.setTitle(title);
    } catch (error) {
      console.error('设置菜单栏标题失败:', error);
    }
  }

  /**
   * 销毁菜单栏
   */
  public destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }

  /**
   * 加载状态图标
   */
  private loadIcons(): void {
    // 图标路径 - 实际项目中需要替换为真实的图标文件
    const iconPaths: Record<AppState, string> = {
      [AppState.IDLE]: path.join(__dirname, '../../../../assets/icons/idleTemplate.png'),
      [AppState.RECORDING]: path.join(__dirname, '../../../../assets/icons/recordingTemplate.png'),
      [AppState.PROCESSING]: path.join(__dirname, '../../../../assets/icons/processingTemplate.png'),
      [AppState.ERROR]: path.join(__dirname, '../../../../assets/icons/errorTemplate.png'),
    };

    const icons: Partial<Record<AppState, nativeImage>> = {};

    // 加载并设置为模板图标，支持明暗主题自动切换
    Object.entries(iconPaths).forEach(([state, iconPath]) => {
      try {
        const image = nativeImage.createFromPath(iconPath);
        image.setTemplateImage(true); // 标记为模板图片
        icons[state as AppState] = image;
      } catch (error) {
        console.warn(`加载图标失败: ${iconPath}，使用默认图标`);
        // 如果图标加载失败，使用默认的空图标
        icons[state as AppState] = nativeImage.createEmpty();
      }
    });

    // 确保所有状态都有对应的图标
    if (Object.keys(icons).length === Object.keys(AppState).length / 2) {
      this.icons = icons as Record<AppState, nativeImage>;
    } else {
      console.error('部分图标加载失败');
      this.icons = null;
    }
  }

  /**
   * 更新上下文菜单
   */
  private updateContextMenu(): void {
    if (!this.tray) {
      return;
    }

    const menuTemplate: MenuItemConstructorOptions[] = [
      // 应用名称
      {
        label: app.getName(),
        role: 'about',
      },
      { type: 'separator' },

      // 录音控制
      {
        id: MenuItemId.TOGGLE_RECORDING,
        label: this.currentState === AppState.RECORDING ? '停止录音' : '开始录音',
        click: () => {
          // 这里会触发全局的录音状态切换
          // 实际逻辑需要在业务层实现
          console.log('菜单触发录音切换');
        },
        enabled: this.currentState !== AppState.PROCESSING,
      },
      { type: 'separator' },

      // 设置和关于
      {
        id: MenuItemId.OPEN_SETTINGS,
        label: '设置...',
        click: () => {
          lifecycleService.showMainWindow();
          // 这里可以发送 IPC 消息跳转到设置页面
        },
      },
      {
        id: MenuItemId.OPEN_ABOUT,
        label: '关于',
        role: 'about',
      },
      { type: 'separator' },

      // 退出
      {
        id: MenuItemId.QUIT,
        label: '退出',
        role: 'quit',
        click: () => {
          lifecycleService.quit();
        },
      },
    ];

    const contextMenu = Menu.buildFromTemplate(menuTemplate);
    this.tray.setContextMenu(contextMenu);
  }
}

// 导出单例实例
export const trayService = TrayService.getInstance();
