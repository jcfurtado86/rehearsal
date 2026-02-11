import { useState, useRef, useCallback, useEffect } from "react";
import { getRealtimeToken, saveTranscription as saveTranscriptionFn } from "@/server/chat.functions";

interface UseRealtimeAudioProps {
  sessionId: string;
  enabled?: boolean;
  onTranscriptDelta?: (delta: string, isLeia: boolean) => void;
  onTranscriptComplete?: (transcript: string, isLeia: boolean, timestamp: Date, sequence: number) => void;
  onError?: (error: Error) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export const useRealtimeAudio = ({
  sessionId,
  enabled = false,
  onTranscriptDelta,
  onTranscriptComplete,
  onError,
  onConnectionChange,
}: UseRealtimeAudioProps) => {
  // ── State ──
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLeiaSpeaking, setIsLeiaSpeaking] = useState(false);
  const [isLeiaGenerating, setIsLeiaGenerating] = useState(false);
  const [leiaAudioStream, setLeiaAudioStream] = useState<MediaStream | null>(null);
  const [userMediaStream, setUserMediaStream] = useState<MediaStream | null>(null);

  // ── Refs for WebRTC objects ──
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const leiaStreamRef = useRef<MediaStream | null>(null);
  const isConnectedRef = useRef(false);
  const isConnectingRef = useRef(false);

  // ── Refs for callbacks (breaks dependency cascades) ──
  const onTranscriptDeltaRef = useRef(onTranscriptDelta);
  const onTranscriptCompleteRef = useRef(onTranscriptComplete);
  const onErrorRef = useRef(onError);
  const onConnectionChangeRef = useRef(onConnectionChange);
  const sessionIdRef = useRef(sessionId);

  useEffect(() => {
    onTranscriptDeltaRef.current = onTranscriptDelta;
    onTranscriptCompleteRef.current = onTranscriptComplete;
    onErrorRef.current = onError;
    onConnectionChangeRef.current = onConnectionChange;
    sessionIdRef.current = sessionId;
  });

  // ── Audio activity detection ──
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activityCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef<number>(0);
  const isGeneratingRef = useRef(false);
  const pendingConfigRef = useRef<Record<string, unknown> | null>(null);
  const seqRef = useRef(0);

  // ── Save transcription to DB ──
  const saveTranscription = useCallback(async (text: string, isLeia: boolean) => {
    try {
      await saveTranscriptionFn({ data: { sessionId: sessionIdRef.current, transcript: text, isLeia } });
    } catch (e) {
      console.error("Failed to save transcription:", e);
    }
  }, []);

