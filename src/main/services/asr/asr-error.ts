import { ASRError, ASRErrorType } from '../../../shared/types/asr';

/**
 * ASR Error class
 */
export class ASRServiceError extends Error implements ASRError {
  public readonly type: ASRErrorType;
  public readonly code?: string;
  public readonly originalError?: unknown;
  public readonly retryable: boolean;

  constructor(
    type: ASRErrorType,
    message: string,
    code?: string,
    originalError?: unknown,
    retryable = false
  ) {
    super(message);
    this.name = 'ASRServiceError';
    this.type = type;
    this.code = code;
    this.originalError = originalError;
    this.retryable = retryable;

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, ASRServiceError.prototype);
  }

  /**
   * Create a configuration error
   */
  public static configError(message: string, originalError?: unknown): ASRServiceError {
    return new ASRServiceError(ASRErrorType.CONFIG_ERROR, message, undefined, originalError, false);
  }

  /**
   * Create an authentication error
   */
  public static authError(
    message: string,
    code?: string,
    originalError?: unknown
  ): ASRServiceError {
    return new ASRServiceError(ASRErrorType.AUTH_ERROR, message, code, originalError, false);
  }

  /**
   * Create a network error
   */
  public static networkError(
    message: string,
    code?: string,
    originalError?: unknown,
    retryable = true
  ): ASRServiceError {
    return new ASRServiceError(ASRErrorType.NETWORK_ERROR, message, code, originalError, retryable);
  }

  /**
   * Create an API error
   */
  public static apiError(
    message: string,
    code?: string,
    originalError?: unknown,
    retryable = false
  ): ASRServiceError {
    return new ASRServiceError(ASRErrorType.API_ERROR, message, code, originalError, retryable);
  }

  /**
   * Create an audio error
   */
  public static audioError(
    message: string,
    code?: string,
    originalError?: unknown,
    retryable = false
  ): ASRServiceError {
    return new ASRServiceError(ASRErrorType.AUDIO_ERROR, message, code, originalError, retryable);
  }

  /**
   * Create an operation error
   */
  public static operationError(
    message: string,
    code?: string,
    originalError?: unknown,
    retryable = false
  ): ASRServiceError {
    return new ASRServiceError(
      ASRErrorType.OPERATION_ERROR,
      message,
      code,
      originalError,
      retryable
    );
  }

  /**
   * Convert to plain object
   */
  public toJSON(): ASRError {
    return {
      type: this.type,
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      originalError: this.originalError,
    };
  }
}
