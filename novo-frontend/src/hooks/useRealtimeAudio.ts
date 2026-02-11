import { useRef, useEffect } from "react";
import { getRealtimeToken, saveTranscription as saveTranscriptionFn } from "@/server/chat.functions";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";
import { connectAudioToLipsync, disconnectLipsyncInput, initLipsync } from "@/lib/lipsync";
import { useMockAudio } from "./use-mock-audio";
import { isDebugAIModeClient } from "@/config/debug";

/**
 * useRealtimeAudio — manages the WebRTC connection to OpenAI Realtime API.
 *
 * Writes ALL state to Zustand stores (useAudioStore, useChatStore) so that
 * only the specific subscribed components re-render.
 *
 * This hook has ZERO React state — no useState calls — so it never causes
 * its own parent to re-render.
 */
export function useRealtimeAudio(sessionId: string, enabled: boolean) {
    // ── Refs for WebRTC objects ──
    const pcRef = useRef<RTCPeerConnection | null>(null);
    const dcRef = useRef<RTCDataChannel | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const leiaStreamRef = useRef<MediaStream | null>(null);
    const isConnectedRef = useRef(false);
    const isConnectingRef = useRef(false);

    // ── Refs for session / sequence ──
    const sessionIdRef = useRef(sessionId);
    const isGeneratingRef = useRef(false);
    const pendingConfigRef = useRef<Record<string, unknown> | null>(null);

    // ── Audio activity detection refs ──
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activityCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastActivityRef = useRef<number>(0);

    // ── Ref for the <audio> element ──
    const leiaAudioRef = useRef<HTMLAudioElement | null>(null);

    // Keep sessionId ref in sync
    useEffect(() => { sessionIdRef.current = sessionId }, [sessionId]);

    // ── Zustand store actions (stable references) ──
    const store = useAudioStore;
    const chatStore = useChatStore;

    const setLeiaSpeaking = (next: boolean) => {
        const state = store.getState();
        if (state.isLeiaSpeaking !== next) state.setLeiaSpeaking(next);
    };

    const setLeiaGenerating = (next: boolean) => {
        const state = store.getState();
        if (state.isLeiaGenerating !== next) state.setLeiaGenerating(next);
    };

    // ── Save transcription to DB ──
    const saveTranscription = async (text: string, isLeia: boolean) => {
        try {
            await saveTranscriptionFn({ data: { sessionId: sessionIdRef.current, transcript: text, isLeia } });
        } catch (e) {
            console.error("Failed to save transcription:", e);
        }
    };

    // ── Audio activity monitor for lipsync ──
    const startAudioMonitor = () => {
        if (!leiaStreamRef.current) {
            console.log("[Audio] No stream to monitor yet");
            return;
        }
        if (activityCheckRef.current) clearInterval(activityCheckRef.current);

        if (!audioCtxRef.current) {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") ctx.resume();

        if (!analyserRef.current) {
            analyserRef.current = ctx.createAnalyser();
            analyserRef.current.fftSize = 256;
            analyserRef.current.smoothingTimeConstant = 0.3;
        }

        try {
            const src = ctx.createMediaStreamSource(leiaStreamRef.current);
            src.connect(analyserRef.current);
            const buf = new Uint8Array(analyserRef.current.frequencyBinCount);
            lastActivityRef.current = Date.now();

            activityCheckRef.current = setInterval(() => {
                if (!analyserRef.current) return;
                analyserRef.current.getByteFrequencyData(buf);
                let sum = 0;
                for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
                const rms = Math.sqrt(sum / buf.length);
                if (rms > 5) lastActivityRef.current = Date.now();

                if (!isGeneratingRef.current && Date.now() - lastActivityRef.current > 800) {
                    setLeiaSpeaking(false);
                    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
                    if (activityCheckRef.current) { clearInterval(activityCheckRef.current); activityCheckRef.current = null; }
                }
            }, 100);
            console.log("[Audio] Started audio activity monitor");
        } catch (e) {
            console.error("[Audio] Monitor start failed:", e);
        }
    };

    // ── Handle data channel messages ──
    const handleMessage = (event: MessageEvent) => {
        try {
            const evt = JSON.parse(event.data);

            switch (evt.type) {
                case "session.created":
                    console.log("[Audio] Session created, sending config...");
                    if (dcRef.current && pendingConfigRef.current) {
                        const cfg = pendingConfigRef.current as Record<string, unknown>;
                        const audio = cfg.audio as Record<string, Record<string, unknown>> | undefined;
                        const inputCfg = audio?.input as Record<string, unknown> | undefined;
                        const outputCfg = audio?.output as Record<string, unknown> | undefined;
                        dcRef.current.send(JSON.stringify({
                            type: "session.update",
                            session: {
                                type: "realtime",
                                model: (cfg.model as string) || "gpt-realtime",
                                instructions: (cfg.instructions as string) || "Você é LEIA, assistente virtual.",
                                audio: {
                                    input: {
                                        transcription: { model: "whisper-1", language: "pt" },
                                        turn_detection: inputCfg?.turn_detection || {
                                            type: "server_vad", threshold: 0.5,
                                            prefix_padding_ms: 300, silence_duration_ms: 500,
                                        },
                                    },
                                    output: { voice: (outputCfg?.voice as string) || "marin" },
                                },
                            },
                        }));
                        pendingConfigRef.current = null;
                        console.log("[Audio] Session config sent");
                    }
                    break;

                case "conversation.item.input_audio_transcription.completed":
                    if (evt.transcript) {
                        const ts = new Date();
                        chatStore.getState().addRealtimeMessage({
                            role: 'user',
                            content: evt.transcript,
                            id: `user-rt-${ts.getTime()}`,
                            createdAt: ts.toISOString(),
                        });
                        saveTranscription(evt.transcript, false);
                    }
                    break;

                case "response.created":
                    setLeiaGenerating(true);
                    isGeneratingRef.current = true;
                    lastActivityRef.current = Date.now();
                    setLeiaSpeaking(true);
                    break;

                case "response.output_audio_transcript.delta":
                    setLeiaSpeaking(true);
                    break;

                case "response.output_audio_transcript.done":
                    if (evt.transcript) {
                        const ts = new Date();
                        chatStore.getState().addRealtimeMessage({
                            role: 'assistant',
                            content: evt.transcript,
                            id: `asst-rt-${ts.getTime()}`,
                            createdAt: ts.toISOString(),
                        });
                        saveTranscription(evt.transcript, true);
                    }
                    break;

                case "response.output_audio.done":
                case "response.done":
                    console.log("[Audio] Response generation done");
                    setLeiaGenerating(false);
                    isGeneratingRef.current = false;
                    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                    silenceTimerRef.current = setTimeout(() => setLeiaSpeaking(false), 2000);
                    break;

                case "error":
                    console.error("[Audio] Realtime error:", evt.error);
                    break;
            }
        } catch (e) {
            console.error("[Audio] Parse error:", e);
        }
    };

    // ── Connect ──
    const connect = async () => {
        if (isConnectedRef.current || isConnectingRef.current) return;
        isConnectingRef.current = true;

        try {
            console.log("[Audio] Connecting to Realtime API...");

            const { clientSecret, sessionConfig } = await getRealtimeToken({
                data: { sessionId: sessionIdRef.current },
            });
            if (!isConnectingRef.current) return;

            pendingConfigRef.current = sessionConfig;

            const pc = new RTCPeerConnection();
            pcRef.current = pc;

            pc.ontrack = (e) => {
                console.log("[Audio] Remote audio track received");
                const remoteStream = e.streams[0];
                leiaStreamRef.current = remoteStream;
                store.getState().setLeiaAudioStream(remoteStream);

                console.log("[Audio] Remote stream details", {
                    streamId: remoteStream.id,
                    audioTracks: remoteStream.getAudioTracks().map((track) => ({
                        id: track.id,
                        label: track.label,
                        enabled: track.enabled,
                        muted: track.muted,
                        readyState: track.readyState,
                    })),
                });

                // Attach stream to audio element and connect to lipsync
                if (leiaAudioRef.current) {
                    const audioEl = leiaAudioRef.current;
                    audioEl.srcObject = remoteStream;

                    console.log("[Audio] Attached remote stream to hidden audio element", {
                        readyState: audioEl.readyState,
                        paused: audioEl.paused,
                        hasSrcObject: Boolean(audioEl.srcObject),
                        src: audioEl.src || "(empty)",
                    });

                    audioEl.play()
                        .then(() => console.log("[Audio] Hidden audio playback started"))
                        .catch((err) => console.warn('[Audio] Autoplay blocked:', err));

                    const connectNow = () => {
                        const ok = connectAudioToLipsync(audioEl);
                        if (!ok) {
                            console.warn("[Audio] connectAudioToLipsync failed (will retry on media events)");
                        }
                    };

                    connectNow();
                    audioEl.addEventListener("loadedmetadata", connectNow, { once: true });
                    audioEl.addEventListener("canplay", connectNow, { once: true });
                }

                setTimeout(() => startAudioMonitor(), 500);
            };

            // Microphone
            const mic = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            if (!isConnectingRef.current) { for (const t of mic.getTracks()) t.stop(); return; }

            mediaStreamRef.current = mic;
            store.getState().setUserMediaStream(mic);
            pc.addTrack(mic.getAudioTracks()[0], mic);

            // Data channel
            const dc = pc.createDataChannel("oai-events");
            dcRef.current = dc;
            dc.onopen = () => console.log("[Audio] Data channel opened");
            dc.onmessage = handleMessage;
            dc.onerror = (e) => { console.error("[Audio] DC error:", e); };

            // SDP exchange
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (!isConnectingRef.current) return;

            const sdpRes = await fetch(
                "https://api.openai.com/v1/realtime/calls",
                { method: "POST", headers: { Authorization: `Bearer ${clientSecret}`, "Content-Type": "application/sdp" }, body: offer.sdp }
            );
            if (!sdpRes.ok) throw new Error(`SDP error: ${sdpRes.status}`);
            if (!isConnectingRef.current) return;

            await pc.setRemoteDescription({ type: "answer", sdp: await sdpRes.text() });

            isConnectedRef.current = true;
            isConnectingRef.current = false;
            store.getState().setConnected(true);
            console.log("[Audio] WebRTC connected!");
        } catch (error) {
            console.error("[Audio] Connect failed:", error);
            isConnectingRef.current = false;
        }
    };

    // ── Disconnect ──
    const disconnect = () => {
        if (!isConnectedRef.current && !isConnectingRef.current) return;
        console.log("[Audio] Disconnecting...");

        isConnectingRef.current = false;

        if (activityCheckRef.current) { clearInterval(activityCheckRef.current); activityCheckRef.current = null; }
        if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
        if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; analyserRef.current = null; }
        if (dcRef.current) { dcRef.current.close(); dcRef.current = null; }
        if (pcRef.current) { pcRef.current.close(); pcRef.current = null; }
        if (mediaStreamRef.current) { for (const t of mediaStreamRef.current.getTracks()) t.stop(); mediaStreamRef.current = null; }
        disconnectLipsyncInput();

        leiaStreamRef.current = null;
        isConnectedRef.current = false;
        store.getState().reset();
    };

    // ── Toggle mute ──
    const toggleMuteFn = () => {
        if (mediaStreamRef.current) {
            const track = mediaStreamRef.current.getAudioTracks()[0];
            if (track) {
                track.enabled = !track.enabled;
                store.getState().setMuted(!track.enabled);
            }
        }
    };

    // ── Send text in audio mode ──
    const sendTextMessageFn = (text: string) => {
        if (!isConnectedRef.current || !dcRef.current) return;
        try {
            dcRef.current.send(JSON.stringify({
                type: "conversation.item.create",
                item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
            }));
            dcRef.current.send(JSON.stringify({ type: "response.create" }));
        } catch (e) { console.error("[Audio] Send text failed:", e); }
    };

    // ── Register imperative actions in the store ──
    useEffect(() => {
        store.getState().setToggleMute(toggleMuteFn);
        store.getState().setSendTextMessage(sendTextMessageFn);
    }, []);

    // ── Create the hidden <audio> element and init lipsync on mount ──
    useEffect(() => {
        if (typeof window === 'undefined') return;

        // Create hidden audio element for LEIA's voice
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', '');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        leiaAudioRef.current = audio;

        const onPlaying = () => console.log("[Audio] Hidden audio event: playing");
        const onLoadedMetadata = () => console.log("[Audio] Hidden audio event: loadedmetadata");
        const onPause = () => console.log("[Audio] Hidden audio event: pause");
        const onEnded = () => console.log("[Audio] Hidden audio event: ended");
        const onError = () => console.error("[Audio] Hidden audio event: error", audio.error);

        audio.addEventListener("playing", onPlaying);
        audio.addEventListener("loadedmetadata", onLoadedMetadata);
        audio.addEventListener("pause", onPause);
        audio.addEventListener("ended", onEnded);
        audio.addEventListener("error", onError);

        // Start loading wawa-lipsync in the background
        initLipsync();

        return () => {
            audio.removeEventListener("playing", onPlaying);
            audio.removeEventListener("loadedmetadata", onLoadedMetadata);
            audio.removeEventListener("pause", onPause);
            audio.removeEventListener("ended", onEnded);
            audio.removeEventListener("error", onError);
            audio.pause();
            audio.srcObject = null;
            audio.remove();
            leiaAudioRef.current = null;
        };
    }, []);

    // ── Lifecycle: connect/disconnect based on enabled ──
    useEffect(() => {
        const debugMode = isDebugAIModeClient();
        
        if (debugMode) {
            console.log("[Audio] Debug AI mode is ENABLED - skipping real WebRTC connection");
            return;
        }

        if (enabled) {
            connect();
        } else {
            disconnect();
        }
        return () => { disconnect(); };
    }, [enabled]);

    // ── Debug Mode Hook ──
    // always called, but internally checks if enabled && debug AI mode is on
    const debugEnabled = enabled && isDebugAIModeClient();
    
    useEffect(() => {
        if (debugEnabled) {
            console.log("[Audio] Mock audio mode activated - enabled:", enabled, "debugMode:", isDebugAIModeClient());
        }
    }, [debugEnabled]);

    useMockAudio(sessionId, debugEnabled);
}
