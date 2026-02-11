import { useRef, useEffect, useCallback } from "react";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";
import { getLipsyncManager, initLipsync } from "@/lib/lipsync";

// Mock audio files - these are copied from wawa-lipsync examples
const MOCK_AUDIO_SOURCES = [
    "/audios/welcome-message.mp3",
    "/audios/ElevenLabs_Text_to_Speech_audio.mp3",
    "/audios/OpenAI_Alloy_test.mp3",
    "/audios/ElevenLabs_Emma_vowels.mp3",
    "/audios/ElevenLabs_Liam_vowels.mp3",
    "/audios/ElevenLabs_Emma_consonants.mp3",
    "/audios/ElevenLabs_Liam_consonants.mp3",
];

// Mock responses for the debug mode
const MOCK_RESPONSES = [
    "Olá! Esta é uma resposta de teste do modo de debug. O sistema está funcionando corretamente.",
    "Entendi sua mensagem. No modo offline, estou simulando respostas para facilitar o desenvolvimento.",
    "Oi! Sou a LEIA em modo de desenvolvimento. As respostas são simuladas localmente.",
    "Perfeito! O modo debug está ativo. Posso ajudar com testes de interface.",
];

/**
 * useMockAudio — manages a mocked "Realtime API" connection for debugging.
 * 
 * Uses local audio files with lipsync and local VAD for speech detection.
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

    // Audio element ref for LEIA's voice
    const leiaAudioRef = useRef<HTMLAudioElement | null>(null);

    // Store refs for stable access
    const store = useAudioStore;
    const chatStore = useChatStore;

    // ── Get a random mock response ──
    const getRandomResponse = useCallback(() => {
        return MOCK_RESPONSES[Math.floor(Math.random() * MOCK_RESPONSES.length)];
    }, []);

    // ── Get a random audio file ──
    const getRandomAudio = useCallback(() => {
        return MOCK_AUDIO_SOURCES[Math.floor(Math.random() * MOCK_AUDIO_SOURCES.length)];
    }, []);

    // ── Simulate speaking duration when audio fails ──
    const simulateSpeakingDuration = useCallback(() => {
        console.log("[Mock] Simulating speaking duration (audio unavailable)");
        store.getState().setLeiaSpeaking(true);
        const duration = 2000 + Math.random() * 2000;
        setTimeout(() => {
            console.log("[Mock] Simulated speaking ended");
            store.getState().setLeiaSpeaking(false);
            isPlayingRef.current = false;
        }, duration);
    }, []);

    // ── Helper: Play Mock Audio Response ──
    const playMockResponse = useCallback(() => {
        console.log("[Mock] playMockResponse called, isPlaying:", isPlayingRef.current);
        
        if (isPlayingRef.current) {
            console.log("[Mock] Already playing, skipping");
            return;
        }
        
        console.log("[Mock] Generating response...");
        isPlayingRef.current = true;
        store.getState().setLeiaGenerating(true);

        const ts = new Date();
        // Add fake user message (VAD detected speech)
        chatStore.getState().addRealtimeMessage({
            role: 'user',
            content: "(Debug) Fala detectada pelo microfone...",
            id: `user-mock-${ts.getTime()}`,
            createdAt: ts.toISOString(),
        });

        console.log("[Mock] Added user message, waiting before response...");

        // Simulate "thinking" delay before response
        setTimeout(() => {
            console.log("[Mock] Generating assistant response...");
            store.getState().setLeiaGenerating(false);
            
            // Get random response text
            const responseText = getRandomResponse();
            
            // Add assistant message
            chatStore.getState().addRealtimeMessage({
                role: 'assistant',
                content: responseText,
                id: `asst-mock-${Date.now()}`,
                createdAt: new Date().toISOString(),
            });

            console.log("[Mock] Added assistant message");

            // Play audio file
            const audio = leiaAudioRef.current;
            if (audio) {
                const audioSrc = getRandomAudio();
                console.log("[Mock] Playing audio:", audioSrc);
                audio.src = audioSrc;
                
                // Connect to lipsync manager
                const mgr = getLipsyncManager();
                if (mgr) {
                    try {
                        mgr.connectAudio(audio);
                        console.log("[Mock] Connected audio to lipsync manager");
                    } catch (e) {
                        console.warn("[Mock] Failed to connect to lipsync:", e);
                    }
                }
                
                audio.play()
                    .then(() => {
                        console.log("[Mock] Audio playback started");
                    })
                    .catch((e) => {
                        console.warn("[Mock] Audio play failed:", e);
                        simulateSpeakingDuration();
                    });
            } else {
                console.warn("[Mock] No audio element available");
                simulateSpeakingDuration();
            }
        }, 500);
    }, [getRandomResponse, getRandomAudio, simulateSpeakingDuration]);

    // Store the callback in a ref so the interval always calls the latest version
    const playMockResponseRef = useRef(playMockResponse);
    useEffect(() => {
        playMockResponseRef.current = playMockResponse;
    }, [playMockResponse]);

    // ── Start Audio Monitor (VAD) ──
    const startVAD = useCallback(async () => {
        try {
            console.log("[Mock] Requesting microphone access...");
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            store.getState().setUserMediaStream(stream);
            console.log("[Mock] Microphone access granted");
            
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;

            // Resume AudioContext if suspended (required by browsers after user gesture)
            if (ctx.state === 'suspended') {
                console.log("[Mock] AudioContext suspended, resuming...");
                await ctx.resume();
                console.log("[Mock] AudioContext resumed");
            }
            
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.2;
            src.connect(analyser);
            analyserRef.current = analyser;

            const buf = new Uint8Array(analyser.frequencyBinCount);
            isSpeakingRef.current = false;
            lastActivityRef.current = 0;

            activityCheckRef.current = setInterval(() => {
                if (isPlayingRef.current) return; // Ignore input while playing response

                // Double-check AudioContext state
                if (ctx.state === 'suspended') {
                    ctx.resume().catch(() => { /* ignore */ });
                    return;
                }

                analyser.getByteFrequencyData(buf);
                let sum = 0;
                for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
                const rms = Math.sqrt(sum / buf.length);
                
                // Simple threshold (lowered for sensitivity)
                if (rms > 10) {
                    if (!isSpeakingRef.current) {
                        console.log("[Mock] Speech started (RMS:", rms.toFixed(1), ")");
                        isSpeakingRef.current = true;
                    }
                    lastActivityRef.current = Date.now();
                } else {
                    if (isSpeakingRef.current && lastActivityRef.current > 0 && (Date.now() - lastActivityRef.current > 800)) {
                        console.log("[Mock] Silence detected, triggering response");
                        isSpeakingRef.current = false;
                        // Call via ref to get latest version
                        playMockResponseRef.current();
                    }
                }
            }, 100);

            store.getState().setConnected(true);
            console.log("[Mock] VAD Started successfully - speak into your mic!");

        } catch (e) {
            console.error("[Mock] VAD Init failed:", e);
        }
    }, []);

    // ── Cleanup ──
    const cleanup = useCallback(() => {
        console.log("[Mock] Cleanup called");
        
        if (activityCheckRef.current) {
            clearInterval(activityCheckRef.current);
            activityCheckRef.current = null;
        }
        if (audioCtxRef.current) {
            audioCtxRef.current.close().catch(() => {});
            audioCtxRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(t => t.stop());
            mediaStreamRef.current = null;
        }
        
        store.getState().setConnected(false);
        store.getState().setLeiaSpeaking(false);
        store.getState().setLeiaGenerating(false);
        
        if (leiaAudioRef.current) {
            leiaAudioRef.current.pause();
            leiaAudioRef.current.remove();
            leiaAudioRef.current = null;
        }
        isPlayingRef.current = false;
        isSpeakingRef.current = false;
        lastActivityRef.current = 0;
    }, []);

    // ── Set up toggle mute for debug mode ──
    useEffect(() => {
        if (!enabled) return;

        // Set up mute toggle that works with mock audio
        const toggleMuteFn = () => {
            const stream = mediaStreamRef.current;
            if (stream) {
                const track = stream.getAudioTracks()[0];
                if (track) {
                    track.enabled = !track.enabled;
                    store.getState().setMuted(!track.enabled);
                    console.log("[Mock] Mute toggled:", !track.enabled);
                }
            }
        };

        // Set up send text message for debug mode (triggers mock response)
        const sendTextFn = (text: string) => {
            console.log("[Mock] Text message received:", text);
            if (isPlayingRef.current) return;
            
            isPlayingRef.current = true;
            
            // Add user message
            const ts = new Date();
            chatStore.getState().addRealtimeMessage({
                role: 'user',
                content: text,
                id: `user-text-${ts.getTime()}`,
                createdAt: ts.toISOString(),
            });
            
            store.getState().setLeiaGenerating(true);
            
            setTimeout(() => {
                store.getState().setLeiaGenerating(false);
                
                const responseText = getRandomResponse();
                chatStore.getState().addRealtimeMessage({
                    role: 'assistant',
                    content: responseText,
                    id: `asst-text-${Date.now()}`,
                    createdAt: new Date().toISOString(),
                });
                
                // Play audio
                const audio = leiaAudioRef.current;
                if (audio) {
                    const audioSrc = getRandomAudio();
                    audio.src = audioSrc;
                    
                    const mgr = getLipsyncManager();
                    if (mgr) {
                        try {
                            mgr.connectAudio(audio);
                        } catch (e) {
                            console.warn("[Mock] Lipsync connect failed:", e);
                        }
                    }
                    
                    audio.play().catch(() => {
                        simulateSpeakingDuration();
                    });
                } else {
                    simulateSpeakingDuration();
                }
            }, 500);
        };

        store.getState().setToggleMute(toggleMuteFn);
        store.getState().setSendTextMessage(sendTextFn);
    }, [enabled, getRandomResponse, getRandomAudio, simulateSpeakingDuration]);

    // ── Effect: Mount/Unmount ──
    useEffect(() => {
        console.log("[Mock] useEffect triggered, enabled:", enabled);
        
        if (!enabled) {
            cleanup();
            return;
        }

        // Initialize lipsync
        initLipsync().then(() => {
            console.log("[Mock] Lipsync initialized");
        });

        // Create audio element for LEIA's voice
        const audio = document.createElement('audio');
        audio.style.display = 'none';
        audio.preload = 'auto';
        document.body.appendChild(audio);
        leiaAudioRef.current = audio;
        console.log("[Mock] Created audio element");

        // Audio event handlers
        const onPlaying = () => {
            console.log("[Mock] Audio playing event");
            store.getState().setLeiaSpeaking(true);
        };
        
        const onEnded = () => {
            console.log("[Mock] Audio ended event");
            store.getState().setLeiaSpeaking(false);
            isPlayingRef.current = false;
        };
        
        const onError = (e: Event) => {
            console.warn("[Mock] Audio error:", e);
            store.getState().setLeiaSpeaking(false);
            isPlayingRef.current = false;
        };
        
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);

        // Start VAD
        startVAD();

        return () => {
            console.log("[Mock] useEffect cleanup");
            audio.removeEventListener('playing', onPlaying);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
            cleanup();
        };
    }, [enabled, sessionId, startVAD, cleanup]);
}
