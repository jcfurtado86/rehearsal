import { useState, useRef, useCallback, useEffect } from "react";

interface RealtimeEvent {
  type: string;
  [key: string]: any;
}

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
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLeiaSpeaking, setIsLeiaSpeaking] = useState(false);
  const [isLeiaGenerating, setIsLeiaGenerating] = useState(false); // API says generating
  const [leiaAudioStream, setLeiaAudioStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const leiaAudioStreamRef = useRef<MediaStream | null>(null);

  // Audio activity detection refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioActivityCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastAudioActivityRef = useRef<number>(0);
  const isLeiaGeneratingRef = useRef<boolean>(false); // Ref to avoid stale closure in interval

  const [userTranscriptBuffer, setUserTranscriptBuffer] = useState("");
  const [leiaTranscriptBuffer, setLeiaTranscriptBuffer] = useState("");

  const [conversationHistory, setConversationHistory] = useState<Array<{ text: string, isLeia: boolean }>>([]);

  const sequenceCounterRef = useRef(0);
  const userSequenceRef = useRef<number | null>(null);
  const leiaSequenceRef = useRef<number | null>(null);


  const saveTranscription = useCallback(
    async (transcript: string, isLeia: boolean) => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_APP_BACKEND}/api/v1/realtime/transcriptions/${sessionId}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              transcript,
              isLeia,
            }),
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
      } catch (error) {
        console.error("Failed to save transcription:", error);
        onError?.(
          error instanceof Error ? error : new Error("Failed to save transcription")
        );
      }
    },
    [sessionId, onError]
  );

  const pendingSessionConfigRef = useRef<any>(null);

  /**
   * Start monitoring audio activity to detect when audio actually stops playing
   * This is crucial for keeping lipsync in sync with actual audio output
   */
  const startAudioActivityMonitor = useCallback(() => {
    if (!leiaAudioStreamRef.current) {
      console.log("[Audio] No audio stream to monitor");
      return;
    }

    // Stop any existing monitor
    if (audioActivityCheckRef.current) {
      clearInterval(audioActivityCheckRef.current);
    }

    // Create or reuse audio context
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    const ctx = audioContextRef.current;

    // Resume if suspended
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    // Create analyser if needed
    if (!analyserRef.current) {
      analyserRef.current = ctx.createAnalyser();
      analyserRef.current.fftSize = 256;
      analyserRef.current.smoothingTimeConstant = 0.3;
    }

    try {
      // Connect to audio stream
      const source = ctx.createMediaStreamSource(leiaAudioStreamRef.current);
      source.connect(analyserRef.current);

      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      lastAudioActivityRef.current = Date.now();

      console.log("[Audio] Started audio activity monitor");

      // Check audio activity every 100ms
      audioActivityCheckRef.current = setInterval(() => {
        if (!analyserRef.current) return;

        analyserRef.current.getByteFrequencyData(dataArray);

        // Calculate RMS level
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sum / dataArray.length);

        // If audio level is above threshold, update last activity time
        // Lower threshold to be more sensitive (was 10)
        if (rms > 5) {
          lastAudioActivityRef.current = Date.now();
        }

        // If API is done generating AND we've had silence for 800ms+, stop lipsync
        // Use ref to get current value (avoid stale closure)
        if (!isLeiaGeneratingRef.current) {
          const silenceDuration = Date.now() - lastAudioActivityRef.current;
          if (silenceDuration > 800) {
            console.log(`[Audio] Silence detected for ${silenceDuration}ms (RMS: ${rms.toFixed(1)}) - stopping lipsync`);
            setIsLeiaSpeaking(false);

            // Clear the fallback timeout since we detected silence properly
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }

            // Stop monitoring
            if (audioActivityCheckRef.current) {
              clearInterval(audioActivityCheckRef.current);
              audioActivityCheckRef.current = null;
            }
          }
        }
      }, 100);
    } catch (error) {
      console.error("[Audio] Failed to start activity monitor:", error);
    }
  }, [isLeiaGenerating]);



  const handleDataChannelMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const realtimeEvent: RealtimeEvent = JSON.parse(event.data);
        console.log("Realtime event:", realtimeEvent);

        switch (realtimeEvent.type) {
          // Session created - GA API
          case "session.created":
            console.log("Session created, configuring with LEIA instructions...");
            if (dcRef.current && pendingSessionConfigRef.current) {
              // Send full config with LEIA instructions - GA API structure
              const sessionUpdateEvent = {
                type: "session.update",
                session: {
                  type: 'realtime',
                  model: pendingSessionConfigRef.current.model || 'gpt-realtime',
                  instructions: pendingSessionConfigRef.current.instructions || 'CRITICAL: You MUST speak ONLY in English at all times. ALL your responses MUST be in English.',
                  audio: {
                    input: {
                      transcription: {
                        model: 'whisper-1',
                        language: 'pt',
                      },
                      turn_detection: pendingSessionConfigRef.current.audio?.input?.turn_detection || {
                        type: 'server_vad',
                        threshold: 0.5,
                        prefix_padding_ms: 300,
                        silence_duration_ms: 500,
                      },
                    },
                    output: {
                      voice: pendingSessionConfigRef.current.audio?.output?.voice || 'marin',
                    },
                  },
                },
              };
              try {
                dcRef.current.send(JSON.stringify(sessionUpdateEvent));
                console.log("Full session config sent with LEIA instructions (GA API)");
                pendingSessionConfigRef.current = null; // Clear pending config
              } catch (error) {
                console.error("Failed to send session.update:", error);
              }
            }
            break;

          // User's speech transcription (general event) - assign sequence when user starts
          case "conversation.item.input_audio_transcription":
            console.log("User transcription event:", realtimeEvent);
            // This event comes when user starts speaking - assign sequence here
            if (userSequenceRef.current === null) {
              userSequenceRef.current = sequenceCounterRef.current++;
              console.log("User started speaking with sequence:", userSequenceRef.current);
            }
            break;

          // User's speech transcription (incremental)
          case "conversation.item.input_audio_transcription.delta":
            console.log("User transcription delta:", realtimeEvent.delta);
            if (realtimeEvent.delta) {
              // Assign sequence number if not already assigned
              if (userSequenceRef.current === null) {
                userSequenceRef.current = sequenceCounterRef.current++;
                console.log("User transcription started with sequence:", userSequenceRef.current);
              }
              setUserTranscriptBuffer((prev) => prev + realtimeEvent.delta);
              onTranscriptDelta?.(realtimeEvent.delta, false);
            }
            break;

          // User's speech transcription (complete)
          case "conversation.item.input_audio_transcription.completed":
            console.log("User transcription completed:", realtimeEvent.transcript);
            if (realtimeEvent.transcript) {
              const fullTranscript = realtimeEvent.transcript;
              const timestamp = new Date();
              const sequence = userSequenceRef.current ?? sequenceCounterRef.current++;
              console.log("User transcription completed with sequence:", sequence);
              // Add to conversation history
              setConversationHistory(prev => [...prev, { text: fullTranscript, isLeia: false }]);
              onTranscriptComplete?.(fullTranscript, false, timestamp, sequence);
              // Save to database
              saveTranscription(fullTranscript, false);
              // Clear buffer and sequence
              setUserTranscriptBuffer("");
              userSequenceRef.current = null;
            }
            break;

          // Response started - LEIA is starting to respond
          case "response.created":
            console.log("[Audio] LEIA response created - starting generation");
            setIsLeiaGenerating(true); // API is generating
            isLeiaGeneratingRef.current = true; // Update ref for interval callback
            lastAudioActivityRef.current = Date.now(); // Reset audio activity timer
            setIsLeiaSpeaking(true); // Start speaking state immediately when response starts
            // Assign sequence to LEIA when response is created
            if (leiaSequenceRef.current === null) {
              if (userSequenceRef.current === null) {
                console.warn("User sequence not assigned yet, assigning now");
                userSequenceRef.current = sequenceCounterRef.current++;
              }
              leiaSequenceRef.current = sequenceCounterRef.current++;
              console.log("LEIA response started with sequence:", leiaSequenceRef.current);
            }
            break;

          // LEIA's response transcription (incremental) - GA API event name
          case "response.output_audio_transcript.delta":
            console.log("LEIA transcription delta:", realtimeEvent.delta);
            setIsLeiaSpeaking(true); // Ensure speaking state is true during transcription
            if (realtimeEvent.delta) {
              // Assign sequence number if not already assigned
              if (leiaSequenceRef.current === null) {
                leiaSequenceRef.current = sequenceCounterRef.current++;
                console.log("LEIA transcription started with sequence:", leiaSequenceRef.current);
              }
              setLeiaTranscriptBuffer((prev) => prev + realtimeEvent.delta);
              onTranscriptDelta?.(realtimeEvent.delta, true);
            }
            break;

          // LEIA's response transcription (complete) - GA API event name
          case "response.output_audio_transcript.done":
            console.log("LEIA transcription done:", realtimeEvent.transcript);
            if (realtimeEvent.transcript) {
              const fullTranscript = realtimeEvent.transcript;
              const timestamp = new Date();
              const sequence = leiaSequenceRef.current ?? sequenceCounterRef.current++;
              console.log("LEIA transcription completed with sequence:", sequence);
              // Add to conversation history
              setConversationHistory(prev => [...prev, { text: fullTranscript, isLeia: true }]);
              onTranscriptComplete?.(fullTranscript, true, timestamp, sequence);
              // Save to database
              saveTranscription(fullTranscript, true);
              // Clear buffer and sequence
              setLeiaTranscriptBuffer("");
              leiaSequenceRef.current = null;
            }
            break;

          // Response audio - LEIA is speaking - GA API event name
          // Note: In WebRTC mode, actual audio data delta events might not be sent to save bandwidth
          // but we listen for them anyway. State is also managed by response.created/done.
          case "response.output_audio.delta":
            setIsLeiaSpeaking(true);
            break;

          // Response completed - LEIA finished GENERATING (not playing!) - GA API event names
          case "response.output_audio.done":
          case "response.done":
            console.log("[Audio] LEIA response done - generation complete (audio may still be playing)");
            setIsLeiaGenerating(false);
            isLeiaGeneratingRef.current = false; // Update ref for interval callback
            // DON'T set isLeiaSpeaking to false here!
            // Audio is still in the WebRTC buffer and playing.
            // The audio activity monitor will detect when audio actually stops.
            // Set a fallback timeout in case audio detection fails
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
            }
            silenceTimerRef.current = setTimeout(() => {
              console.log("[Audio] Fallback timeout - stopping lipsync after 2s");
              setIsLeiaSpeaking(false);
            }, 2000); // 2 second fallback max
            break;

          // GA API: New conversation item events
          case "conversation.item.added":
            console.log("Conversation item added:", realtimeEvent.item);
            break;

          case "conversation.item.done":
            console.log("Conversation item done:", realtimeEvent.item);
            break;

          // Error handling
          case "error":
            console.error("OpenAI Realtime error:", realtimeEvent.error);
            onError?.(
              new Error(
                realtimeEvent.error?.message || "Unknown Realtime API error"
              )
            );
            break;

          default:
            // Log other interesting events to help debugging
            if (realtimeEvent.type.startsWith("conversation") || realtimeEvent.type.startsWith("response") || realtimeEvent.type.startsWith("session")) {
              console.log(`[Event] ${realtimeEvent.type}`, realtimeEvent);
            }
        }
      } catch (error) {
        console.error("Error parsing data channel message:", error);
        onError?.(
          error instanceof Error
            ? error
            : new Error("Failed to parse data channel message")
        );
      }
    },
    [onTranscriptDelta, onTranscriptComplete, onError, saveTranscription]
  );

  const connect = useCallback(async () => {
    if (!enabled || isConnected) return;

    try {
      console.log("Connecting to Realtime API (GA)...");

      // Step 1: Get ephemeral client secret from backend
      console.log("Getting ephemeral client secret from backend...");
      const tokenResponse = await fetch(
        `${import.meta.env.VITE_APP_BACKEND}/api/v1/realtime/session`,
        {
          method: 'POST',
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": sessionId,
          },
          body: JSON.stringify({}),
        }
      );

      if (!tokenResponse.ok) {
        throw new Error(`HTTP error! status: ${tokenResponse.status}`);
      }

      const { clientSecret, sessionConfig } = await tokenResponse.json();
      console.log("Got ephemeral client secret");

      // Store session config to apply after session.created event
      pendingSessionConfigRef.current = sessionConfig;

      // Step 2: Create WebRTC peer connection
      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      if (!audioElementRef.current) {
        audioElementRef.current = document.createElement("audio");
        audioElementRef.current.autoplay = true;
      }

      pc.ontrack = (e) => {
        console.log("[Audio] Received remote audio track");
        leiaAudioStreamRef.current = e.streams[0];
        setLeiaAudioStream(e.streams[0]);
        if (audioElementRef.current) {
          audioElementRef.current.srcObject = e.streams[0];
        }
        // Start monitoring audio activity for lipsync synchronization
        // Use setTimeout to allow the stream to initialize
        setTimeout(() => startAudioActivityMonitor(), 100);
      };

      // Step 3: Get microphone access
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = mediaStream;

        const audioTrack = mediaStream.getAudioTracks()[0];
        pc.addTrack(audioTrack, mediaStream);
        console.log("Added microphone track");
      } catch (error) {
        console.error("Failed to get microphone access:", error);
        throw new Error(
          "Microphone access denied. Please grant microphone permissions."
        );
      }

      // Step 4: Create data channel
      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;

      dc.onopen = () => {
        console.log("Data channel opened");
      };

      dc.onmessage = handleDataChannelMessage;

      dc.onerror = (error) => {
        console.error("Data channel error:", error);
        onError?.(new Error("Data channel error"));
      };

      // Step 5: Create SDP offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      console.log("Created SDP offer, sending to OpenAI directly...");

      // Step 6: Send SDP to OpenAI directly using ephemeral key (GA API)
      const sdpResponse = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${clientSecret}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
      });

      if (!sdpResponse.ok) {
        const errorText = await sdpResponse.text();
        console.error("OpenAI SDP exchange error:", sdpResponse.status, errorText);
        throw new Error(`OpenAI Realtime API error: ${sdpResponse.status}`);
      }

      const sdpAnswer = await sdpResponse.text();

      const answer: RTCSessionDescriptionInit = {
        type: "answer",
        sdp: sdpAnswer,
      };
      await pc.setRemoteDescription(answer);

      console.log("WebRTC connection established (GA API)");
      setIsConnected(true);
      onConnectionChange?.(true);
    } catch (error) {
      console.error("Failed to connect to Realtime API:", error);
      disconnect();
      onError?.(
        error instanceof Error ? error : new Error("Failed to connect")
      );
    }
  }, [
    enabled,
    sessionId,
    isConnected,
    handleDataChannelMessage,
    onError,
    onConnectionChange,
  ]);

  const disconnect = useCallback(() => {
    console.log("Disconnecting from Realtime API...");

    // Cleanup audio activity monitor
    if (audioActivityCheckRef.current) {
      clearInterval(audioActivityCheckRef.current);
      audioActivityCheckRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => { });
      audioContextRef.current = null;
      analyserRef.current = null;
    }

    if (dcRef.current) {
      dcRef.current.close();
      dcRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (leiaAudioStreamRef.current) {
      leiaAudioStreamRef.current = null;
      setLeiaAudioStream(null);
    }

    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.srcObject = null;
    }

    setIsConnected(false);
    setIsLeiaSpeaking(false);
    setIsLeiaGenerating(false);
    onConnectionChange?.(false);
  }, [onConnectionChange]);

  /**
   * Toggle microphone mute
   */
  const toggleMute = useCallback(() => {
    if (mediaStreamRef.current) {
      const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  }, []);

  /**
   * Send text message via data channel
   */
  const sendTextMessage = useCallback(
    (text: string) => {
      if (!isConnected || !dcRef.current) {
        console.warn("Cannot send message: not connected");
        return;
      }

      const event = {
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [
            {
              type: "input_text",
              text,
            },
          ],
        },
      };

      try {
        dcRef.current.send(JSON.stringify(event));
        console.log("Sent text message:", text);
      } catch (error) {
        console.error("Failed to send text message:", error);
        onError?.(
          error instanceof Error
            ? error
            : new Error("Failed to send text message")
        );
      }
    },
    [isConnected, onError]
  );

  /**
   * Auto-connect when enabled
   */
  useEffect(() => {
    if (enabled && !isConnected) {
      connect();
    }

    return () => {
      if (isConnected) {
        disconnect();
      }
    };
  }, [enabled]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    isMuted,
    isLeiaSpeaking,
    userTranscriptBuffer,
    leiaTranscriptBuffer,
    conversationHistory,
    connect,
    disconnect,
    toggleMute,
    sendTextMessage,
    audioElement: audioElementRef.current,
    mediaStream: mediaStreamRef.current,
    leiaAudioStream,
  };
};
