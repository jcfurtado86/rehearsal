/**
 * Wawa Lipsync Manager with MediaStream Support
 * Uses composition pattern to wrap wawa-lipsync and add MediaStream support for WebRTC audio
 */
// Dynamic import to avoid SSR crash (wawa-lipsync accesses `window` at module level)
let Lipsync: any = null;

if (typeof window !== 'undefined') {
    import('wawa-lipsync').then((mod) => {
        Lipsync = mod.Lipsync;
    });
}

// Local VISEMES definition (matches wawa-lipsync) so we can export without triggering browser module
export const VISEMES = {
    sil: 'sil',
    PP: 'PP',
    FF: 'FF',
    TH: 'TH',
    DD: 'DD',
    kk: 'kk',
    CH: 'CH',
    SS: 'SS',
    nn: 'nn',
    RR: 'RR',
    aa: 'aa',
    E: 'E',
    I: 'I',
    O: 'O',
    U: 'U',
} as const;

// Type for VISEMES values
export type VisemeType = typeof VISEMES[keyof typeof VISEMES];

/**
 * Lipsync manager wrapper that supports both HTMLMediaElement and MediaStream sources
 * Used for WebRTC audio streams from the Leia AI
 */
class LipsyncMediaStreamManager {
    // Underlying wawa-lipsync instance (for HTMLMediaElement sources)
    private lipsync: any;
    private pendingAudio: HTMLMediaElement | null = null;

    // MediaStream-specific audio nodes
    private audioContext: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private mediaStreamSource: MediaStreamAudioSourceNode | null = null;
    private dataArray: Uint8Array | null = null;
    private connectedStream: MediaStream | null = null;

    // Current viseme state for MediaStream mode
    private _viseme: VisemeType = VISEMES.sil;
    private _state: "silence" | "vowel" | "plosive" | "fricative" = "silence";

    // Feature history for smoothing
    private history: Array<{ bands: number[]; volume: number; centroid: number }> = [];
    private readonly historySize = 10;

    // Frequency bands for analysis (matching wawa-lipsync)
    private readonly bands = [
        { start: 50, end: 200 },
        { start: 200, end: 400 },
        { start: 400, end: 800 },
        { start: 800, end: 1500 },
        { start: 1500, end: 2500 },
        { start: 2500, end: 4000 },
        { start: 4000, end: 8000 },
    ];

    constructor() {
        // Lipsync is loaded dynamically, may not be available on first tick
        if (typeof window !== 'undefined' && Lipsync) {
            this.lipsync = new Lipsync({ fftSize: 2048, historySize: 10 });
        } else {
            this.lipsync = null as any;
            // Retry when dynamic import resolves
            if (typeof window !== 'undefined') {
                import('wawa-lipsync').then((mod) => {
                    Lipsync = mod.Lipsync;
                    this.lipsync = new Lipsync({ fftSize: 2048, historySize: 10 });
                    if (this.pendingAudio) {
                        console.log('[Lipsync] Library loaded, connecting pending audio');
                        this.lipsync.connectAudio(this.pendingAudio);
                        this.pendingAudio = null;
                    }
                });
            }
        }
    }

    /**
     * Get current viseme
     */
    get viseme(): VisemeType {
        if (this.isMediaStreamConnected()) {
            return this._viseme;
        }
        return (this.lipsync?.viseme as VisemeType) || VISEMES.sil;
    }

    /**
     * Get current state
     */
    get state(): string {
        return this._state;
    }

    /**
     * Connect an HTMLMediaElement (audio/video) to the lipsync analyzer
     */
    connectAudio(audio: HTMLMediaElement): void {
        this.disconnectMediaStream();
        if (this.lipsync) {
            this.lipsync.connectAudio(audio);
        } else {
            console.log('[Lipsync] Library not loaded yet, queueing connectAudio');
            this.pendingAudio = audio;
        }
    }

