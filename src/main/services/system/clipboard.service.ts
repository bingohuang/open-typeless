import { clipboard } from 'electron';
import { ClipboardResult } from '../../../shared/types/system';

/**
 * 粘贴板服务
 * 提供系统粘贴板的读写操作
 */
export class ClipboardService {
  private static instance: ClipboardService;

  private constructor() {
    // 单例模式，私有构造函数
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): ClipboardService {
    if (!ClipboardService.instance) {
      ClipboardService.instance = new ClipboardService();
    }
    return ClipboardService.instance;
  }

  /**
   * 写入文本到粘贴板
   * @param text 要写入的文本
   */
  public writeText(text: string): ClipboardResult {
    try {
      clipboard.writeText(text);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
      };
    }
  }

  /**
   * 读取粘贴板文本
   */
  public readText(): string {
    return clipboard.readText();
  }

  /**
   * 清空粘贴板
   */
  public clear(): void {
    clipboard.clear();
  }

  /**
   * 检查粘贴板是否有文本内容
   */
  public hasText(): boolean {
    return clipboard.availableFormats().includes('text/plain');
  }
}

// 导出单例实例
export const clipboardService = ClipboardService.getInstance();
