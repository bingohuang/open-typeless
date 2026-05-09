# Research: 火山引擎 ASR BigModel API 集成

- **Query**: 调研火山引擎 ASR BigModel API 的集成方式，包括鉴权、音频格式、实时协议、Node.js SDK、费用及调用限制
- **Scope**: 外部
- **Date**: 2026-05-09

## Findings

### 1. API 鉴权方式

火山引擎 ASR BigModel API 支持两种鉴权方式，推荐使用 Bearer Token 方式：

#### Bearer Token 鉴权（推荐）
- 需在请求头中携带以下参数：
  - `X-Api-App-Key`: 应用ID，从火山引擎控制台获取
  - `X-Api-Access-Key`: 访问令牌，通过控制台生成
  - `X-Api-Resource-Id`: 资源ID，固定值为 `volc.bigasr.auc` 或根据版本选择如 `volc.seedasr.sauc.duration`
  - `X-Api-Request-Id`: 每次请求唯一的UUID
  - `X-Api-Sequence`: 序列号，流式请求时递增，非流式可设为 `-1`

#### HMAC256 鉴权
- 用于更高安全要求场景，需对请求内容进行签名计算
- 需在请求头中携带签名信息和时间戳

### 2. 音频格式要求

#### 支持的格式
| 格式 | 编码 | 采样率 | 说明 |
|------|------|--------|------|
| PCM | raw/s16le | 8kHz/16kHz/44.1kHz/48kHz | 推荐16kHz单声道，16bit位深 |
| MP3 | mpeg | 支持常见采样率 | 适合文件上传场景 |
| WAV | pcm_s16le | 支持常见采样率 | 带文件头的WAV格式 |
| AMR-NB | amr_nb | 8kHz | 窄带语音场景 |
| AMR-WB | amr_wb | 16kHz | 宽带语音场景 |
| OGG | opus/vorbis | 支持常见采样率 | 高压缩率场景 |

#### 音频参数建议
- 采样率：16kHz（语音识别最优）
- 声道：单声道（声道分离可配置）
- 位深：16bit
- 分片大小：流式传输建议每次发送100-200ms音频数据
- 最大时长：单文件最大支持5小时，流式单连接最长支持24小时

### 3. 实时语音流识别协议

#### WebSocket 协议（推荐用于实时场景）
- **URL**: `wss://openspeech.bytedance.com/api/v3/auc/bigmodel/stream`
- **通信流程**:
  1. 建立连接时携带所有鉴权请求头
  2. 发送初始化配置包（包含识别参数、音频格式等）
  3. 按时间分片发送二进制音频数据
  4. 服务端实时返回中间识别结果
  5. 发送结束包，等待最终识别结果
  6. 关闭连接

- **消息格式**:
  - 文本消息：JSON格式，用于控制指令和结果返回
  - 二进制消息：音频数据，支持gzip压缩

- **关键特性**:
  - 低延迟：端到端延迟<300ms
  - 中间结果返回：支持实时显示识别过程
  - 自动断句：支持分句和标点自动添加
  - 说话人分离：支持最多10个说话人识别
  - 热词定制：支持自定义热词提高识别准确率

#### HTTP 协议（用于非实时文件识别）
- **URL**: `https://openspeech.bytedance.com/api/v3/auc/bigmodel/submit`
- **支持方式**:
  - 异步提交：提交任务后轮询结果
  - 同步等待：适合短音频（<1分钟）
  - 回调通知：任务完成后回调指定URL

- **请求参数**:
  ```json
  {
    "user": {
      "uid": "用户唯一标识"
    },
    "audio": {
      "url": "音频文件URL",
      "format": "mp3",
      "codec": "raw"
    },
    "request": {
      "model_name": "bigmodel",
      "model_version": "400",
      "enable_itn": true,
      "enable_punc": true,
      "enable_ddc": true,
      "show_utterances": true,
      "enable_channel_split": true,
      "enable_speaker_info": true
    }
  }
  ```

### 4. Node.js SDK 与示例代码

#### 官方 SDK
火山引擎提供官方 Node.js SDK，可通过以下方式安装：
```bash
npm install @volcengine/volc-sdk-nodejs
# 或
yarn add @volcengine/volc-sdk-nodejs
```

