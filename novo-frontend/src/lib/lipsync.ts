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
