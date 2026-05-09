# Electron macOS 系统集成方案调研

## 基本信息
- **查询内容**：Electron 在 macOS 下的系统集成方案，包括全局快捷键、麦克风音频采集、系统粘贴板操作、麦克风权限申请和检测、菜单栏图标和状态展示
- **范围**：外部技术调研
- **日期**：2025-05-09

---

## 1. 全局快捷键注册

### 核心 API
Electron 提供 `globalShortcut` 模块用于注册系统级快捷键，即使应用在后台也能响应。

### 实现方案
```javascript
const { app, globalShortcut } = require('electron')

app.whenReady().then(() => {
  // 注册快捷键
  const ret = globalShortcut.register('CommandOrControl+Shift+A', () => {
    console.log('快捷键被触发')
  })

  if (!ret) {
    console.log('快捷键注册失败')
  }

  // 检查快捷键是否注册成功
  console.log(globalShortcut.isRegistered('CommandOrControl+Shift+A'))
})

app.on('will-quit', () => {
  // 注销快捷键
  globalShortcut.unregister('CommandOrControl+Shift+A')
  // 注销所有快捷键
  globalShortcut.unregisterAll()
})
```

### 注意事项
1. **macOS 特有问题**：存在长期 Bug，非 QWERTY 键盘布局下可能无法正常工作（参考 [electron/electron#19740](https://github.com/electron/electron/issues/19740)）
2. **权限要求**：macOS 10.14+ 需要在系统偏好设置 > 安全性与隐私 > 隐私 > 辅助功能中授予应用权限
3. **快捷键冲突**：如果快捷键已被其他应用注册，注册会失败
4. **后台响应**：应用需要阻止默认的窗口关闭行为，保持后台运行：
   ```javascript
   app.on('window-all-closed', (e) => {
     e.preventDefault() // 阻止默认退出行为
   })
   ```

### 参考文档
- [Electron globalShortcut API](https://www.electronjs.org/docs/latest/api/global-shortcut/)
- [Electron Keyboard Shortcuts 教程](https://www.electronjs.org/docs/latest/tutorial/keyboard-shortcuts)

---

## 2. 麦克风音频采集

### 可选方案对比

| 方案 | 优点 | 缺点 | 适用场景 |
|------|------|------|----------|
| **Web API (MediaRecorder)** | 原生支持，无需额外依赖，跨平台 | 系统音频采集在 macOS 上有限制，格式支持有限 | 简单的麦克风录音需求 |
| **desktopCapturer + MediaRecorder** | 可以同时捕获屏幕和系统音频 | macOS 系统音频捕获需要额外权限和配置 | 需要同时录制麦克风和系统音频 |
| **Node.js 原生模块 (node-mac-permissions, speech-recorder)** | 更底层的控制，更好的性能 | 需要编译原生模块，打包复杂度高 | 对音频处理有特殊需求的场景 |
| **第三方库 (electron-audio-loopback)** | 封装好了系统音频采集能力，支持 macOS 12.3+ | 额外依赖，维护情况不确定 | 需要系统音频环回采集的场景 |
| **ScreenCaptureKit (macOS 原生)** | 官方原生 API，性能最好，支持最新 macOS 特性 | 需要桥接，开发复杂度高 | 专业级音频处理应用 |

### Web API 实现示例
```javascript
// 渲染进程中获取麦克风音频流
async function getMicrophoneStream() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 44100,
        channelCount: 1,
        volume: 1.0
      },
      video: false
    })
    return stream
  } catch (err) {
    console.error('获取麦克风权限失败:', err)
    throw err
  }
}

// 使用 MediaRecorder 录制音频
function startRecording(stream) {
  const mediaRecorder = new MediaRecorder(stream, {
    mimeType: 'audio/webm; codecs=opus'
  })
  
  const chunks = []
  mediaRecorder.ondataavailable = (e) => chunks.push(e.data)
  mediaRecorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'audio/webm' })
    // 处理录制完成的音频数据
  }
  
  mediaRecorder.start()
  return mediaRecorder
}
```

### 注意事项
1. **macOS 系统音频捕获限制**：Electron 内置的 desktopCapturer 不支持直接捕获 macOS 系统音频，需要使用第三方解决方案如 [ElectronCaptureKit](https://github.com/LucasMatuszewski/ElectronCaptureKit)
2. **权限问题**：需要先申请麦克风权限才能进行采集
3. **编码格式**：MediaRecorder 支持的格式有限，如需其他格式（如 MP3）需要额外的编码库

### 参考文档
- [Electron desktopCapturer API](https://www.electronjs.org/docs/api/desktop-capturer)
- [MDN MediaRecorder API](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
- [empy-recorder 开源项目](https://github.com/madAsket/empy-recorder) - 使用 Electron + React 实现的 macOS 录音应用

---

## 3. 系统粘贴板操作

### 核心 API
Electron 提供 `clipboard` 模块用于操作系统粘贴板，支持文本、图片、HTML 等多种格式。

### 实现方案
```javascript
const { clipboard } = require('electron')

// 写入文本到粘贴板
clipboard.writeText('要粘贴的内容')

// 读取粘贴板文本
const text = clipboard.readText()

// 写入图片
const image = nativeImage.createFromPath('/path/to/image.png')
clipboard.writeImage(image)

// 读取图片
const image = clipboard.readImage()
```

### 模拟粘贴到当前激活应用
在 macOS 上，Electron 没有直接模拟键盘粘贴事件的 API，可以通过以下两种方式实现：

#### 方式 1：AppleScript 模拟（推荐）
```javascript
const { exec } = require('child_process')

function pasteToActiveApp() {
  // 使用 AppleScript 模拟 Command+V 粘贴
  const script = 'tell application "System Events" to keystroke "v" using command down'
  exec(`osascript -e '${script}'`, (error) => {
    if (error) {
      console.error('模拟粘贴失败:', error)
    }
  })
}
```

#### 方式 2：先写入粘贴板再触发粘贴
```javascript
async function pasteContent(content) {
  // 先写入内容到粘贴板
  clipboard.writeText(content)
  
  // 再触发系统粘贴
  const { exec } = require('child_process')
  exec('osascript -e \'tell application "System Events" to keystroke "v" using command down\'', (err) => {
    if (err) console.error('粘贴失败:', err)
  })
}
```

### 注意事项
1. **权限要求**：macOS 10.14+ 需要在系统偏好设置 > 安全性与隐私 > 隐私 > 辅助功能中授予应用权限才能模拟键盘事件
2. **权限申请**：首次使用时系统会弹出权限申请提示，用户需要手动授予
3. **格式支持**：clipboard 模块支持多种数据格式，包括文本、HTML、RTF、图片等

### 参考文档
- [Electron clipboard API](https://www.electronjs.org/docs/latest/api/clipboard)
- [Stack Overflow: Electron paste value from clipboard](https://stackoverflow.com/questions/55464204/electron-paste-value-from-clipboard)

---

## 4. 麦克风权限申请和检测

### 核心 API
Electron 提供 `systemPreferences` 模块用于申请和检测媒体权限。

### 实现方案
```javascript
const { systemPreferences } = require('electron')

// 检查麦克风权限状态 (macOS 特有)
function checkMicrophonePermission() {
  if (process.platform !== 'darwin') return true
  
  // macOS 10.14+ 才有媒体权限
  const status = systemPreferences.getMediaAccessStatus('microphone')
  return status === 'granted'
}

// 申请麦克风权限
async function requestMicrophonePermission() {
  if (process.platform !== 'darwin') return true
  
  try {
    const granted = await systemPreferences.askForMediaAccess('microphone')
    return granted
  } catch (err) {
    console.error('申请麦克风权限失败:', err)
    return false
  }
}

// 权限状态说明
// 'not-determined' - 用户尚未做出选择
// 'granted' - 用户已授权
// 'denied' - 用户已拒绝
// 'restricted' - 权限被系统限制，用户无法修改
```

### 打包配置
在 `package.json` 中需要添加权限声明：
```json
{
  "build": {
    "mac": {
      "entitlements": {
        "com.apple.security.device.audio-input": true,
        "com.apple.security.device.camera": true
      },
      "entitlementsInherit": {
        "com.apple.security.device.audio-input": true,
        "com.apple.security.device.camera": true
      },
      "extendInfo": {
        "NSMicrophoneUsageDescription": "需要访问麦克风进行音频录制",
        "NSCameraUsageDescription": "需要访问摄像头进行视频录制"
      }
    }
  }
}
```

### 注意事项
1. **权限持久化**：如果用户拒绝了权限，后续再次调用 `askForMediaAccess` 会直接返回 `false`，需要引导用户手动到系统偏好设置中开启
2. **应用签名**：未签名的应用在 macOS 上可能无法正常申请权限，特别是发布到 App Store 的应用必须正确签名
3. **权限变更**：如果用户在系统偏好设置中修改了权限，应用需要重启才能生效

### 参考文档
- [Electron systemPreferences API](https://www.electronjs.org/docs/latest/api/system-preferences)
- [Stack Overflow: Request microphone permission in electron](https://stackoverflow.com/questions/56713994/request-microphone-permission-in-electron)

---

## 5. 菜单栏图标和状态展示

### 核心 API
Electron 提供 `Tray` 模块用于创建系统菜单栏图标。

### 实现方案
```javascript
const { app, Tray, Menu, nativeImage } = require('electron')
const path = require('path')

let tray = null

app.whenReady().then(() => {
  // 创建图标 (建议使用模板图片，支持暗色模式自动切换)
  const iconPath = path.join(__dirname, 'iconTemplate.png')
  const icon = nativeImage.createFromPath(iconPath)
  icon.setTemplateImage(true) // 标记为模板图片，macOS 会自动适配明暗主题
  
  tray = new Tray(icon)
  
  // 设置悬停提示
  tray.setToolTip('我的应用')
  
  // 设置上下文菜单
  const contextMenu = Menu.buildFromTemplate([
    { label: '打开主界面', click: () => { /* 打开主窗口逻辑 */ } },
    { label: '开始录音', click: () => { /* 开始录音逻辑 */ } },
    { label: '停止录音', click: () => { /* 停止录音逻辑 */ } },
    { type: 'separator' },
    { label: '退出', role: 'quit' }
  ])
  
  tray.setContextMenu(contextMenu)
  
  // 点击事件
  tray.on('click', () => {
    // 点击图标时的逻辑
  })
  
  // 右键点击事件
  tray.on('right-click', () => {
    tray.popUpContextMenu()
  })
})

// 更新状态图标
function updateStatusIcon(isRecording) {
  if (isRecording) {
    const recordingIcon = nativeImage.createFromPath(path.join(__dirname, 'recordingIconTemplate.png'))
    recordingIcon.setTemplateImage(true)
    tray.setImage(recordingIcon)
  } else {
    const normalIcon = nativeImage.createFromPath(path.join(__dirname, 'iconTemplate.png'))
    normalIcon.setTemplateImage(true)
    tray.setImage(normalIcon)
  }
}
```

### 最佳实践
1. **图标规范**：
   - 建议使用 PNG 格式，尺寸为 22x22px (1x) 和 44x44px (2x)
   - 文件名以 `Template` 结尾，如 `iconTemplate.png`，macOS 会自动识别为模板图片，适配明暗主题
   - 图标应该使用单色，透明度来区分状态，避免使用彩色图标
2. **状态展示**：
   - 可以通过切换不同的图标来展示不同的应用状态（如录音中、静音、错误等）
   - 可以通过 `setTitle` 方法在图标旁边显示简短的文本状态（如录制时长）：
     ```javascript
     tray.setTitle('00:42') // 在图标旁边显示录制时长
     ```
3. **应用生命周期**：
   - Tray 实例需要保持全局引用，否则会被垃圾回收导致图标消失
   - 应用退出时不需要手动销毁 Tray 实例，系统会自动清理

### 参考文档
- [Electron Tray API](https://www.electronjs.org/docs/latest/api/tray)
- [Electron Tray 教程](https://www.electronjs.org/docs/latest/tutorial/tray)

---

## 通用注意事项

### 权限汇总
在 macOS 上开发系统集成类应用，通常需要以下权限：
1. **辅助功能权限**：用于全局快捷键、模拟键盘事件
2. **麦克风权限**：用于音频采集
3. **屏幕录制权限**：如果需要捕获屏幕或系统音频
4. **完全磁盘访问权限**：部分功能可能需要

### 打包配置建议
使用 `electron-builder` 打包时，建议配置：
```json
{
  "build": {
    "mac": {
      "category": "public.app-category.productivity",
      "hardenedRuntime": true,
      "gatekeeperAssess": false,
      "entitlements": "build/entitlements.mac.plist",
      "entitlementsInherit": "build/entitlements.mac.plist"
    }
  }
}
```

`entitlements.mac.plist` 示例：
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.device.audio-input</key>
  <true/>
  <key>com.apple.security.device.camera</key>
  <true/>
  <key>com.apple.security.cs.allow-jit</key>
  <true/>
  <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
  <true/>
  <key>com.apple.security.cs.disable-library-validation</key>
  <true/>
</dict>
</plist>
```

---

## 相关资源

### 官方文档
- [Electron 官方文档](https://www.electronjs.org/docs/latest/)
- [macOS Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/macos/overview/themes/)

### 开源项目参考
- [empy-recorder](https://github.com/madAsket/empy-recorder) - Electron + React 实现的 macOS 录音应用
- [ElectronCaptureKit](https://github.com/LucasMatuszewski/ElectronCaptureKit) - macOS ScreenCaptureKit 的 Electron 绑定
- [node-mac-permissions](https://github.com/codebytere/node-mac-permissions) - Node.js macOS 权限管理库

### 教程
- [Electron 系统托盘应用开发](https://www.electronjs.org/docs/latest/tutorial/tray)
- [Electron 麦克风权限处理](https://dev.to/tsudhishnair/requesting-camera-and-microphone-permission-in-an-electron-app-3n3b)
