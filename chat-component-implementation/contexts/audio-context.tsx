"use client"

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react"

// ─── Types ───────────────────────────────────────────────────────────
export type AudioState = "idle" | "recording" | "sending" | "receiving" | "playing"

interface AudioContextValue {
  /** Current audio pipeline state */
  audioState: AudioState
  /** Whether the microphone is muted by the user */
  isMuted: boolean
  /** Whether the system is connected to the backend */
  isConnected: boolean
  /** Volume level 0-1 for outgoing audio */
  inputVolume: number
  /** Volume level 0-1 for incoming/playback audio */
  outputVolume: number
  /** The current audio buffer being played back (received from API) */
  playbackBuffer: AudioBuffer | null
  /** Whether playback is currently active (consumed by Three.js scene) */
  isPlaybackActive: boolean
  /** Ref to the audio element used for playback (shared with Three.js) */
  audioElementRef: React.RefObject<HTMLAudioElement | null>

  // ─── Actions ───────────────────────────────────────────────────────
  /** Toggle microphone mute */
  toggleMute: () => void
  /** Set muted state explicitly */
  setMuted: (muted: boolean) => void
  /** Start recording audio from the microphone */
  startRecording: () => void
  /** Stop recording and send audio to external API */
  stopRecordingAndSend: () => void
  /** Handle incoming audio from external API */
  handleIncomingAudio: (buffer: AudioBuffer) => void
  /** Set playback state (called by audio element events) */
  setPlaybackActive: (active: boolean) => void
  /** Set audio state directly */
  setAudioState: (state: AudioState) => void
  /** Set volume for input */
  setInputVolume: (vol: number) => void
  /** Set volume for output */
  setOutputVolume: (vol: number) => void
}

const AudioContext = createContext<AudioContextValue | null>(null)

// ─── Provider ────────────────────────────────────────────────────────
export function AudioProvider({ children }: { children: ReactNode }) {
  const [audioState, setAudioState] = useState<AudioState>("idle")
  const [isMuted, setIsMuted] = useState(false)
  const [isConnected] = useState(true)
  const [inputVolume, setInputVolume] = useState(0.75)
  const [outputVolume, setOutputVolume] = useState(0.75)
  const [playbackBuffer, setPlaybackBuffer] = useState<AudioBuffer | null>(null)
  const [isPlaybackActive, setPlaybackActive] = useState(false)
  const audioElementRef = useRef<HTMLAudioElement | null>(null)

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev)
  }, [])

  const setMuted = useCallback((muted: boolean) => {
    setIsMuted(muted)
  }, [])

  const startRecording = useCallback(() => {
    // In a real implementation:
    // 1. Request microphone access via navigator.mediaDevices.getUserMedia
    // 2. Create MediaRecorder instance
    // 3. Collect audio chunks
    setAudioState("recording")
  }, [])

  const stopRecordingAndSend = useCallback(() => {
    // In a real implementation:
    // 1. Stop MediaRecorder
    // 2. Create Blob from collected chunks
    // 3. Send Blob to external API via fetch/WebSocket
    // 4. Transition to "sending" then "receiving" states
    setAudioState("sending")
    // Simulating API round-trip
    setTimeout(() => setAudioState("idle"), 500)
  }, [])

  const handleIncomingAudio = useCallback((buffer: AudioBuffer) => {
    // In a real implementation:
    // 1. Decode the incoming audio ArrayBuffer into AudioBuffer
    // 2. Create an object URL or use Web Audio API for playback
    // 3. Set the source on the audioElementRef
    setPlaybackBuffer(buffer)
    setAudioState("playing")
    setPlaybackActive(true)
  }, [])

  return (
    <AudioContext.Provider
      value={{
        audioState,
        isMuted,
        isConnected,
        inputVolume,
        outputVolume,
        playbackBuffer,
        isPlaybackActive,
        audioElementRef,
        toggleMute,
        setMuted,
        startRecording,
        stopRecordingAndSend,
        handleIncomingAudio,
        setPlaybackActive,
        setAudioState,
        setInputVolume,
        setOutputVolume,
      }}
    >
      {/* Hidden audio element for playback - shared across components */}
      <audio ref={audioElementRef} style={{ display: "none" }} />
      {children}
    </AudioContext.Provider>
  )
}

// ─── Hook ────────────────────────────────────────────────────────────
export function useAudio() {
  const context = useContext(AudioContext)
  if (!context) {
    throw new Error("useAudio deve ser usado dentro de um AudioProvider")
  }
  return context
}
