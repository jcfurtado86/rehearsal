
import { useRef, useEffect } from "react";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";
import { connectAudioToLipsync, disconnectLipsyncInput } from "@/lib/lipsync";

/**
 * useMockAudio — manages a mocked "Realtime API" connection for debugging.
 * 
 * Instead of WebRTC to OpenAI, uses local VAD + local audio file playback.
 */
export function useMockAudio(sessionId: string, enabled: boolean) {
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const activityCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastActivityRef = useRef<number>(0);
    const isSpeakingRef = useRef(false);
    
    // To prevent re-triggering while playing
    const isPlayingRef = useRef(false);

    // Audio element ref (hidden)
    const leiaAudioRef = useRef<HTMLAudioElement | null>(null);

    const store = useAudioStore;
    const chatStore = useChatStore;

    // ── Helper: Play Mock Audio ──
    const playMockResponse = () => {
        if (isPlayingRef.current || !leiaAudioRef.current) return;
        
        console.log("[Mock] Generating response...");
        isPlayingRef.current = true;
        store.getState().setLeiaGenerating(true);
        store.getState().setLeiaSpeaking(true);

        const audio = leiaAudioRef.current;
        audio.src = "/mock-audio.mp3";
        audio.load();

        const ts = new Date();
        // Add fake user message first (if not already added by UI)
        // actually existing UI adds it on "send", but here we are detecting VAD.
        // let's assume we just add a "Recognized speech" placeholder
        chatStore.getState().addRealtimeMessage({
            role: 'user',
            content: "(Mock) Speech detected...",
            id: `user-mock-${ts.getTime()}`,
            createdAt: ts.toISOString(),
        });

        setTimeout(() => {
            store.getState().setLeiaGenerating(false);
            
            // Add fake assistant message
            chatStore.getState().addRealtimeMessage({
                role: 'assistant',
                content: "(Mock) This is a debug response ignoring the API.",
                id: `asst-mock-${Date.now()}`,
                createdAt: new Date().toISOString(),
            });

            audio.play().catch(e => console.error("[Mock] Play failed", e));
        }, 1000); // 1s delay as requested
    };

    // ── Start Audio Monitor (VAD) ──
    const startVAD = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            store.getState().setUserMediaStream(stream);
            
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.2;
            src.connect(analyser);
            analyserRef.current = analyser;

            const buf = new Uint8Array(analyser.frequencyBinCount);
            isSpeakingRef.current = false;

            activityCheckRef.current = setInterval(() => {
                if (isPlayingRef.current) return; // Ignore input while playing response

                analyser.getByteFrequencyData(buf);
                let sum = 0;
                for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
                const rms = Math.sqrt(sum / buf.length);
                
                // Simple threshold
                if (rms > 20) {
                    if (!isSpeakingRef.current) {
                        console.log("[Mock] Speech started (RMS:", rms.toFixed(1), ")");
                        isSpeakingRef.current = true;
                    }
                    lastActivityRef.current = Date.now();
                } else {
                    if (isSpeakingRef.current && (Date.now() - lastActivityRef.current > 1000)) {
                        console.log("[Mock] Silence detected, triggering response");
                        isSpeakingRef.current = false;
                        playMockResponse();
                    }
                }
            }, 100);

            store.getState().setConnected(true);
            console.log("[Mock] VAD Started");

        } catch (e) {
            console.error("[Mock] VAD Init failed", e);
        }
    };

    // ── Cleanup ──
    const cleanup = () => {
        if (activityCheckRef.current) clearInterval(activityCheckRef.current);
        if (audioCtxRef.current) audioCtxRef.current.close().catch(()=> { /* ignore */ });
        if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach(t => t.stop());
        
        store.getState().setConnected(false);
        store.getState().setLeiaSpeaking(false);
        store.getState().setLeiaGenerating(false);
        disconnectLipsyncInput();
        
        if (leiaAudioRef.current) {
            leiaAudioRef.current.pause();
            leiaAudioRef.current.remove();
        }
        isPlayingRef.current = false;
    };

    // ── Effect: Mount/Unmount ──
    useEffect(() => {
        if (!enabled) {
            cleanup();
            return;
        }

        // Setup hidden audio element for events & lipsync
        const audio = document.createElement('audio');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        leiaAudioRef.current = audio;

        // Connect to lipsync when playing
        const onPlaying = () => {
            console.log("[Mock] Audio playing, connecting lipsync");
            store.getState().setLeiaSpeaking(true);
            connectAudioToLipsync(audio);
        };
        const onEnded = () => {
            console.log("[Mock] Audio ended");
            store.getState().setLeiaSpeaking(false);
            isPlayingRef.current = false;
        };
        
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('ended', onEnded);

        startVAD();

        return () => {
            audio.removeEventListener('playing', onPlaying);
            audio.removeEventListener('ended', onEnded);
            cleanup();
        };
    }, [enabled, sessionId]);
}