  // ── Audio activity monitor for lipsync ──
  const startAudioMonitor = useCallback(() => {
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
          setIsLeiaSpeaking(false);
          if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
          if (activityCheckRef.current) { clearInterval(activityCheckRef.current); activityCheckRef.current = null; }
        }
      }, 100);
      console.log("[Audio] Started audio activity monitor");
    } catch (e) {
      console.error("[Audio] Monitor start failed:", e);
    }
  }, []);

  // ── Handle data channel messages ──
  const handleMessage = useCallback((event: MessageEvent) => {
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
            const seq = seqRef.current++;
            onTranscriptCompleteRef.current?.(evt.transcript, false, ts, seq);
            saveTranscription(evt.transcript, false);
          }
          break;

        case "response.created":
          setIsLeiaGenerating(true);
          isGeneratingRef.current = true;
          lastActivityRef.current = Date.now();
          setIsLeiaSpeaking(true);
          break;

        case "response.output_audio_transcript.delta":
          setIsLeiaSpeaking(true);
          if (evt.delta) onTranscriptDeltaRef.current?.(evt.delta, true);
          break;

        case "response.output_audio_transcript.done":
          if (evt.transcript) {
            const ts = new Date();
            const seq = seqRef.current++;
            onTranscriptCompleteRef.current?.(evt.transcript, true, ts, seq);
            saveTranscription(evt.transcript, true);
          }
          break;

        case "response.output_audio.done":
        case "response.done":
          console.log("[Audio] Response generation done");
          setIsLeiaGenerating(false);
          isGeneratingRef.current = false;
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => setIsLeiaSpeaking(false), 2000);
          break;

        case "error":
          console.error("[Audio] Realtime error:", evt.error);
          onErrorRef.current?.(new Error(evt.error?.message || "Unknown error"));
          break;
      }
    } catch (e) {
      console.error("[Audio] Parse error:", e);
    }
  }, [saveTranscription]);

  // ── Connect ──
  const connect = useCallback(async () => {
    if (isConnectedRef.current || isConnectingRef.current) return;
    isConnectingRef.current = true;

    try {
      console.log("[Audio] Connecting to Realtime API...");

      const { clientSecret, sessionConfig } = await getRealtimeToken({
        data: { sessionId: sessionIdRef.current },
      });
      if (!isConnectingRef.current) return; // Aborted

      pendingConfigRef.current = sessionConfig;

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      pc.ontrack = (e) => {
        console.log("[Audio] Remote audio track received");
        leiaStreamRef.current = e.streams[0];
        setLeiaAudioStream(e.streams[0]);
        setTimeout(() => startAudioMonitor(), 500);
      };

      // Microphone
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!isConnectingRef.current) { for (const t of mic.getTracks()) t.stop(); return; }

      mediaStreamRef.current = mic;
      setUserMediaStream(mic);
      pc.addTrack(mic.getAudioTracks()[0], mic);

      // Data channel
      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;
      dc.onopen = () => console.log("[Audio] Data channel opened");
      dc.onmessage = handleMessage;
      dc.onerror = (e) => { console.error("[Audio] DC error:", e); onErrorRef.current?.(new Error("Data channel error")); };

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
      setIsConnected(true);
      onConnectionChangeRef.current?.(true);
      console.log("[Audio] WebRTC connected!");
    } catch (error) {
      console.error("[Audio] Connect failed:", error);
      onErrorRef.current?.(error instanceof Error ? error : new Error("Connect failed"));
      isConnectingRef.current = false;
    }
  }, [handleMessage, startAudioMonitor]);

  // ── Disconnect ──
  const disconnect = useCallback(() => {
    if (!isConnectedRef.current && !isConnectingRef.current) return;
    console.log("[Audio] Disconnecting...");

    isConnectingRef.current = false; // Abort any in-progress connect

    if (activityCheckRef.current) { clearInterval(activityCheckRef.current); activityCheckRef.current = null; }
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; analyserRef.current = null; }
    if (dcRef.current) { dcRef.current.close(); dcRef.current = null; }
    if (pcRef.current) { pcRef.current.close(); pcRef.current = null; }
    if (mediaStreamRef.current) { for (const t of mediaStreamRef.current.getTracks()) t.stop(); mediaStreamRef.current = null; }

    leiaStreamRef.current = null;
    setLeiaAudioStream(null);
    setUserMediaStream(null);
    setIsConnected(false);
    setIsLeiaSpeaking(false);
    setIsLeiaGenerating(false);
    isConnectedRef.current = false;
    onConnectionChangeRef.current?.(false);
  }, []);

  // ── Toggle mute ──
  const toggleMute = useCallback(() => {
    if (mediaStreamRef.current) {
      const track = mediaStreamRef.current.getAudioTracks()[0];
      if (track) { track.enabled = !track.enabled; setIsMuted(!track.enabled); }
    }
  }, []);

  // ── Send text in audio mode ──
  const sendTextMessage = useCallback((text: string) => {
    if (!isConnectedRef.current || !dcRef.current) return;
    try {
      dcRef.current.send(JSON.stringify({
        type: "conversation.item.create",
        item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
      }));
      dcRef.current.send(JSON.stringify({ type: "response.create" }));
    } catch (e) { console.error("[Audio] Send text failed:", e); }
  }, []);

  // ── Lifecycle: connect/disconnect based on enabled ──
  useEffect(() => {
    if (enabled) {
      connect();
    } else {
      disconnect();
    }
    return () => { disconnect(); };
  }, [enabled, connect, disconnect]);

  return {
    isConnected, isMuted, isLeiaSpeaking, isLeiaGenerating,
    leiaAudioStream, mediaStream: userMediaStream,
    connect, disconnect, toggleMute, sendTextMessage,
  };
};
