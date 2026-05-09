import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { shortcutService } from './services/shortcut';
import { registerAudioIpcHandlers } from './services/audio/audioIpcHandlers';
import { trayService, lifecycleService } from './services/system';
import { recordingWorkflow } from './workflows/recording-workflow';
import { AppConfig } from '../../shared/types';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();

  // 初始化生命周期服务
  lifecycleService.initialize(mainWindow);

  // 初始化录音工作流（使用默认配置，后续可从配置服务读取）
  const defaultConfig: AppConfig = {
    volcengineAppKey: '',
    volcengineAccessKey: '',
    shortcut: 'Command+Shift+Space',
    autoPaste: true,
  };
  recordingWorkflow.initialize(mainWindow, defaultConfig);
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', async () => {
  createWindow();

  // 注册音频IPC处理器
  registerAudioIpcHandlers();

  // 初始化菜单栏服务
  trayService.initialize();

  // 注册全局快捷键
  try {
    const results = await shortcutService.registerAll();
    results.forEach(result => {
      if (result.success) {
        console.log(`快捷键注册成功: ${result.shortcutId} (${result.accelerator})`);
      } else {
        console.error(`快捷键注册失败: ${result.shortcutId} (${result.accelerator}) - ${result.error}`);
      }
    });

    // 监听快捷键触发事件
    shortcutService.onShortcutPressed((shortcutId, accelerator) => {
      console.log(`快捷键被触发: ${shortcutId} (${accelerator})`);
      // 触发录音流程
      recordingWorkflow.toggleRecording();
    });
  } catch (error) {
    console.error('初始化快捷键服务失败:', error);
  }
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
