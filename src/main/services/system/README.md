# 系统集成服务模块

## 概述

这个模块提供了 macOS 系统级别的功能集成，包括菜单栏、粘贴板操作、自动粘贴、应用生命周期管理等。

## 模块组成

### 1. TrayService (菜单栏服务)
- 实现 macOS 菜单栏图标
- 支持三种状态切换：空闲（灰色）、录音中（红色）、识别中（蓝色）
- 上下文菜单包含：开始/停止录音、设置、关于、退出等选项
- 自动适配 macOS 明暗主题

### 2. ClipboardService (粘贴板服务)
- 封装系统粘贴板操作
- 支持文本写入、读取、清空
- 检查粘贴板是否有文本内容

### 3. PasteService (自动粘贴服务)
- 通过 AppleScript 模拟 Cmd+V 粘贴操作
- 支持将文本直接粘贴到当前激活的输入框
- 自动处理辅助功能权限问题
- 提供权限检查和引导功能

### 4. LifecycleService (生命周期服务)
- 管理应用窗口的显示/隐藏
- 支持点击关闭按钮后台运行，不退出应用
- 提供开机启动配置功能
- 处理应用退出时的资源清理

## 使用示例

### 切换菜单栏状态
```typescript
import { trayService } from './services/system';
import { AppState } from '../shared/types/system';

// 切换到录音中状态
trayService.updateState(AppState.RECORDING);

// 切换到识别中状态
trayService.updateState(AppState.PROCESSING);

// 切换回空闲状态
trayService.updateState(AppState.IDLE);
```

### 自动粘贴文本
```typescript
import { pasteService } from './services/system';

// 直接粘贴文本到当前输入框
const result = await pasteService.pasteText('要粘贴的内容');
if (!result.success && result.needPermission) {
  // 需要辅助功能权限，引导用户开启
  pasteService.openAccessibilitySettings();
}
```

### 开机启动配置
```typescript
import { lifecycleService } from './services/system';

// 开启开机启动
await lifecycleService.setAutoLaunchConfig({ enabled: true });

// 获取当前开机启动状态
const config = await lifecycleService.getAutoLaunchConfig();
console.log('开机启动是否开启:', config.enabled);
```

### 窗口管理
```typescript
import { lifecycleService } from './services/system';

// 显示主窗口
lifecycleService.showMainWindow();

// 隐藏主窗口
lifecycleService.hideMainWindow();

// 切换窗口显示状态
lifecycleService.toggleMainWindow();

// 退出应用
lifecycleService.quit();
```

## 图标要求

菜单栏图标需要放在 `assets/icons/` 目录下，命名格式如下：
- `idleTemplate.png` - 空闲状态图标
- `recordingTemplate.png` - 录音中状态图标
- `processingTemplate.png` - 识别中状态图标
- `errorTemplate.png` - 错误状态图标

图标规范：
- 尺寸：22x22px (1x)，44x44px (2x)
- 格式：PNG，支持透明背景
- 文件名必须以 `Template` 结尾，macOS 会自动识别为模板图片，适配明暗主题
- 建议使用单色图标，通过透明度区分状态

## 权限说明

### 辅助功能权限
自动粘贴功能需要用户授予辅助功能权限，第一次使用时会弹出提示，用户需要在：
`系统偏好设置 > 安全性与隐私 > 隐私 > 辅助功能`
中添加并勾选本应用。

### 麦克风权限
音频采集需要麦克风权限，由音频采集模块统一处理。

## 打包配置

在 `package.json` 的 build 配置中需要添加：
```json
{
  "build": {
    "mac": {
      "entitlements": {
        "com.apple.security.device.audio-input": true,
        "com.apple.security.temporary-exception.apple-events": true
      }
    }
  }
}
```

## 注意事项

1. 所有服务都使用单例模式，不需要实例化，直接导入使用即可
2. 菜单栏服务仅在 macOS 平台生效，其他平台会自动忽略
3. AppleScript 执行需要用户授权，首次使用会弹出权限提示
4. 开机启动功能仅在 macOS 平台支持
