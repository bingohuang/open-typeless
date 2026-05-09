# Research: Electron + TypeScript + React 最佳项目脚手架和打包配置

- **Query**: 调研 Electron + TypeScript + React 的最佳项目脚手架和打包配置，包括：1. 推荐的项目结构（主进程、渲染进程代码分离）2. 构建工具选择（Vite / Webpack / electron-builder / electron-forge）3. 开发环境配置（热重载、调试、环境变量）4. 打包配置（dmg 生成、签名、公证、自动更新）5. 现有项目初始化配置的优化建议
- **Scope**: 内部（现有项目分析） + 外部（行业最佳实践）
- **Date**: 2026-05-09

## Findings

### 现有项目文件

| File Path | Description |
|---|---|
| `package.json` | 项目依赖配置，使用 Electron Forge + Vite |
| `forge.config.ts` | Electron Forge 配置，包含 Vite 插件和 Fuses 安全配置 |
| `vite.main.config.ts` | Vite 主进程配置（空） |
| `vite.preload.config.ts` | Vite 预加载脚本配置（空） |
| `vite.renderer.config.ts` | Vite 渲染进程配置（空） |
| `tsconfig.json` | TypeScript 配置 |
| `src/main.ts` | Electron 主进程入口 |
| `src/preload.ts` | 预加载脚本 |
| `src/renderer.ts` | 渲染进程入口 |

### 1. 推荐项目结构

#### 标准分离式结构（主进程/渲染进程分离）
```
src/
├── main/                # 主进程代码
│   ├── index.ts         # 主进程入口
│   ├── ipc/             # IPC 通信处理
│   │   ├── handlers/    # IPC 处理器
│   │   └── channels.ts  # IPC 通道常量
│   ├── services/        # 主进程服务（文件系统、系统API等）
│   ├── store/           # 主进程状态管理
│   └── utils/           # 主进程工具函数
├── preload/             # 预加载脚本
│   └── index.ts         # 预加载入口，暴露安全API给渲染进程
└── renderer/            # 渲染进程代码（React应用）
    ├── index.tsx        # React 入口
    ├── App.tsx          # 根组件
    ├── components/      # React 组件
    ├── hooks/           # React Hooks
    ├── pages/           # 页面组件
    ├── store/           # 渲染进程状态管理（Redux/Zustand等）
    ├── utils/           # 渲染进程工具函数
    └── assets/          # 静态资源（样式、图片等）
```

#### 类型定义结构
```
types/
├── ipc.d.ts             # IPC 通信类型定义
├── electron.d.ts        # Electron API 扩展类型
└── shared.d.ts          # 主进程/渲染进程共享类型
```

### 2. 构建工具选择

#### 2026 年推荐技术栈
| 工具 | 选择理由 |
|---|---|
| **Electron Forge** | 官方推荐的构建工具，内置 Vite 插件，简化配置，支持多平台打包、签名、公证、自动更新全流程 |
| **Vite** | 比 Webpack 快 10-100 倍的构建速度，支持热模块替换（HMR），原生支持 TypeScript 和 React |
| **electron-builder** | 备选方案，配置更灵活，社区资源丰富，但需要更多手动配置 |

#### 现有项目基础
当前项目已使用 **Electron Forge + Vite** 组合，符合最新最佳实践：
- Electron Forge 7.11.1（最新稳定版）
- Vite 5.4.21
- Electron 42.0.1（最新稳定版）
- TypeScript 4.5.4

### 3. 开发环境配置

#### 热重载配置
1. **主进程热重载**：Electron Forge Vite 插件已内置支持，修改主进程代码会自动重启应用
2. **渲染进程热重载**：Vite 原生支持 HMR，修改 React 代码无需刷新页面
3. **预加载脚本热重载**：修改预加载脚本会自动重启渲染进程

#### 调试配置
推荐 VS Code 调试配置（`.vscode/launch.json`）：
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Electron: Main",
      "type": "node",
      "request": "launch",
      "cwd": "${workspaceFolder}",
      "runtimeExecutable": "${workspaceFolder}/node_modules/.bin/electron-forge",
      "runtimeArgs": ["start", "--", "--remote-debugging-port=9223"],
      "outFiles": ["${workspaceFolder}/.vite/build/**/*.js"],
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "name": "Electron: Renderer",
      "type": "chrome",
      "request": "attach",
      "port": 9223,
      "webRoot": "${workspaceFolder}",
      "timeout": 30000
    }
  ]
}
```

#### 环境变量配置
1. **主进程环境变量**：使用 `process.env.*`，可在 Forge 配置中注入
2. **渲染进程环境变量**：通过 Vite 的 `import.meta.env.*` 访问，需以 `VITE_` 前缀开头
3. **多环境配置**：创建 `.env.development`、`.env.production`、`.env.test` 文件

### 4. 打包配置

#### dmg 生成配置
在 `forge.config.ts` 中添加 DMG  maker：
```typescript
import { MakerDMG } from '@electron-forge/maker-dmg';

