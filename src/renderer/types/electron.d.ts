import { AppConfig, RecordingState } from '../../shared/types';

declare global {
  interface Window {
    electron: {
      ipcRenderer: {
        send: (channel: string, ...args: any[]) => void;
        on: (channel: string, listener: (...args: any[]) => void) => void;
        removeListener: (channel: string, listener: (...args: any[]) => void) => void;
        removeAllListeners: (channel: string) => void;
        invoke: (channel: string, ...args: any[]) => Promise<any>;
      };
    };

    audioCapture: {
      checkPermission: () => Promise<boolean>;
      requestPermission: () => Promise<boolean>;
      openPermissionSettings: () => Promise<void>;
      startCapture: () => Promise<boolean>;
      stopCapture: () => Promise<ArrayBuffer | null>;
      isCapturing: () => Promise<boolean>;
      getState: () => Promise<any>;
      onAudioData: (callback: (data: any) => void) => void;
      onVolumeChange: (callback: (volume: number) => void) => void;
      onError: (callback: (error: any) => void) => void;
      onStateChange: (callback: (newState: any, oldState: any) => void) => void;
      removeAllListeners: () => void;
    };

    electronAPI: {
      recording: {
        start: (audioData: ArrayBuffer) => Promise<void>;
        stop: () => Promise<void>;
        cancel: () => Promise<void>;
        onStateChanged: (callback: (state: RecordingState) => void) => void;
        onResultReceived: (callback: (result: string, isFinal: boolean) => void) => void;
        onError: (callback: (error: { code: string; message: string }) => void) => void;
        removeAllListeners: () => void;
      };

      config: {
        get: () => Promise<AppConfig>;
        set: (config: Partial<AppConfig>) => Promise<void>;
        save: () => Promise<void>;
      };

      system: {
        pasteText: (text: string) => Promise<boolean>;
        openSettings: () => Promise<void>;
        quitApp: () => Promise<void>;
        checkPermission: (permissionType: string) => Promise<string>;
        openPermissionSettings: (permissionType: string) => Promise<void>;
      };
    };
  }
}

export {};
