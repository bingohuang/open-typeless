/**
 * Example usage of ASR Service
 */

import { ASRService, ASRAuthType, ASRResult } from '../../../shared/types/asr';

// Initialize service
const asrService = new ASRService();

async function main() {
  try {
    // Configure the service
    await asrService.init({
      authType: ASRAuthType.BEARER_TOKEN,
      appKey: 'your-app-key-from-volcengine-console',
      accessKey: 'your-access-key-from-volcengine-console',
      enablePunctuation: true,
      enableITN: true,
      maxRetries: 3,
    });

    console.log('ASR service initialized successfully');

    // Start recording session
    await asrService.startRecording({
      onConnect: () => {
        console.log('Connected to ASR service');
      },
      onResult: (result: ASRResult) => {
        // Clear the current line and print the latest result
        process.stdout.clearLine(0);
        process.stdout.cursorTo(0);
        process.stdout.write(result.text);

        if (result.isFinal) {
          console.log('\nFinal result:', result.text);
        }
      },
      onError: (error) => {
        console.error('\nASR error:', error.message, 'Type:', error.type);
        if (error.retryable) {
          console.log('This error is retryable');
        }
      },
      onComplete: () => {
        console.log('\nRecognition session completed');
      },
      onDisconnect: (code, reason) => {
        console.log('\nDisconnected from ASR service:', code, reason);
      },
    });

    console.log('Recording started. Press Ctrl+C to stop.');

    // Simulate audio data sending (in real usage, this would come from microphone)
    // This is just an example - you would send real PCM audio data chunks here
    const simulateAudioSending = async () => {
      // Send 10 seconds of dummy audio data (in real app, this comes from microphone)
      for (let i = 0; i < 100; i++) {
        if (!asrService.isRecording()) break;

        // Generate dummy PCM data (16-bit, 16kHz, mono)
        // In real usage, replace this with actual audio data from your audio capture module
        const dummyAudioData = Buffer.alloc(3200); // 100ms of audio at 16kHz, 16-bit
        asrService.sendAudioData(dummyAudioData);

        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (asrService.isRecording()) {
        console.log('\nStopping recording...');
        await asrService.stopRecording();
        console.log('Recording stopped');
      }
    };

    await simulateAudioSending();
  } catch (error) {
    console.error('Fatal error:', (error as Error).message);
    asrService.destroy();
    process.exit(1);
  }
}

// Handle SIGINT to properly clean up
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, stopping recording...');
  asrService.cancelRecording();
  asrService.destroy();
  process.exit(0);
});

// Run the example
main().catch(console.error);
