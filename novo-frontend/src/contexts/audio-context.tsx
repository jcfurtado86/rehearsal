import {
    createContext,
    useContext,
    useRef,
    useEffect,
    useMemo,
    type ReactNode,
} from 'react'
import { useRealtimeAudio } from '@/hooks/useRealtimeAudio'
import { useChatActions, useChatData } from './chat-context'
import { lipsyncManager } from '@/lib/lipsync'

/* ────────────────────────────────────────────────────────────────────
 * We split into TWO contexts to avoid unnecessary re-renders:
 *
 *  1. AudioStateContext   — read-only state (isConnected, isMuted, …)
 *     Changes when connection / mute / speaking state changes.
 *
 *  2. AudioActionsContext — stable action references (toggleMute, sendTextMessage)
 *     NEVER changes because every callback has stable identity (refs inside).
 *
 * Components that only need actions (e.g. ChatInput) won't re-render
 * when isLeiaSpeaking toggles.
 * ──────────────────────────────────────────────────────────────────── */

interface AudioStateValue {
    isMuted: boolean
    isConnected: boolean
    isLeiaSpeaking: boolean
    isLeiaGenerating: boolean
    leiaAudioRef: React.RefObject<HTMLAudioElement | null>
    userAudioStream: MediaStream | null
}

interface AudioActionsValue {
    toggleMute: () => void
    sendTextMessage: (text: string) => void
}

const AudioStateContext = createContext<AudioStateValue | null>(null)
const AudioActionsContext = createContext<AudioActionsValue | null>(null)

export function AudioProvider({
    children,
    sessionId,
}: {
    children: ReactNode
    sessionId: string
}) {
    const { addRealtimeMessage } = useChatActions()
    const { isLoaded } = useChatData()

    // Store in ref — avoids re-creating the onTranscriptComplete callback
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
    // AND connect it to wawa-lipsync (exactly like the reference demo)
    useEffect(() => {
        const el = leiaAudioRef.current
        if (el && leiaAudioStream) {
            el.srcObject = leiaAudioStream
            el.play().catch((e) => console.warn('[Audio] Autoplay blocked:', e))

            // Connect the <audio> element to lipsync — this is the critical step.
            // wawa-lipsync hooks into the HTMLMediaElement's audio context and
            // begins analysing automatically. The Avatar just reads .viseme in useFrame.
            lipsyncManager.connectAudio(el)
            console.log('[Audio] Connected audio element to lipsync manager')
        }
    }, [leiaAudioStream])

    // ── Split contexts to minimise re-renders ──

    const stateValue = useMemo<AudioStateValue>(() => ({
        isMuted,
        isConnected,
        isLeiaSpeaking,
        isLeiaGenerating,
        leiaAudioRef,
        userAudioStream,
    }), [
        isMuted, isConnected, isLeiaSpeaking, isLeiaGenerating,
        userAudioStream,
    ])

    // Actions never change reference — toggleMute and sendTextMessage are
    // already stable from useRealtimeAudio (useCallback with empty deps + refs)
    const actionsValue = useMemo<AudioActionsValue>(() => ({
        toggleMute,
        sendTextMessage,
    }), [toggleMute, sendTextMessage])

    return (
        <AudioStateContext.Provider value={stateValue}>
            <AudioActionsContext.Provider value={actionsValue}>
                {children}
                {/* Hidden audio element that plays LEIA's voice.
                    wawa-lipsync connects to this via connectAudio(). */}
                <audio ref={leiaAudioRef} autoPlay playsInline style={{ display: 'none' }}>
                    <track kind="captions" />
                </audio>
            </AudioActionsContext.Provider>
        </AudioStateContext.Provider>
    )
}

/** Hook for components that read audio state (isConnected, isMuted, etc.) */
export function useAudioState() {
    const context = useContext(AudioStateContext)
    if (!context) {
        throw new Error('useAudioState must be used within an AudioProvider')
    }
    return context
}

/** Hook for components that only need actions (toggleMute, sendTextMessage) */
export function useAudioActions() {
    const context = useContext(AudioActionsContext)
    if (!context) {
        throw new Error('useAudioActions must be used within an AudioProvider')
    }
    return context
}

/** Convenience hook that returns both state + actions (backwards compatible) */
export function useAudio() {
    return { ...useAudioState(), ...useAudioActions() }
}
