# 音频采集模块

负责麦克风音频采集、格式转换、音量检测、权限管理，输出格式完全符合火山引擎ASR API要求。

## 功能特性

### 1. 权限管理
- 自动检测 macOS 麦克风权限状态
- 支持权限申请流程
- 权限被拒绝时引导用户打开系统设置
- 完全适配 macOS 系统权限机制

### 2. 音频采集
- 使用 Web API MediaRecorder 方案，兼容性好
- 自动进行音频预处理（降噪、回声消除、自动增益）
- 输出格式：16kHz 采样率、单声道、16bit PCM（完全符合火山引擎ASR要求）
- 支持自定义音频块大小，默认 100ms/块，适合实时传输

### 3. 音量检测
- 实时音量检测，支持音量波动回调
- 可配置平滑因子和更新频率
- 输出 0-100 的音量级别，适合UI展示

### 4. 错误处理
- 完善的错误类型定义
- 统一的错误事件回调
- 友好的错误提示信息

## 架构设计

```
┌─────────────────────────────────────────────────────────┐
│                     AudioCaptureService                 │
├───────────────────┬───────────────────┬─────────────────┤
│  权限管理模块     │  音频采集模块     │  音频处理模块   │
├───────────────────┼───────────────────┼─────────────────┤
│ - checkPermission │ - startCapture    │ - 格式转换      │
│ - requestPermission│ - stopCapture    │ - 音量检测      │
│ - openPermissionSettings│           │ - 块切分        │
└───────────────────┴───────────────────┴─────────────────┘
```

## 使用方法

### 主进程中使用

```typescript
import { getAudioCaptureService } from './services/audio';

const audioService = getAudioCaptureService();

// 事件监听
audioService.on('audioData', (chunk) => {
  // 处理音频数据块，发送给ASR服务
  console.log('收到音频数据:', chunk.data.length, 'bytes');
});

audioService.on('volumeChange', (volume) => {
  // 更新UI音量显示
  console.log('当前音量:', volume.level);
});

audioService.on('error', (error) => {
  // 处理错误
  console.error('音频错误:', error.message);
});

audioService.on('stateChange', (newState, oldState) => {
  // 状态变化处理
  console.log('状态变化:', oldState, '->', newState);
});

// 操作方法
async function startRecording() {
  const granted = await audioService.requestPermission();
  if (!granted) {
    console.log('权限不足');
    return;
  }

  const success = await audioService.startCapture();
  if (success) {
    console.log('开始录音');
  }
}

async function stopRecording() {
  const fullBuffer = await audioService.stopCapture();
  if (fullBuffer) {
    console.log('录音结束，总大小:', fullBuffer.length, 'bytes');
  }
}
```

### 渲染进程中使用

```tsx
import { useAudioCapture } from '../hooks/useAudioCapture';

function RecordingComponent() {
  const {
    isCapturing,
    volume,
    error,
    hasPermission,
    startCapture,
    stopCapture,
    requestPermission,
    openPermissionSettings,
  } = useAudioCapture();

  const handleToggleRecording = async () => {
    if (isCapturing) {
      await stopCapture();
    } else {
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) {
          // 引导用户打开系统设置
          await openPermissionSettings();
          return;
        }
      }
      await startCapture();
    }
  };

  return (
    <div>
      <button onClick={handleToggleRecording}>
        {isCapturing ? '停止录音' : '开始录音'}
      </button>
      <div>音量: {volume}%</div>
      {error && <div className="error">错误: {error.message}</div>}
      <div className="volume-indicator" style={{ width: `${volume}%` }} />
    </div>
  );
}
```

### IPC 处理器注册

在主进程入口文件中注册IPC处理器：

```typescript
import { registerAudioIpcHandlers } from './services/audio/audioIpcHandlers';

// 应用初始化时注册
app.whenReady().then(() => {
  registerAudioIpcHandlers();
  // 其他初始化逻辑
});
```

## 配置选项

```typescript
interface AudioCaptureConfig {
  targetSampleRate?: number;        // 目标采样率，默认 16000
  targetChannelCount?: number;      // 目标声道数，默认 1（单声道）
  targetBitsPerSample?: number;     // 目标位深，默认 16
  volumeSmoothingFactor?: number;   // 音量平滑因子 0-1，默认 0.8
  volumeUpdateInterval?: number;    // 音量更新频率（毫秒），默认 100
  chunkSizeMs?: number;             // 音频块大小（毫秒），默认 100
}
```

## 音频格式说明

输出的音频格式完全符合火山引擎ASR API要求：
- 采样率：16kHz
- 声道：单声道
- 位深：16 bit
- 编码：PCM 小端序（s16le）
- 每块大小：100ms = 3200 字节

## 错误类型

| 错误类型                  | 说明                                  |
|---------------------------|---------------------------------------|
| PERMISSION_DENIED         | 用户拒绝了麦克风权限                  |
| PERMISSION_RESTRICTED     | 麦克风权限被系统限制                  |
| NO_MICROPHONE_FOUND       | 未找到可用的麦克风设备                |
| CAPTURE_FAILED            | 音频采集失败                          |
| FORMAT_CONVERSION_FAILED  | 格式转换失败                          |
| ALREADY_CAPTURING         | 已经在采集过程中，重复调用startCapture |
| NOT_CAPTURING             | 没有在采集过程中调用stopCapture       |
| UNKNOWN_ERROR             | 未知错误                              |

## 状态说明

| 状态          | 说明                  |
|---------------|-----------------------|
| IDLE          | 空闲状态              |
| INITIALIZING  | 正在初始化采集设备    |
| CAPTURING     | 正在采集中            |
| STOPPING      | 正在停止采集          |
| ERROR         | 发生错误              |

## 注意事项

1. 主进程中使用时需要在BrowserWindow配置中启用nodeIntegration或者通过preload脚本暴露API
2. macOS 系统需要在打包配置中添加麦克风权限声明
3. 首次使用时系统会弹出权限申请对话框，用户同意后才能正常录音
4. 如果用户拒绝了权限，需要引导用户手动到系统偏好设置中开启
