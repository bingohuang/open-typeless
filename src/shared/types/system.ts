/**
 * 系统集成相关类型定义
 */

/**
 * 应用状态枚举
 */
export enum AppState {
  /** 空闲状态 */
  IDLE = 'idle',
  /** 录音中 */
  RECORDING = 'recording',
  /** 识别中 */
  PROCESSING = 'processing',
  /** 错误状态 */
  ERROR = 'error',
}

/**
 * 菜单栏菜单项ID
 */
export enum MenuItemId {
  /** 开始/停止录音 */
  TOGGLE_RECORDING = 'toggle-recording',
  /** 打开设置 */
  OPEN_SETTINGS = 'open-settings',
  /** 打开关于页面 */
  OPEN_ABOUT = 'open-about',
  /** 退出应用 */
  QUIT = 'quit',
}

/**
 * 粘贴板操作结果
 */
export interface ClipboardResult {
  /** 是否成功 */
  success: boolean;
  /** 错误信息，如果失败 */
  error?: string;
}

/**
 * 自动粘贴操作结果
 */
export interface PasteResult {
  /** 是否成功 */
  success: boolean;
  /** 错误信息，如果失败 */
  error?: string;
  /** 是否需要权限引导 */
  needPermission?: boolean;
}

/**
 * 开机启动配置
 */
export interface AutoLaunchConfig {
  /** 是否启用开机启动 */
  enabled: boolean;
  /** 是否隐藏启动 */
  hidden?: boolean;
}

/**
 * 系统权限类型
 */
export enum SystemPermissionType {
  /** 麦克风权限 */
  MICROPHONE = 'microphone',
  /** 辅助功能权限（用于模拟按键） */
  ACCESSIBILITY = 'accessibility',
  /** 屏幕录制权限 */
  SCREEN_RECORDING = 'screen-recording',
}

/**
 * 权限状态
 */
export enum PermissionStatus {
  /** 未确定 */
  NOT_DETERMINED = 'not-determined',
  /** 已授权 */
  GRANTED = 'granted',
  /** 已拒绝 */
  DENIED = 'denied',
  /** 受限 */
  RESTRICTED = 'restricted',
}

/**
 * 系统信息
 */
export interface SystemInfo {
  /** 操作系统 */
  platform: string;
  /** 系统版本 */
  osVersion: string;
  /** 应用版本 */
  appVersion: string;
  /** 架构 */
  arch: string;
}
