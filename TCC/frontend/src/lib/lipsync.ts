/**
 * Wawa Lipsync Manager Singleton
 * Manages lip-sync audio processing for the Ready Player Me avatar
 */
import { Lipsync } from "wawa-lipsync";

// Create a singleton instance of the lipsync manager
export const lipsyncManager = new Lipsync({
  fftSize: 2048,
  historySize: 10,
});

// Track the current audio element to avoid reconnecting the same source
let currentAudioElement: HTMLAudioElement | null = null;

/**
 * Connect an audio element to the lipsync manager
 * Handles base64 audio data conversion
 */
export function connectAudioToLipsync(
  audioBase64: string,
  onEnded?: () => void
): HTMLAudioElement {
  // Create audio element from base64 data
  const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
  
  // Set up ended callback
  if (onEnded) {
    audio.onended = onEnded;
  }

  // Connect to lipsync manager
  if (currentAudioElement !== audio) {
    lipsyncManager.connectAudio(audio);
    currentAudioElement = audio;
  }

  return audio;
}

/**
 * Disconnect and cleanup audio
 */
export function disconnectAudio(): void {
  if (currentAudioElement) {
    currentAudioElement.pause();
    currentAudioElement.src = "";
    currentAudioElement = null;
  }
}
