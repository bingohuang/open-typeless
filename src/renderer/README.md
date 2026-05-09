# Open Typeless 渲染层 UI 组件

## 项目结构

```
src/renderer/
├── components/          # 公共组件
│   ├── FloatingWindow.tsx     # 录音状态浮窗
│   ├── PermissionGuide.tsx    # 权限引导组件
│   ├── Toast.tsx              # 提示消息组件
│   └── VolumeWave.tsx         # 音量波动动画组件
├── pages/               # 页面组件
│   ├── MainPage.tsx          # 主页面
│   └── SettingsPage.tsx      # 设置页面
├── hooks/               # 自定义 Hooks
│   └── useAudioCapture.ts    # 音频采集 Hook
├── styles/              # 样式文件
│   └── global.css             # 全局样式
├── types/               # 类型定义
│   └── electron.d.ts          # Electron API 类型扩展
├── App.tsx              # 应用根组件
└── index.tsx            # 应用入口
```

## 组件说明

### 1. FloatingWindow 录音浮窗
**功能**：全局浮动窗口，显示录音状态和识别结果
- 支持三种状态：空闲、录音中、识别中
- 实时显示音量波动动画和录音时长
- 区分显示临时识别结果和最终识别结果
- 提供取消、停止、重试操作按钮
- 支持拖拽移动位置
- 自动适配 macOS 明暗主题

### 2. SettingsPage 设置页面
**功能**：应用配置管理
- 火山引擎 API 配置（App Key、Access Key）
- 快捷键显示（后续版本支持自定义）
- 自动粘贴开关
- 关于页面（版本信息、相关链接）

### 3. Toast 提示组件
**功能**：全局消息提示
- 支持四种类型：成功、错误、警告、信息
- 自动消失，支持自定义时长
- 支持通过 `toastManager` 全局调用

### 4. PermissionGuide 权限引导组件
**功能**：引导用户授予必要的系统权限
- 麦克风权限引导
- 辅助功能权限引导
- 提供跳转到系统设置的按钮

### 5. VolumeWave 音量波动组件
**功能**：显示实时音量波动动画
- 动态高度随音量变化
- 多个柱状条不同步动画，效果更自然

## 核心特性

### 设计风格
- 遵循 macOS 设计规范
- 磨砂玻璃效果（backdrop-filter）
- 自动适配明暗主题
- 流畅的动画过渡效果

### 交互设计
- 录音浮窗支持拖拽
- 按钮悬停效果
- 操作反馈及时
- 权限引导友好

### 技术特点
- 使用 React + TypeScript 开发
- 模块化组件设计
- 类型安全
- 样式使用 CSS-in-JS，无额外依赖
- 响应式设计

## API 依赖

UI 层依赖 Electron 主进程暴露的 API：

1. **音频采集 API** (`window.audioCapture`)
   - 权限检查和申请
   - 录音控制
   - 音量变化事件

2. **录音 API** (`window.electronAPI.recording`)
   - 录音状态变化事件
   - 识别结果回调
   - 错误处理

3. **配置 API** (`window.electronAPI.config`)
   - 读取和保存用户配置

4. **系统 API** (`window.electronAPI.system`)
   - 权限检查
   - 打开系统设置
   - 粘贴文本

## 开发说明

### 添加新组件
1. 在 `components/` 目录下创建新的组件文件
2. 遵循现有组件的代码风格
3. 导出组件供页面使用

### 样式规范
- 使用 CSS 变量定义颜色，支持明暗主题
- 动画使用 `transition` 和 `@keyframes`
- 避免硬编码颜色值，使用主题变量

### 主题变量
```css
:root {
  --bg-primary: rgba(255, 255, 255, 0.95);
  --bg-secondary: rgba(245, 245, 247, 0.95);
  --text-primary: #1d1d1f;
  --text-secondary: #6e6e73;
  --accent-blue: #007aff;
  --accent-green: #34c759;
  --accent-red: #ff3b30;
  --border-color: rgba(0, 0, 0, 0.1);
  --shadow-color: rgba(0, 0, 0, 0.15);
}
```

## 注意事项

1. 所有 Electron API 调用都需要做可选链检查，避免运行时错误
2. 组件需要正确清理事件监听，避免内存泄漏
3. 动画效果要流畅，避免卡顿
4. 遵循 macOS 人机界面设计规范