    /**
     * Connect a MediaStream (e.g., from WebRTC) to the lipsync analyzer
     */
    connectMediaStream(stream: MediaStream): void {
        // Skip if same stream is already connected
        if (this.connectedStream === stream && this.mediaStreamSource) {
            console.log("[Lipsync] Stream already connected, skipping");
            return;
        }

        // Cleanup previous connection
        this.disconnectMediaStream();

        // Check if stream has audio tracks
        const audioTracks = stream.getAudioTracks();
        console.log("[Lipsync] Audio tracks:", audioTracks.length, audioTracks.map(t => ({ id: t.id, enabled: t.enabled, muted: t.muted, readyState: t.readyState })));
        if (audioTracks.length === 0) {
            console.warn("[Lipsync] No audio tracks in stream");
            return;
        }

        try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            this.audioContext = new AudioCtx();

            // Resume if suspended (required for user interaction policy)
            if (this.audioContext.state === "suspended") {
                this.audioContext.resume().then(() => {
                    console.log("[Lipsync] AudioContext resumed successfully");
                });
            }
            console.log("[Lipsync] AudioContext state:", this.audioContext.state, "sampleRate:", this.audioContext.sampleRate);

            // Create analyser node
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = 0.5;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

            // Create source from MediaStream
            this.mediaStreamSource = this.audioContext.createMediaStreamSource(stream);

            // Connect source to analyser (not to destination - audio plays through the <audio> element)
            this.mediaStreamSource.connect(this.analyser);

            this.connectedStream = stream;
            this.history = [];
            console.log("[Lipsync] Connected to MediaStream:", stream.id);
        } catch (error) {
            console.error("[Lipsync] Failed to connect MediaStream:", error);
            this.disconnectMediaStream();
        }
    }

    /**
     * Disconnect and cleanup MediaStream resources
     */
    disconnectMediaStream(): void {
        if (this.mediaStreamSource) {
            try {
                this.mediaStreamSource.disconnect();
            } catch (_e) { /* ignore */ }
            this.mediaStreamSource = null;
        }

        if (this.audioContext) {
            try {
                this.audioContext.close();
            } catch (_e) { /* ignore */ }
            this.audioContext = null;
        }

        this.analyser = null;
        this.dataArray = null;
        this.connectedStream = null;
        this.history = [];
        this._viseme = VISEMES.sil;
        this._state = "silence";
    }

    /**
     * Check if a MediaStream is connected
     */
    isMediaStreamConnected(): boolean {
        return this.mediaStreamSource !== null && this.connectedStream !== null;
    }

    /**
     * Process audio and update viseme state
     */
    processAudio(): void {
        if (this.isMediaStreamConnected()) {
            this.processMediaStreamAudio();
        } else {
            this.lipsync?.processAudio();
        }
    }

    /**
     * Process MediaStream audio and detect viseme
     */
    private processMediaStreamAudio(): void {
        if (!this.analyser || !this.dataArray || !this.audioContext) {
            return;
        }

        // Ensure context is running
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
            return;
        }

        // Get frequency data
        this.analyser.getByteFrequencyData(this.dataArray as Uint8Array<ArrayBuffer>);

        const sampleRate = this.audioContext.sampleRate;
        const binCount = this.analyser.frequencyBinCount;
        const binWidth = sampleRate / (binCount * 2);
        const dataLen = this.dataArray.length;

        // Calculate band energies
        const bandEnergies = this.bands.map(({ start, end }) => {
            const startBin = Math.round(start / binWidth);
            const endBin = Math.min(Math.round(end / binWidth), dataLen - 1);
            let sum = 0;
            let count = 0;
            for (let i = startBin; i <= endBin; i++) {
                sum += (this.dataArray as Uint8Array)[i] / 255;
                count++;
            }
            return count > 0 ? sum / count : 0;
        });

        // Calculate spectral centroid
        let sumAmplitude = 0;
        let weightedSum = 0;
        for (let i = 0; i < dataLen; i++) {
            const freq = i * binWidth;
            const amp = (this.dataArray as Uint8Array)[i] / 255;
            sumAmplitude += amp;
            weightedSum += freq * amp;
        }
        const centroid = sumAmplitude > 0 ? weightedSum / sumAmplitude : 0;

        // Calculate volume
        const volume = bandEnergies.reduce((a, b) => a + b, 0) / bandEnergies.length;

        // Add to history
        if (sumAmplitude > 0) {
            this.history.push({ bands: bandEnergies, volume, centroid });
            if (this.history.length > this.historySize) {
                this.history.shift();
            }
        }

        // Detect viseme from features
        this.detectViseme(bandEnergies, volume, centroid);
    }

    /**
     * Detect viseme based on audio features
     * Simplified version of wawa-lipsync's detection algorithm
     */
    private detectViseme(bands: number[], volume: number, centroid: number): void {
        // Silence detection
        if (volume < 0.05) {
            this._viseme = VISEMES.sil;
            this._state = "silence";
            return;
        }

        // Get averaged features for smoothing
        const avgVolume = this.history.length > 0
            ? this.history.reduce((sum, f) => sum + f.volume, 0) / this.history.length
            : volume;
        const avgCentroid = this.history.length > 0
            ? this.history.reduce((sum, f) => sum + f.centroid, 0) / this.history.length
            : centroid;

        const [b1, b2, b3, b4, b5, b6, b7] = bands;

        // High frequency content - fricatives and sibilants
        if (centroid > 4000 && b6 > 0.2) {
            if (b7 > 0.3) {
                this._viseme = VISEMES.SS;
                this._state = "fricative";
            } else {
                this._viseme = VISEMES.FF;
                this._state = "fricative";
            }
            return;
        }

        // Plosives - sudden bursts
        if (avgVolume < 0.15 && volume > 0.2) {
            if (centroid > 5000) {
                this._viseme = VISEMES.DD;
            } else if (centroid > 3000) {
                this._viseme = VISEMES.kk;
            } else {
                this._viseme = VISEMES.PP;
            }
            this._state = "plosive";
            return;
        }

        // Vowels based on formant-like patterns
        if (avgCentroid < 4000 && avgVolume > 0.1) {
            // Low frequency dominance - O, U
            if (b1 > b3 && b2 > b4) {
                if (b1 > b2) {
                    this._viseme = VISEMES.U;
                } else {
                    this._viseme = VISEMES.O;
                }
            }
            // Mid frequency dominance - A, E
            else if (b3 > b1 && b3 > b5) {
                if (b4 > b3) {
                    this._viseme = VISEMES.aa;
                } else {
                    this._viseme = VISEMES.E;
                }
            }
            // High-mid frequency - I
            else if (b4 > b2 && b4 > b6) {
                this._viseme = VISEMES.I;
            }
            // Default vowel
            else {
                this._viseme = VISEMES.aa;
            }
            this._state = "vowel";
            return;
        }

        // Default to silence if no clear match
        this._viseme = VISEMES.sil;
        this._state = "silence";
    }
}

// Create a singleton instance of the lipsync manager
export const lipsyncManager = new LipsyncMediaStreamManager();

/**
 * Connect a MediaStream to the lipsync manager
 */
export function connectMediaStreamToLipsync(stream: MediaStream): void {
    lipsyncManager.connectMediaStream(stream);
}

/**
 * Disconnect MediaStream from lipsync manager
 */
export function disconnectMediaStream(): void {
    lipsyncManager.disconnectMediaStream();
}
