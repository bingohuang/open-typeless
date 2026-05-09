import {
  IASRService,
  ASRConfig,
  ASREventCallbacks,
  ASRResult,
  VolcengineASRInitPayload,
  VolcengineASRMessage,
  VolcengineASRMessageType,
  VolcengineASRResultData,
} from '../../../shared/types/asr';
import { ASRServiceError } from './asr-error';
import { validateASRConfig, DEFAULT_ASR_CONFIG } from './asr-config-validator';
import { ASRWebSocketClient } from './websocket-client';

/**
 * Volcengine ASR service implementation
 */
export class ASRService implements IASRService {
  private config: ASRConfig | null = null;
  private wsClient: ASRWebSocketClient | null = null;
  private isRecordingSession = false;
  private callbacks: ASREventCallbacks | null = null;
  private pendingAudioData: Array<Buffer | ArrayBuffer | Uint8Array> = [];
  private finalResultReceived = false;

  /**
   * Initialize the ASR service with configuration
   */
  public async init(config: ASRConfig): Promise<void> {
    if (this.isRecording()) {
      throw ASRServiceError.operationError('Cannot initialize service while recording');
    }

    // Validate and merge configuration
    this.config = validateASRConfig(config);
  }

  /**
   * Start a new recording session
   */
  public async startRecording(callbacks?: ASREventCallbacks): Promise<void> {
    if (!this.config) {
      throw ASRServiceError.operationError('Service not initialized. Call init() first.');
    }

    if (this.isRecording()) {
      throw ASRServiceError.operationError('Already recording. Stop current session first.');
    }

    this.callbacks = callbacks || {};
    this.isRecordingSession = true;
    this.finalResultReceived = false;
    this.pendingAudioData = [];

    try {
      // Create WebSocket client
      this.wsClient = new ASRWebSocketClient(this.config);

      // Set up event handlers
      this.wsClient.onOpen = this.handleConnectionOpen.bind(this);
      this.wsClient.onMessage = this.handleMessage.bind(this);
      this.wsClient.onError = this.handleError.bind(this);
      this.wsClient.onClose = this.handleConnectionClose.bind(this);

      // Connect to the service
      await this.wsClient.connect();
    } catch (error) {
      this.cleanup();
      throw error;
    }
  }

  /**
   * Send audio data to the ASR service
   */
  public sendAudioData(audioData: Buffer | ArrayBuffer | Uint8Array): void {
    if (!this.isRecording() || !this.wsClient) {
      throw ASRServiceError.operationError('Not recording. Call startRecording() first.');
    }

    if (!audioData || (audioData as ArrayBuffer).byteLength === 0) {
      throw ASRServiceError.audioError('Empty audio data');
    }

    if (this.wsClient.isConnected()) {
      // Send immediately if connected
      this.wsClient.sendBinary(audioData);
    } else {
      // Queue for later sending if still connecting
      this.pendingAudioData.push(audioData);
    }
  }

  /**
   * Stop the current recording session and wait for final results
   */
  public async stopRecording(): Promise<void> {
    if (!this.isRecording() || !this.wsClient) {
      throw ASRServiceError.operationError('Not recording.');
    }

    try {
      // Send end of stream message
      if (this.wsClient.isConnected()) {
        this.wsClient.send({
          type: VolcengineASRMessageType.END,
        });
      }

      // Wait for final result or timeout
      const timeout = 10000; // 10 seconds timeout
      const startTime = Date.now();

      while (!this.finalResultReceived && Date.now() - startTime < timeout) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (!this.finalResultReceived) {
        throw ASRServiceError.networkError('Timeout waiting for final recognition result');
      }
    } finally {
      this.cleanup();
    }
  }

  /**
   * Cancel the current recording session immediately without waiting for results
   */
  public cancelRecording(): void {
    if (!this.isRecording()) {
      return;
    }

    this.cleanup();
  }

  /**
   * Check if the service is currently recording
   */
  public isRecording(): boolean {
    return this.isRecordingSession;
  }

  /**
   * Get the current service configuration
   */
  public getConfig(): Readonly<ASRConfig> | null {
    return this.config ? Object.freeze({ ...this.config }) : null;
  }

