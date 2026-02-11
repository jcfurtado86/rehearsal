import {
    createContext,
    useContext,
    useRef,
    useEffect,
    useMemo,
    type ReactNode,
} from 'react'
import { useRealtimeAudio } from '@/hooks/useRealtimeAudio'
import { useChat } from './chat-context'

interface AudioContextValue {
    isMuted: boolean
    isConnected: boolean
    isLeiaSpeaking: boolean
    isLeiaGenerating: boolean
    leiaAudioRef: React.RefObject<HTMLAudioElement | null>
    userAudioStream: MediaStream | null
    toggleMute: () => void
    sendTextMessage: (text: string) => void
}

const AudioContext = createContext<AudioContextValue | null>(null)

export function AudioProvider({
    children,
    sessionId,
}: {
    children: ReactNode
    sessionId: string
}) {
    const { addRealtimeMessage, isLoaded } = useChat()

    // Store in ref to avoid re-creating callbacks
    const addMessageRef = useRef(addRealtimeMessage)
    useEffect(() => { addMessageRef.current = addRealtimeMessage })

    // Ref to the <audio> element that plays LEIA's voice
    const leiaAudioRef = useRef<HTMLAudioElement | null>(null)

    const {
        isConnected,
        isMuted,
        isLeiaSpeaking,
        isLeiaGenerating,
        leiaAudioStream,
        mediaStream: userAudioStream,
        toggleMute,
        sendTextMessage,
    } = useRealtimeAudio({
        sessionId,
        // Only connect after the session is loaded in the DB
        enabled: isLoaded,
        onTranscriptComplete: (transcript, isLeia, timestamp) => {
            addMessageRef.current({
                role: isLeia ? 'assistant' : 'user',
                content: transcript,
                id: `${isLeia ? 'asst' : 'user'}-rt-${timestamp.getTime()}`,
                createdAt: timestamp.toISOString(),
            })
        },
        onError: (error) => {
            console.error('[Audio] Realtime error:', error)
        },
        onConnectionChange: (connected) => {
            console.log('[Audio] Connection:', connected)
        },
    })

    // When leiaAudioStream changes, attach it to the <audio> element
    useEffect(() => {
        const el = leiaAudioRef.current
        if (el && leiaAudioStream) {
            el.srcObject = leiaAudioStream
            el.play().catch((e) => console.warn('[Audio] Autoplay blocked:', e))
        }
    }, [leiaAudioStream])

    // Memoize context value to prevent unnecessary re-renders of consumers
    const value = useMemo<AudioContextValue>(() => ({
        isMuted,
        isConnected,
        isLeiaSpeaking,
        isLeiaGenerating,
        leiaAudioRef,
        userAudioStream,
        toggleMute,
        sendTextMessage,
    }), [
        isMuted, isConnected, isLeiaSpeaking, isLeiaGenerating,
        userAudioStream, toggleMute, sendTextMessage,
    ])

    return (
        <AudioContext.Provider value={value}>
            {children}
            {/* Hidden audio element that plays LEIA's voice. 
                The lipsync system connects to this element via ref. */}
            <audio ref={leiaAudioRef} autoPlay playsInline style={{ display: 'none' }}>
                <track kind="captions" />
            </audio>
        </AudioContext.Provider>
    )
}

export function useAudio() {
    const context = useContext(AudioContext)
    if (!context) {
        throw new Error('useAudio must be used within an AudioProvider')
    }
    return context
}