#### WebSocket 实时识别示例
```javascript
const WebSocket = require('ws');
const uuid = require('uuid');
const fs = require('fs');

const config = {
  appKey: 'YOUR_APP_KEY',
  accessKey: 'YOUR_ACCESS_KEY',
  wsUrl: 'wss://openspeech.bytedance.com/api/v3/auc/bigmodel/stream'
};

async function streamASR(audioPath) {
  const requestId = uuid.v4();
  const ws = new WebSocket(config.wsUrl, {
    headers: {
      'X-Api-App-Key': config.appKey,
      'X-Api-Access-Key': config.accessKey,
      'X-Api-Resource-Id': 'volc.bigasr.auc',
      'X-Api-Request-Id': requestId,
      'X-Api-Sequence': '-1'
    }
  });

  ws.on('open', () => {
    // 发送初始化配置
    const initMsg = JSON.stringify({
      type: 'init',
      data: {
        format: 'pcm',
        codec: 'raw',
        sample_rate: 16000,
        channel: 1,
        enable_punc: true,
        enable_itn: true
      }
    });
    ws.send(initMsg);

    // 流式发送音频数据
    const audioStream = fs.createReadStream(audioPath, { highWaterMark: 3200 }); // 100ms @16kHz
    audioStream.on('data', (chunk) => {
      ws.send(chunk);
    });

    audioStream.on('end', () => {
      ws.send(JSON.stringify({ type: 'end' }));
    });
  });

  ws.on('message', (data) => {
    const result = JSON.parse(data.toString());
    if (result.type === 'result') {
      console.log('识别结果:', result.data.text);
      console.log('是否为最终结果:', result.data.is_final);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket错误:', error);
  });

  ws.on('close', () => {
    console.log('连接关闭');
  });
}
```

#### HTTP 异步识别示例
```javascript
const axios = require('axios');
const uuid = require('uuid');

const config = {
  appKey: 'YOUR_APP_KEY',
  accessKey: 'YOUR_ACCESS_KEY',
  apiUrl: 'https://openspeech.bytedance.com/api/v3/auc/bigmodel'
};

async function submitASRTask(audioUrl) {
  const requestId = uuid.v4();
  
  try {
    const response = await axios.post(`${config.apiUrl}/submit`, {
      user: { uid: 'test_user' },
      audio: {
        url: audioUrl,
        format: 'mp3',
        codec: 'raw'
      },
      request: {
        model_name: 'bigmodel',
        model_version: '400',
        enable_punc: true,
        enable_itn: true,
        show_utterances: true
      }
    }, {
      headers: {
        'X-Api-App-Key': config.appKey,
        'X-Api-Access-Key': config.accessKey,
        'X-Api-Resource-Id': 'volc.bigasr.auc',
        'X-Api-Request-Id': requestId
      }
    });

    const taskId = response.data.task_id;
    console.log('任务提交成功，TaskID:', taskId);
    
    // 轮询结果
    await pollResult(taskId);
  } catch (error) {
    console.error('提交任务失败:', error.response?.data || error.message);
  }
}

async function pollResult(taskId) {
  while (true) {
    try {
      const response = await axios.get(`${config.apiUrl}/query`, {
        params: { task_id: taskId },
        headers: {
          'X-Api-App-Key': config.appKey,
          'X-Api-Access-Key': config.accessKey,
          'X-Api-Resource-Id': 'volc.bigasr.auc'
        }
      });

      if (response.data.status === 'success') {
        console.log('识别完成:', response.data.result);
        break;
      } else if (response.data.status === 'failed') {
        console.error('识别失败:', response.data.error);
        break;
      }
      
      // 等待1秒后重试
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error('查询结果失败:', error.message);
    }
  }
}
```

### 5. 费用与调用限制

#### 计费模式
| 模式 | 价格 | 说明 |
|------|------|------|
| 按小时计费 | ~1.5元/小时 | 按实际音频时长计费，不足1分钟按1分钟计算 |
| 并发包年包月 | 1500元/并发/月 | 按并发路数计费，不限制调用时长，适合稳定业务场景 |
| 资源包 | 按需购买 | 预付费资源包，享受折扣优惠 |

#### 免费额度
- 新用户开通后可获得一定时长的免费调用额度
- 具体额度以火山引擎控制台为准

#### 调用限制
| 限制项 | 值 | 说明 |
|--------|-----|------|
| 默认QPS | 10 | 可申请提升 |
| 单音频最大时长 | 5小时 | 文件识别模式 |
| 流式连接最大时长 | 24小时 | WebSocket模式 |
| 单请求最大音频大小 | 500MB | HTTP上传模式 |
| 并发路数 | 按需购买 | 并发模式下按购买的并发数限制 |

### 外部参考资料

1. [官方文档 - 大模型流式语音识别API](https://www.volcengine.com/docs/6561/1354869)
2. [官方文档 - 鉴权方法](https://www.volcengine.com/docs/6561/1105162)
3. [官方文档 - 计费说明](https://www.volcengine.com/docs/6561/1359370)
4. [SDK 下载中心](https://api.volcengine.com/api-sdk)

## Caveats

1. 资源ID需要根据使用的具体服务版本正确配置，不同版本的资源ID不同
2. 实时流式识别建议使用16kHz 16bit单声道PCM格式，可获得最佳识别效果和最低延迟
3. WebSocket连接需要处理重连逻辑，网络断开后需重新建立连接并续传
4. 计费以实际音频时长为准，静音部分也会计费
5. 并发版购买后不支持降级，需根据业务量合理评估所需并发数
