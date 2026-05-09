import { v4 as uuidv4 } from 'uuid';
import WebSocket from 'ws';
import { ASRConfig, VolcengineASRMessage } from '../../../shared/types/asr';
import { ASRServiceError } from './asr-error';
import { DEFAULT_ASR_CONFIG } from './asr-config-validator';

/**
 * WebSocket client for Volcengine ASR service
 */
export class ASRWebSocketClient {
  private ws: WebSocket | null = null;
  private config: ASRConfig;
  private requestId: string;
  private sequence = 0;
  private reconnectAttempts = 0;
  private closeInitiated = false;

  // Event handlers
  public onOpen: () => void = /* istanbul ignore next */ () => {};
  public onMessage: (message: VolcengineASRMessage) => void = /* istanbul ignore next */ () => {};
  public onError: (error: ASRServiceError) => void = /* istanbul ignore next */ () => {};
  public onClose: (code: number, reason: string) => void = /* istanbul ignore next */ () => {};

  constructor(config: ASRConfig) {
    this.config = config;
    this.requestId = uuidv4();
  }

  /**
   * Connect to the ASR service
   */
  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      if (this.ws?.readyState === WebSocket.CONNECTING) {
        // Wait for existing connection to complete
        const waitForConnect = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            clearInterval(waitForConnect);
            resolve();
          } else if (this.ws?.readyState !== WebSocket.CONNECTING) {
            clearInterval(waitForConnect);
            reject(ASRServiceError.networkError('Connection failed'));
          }
        }, 100);
        return;
      }

      try {
        // Create new WebSocket connection
        const headers = this.buildHeaders();
        if (!this.config.endpoint) {
          throw ASRServiceError.configError('endpoint is not configured');
        }
        this.ws = new WebSocket(this.config.endpoint, {
          headers,
          timeout: this.config.connectionTimeout,
        });

        // Set up event handlers
        this.ws.onopen = () => {
          this.reconnectAttempts = 0;
          this.onOpen();
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data.toString()) as VolcengineASRMessage;
            this.onMessage(message);
          } catch (error) {
            this.onError(
              ASRServiceError.apiError('Failed to parse WebSocket message', undefined, error)
            );
          }
        };

        this.ws.onerror = (error) => {
          const asrError = ASRServiceError.networkError(
            'WebSocket connection error',
            undefined,
            error,
            true
          );
          this.onError(asrError);
          reject(asrError);
        };

        this.ws.onclose = (event) => {
          this.ws = null;
          if (!this.closeInitiated) {
            this.tryReconnect();
          }
          this.onClose(event.code, event.reason);
        };
      } catch (error) {
        reject(
          ASRServiceError.networkError('Failed to create WebSocket connection', undefined, error)
        );
      }
    });
  }

  /**
   * Send a message to the ASR service
   */
  public send(message: VolcengineASRMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw ASRServiceError.operationError('WebSocket is not connected');
    }

    try {
      const serialized = JSON.stringify(message);
      this.ws.send(serialized);
    } catch (error) {
      throw ASRServiceError.networkError('Failed to send WebSocket message', undefined, error);
    }
  }

  /**
   * Send binary audio data to the ASR service
   */
  public sendBinary(data: Buffer | ArrayBuffer | Uint8Array): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw ASRServiceError.operationError('WebSocket is not connected');
    }

    try {
      this.ws.send(data);
    } catch (error) {
      throw ASRServiceError.networkError('Failed to send audio data', undefined, error);
    }
  }

  /**
   * Close the WebSocket connection
   */
  public close(code = 1000, reason = 'Normal closure'): void {
    this.closeInitiated = true;
    if (this.ws && this.ws.readyState !== WebSocket.CLOSED) {
      this.ws.close(code, reason);
    }
    this.ws = null;
  }

  /**
   * Check if the WebSocket is connected
   */
  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get the current request ID
   */
  public getRequestId(): string {
    return this.requestId;
  }

  /**
   * Build request headers for authentication
   */
  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'X-Api-App-Key': this.config.appKey,
      'X-Api-Access-Key': this.config.accessKey,
      'X-Api-Resource-Id': this.config.resourceId || DEFAULT_ASR_CONFIG.resourceId,
      'X-Api-Request-Id': this.requestId,
      'X-Api-Sequence': String(this.sequence++),
    };

    // TODO: Implement HMAC256 signature generation when needed
    if (this.config.authType === 'hmac256') {
      // HMAC256 authentication will be implemented in a future version
    }

    return headers;
  }

  /**
   * Try to reconnect to the service
   */
  private tryReconnect(): void {
    const maxRetries = this.config.maxRetries ?? DEFAULT_ASR_CONFIG.maxRetries;
    if (this.reconnectAttempts >= maxRetries) {
      this.onError(
        ASRServiceError.networkError(
          `Maximum reconnection attempts (${maxRetries}) exceeded`
        )
      );
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000); // Exponential backoff

    setTimeout(() => {
      if (!this.closeInitiated) {
        this.connect().catch((error) => {
          this.onError(error);
        });
      }
    }, delay);
  }
}
