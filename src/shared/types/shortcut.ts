/**
 * 快捷键类型定义
 */

/**
 * 快捷键配置项
 */
export interface ShortcutConfig {
  /** 快捷键标识符 */
  id: string;
  /** 快捷键组合，如 'Cmd+Shift+Space' */
  accelerator: string;
  /** 快捷键描述 */
  description: string;
  /** 是否为全局快捷键 */
  global?: boolean;
  /** 是否默认启用 */
  defaultEnabled?: boolean;
}

/**
 * 快捷键触发事件回调
 */
export type ShortcutPressedCallback = (shortcutId: string, accelerator: string) => void;

/**
 * 快捷键注册结果
 */
export interface ShortcutRegistrationResult {
  /** 是否注册成功 */
  success: boolean;
  /** 错误信息，如果注册失败 */
  error?: string;
  /** 快捷键ID */
  shortcutId: string;
  /** 快捷键组合 */
  accelerator: string;
}

/**
 * 快捷键服务接口
 */
export interface IShortcutService {
  /**
   * 注册所有默认快捷键
   * @returns 注册结果数组
   */
  registerAll(): Promise<ShortcutRegistrationResult[]>;

  /**
   * 注册单个快捷键
   * @param shortcut 快捷键配置
   * @returns 注册结果
   */
  registerShortcut(shortcut: ShortcutConfig): Promise<ShortcutRegistrationResult>;

  /**
   * 注销单个快捷键
   * @param shortcutId 快捷键ID
   * @returns 是否注销成功
   */
  unregisterShortcut(shortcutId: string): boolean;

  /**
   * 注销所有快捷键
   */
  unregisterAll(): void;

  /**
   * 检查快捷键是否已注册
   * @param accelerator 快捷键组合
   * @returns 是否已注册
   */
  isRegistered(accelerator: string): boolean;

  /**
   * 获取所有已注册的快捷键
   * @returns 快捷键配置数组
   */
  getRegisteredShortcuts(): ShortcutConfig[];

  /**
   * 设置快捷键触发回调
   * @param callback 回调函数
   */
  onShortcutPressed(callback: ShortcutPressedCallback): void;

  /**
   * 移除快捷键触发回调
   * @param callback 回调函数
   */
  offShortcutPressed(callback: ShortcutPressedCallback): void;
}

/**
 * 默认快捷键配置
 */
export const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
  {
    id: 'toggle-recording',
    accelerator: 'Cmd+Shift+Space',
    description: '开始/停止录音',
    global: true,
    defaultEnabled: true,
  },
];

/**
 * 快捷键相关错误码
 */
export enum ShortcutErrorCode {
  /** 快捷键已被其他应用占用 */
  ALREADY_REGISTERED = 'ALREADY_REGISTERED',
  /** 无效的快捷键组合 */
  INVALID_ACCELERATOR = 'INVALID_ACCELERATOR',
  /** 权限不足 */
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  /** 未知错误 */
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}
