import React, {
    createContext,
    useContext,
    useState,
    useCallback,
    useRef,
    useEffect,
    type ReactNode,
} from 'react'
import { useRealtimeAudio } from '@/hooks/useRealtimeAudio'

// ─── Types ───────────────────────────────────────────────────────────
export type AudioMode = 'text' | 'audio'

interface AudioContextValue {
    /** Current audio mode */
    audioMode: AudioMode
    /** Whether microphone is muted */
    isMuted: boolean
    /** WebRTC connection status */
    isConnected: boolean
    /** Whether LEIA is currently speaking */
    isLeiaSpeaking: boolean
    /** Whether LEIA is generating a response */
    isLeiaGenerating: boolean
    /** LEIA's audio stream for lipsync */
    leiaAudioStream: MediaStream | null
    /** User's microphone stream */
    userAudioStream: MediaStream | null
    /** Audio element ref for LEIA's voice */
    audioElementRef: HTMLAudioElement | null

    // ─── Actions ───────────────────────────────────────────────────────
    /** Toggle audio mode (text <-> audio) */
    toggleAudioMode: () => void
    /** Toggle microphone mute */
    toggleMute: () => void
    /** Send text message in audio mode */
    sendTextMessage: (text: string) => void
}

const AudioContext = createContext<AudioContextValue | null>(null)

export function AudioProvider({
    children,
    sessionId,
    enabled = false,
}: {
    children: ReactNode
    sessionId: string
    enabled?: boolean
}) {
    const [audioMode, setAudioMode] = useState<AudioMode>('text')
    const audioElementRef = useRef<HTMLAudioElement | null>(null)

    /**
     * Integrate useRealtimeAudio hook
     */
    const {
        isConnected,
        isMuted,
        isLeiaSpeaking,
        leiaAudioStream,
        mediaStream: userAudioStream,
        audioElement,
        toggleMute,
        sendTextMessage,
    } = useRealtimeAudio({
        sessionId,
        enabled: audioMode === 'audio' && enabled,
        onTranscriptDelta: (delta, isLeia) => {
            // Handle transcription deltas if needed
            console.log('[Audio] Transcript delta:', { delta, isLeia })
        },
        onTranscriptComplete: (transcript, isLeia, timestamp, sequence) => {
            // Handle completed transcriptions if needed
            console.log('[Audio] Transcript complete:', {
                transcript,
                isLeia,
                timestamp,
                sequence,
            })
        },
        onError: (error) => {
            console.error('[Audio] Realtime audio error:', error)
        },
        onConnectionChange: (connected) => {
            console.log('[Audio] Connection status:', connected)
        },
    })

    /**
     * Store audio element ref from hook
     */
    useEffect(() => {
        if (audioElement) {
            audioElementRef.current = audioElement
        }
    }, [audioElement])

    /**
     * Toggle audio mode
     */
    const toggleAudioMode = useCallback(() => {
        setAudioMode((current) => (current === 'text' ? 'audio' : 'text'))
    }, [])

    const value: AudioContextValue = {
        audioMode,
        isMuted,
        isConnected,
        isLeiaSpeaking,
        isLeiaGenerating: false, // Can be enhanced with state from useRealtimeAudio
        leiaAudioStream,
        userAudioStream,
        audioElementRef: audioElementRef.current,
        toggleAudioMode,
        toggleMute,
        sendTextMessage,
    }

    return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
}

export function useAudio() {
    const context = useContext(AudioContext)
    if (!context) {
        throw new Error('useAudio must be used within an AudioProvider')
    }
    return context
}
