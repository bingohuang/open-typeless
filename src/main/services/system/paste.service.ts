import { exec } from 'child_process';
import { promisify } from 'util';
import { PasteResult } from '../../../shared/types/system';
import { clipboardService } from './clipboard.service';

const execAsync = promisify(exec);

/**
 * 自动粘贴服务
 * 通过 AppleScript 模拟系统粘贴操作
 */
export class PasteService {
  private static instance: PasteService;

  private constructor() {
    // 单例模式，私有构造函数
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): PasteService {
    if (!PasteService.instance) {
      PasteService.instance = new PasteService();
    }
    return PasteService.instance;
  }

  /**
   * 模拟粘贴操作
   * 将当前粘贴板内容粘贴到激活的输入框
   */
  public async paste(): Promise<PasteResult> {
    if (process.platform !== 'darwin') {
      return {
        success: false,
        error: '仅支持 macOS 平台',
      };
    }

    try {
      // 使用 AppleScript 模拟 Command+V 粘贴
      const script = 'tell application "System Events" to keystroke "v" using command down';
      await execAsync(`osascript -e '${script}'`);
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';

      // 检查是否是权限问题
      if (errorMessage.includes('not allowed to send keystrokes') ||
          errorMessage.includes('System Events got an error')) {
        return {
          success: false,
          error: '需要辅助功能权限才能模拟粘贴操作',
          needPermission: true,
        };
      }

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * 将文本写入粘贴板并执行粘贴
   * @param text 要粘贴的文本
   */
  public async pasteText(text: string): Promise<PasteResult> {
    // 先写入文本到粘贴板
    const writeResult = clipboardService.writeText(text);
    if (!writeResult.success) {
      return {
        success: false,
        error: `写入粘贴板失败: ${writeResult.error}`,
      };
    }

    // 等待一小段时间确保粘贴板内容已更新
    await new Promise(resolve => setTimeout(resolve, 100));

    // 执行粘贴
    return this.paste();
  }

  /**
   * 检查是否有辅助功能权限
   */
  public async checkAccessibilityPermission(): Promise<boolean> {
    if (process.platform !== 'darwin') {
      return true;
    }

    try {
      // 尝试执行一个需要权限的简单操作
      const script = 'tell application "System Events" to get name of first process';
      await execAsync(`osascript -e '${script}'`);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 打开辅助功能权限设置页面
   */
  public openAccessibilitySettings(): void {
    if (process.platform !== 'darwin') {
      return;
    }

    // 打开系统偏好设置的辅助功能页面
    exec('open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"');
  }
}

// 导出单例实例
export const pasteService = PasteService.getInstance();
