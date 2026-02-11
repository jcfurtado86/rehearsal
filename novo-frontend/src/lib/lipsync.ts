/**
 * Lipsync Manager — SSR-safe lazy singleton for wawa-lipsync
 *
 * wawa-lipsync accesses `window` at module scope, so it crashes in SSR.
 * We use dynamic import + lazy initialization:
 *
 *   1. Call initLipsync() on the client to load the library
 *   2. Call getLipsyncManager() in useFrame to get the instance (null-safe)
 *   3. connectAudio() when the <audio> element gets a stream
 *
 * VISEMES are defined locally so they can be imported on both server & client
 * without triggering the wawa-lipsync module load.
 */
import type { Lipsync as LipsyncClass } from 'wawa-lipsync'

// ── VISEMES (local copy, matches wawa-lipsync enum values) ──
// Having these locally means Avatar.tsx can import them without loading
// the wawa-lipsync module (which would crash SSR).
export const VISEMES = {
    sil: 'viseme_sil',
    PP: 'viseme_PP',
    FF: 'viseme_FF',
    TH: 'viseme_TH',
    DD: 'viseme_DD',
    kk: 'viseme_kk',
    CH: 'viseme_CH',
    SS: 'viseme_SS',
    nn: 'viseme_nn',
    RR: 'viseme_RR',
    aa: 'viseme_aa',
    E: 'viseme_E',
    I: 'viseme_I',
    O: 'viseme_O',
    U: 'viseme_U',
} as const

export type VisemeValue = (typeof VISEMES)[keyof typeof VISEMES]

type LipsyncInternal = {
    analyser?: AnalyserNode
    audioContext?: AudioContext
    audioSource?: HTMLMediaElement
    features?: unknown
    history?: unknown[]
    state?: string
    viseme?: unknown
    visemeStartTime?: number
    __leiaSourceNode?: MediaStreamAudioSourceNode | null
    __leiaSourceKey?: string
}

// ── Lazy singleton ──
let _manager: LipsyncClass | null = null
let _loadingPromise: Promise<LipsyncClass | null> | null = null

/**
 * Initialize wawa-lipsync asynchronously. Safe to call multiple times;
 * subsequent calls return the same promise / cached instance.
 * Returns null on the server.
 */
export async function initLipsync(): Promise<LipsyncClass | null> {
    if (typeof window === 'undefined') return null
    if (_manager) return _manager

    if (!_loadingPromise) {
        _loadingPromise = import('wawa-lipsync')
            .then((mod) => {
                _manager = new mod.Lipsync()
                console.log('[Lipsync] Library loaded and singleton created')
                return _manager
            })
            .catch((err) => {
                console.error('[Lipsync] Failed to load wawa-lipsync:', err)
                _loadingPromise = null // allow retry
                return null
            })
    }

    return _loadingPromise
}

/**
 * Get the lipsync manager. Returns null on the server or before initLipsync()
 * has resolved. Used in useFrame() — the null check is cheap.
 */
export function getLipsyncManager(): LipsyncClass | null {
    return _manager
}

function getAudioTracksSummary(stream: MediaStream) {
    return stream.getAudioTracks().map((track) => ({
        id: track.id,
        label: track.label,
        enabled: track.enabled,
        muted: track.muted,
        readyState: track.readyState,
    }))
}

/**
 * Connect LEIA output audio to lipsync.
 * Supports regular `audio.src` and `audio.srcObject` (MediaStream).
 */
export function connectAudioToLipsync(audioEl: HTMLAudioElement): boolean {
    const mgr = getLipsyncManager()
    if (!mgr) {
        console.warn('[Lipsync] connectAudioToLipsync called before manager init')
        return false
    }

    const hasSrc = Boolean(audioEl.src && audioEl.src.trim().length > 0)
    const stream = audioEl.srcObject instanceof MediaStream ? audioEl.srcObject : null
    const hasStream = Boolean(stream && stream.getAudioTracks().length > 0)

    console.log('[Lipsync] Connect request', {
        hasSrc,
        hasStream,
        readyState: audioEl.readyState,
        paused: audioEl.paused,
        src: audioEl.src || '(empty)',
        streamId: stream?.id ?? null,
        tracks: stream ? getAudioTracksSummary(stream) : [],
    })

    if (hasSrc) {
        try {
            mgr.connectAudio(audioEl)
            console.log('[Lipsync] Connected via audio.src')
            return true
        } catch (err) {
            console.error('[Lipsync] connectAudio(audio.src) failed:', err)
            return false
        }
    }

    if (!hasStream || !stream) {
        console.warn('[Lipsync] No compatible source on audio element (missing src/srcObject)')
        return false
    }

    const internal = mgr as unknown as LipsyncInternal
    if (!internal.audioContext || !internal.analyser) {
        console.warn('[Lipsync] Internal analyser/audioContext not available')
        return false
    }

    const sourceKey = `${stream.id}:${stream.getAudioTracks().map((t) => t.id).join(',')}`
    if (internal.__leiaSourceKey === sourceKey && internal.__leiaSourceNode) {
        console.log('[Lipsync] Stream already connected, skipping reconnect')
        return true
    }

    try {
        if (internal.audioContext.state === 'suspended') {
            void internal.audioContext.resume().catch((err: unknown) => {
                console.warn('[Lipsync] AudioContext resume failed:', err)
            })
        }

        if (internal.__leiaSourceNode) {
            internal.__leiaSourceNode.disconnect()
            internal.__leiaSourceNode = null
        }

        // Keep the internal FSM aligned with connectAudio() behavior.
        internal.history = []
        internal.features = null
        internal.state = 'silence'
        internal.viseme = VISEMES.sil
        internal.visemeStartTime = performance.now()
        internal.audioSource = audioEl

        const sourceNode = internal.audioContext.createMediaStreamSource(stream)
        sourceNode.connect(internal.analyser)

        internal.__leiaSourceNode = sourceNode
        internal.__leiaSourceKey = sourceKey

        console.log('[Lipsync] Connected via audio.srcObject MediaStream', {
            sourceKey,
            tracks: getAudioTracksSummary(stream),
        })
        return true
    } catch (err) {
        console.error('[Lipsync] Failed to connect MediaStream source:', err)
        return false
    }
}

export function disconnectLipsyncInput() {
    const mgr = getLipsyncManager() as unknown as LipsyncInternal | null
    if (!mgr) return

    if (mgr.__leiaSourceNode) {
        try {
            mgr.__leiaSourceNode.disconnect()
            console.log('[Lipsync] Disconnected MediaStream source node')
        } catch (err) {
            console.warn('[Lipsync] Failed to disconnect source node:', err)
        }
    }

    mgr.__leiaSourceNode = null
    mgr.__leiaSourceKey = undefined
}
