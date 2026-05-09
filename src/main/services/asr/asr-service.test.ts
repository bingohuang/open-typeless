import { ASRService } from './asr-service';
import { ASRAuthType, ASRConfig } from '../../../shared/types/asr';
import { ASRServiceError } from './asr-error';

// Mock WebSocket
jest.mock('ws');
jest.mock('uuid', () => ({
  v4: () => 'test-request-id',
}));

describe('ASRService', () => {
  let asrService: ASRService;
  const validConfig: ASRConfig = {
    authType: ASRAuthType.BEARER_TOKEN,
    appKey: 'test-app-key',
    accessKey: 'test-access-key',
  };

  beforeEach(() => {
    asrService = new ASRService();
    jest.clearAllMocks();
  });

  describe('init', () => {
    it('should initialize successfully with valid config', async () => {
      await expect(asrService.init(validConfig)).resolves.not.toThrow();
      expect(asrService.getConfig()).toMatchObject(validConfig);
    });

    it('should throw error for invalid config', async () => {
      await expect(
        asrService.init({
          ...validConfig,
          appKey: '',
        })
      ).rejects.toThrow(ASRServiceError);
    });

    it('should throw error if called while recording', async () => {
      await asrService.init(validConfig);
      // Mock successful connection
      jest.spyOn(asrService as any, 'createWebSocketClient').mockResolvedValue({
        connect: jest.fn().mockResolvedValue(true),
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();
      expect(asrService.isRecording()).toBe(true);

      await expect(asrService.init(validConfig)).rejects.toThrow(
        'Cannot initialize service while recording'
      );
    });
  });

  describe('startRecording', () => {
    it('should throw error if not initialized', async () => {
      await expect(asrService.startRecording()).rejects.toThrow(
        'Service not initialized. Call init() first.'
      );
    });

    it('should throw error if already recording', async () => {
      await asrService.init(validConfig);
      // Mock successful connection
      jest.spyOn(asrService as any, 'createWebSocketClient').mockResolvedValue({
        connect: jest.fn().mockResolvedValue(true),
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();
      await expect(asrService.startRecording()).rejects.toThrow(
        'Already recording. Stop current session first.'
      );
    });

    it('should establish WebSocket connection and send init message', async () => {
      await asrService.init(validConfig);

      const mockSend = jest.fn();
      const mockConnect = jest.fn().mockResolvedValue(true);

      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: mockConnect,
        send: mockSend,
        onOpen: undefined as any,
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      const onConnectMock = jest.fn();
      await asrService.startRecording({ onConnect: onConnectMock });

      expect(mockConnect).toHaveBeenCalled();

      // Simulate connection open
      const wsClient = (asrService as any).wsClient;
      wsClient.onOpen();

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'init',
          data: expect.objectContaining({
            format: 'pcm',
            codec: 'raw',
            sample_rate: 16000,
            channel: 1,
          }),
        })
      );
      expect(onConnectMock).toHaveBeenCalled();
    });
  });

  describe('sendAudioData', () => {
    it('should throw error if not recording', () => {
      expect(() => asrService.sendAudioData(Buffer.from([]))).toThrow(
        'Not recording. Call startRecording() first.'
      );
    });

    it('should throw error for empty audio data', async () => {
      await asrService.init(validConfig);
      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: jest.fn().mockResolvedValue(true),
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();

      expect(() => asrService.sendAudioData(Buffer.from([]))).toThrow('Empty audio data');
    });

    it('should send audio data when connected', async () => {
      await asrService.init(validConfig);

      const mockSendBinary = jest.fn();
      const mockConnect = jest.fn().mockResolvedValue(true);

      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: mockConnect,
        send: jest.fn(),
        sendBinary: mockSendBinary,
        isConnected: () => true,
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();

      const audioData = Buffer.from([0x00, 0x01, 0x02, 0x03]);
      asrService.sendAudioData(audioData);

      expect(mockSendBinary).toHaveBeenCalledWith(audioData);
    });

    it('should queue audio data when connecting', async () => {
      await asrService.init(validConfig);

      const mockSendBinary = jest.fn();
      let connectResolve: () => void;
      const mockConnect = jest.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            connectResolve = resolve;
          })
      );

      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: mockConnect,
        send: jest.fn(),
        sendBinary: mockSendBinary,
        isConnected: () => false,
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      const startPromise = asrService.startRecording();
      const audioData = Buffer.from([0x00, 0x01, 0x02, 0x03]);

      // Send data while connecting
      asrService.sendAudioData(audioData);
      expect(mockSendBinary).not.toHaveBeenCalled();

      // Simulate connection complete
      connectResolve!();
      await startPromise;

      // Simulate onOpen event
      const wsClient = (asrService as any).wsClient;
      wsClient.onOpen();

      // Should send queued data
      expect(mockSendBinary).toHaveBeenCalledWith(audioData);
    });
  });

  describe('stopRecording', () => {
    it('should throw error if not recording', async () => {
      await expect(asrService.stopRecording()).rejects.toThrow('Not recording.');
    });

    it('should send end message and wait for final result', async () => {
      await asrService.init(validConfig);

      const mockSend = jest.fn();
      const mockClose = jest.fn();

      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: jest.fn().mockResolvedValue(true),
        send: mockSend,
        sendBinary: jest.fn(),
        isConnected: () => true,
        close: mockClose,
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();

      // Simulate receiving final result after stop
      const stopPromise = asrService.stopRecording();

      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ type: 'end' }));

      // Simulate final result
      const wsClient = (asrService as any).wsClient;
      wsClient.onMessage({
        type: 'result',
        data: {
          text: 'Hello world',
          is_final: true,
        },
      });

      await stopPromise;
      expect(asrService.isRecording()).toBe(false);
      expect(mockClose).toHaveBeenCalled();
    });
  });

  describe('cancelRecording', () => {
    it('should clean up resources immediately', async () => {
      await asrService.init(validConfig);

      const mockClose = jest.fn();
      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: jest.fn().mockResolvedValue(true),
        send: jest.fn(),
        close: mockClose,
        onOpen: jest.fn(),
        onMessage: jest.fn(),
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording();
      expect(asrService.isRecording()).toBe(true);

      asrService.cancelRecording();
      expect(asrService.isRecording()).toBe(false);
      expect(mockClose).toHaveBeenCalled();
    });
  });

  describe('event handling', () => {
    it('should call onResult with parsed result', async () => {
      await asrService.init(validConfig);

      const mockOnResult = jest.fn();
      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: jest.fn().mockResolvedValue(true),
        send: jest.fn(),
        close: jest.fn(),
        onOpen: undefined as any,
        onMessage: undefined as any,
        onError: jest.fn(),
        onClose: jest.fn(),
      });

      await asrService.startRecording({ onResult: mockOnResult });

      // Simulate result message
      const wsClient = (asrService as any).wsClient;
      wsClient.onOpen();
      wsClient.onMessage({
        type: 'result',
        data: {
          text: 'Hello',
          is_final: false,
          confidence: 0.95,
        },
      });

      expect(mockOnResult).toHaveBeenCalledWith(
        expect.objectContaining({
          text: 'Hello',
          isFinal: false,
          confidence: 0.95,
        })
      );
    });

    it('should call onError when receiving error message', async () => {
      await asrService.init(validConfig);

      const mockOnError = jest.fn();
      jest.spyOn(asrService as any, 'createWebSocketClient').mockReturnValue({
        connect: jest.fn().mockResolvedValue(true),
        send: jest.fn(),
        close: jest.fn(),
        onOpen: undefined as any,
        onMessage: undefined as any,
        onError: undefined as any,
        onClose: jest.fn(),
      });

      await asrService.startRecording({ onError: mockOnError });

      // Simulate error message
      const wsClient = (asrService as any).wsClient;
      wsClient.onOpen();
      wsClient.onMessage({
        type: 'error',
        error: {
          code: '401',
          message: 'Authentication failed',
        },
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'api_error',
          code: '401',
          message: 'Authentication failed',
        })
      );
    });
  });
});
