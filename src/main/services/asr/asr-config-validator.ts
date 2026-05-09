import { ASRConfig, ASRAuthType } from '../../../shared/types/asr';
import { ASRServiceError } from './asr-error';

/**
 * Default ASR configuration
 */
export const DEFAULT_ASR_CONFIG: ASRConfig = {
  authType: ASRAuthType.BEARER_TOKEN,
  appKey: '',
  accessKey: '',
  endpoint: 'wss://openspeech.bytedance.com/api/v3/auc/bigmodel/stream',
  resourceId: 'volc.bigasr.auc',
  connectionTimeout: 10000, // 10 seconds
  maxRetries: 3,
  enablePunctuation: true,
  enableITN: true,
  enableSpeakerDiarization: false,
  sampleRate: 16000,
  channels: 1,
};

/**
 * Validate ASR configuration
 */
export function validateASRConfig(config: ASRConfig): ASRConfig {
  // Check required fields
  if (!config.appKey?.trim()) {
    throw ASRServiceError.configError('appKey is required');
  }

  if (!config.accessKey?.trim()) {
    throw ASRServiceError.configError('accessKey is required');
  }

  // Check auth type specific requirements
  if (config.authType === ASRAuthType.HMAC256 && !config.secretKey?.trim()) {
    throw ASRServiceError.configError('secretKey is required for HMAC256 authentication');
  }

  // Validate numeric fields
  if (config.connectionTimeout !== undefined && config.connectionTimeout <= 0) {
    throw ASRServiceError.configError('connectionTimeout must be a positive number');
  }

  if (config.maxRetries !== undefined && config.maxRetries < 0) {
    throw ASRServiceError.configError('maxRetries must be a non-negative number');
  }

  if (config.sampleRate !== undefined && config.sampleRate <= 0) {
    throw ASRServiceError.configError('sampleRate must be a positive number');
  }

  if (config.channels !== undefined && config.channels <= 0) {
    throw ASRServiceError.configError('channels must be a positive number');
  }

  // Merge with default config
  const mergedConfig = {
    ...DEFAULT_ASR_CONFIG,
    ...config,
  };

  // Validate endpoint format
  try {
    if (!mergedConfig.endpoint) {
      throw ASRServiceError.configError('endpoint is required');
    }
    new URL(mergedConfig.endpoint);
  } catch (error) {
    throw ASRServiceError.configError('Invalid endpoint URL', error as Error);
  }

  return mergedConfig as ASRConfig;
}
