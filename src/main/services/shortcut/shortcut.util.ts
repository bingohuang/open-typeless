import { ShortcutErrorCode } from '../../../shared/types/shortcut';

/**
 * 快捷键工具函数
 */

/**
 * 获取错误码对应的用户友好提示信息
 * @param errorCode 错误码
 * @returns 错误提示信息
 */
export function getShortcutErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case ShortcutErrorCode.ALREADY_REGISTERED:
      return '该快捷键已被其他应用占用，请选择其他组合';
    case ShortcutErrorCode.INVALID_ACCELERATOR:
      return '无效的快捷键组合，请检查格式是否正确';
    case ShortcutErrorCode.PERMISSION_DENIED:
      return '权限不足，请在系统偏好设置中授予应用辅助功能权限';
    case ShortcutErrorCode.UNKNOWN_ERROR:
    default:
      return '快捷键注册失败，请重试';
  }
}

/**
 * 格式化快捷键显示名称
 * @param accelerator 快捷键组合
 * @returns 格式化后的显示名称
 */
export function formatShortcutDisplay(accelerator: string): string {
  if (process.platform === 'darwin') {
    return accelerator
      .replace(/Cmd/g, '⌘')
      .replace(/Shift/g, '⇧')
      .replace(/Alt/g, '⌥')
      .replace(/Ctrl/g, '⌃')
      .replace(/\+/g, ' ');
  } else {
    return accelerator
      .replace(/Cmd/g, 'Ctrl')
      .replace(/Alt/g, 'Alt')
      .replace(/Shift/g, 'Shift')
      .replace(/\+/g, ' + ');
  }
}

/**
 * 验证快捷键组合是否有效
 * @param accelerator 快捷键组合
 * @returns 是否有效
 */
export function isValidAccelerator(accelerator: string): boolean {
  // 基本格式检查
  if (!accelerator || typeof accelerator !== 'string') {
    return false;
  }

  // 检查是否包含至少一个修饰键和一个普通键
  const parts = accelerator.split('+');
  if (parts.length < 2) {
    return false;
  }

  // 有效的修饰键
  const validModifiers = ['Cmd', 'Command', 'Ctrl', 'Control', 'Alt', 'Option', 'Shift', 'Super'];
  const validKeys = [
    '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
    'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
    'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
    'Space', 'Tab', 'Enter', 'Return', 'Esc', 'Escape', 'Backspace', 'Delete',
    'Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown',
    'Plus', 'Minus', 'Equal', 'Backquote', 'Slash', 'Backslash', 'Semicolon',
    'Quote', 'Comma', 'Period', 'BracketLeft', 'BracketRight',
  ];

  let hasModifier = false;
  let hasNormalKey = false;

  for (const part of parts) {
    const trimmedPart = part.trim();
    if (validModifiers.includes(trimmedPart)) {
      hasModifier = true;
    } else if (validKeys.includes(trimmedPart)) {
      hasNormalKey = true;
    } else {
      // 包含无效的键
      return false;
    }
  }

  return hasModifier && hasNormalKey;
}
