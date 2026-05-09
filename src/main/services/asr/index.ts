/**
 * ASR Service Module
 *
 * Provides real-time speech recognition using Volcengine ASR BigModel API.
 *
 * @example
 * ```typescript
 * import { ASRService, ASRAuthType } from './services/asr';
 *
 * const asrService = new ASRService();
 *
 * // Initialize with configuration
 * await asrService.init({
 *   authType: ASRAuthType.BEARER_TOKEN,
 *   appKey: 'your-app-key',
 *   accessKey: 'your-access-key',
 * });
 *
 * // Start recording
 * await asrService.startRecording({
 *   onResult: (result) => {
 *     console.log('Recognition result:', result.text);
 *     if (result.isFinal) {
 *       console.log('Final result:', result.text);
 *     }
 *   },
 *   onError: (error) => {
 *     console.error('ASR error:', error.message);
 *   },
 *   onComplete: () => {
 *     console.log('Recognition complete');
 *   },
 * });
 *
 * // Send audio data
 * asrService.sendAudioData(audioBuffer);
 *
 * // Stop recording and wait for final results
 * await asrService.stopRecording();
 * ```
 */

export { ASRService } from './asr-service';
export { ASRServiceError } from './asr-error';
export * from '../../../shared/types/asr';