  /**
   * Destroy the service and clean up resources
   */
  public destroy(): void {
    if (this.isRecording()) {
      this.cancelRecording();
    }
    this.config = null;
  }

  /**
   * Handle WebSocket connection open
   */
  private handleConnectionOpen(): void {
    if (!this.config || !this.wsClient) {
      return;
    }

    // Send initialization message
    const initPayload: VolcengineASRInitPayload = {
      format: 'pcm',
      codec: 'raw',
      sample_rate: this.config.sampleRate ?? DEFAULT_ASR_CONFIG.sampleRate,
      channel: this.config.channels ?? DEFAULT_ASR_CONFIG.channels,
      enable_punc: this.config.enablePunctuation ?? DEFAULT_ASR_CONFIG.enablePunctuation,
      enable_itn: this.config.enableITN ?? DEFAULT_ASR_CONFIG.enableITN,
      enable_speaker_info: this.config.enableSpeakerDiarization,
    };

    this.wsClient.send({
      type: VolcengineASRMessageType.INIT,
      data: initPayload,
    });

    // Send any pending audio data
    for (const audioData of this.pendingAudioData) {
      this.wsClient.sendBinary(audioData);
    }
    this.pendingAudioData = [];

    // Notify callback
    this.callbacks?.onConnect?.();
  }

  /**
   * Handle WebSocket message
   */
  private handleMessage(message: VolcengineASRMessage): void {
    switch (message.type) {
      case VolcengineASRMessageType.RESULT:
        this.handleResultMessage(message.data as VolcengineASRResultData);
        break;
      case VolcengineASRMessageType.ERROR:
        this.handleErrorMessage(message.error);
        break;
      default:
        // Ignore unknown message types
        break;
    }
  }

  /**
   * Handle recognition result message
   */
  private handleResultMessage(data: VolcengineASRResultData): void {
    const result: ASRResult = {
      text: data.text || '',
      isFinal: data.is_final || false,
      confidence: data.confidence,
      utterances: data.utterances?.map((utt) => ({
        speakerId: utt.speaker_id,
        text: utt.text,
        startTime: utt.start_time,
        endTime: utt.end_time,
        confidence: utt.confidence,
      })),
    };

    // Mark final result received
    if (result.isFinal) {
      this.finalResultReceived = true;
    }

    // Notify callback
    this.callbacks?.onResult?.(result);

    // If this is the final result, notify onComplete
    if (result.isFinal && !this.pendingAudioData.length) {
      this.callbacks?.onComplete?.();
    }
  }

  /**
   * Handle error message from service
   */
  private handleErrorMessage(error?: { code: string; message: string }): void {
    if (!error) {
      return;
    }

    const asrError = ASRServiceError.apiError(
      error.message,
      error.code,
      undefined,
      this.isRetryableErrorCode(error.code)
    );

    this.callbacks?.onError?.(asrError);
  }

  /**
   * Handle WebSocket error
   */
  private handleError(error: ASRServiceError): void {
    this.callbacks?.onError?.(error);
  }

  /**
   * Handle WebSocket connection close
   */
  private handleConnectionClose(code: number, reason: string): void {
    this.callbacks?.onDisconnect?.(code, reason);

    // If we were recording and the close was unexpected, notify error
    if (this.isRecordingSession && !this.finalResultReceived && code !== 1000) {
      this.callbacks?.onError?.(
        ASRServiceError.networkError(
          `Connection closed unexpectedly: ${reason || 'Unknown reason'}`,
          String(code),
          undefined,
          true
        )
      );
    }
  }

  /**
   * Check if an error code is retryable
   */
  private isRetryableErrorCode(code?: string): boolean {
    if (!code) {
      return false;
    }

    // List of retryable error codes from Volcengine ASR API
    const retryableCodes = [
      '429', // Rate limit exceeded
      '500', // Internal server error
      '502', // Bad gateway
      '503', // Service unavailable
      '504', // Gateway timeout
    ];

    return retryableCodes.includes(code);
  }

  /**
   * Clean up resources
   */
  private cleanup(): void {
    this.isRecordingSession = false;

    if (this.wsClient) {
      this.wsClient.close();
      this.wsClient = null;
    }

    this.pendingAudioData = [];
    this.callbacks = null;
    this.finalResultReceived = false;
  }
}
