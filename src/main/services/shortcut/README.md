# 全局快捷键服务

基于 Electron globalShortcut 模块实现的全局快捷键管理服务。

## 功能特性

- ✅ 全局快捷键注册和管理
- ✅ 默认快捷键：Cmd+Shift+Space（开始/停止录音）
- ✅ 快捷键冲突检测
- ✅ 友好的错误提示
- ✅ 应用退出时自动注销所有快捷键
- ✅ macOS 辅助功能权限检查
- ✅ 支持后续扩展自定义快捷键配置

## 目录结构

```
src/main/services/shortcut/
├── shortcut.service.ts    # 快捷键服务核心实现
├── shortcut.util.ts       # 工具函数
├── index.ts               # 导出文件
└── README.md              # 说明文档
```

## 核心接口

### ShortcutService 方法

| 方法名 | 参数 | 返回值 | 说明 |
|--------|------|--------|------|
| `getInstance()` | - | `ShortcutService` | 获取单例实例 |
| `init()` | - | `Promise<void>` | 初始化服务 |
| `registerAll()` | - | `Promise<ShortcutRegistrationResult[]>` | 注册所有默认快捷键 |
| `registerShortcut(shortcut)` | `ShortcutConfig` | `Promise<ShortcutRegistrationResult>` | 注册单个快捷键 |
| `unregisterShortcut(shortcutId)` | `string` | `boolean` | 注销单个快捷键 |
| `unregisterAll()` | - | `void` | 注销所有快捷键 |
| `isRegistered(accelerator)` | `string` | `boolean` | 检查快捷键是否已注册 |
| `getRegisteredShortcuts()` | - | `ShortcutConfig[]` | 获取所有已注册的快捷键 |
| `onShortcutPressed(callback)` | `ShortcutPressedCallback` | `void` | 设置快捷键触发回调 |
| `offShortcutPressed(callback)` | `ShortcutPressedCallback` | `void` | 移除快捷键触发回调 |
| `checkAccessibilityPermission(prompt?)` | `boolean` | `boolean` | 检查 macOS 辅助功能权限 |
| `openAccessibilityPreferences()` | - | `void` | 打开系统偏好设置的辅助功能权限页面 |

### 工具函数

| 函数名 | 参数 | 返回值 | 说明 |
|--------|------|--------|------|
| `getShortcutErrorMessage(errorCode)` | `string` | `string` | 获取错误码对应的用户友好提示信息 |
| `formatShortcutDisplay(accelerator)` | `string` | `string` | 格式化快捷键显示名称 |
| `isValidAccelerator(accelerator)` | `string` | `boolean` | 验证快捷键组合是否有效 |

## 使用示例

```typescript
import { shortcutService, getShortcutErrorMessage } from './services/shortcut';

// 注册所有默认快捷键
const results = await shortcutService.registerAll();
results.forEach(result => {
  if (!result.success && result.error) {
    const errorMsg = getShortcutErrorMessage(result.error);
    console.error(`快捷键 ${result.accelerator} 注册失败: ${errorMsg}`);
  }
});

// 监听快捷键触发
shortcutService.onShortcutPressed((shortcutId, accelerator) => {
  console.log(`快捷键 ${shortcutId} 被触发`);
  if (shortcutId === 'toggle-recording') {
    // 处理录音逻辑
  }
});

// 检查权限
const hasPermission = shortcutService.checkAccessibilityPermission();
if (!hasPermission) {
  // 提示用户授予权限
  shortcutService.openAccessibilityPreferences();
}
```

## 注意事项

### macOS 权限要求
- 全局快捷键需要在系统偏好设置 > 安全性与隐私 > 隐私 > 辅助功能中授予应用权限
- 首次使用时系统会弹出权限申请提示，用户需要手动授予
- 如果用户拒绝了权限，需要引导用户手动到系统偏好设置中开启

### 快捷键冲突
- 如果快捷键已被其他应用注册，注册会失败
- 可以通过 `checkAccessibilityPermission()` 方法检查权限状态
- 可以通过 `openAccessibilityPreferences()` 方法打开系统偏好设置页面

### 应用生命周期
- 应用退出时会自动注销所有快捷键，不需要手动处理
- 应用在后台运行时，快捷键仍然可以响应

## 相关文档

- [Electron globalShortcut API](https://www.electronjs.org/docs/latest/api/global-shortcut/)
- [Electron 键盘快捷键教程](https://www.electronjs.org/docs/latest/tutorial/keyboard-shortcuts)
