/**
 * ASR service type definitions
 */

/**
 * ASR authentication type
 */
export enum ASRAuthType {
  BEARER_TOKEN = 'bearer_token',
  HMAC256 = 'hmac256',
}

/**
 * ASR service configuration
 */
export interface ASRConfig {
  /** Authentication type */
  authType: ASRAuthType;
  /** Volcengine App Key */
  appKey: string;
  /** Volcengine Access Key */
  accessKey: string;
  /** Volcengine Secret Key (required for HMAC256 auth) */
  secretKey?: string;
  /** ASR service endpoint */
  endpoint?: string;
  /** Resource ID */
  resourceId?: string;
  /** Connection timeout in milliseconds */
  connectionTimeout?: number;
  /** Maximum retry attempts for network errors */
  maxRetries?: number;
  /** Enable automatic punctuation */
  enablePunctuation?: boolean;
  /** Enable inverse text normalization */
  enableITN?: boolean;
  /** Enable speaker diarization */
  enableSpeakerDiarization?: boolean;
  /** Audio sample rate in Hz (default: 16000) */
  sampleRate?: number;
  /** Number of audio channels (default: 1) */
  channels?: number;
}

/**
 * ASR recognition result
 */
export interface ASRResult {
  /** Recognized text */
  text: string;
  /** Whether this is the final result for the current utterance */
  isFinal: boolean;
  /** List of utterances (when enableSpeakerDiarization is true) */
  utterances?: ASRUtterance[];
  /** Confidence score (0-1) */
  confidence?: number;
  /** Start time of the audio segment in milliseconds */
  startTime?: number;
  /** End time of the audio segment in milliseconds */
  endTime?: number;
  /** Speaker ID (when enableSpeakerDiarization is true) */
  speakerId?: string;
}

/**
 * ASR utterance (for speaker diarization)
 */
export interface ASRUtterance {
  /** Speaker ID */
  speakerId: string;
  /** Recognized text */
  text: string;
  /** Start time in milliseconds */
  startTime: number;
  /** End time in milliseconds */
  endTime: number;
  /** Confidence score */
  confidence: number;
}

/**
 * ASR error types
 */
export enum ASRErrorType {
  /** Configuration error (invalid API keys, etc.) */
  CONFIG_ERROR = 'config_error',
  /** Authentication error (invalid credentials) */
  AUTH_ERROR = 'auth_error',
  /** Network error (connection failed, timeout, etc.) */
  NETWORK_ERROR = 'network_error',
  /** API error (service returned error response) */
  API_ERROR = 'api_error',
  /** Audio error (invalid audio format, etc.) */
  AUDIO_ERROR = 'audio_error',
  /** Operation error (invalid state transition, etc.) */
  OPERATION_ERROR = 'operation_error',
}

/**
 * ASR error
 */
export interface ASRError {
  /** Error type */
  type: ASRErrorType;
  /** Error code */
  code?: string;
  /** Error message */
  message: string;
  /** Original error object */
  originalError?: unknown;
  /** Whether the error is retryable */
  retryable: boolean;
}

/**
 * ASR service event callbacks
 */
export interface ASREventCallbacks {
  /**
   * Called when a recognition result is received
   */
  onResult?: (result: ASRResult) => void;

  /**
   * Called when an error occurs
   */
  onError?: (error: ASRError) => void;

  /**
   * Called when the recognition session is complete
   */
  onComplete?: () => void;

  /**
   * Called when the WebSocket connection is established
   */
  onConnect?: () => void;

  /**
   * Called when the WebSocket connection is closed
   */
  onDisconnect?: (code: number, reason: string) => void;
}

/**
 * ASR service interface
 */
export interface IASRService {
  /**
   * Initialize the ASR service with configuration
   */
  init(config: ASRConfig): Promise<void>;

  /**
   * Start a new recording session
   */
  startRecording(callbacks?: ASREventCallbacks): Promise<void>;

  /**
   * Send audio data to the ASR service
   * @param audioData Raw audio data (PCM 16-bit, 16kHz, mono)
   */
  sendAudioData(audioData: Buffer | ArrayBuffer | Uint8Array): void;

  /**
   * Stop the current recording session and wait for final results
   */
  stopRecording(): Promise<void>;

  /**
   * Cancel the current recording session immediately without waiting for results
   */
  cancelRecording(): void;

  /**
   * Check if the service is currently recording
   */
  isRecording(): boolean;

  /**
   * Get the current service configuration
   */
  getConfig(): Readonly<ASRConfig> | null;

  /**
   * Destroy the service and clean up resources
   */
  destroy(): void;
}

/**
 * Volcengine ASR WebSocket message types
 */
export enum VolcengineASRMessageType {
  /** Initialization message */
  INIT = 'init',
  /** Audio data message */
  AUDIO = 'audio',
  /** End of stream message */
  END = 'end',
  /** Recognition result message */
  RESULT = 'result',
  /** Error message */
  ERROR = 'error',
}

/**
 * Volcengine ASR initialization message payload
 */
export interface VolcengineASRInitPayload {
  format: string;
  codec: string;
  sample_rate: number;
  channel: number;
  enable_punc: boolean;
  enable_itn: boolean;
  enable_speaker_info?: boolean;
}

/**
 * Volcengine ASR WebSocket message
 */
export interface VolcengineASRMessage<T = unknown> {
  type: VolcengineASRMessageType;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Volcengine ASR result response data
 */
export interface VolcengineASRResultData {
  text: string;
  is_final: boolean;
  utterances?: Array<{
    speaker_id: string;
    text: string;
    start_time: number;
    end_time: number;
    confidence: number;
  }>;
  confidence?: number;
}