makers: [
  // ... 其他 maker
  new MakerDMG({
    background: 'assets/dmg-background.png',
    icon: 'assets/app-icon.icns',
    iconSize: 80,
    contents: [
      { x: 192, y: 344, type: 'file', path: `${appOut}/${appName}.app` },
      { x: 448, y: 344, type: 'link', path: '/Applications' }
    ],
    window: { width: 640, height: 480 }
  })
]
```

#### 代码签名与公证（macOS）
```typescript
packagerConfig: {
  asar: true,
  osxSign: {
    identity: 'Developer ID Application: Your Name (Team ID)',
    hardenedRuntime: true,
    entitlements: 'entitlements.plist',
    entitlementsInherit: 'entitlements.plist'
  },
  osxNotarize: {
    tool: 'notarytool',
    appleId: process.env.APPLE_ID,
    appleIdPassword: process.env.APPLE_ID_PASSWORD,
    teamId: process.env.APPLE_TEAM_ID
  }
}
```

#### 自动更新配置
1. 安装 `@electron-forge/plugin-auto-update`
2. 在 Forge 配置中添加：
```typescript
import { AutoUpdatePlugin } from '@electron-forge/plugin-auto-update';

plugins: [
  // ... 其他插件
  new AutoUpdatePlugin({
    updateServer: {
      url: 'https://update.yourdomain.com/'
    }
  })
]
```

### 5. 现有项目优化建议

#### 依赖升级
- **TypeScript**：从 4.5.4 升级到 5.x 版本，获得更好的类型检查和性能
- **React**：添加 React 相关依赖（react、react-dom、@types/react、@types/react-dom）

#### 配置完善
1. **Vite 配置**：
   - 主进程配置：添加外部依赖排除、路径别名
   - 渲染进程配置：添加 React 插件、路径别名、资源处理
   - 预加载配置：添加外部依赖排除

2. **TypeScript 配置**：
   - 添加 JSX 支持：`"jsx": "react-jsx"`
   - 分离主进程/渲染进程/预加载脚本的 tsconfig 配置
   - 添加路径别名配置

3. **项目结构重构**：
   - 将现有 `src/main.ts` 移动到 `src/main/index.ts`
   - 将现有 `src/preload.ts` 移动到 `src/preload/index.ts`
   - 将现有 `src/renderer.ts` 重构为 React 应用入口 `src/renderer/index.tsx`

#### 开发体验优化
- 添加 ESLint React 插件和规则
- 添加 Prettier 配置
- 添加 Husky + lint-staged 代码提交检查
- 配置路径别名 `@main/`、`@renderer/`、`@preload/`、`@shared/`

#### 安全配置增强
- 现有 Fuses 配置已经很完善，建议保持
- 严格限制 IPC 通信，避免暴露危险 API
- 启用内容安全策略（CSP）

### External References

- [Electron Forge 官方文档](https://www.electronforge.io/) — 最新构建工具指南
- [Vite 官方文档](https://vitejs.dev/) — Vite 配置参考
- [Electron 安全指南](https://www.electronjs.org/docs/latest/tutorial/security) — 安全最佳实践
- [Electron 签名与公证指南](https://www.electronjs.org/docs/latest/tutorial/notarization) — macOS 签名公证流程

### Related Specs

- 暂无相关 spec 文件

## Caveats / Not Found

1. 现有项目尚未添加 React 相关依赖，需要手动安装
2. 现有 Vite 配置文件是空的，需要根据项目需求补充配置
3. 打包配置仅支持基础的 ZIP、Squirrel、DEB、RPM，需要添加 DMG maker 支持 macOS dmg 生成
4. 尚未配置代码签名和公证，发布到 macOS App Store 或公开分发前需要配置
5. 尚未配置自动更新功能，需要根据发布渠道选择合适的更新方案