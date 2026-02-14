import type { MutableRefObject } from "react";
import { useCallback, useRef } from "react";
import {
	getRealtimeToken,
	saveTranscription as saveTranscriptionFn,
} from "@/server/chat.functions";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";

interface UseRealtimeConnectionOptions {
	sessionIdRef: MutableRefObject<string>;
	getCurrentInputStream: () => MediaStream | null;
	onRemoteStream: (stream: MediaStream) => void;
	onConnectionReset: () => void;
	onLeiaSpeakingChange: (next: boolean) => void;
	onLeiaGeneratingChange: (next: boolean) => void;
	isGeneratingRef: MutableRefObject<boolean>;
	onOutboundTrackUpdated: () => void;
}

export function useRealtimeConnection({
	sessionIdRef,
	getCurrentInputStream,
	onRemoteStream,
	onConnectionReset,
	onLeiaSpeakingChange,
	onLeiaGeneratingChange,
	isGeneratingRef,
	onOutboundTrackUpdated,
}: UseRealtimeConnectionOptions) {
	const pcRef = useRef<RTCPeerConnection | null>(null);
	const dcRef = useRef<RTCDataChannel | null>(null);
	const micSenderRef = useRef<RTCRtpSender | null>(null);
	const outboundMicStreamRef = useRef<MediaStream | null>(null);
	const outboundMicTrackRef = useRef<MediaStreamTrack | null>(null);
	const isConnectedRef = useRef(false);
	const isConnectingRef = useRef(false);
	const dataChannelOpenRef = useRef(false);
	const pendingConfigRef = useRef<Record<string, unknown> | null>(null);
	const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const setBootError = useCallback((message: string) => {
		useAudioStore.getState().setAudioInitError(message);
	}, []);

	const addLiveMessage = useCallback(
		(message: {
			id: string;
			role: "user" | "assistant";
			content: string;
			createdAt: string;
		}) => {
			const state = useChatStore.getState();
			const last = state.messages[state.messages.length - 1];
			if (
				last &&
				last.role === message.role &&
				last.content === message.content
			) {
				const dt =
					Math.abs(
						new Date(last.createdAt).getTime() -
							new Date(message.createdAt).getTime(),
					) || 0;
				if (dt < 5000) return;
			}
			state.addRealtimeMessage(message, "live");
		},
		[],
	);

	const saveTranscription = useCallback(
		async (text: string, isLeia: boolean) => {
			try {
				await saveTranscriptionFn({
					data: { sessionId: sessionIdRef.current, transcript: text, isLeia },
				});
			} catch (e) {
				console.error("Failed to save transcription:", e);
			}
		},
		[sessionIdRef],
	);

	const syncMicTrackToPeer = useCallback(
		(stream: MediaStream | null) => {
			const pc = pcRef.current;
			if (!pc) return;

			const sourceTrack = stream?.getAudioTracks()?.[0] ?? null;
			const track = sourceTrack ? sourceTrack.clone() : null;
			if (!track) {
				if (micSenderRef.current) {
					void micSenderRef.current.replaceTrack(null);
				}
				if (outboundMicTrackRef.current) {
					outboundMicTrackRef.current.stop();
					outboundMicTrackRef.current = null;
				}
				outboundMicStreamRef.current = null;
				return;
			}

			if (outboundMicTrackRef.current) {
				outboundMicTrackRef.current.stop();
			}
			outboundMicTrackRef.current = track;
			outboundMicStreamRef.current = new MediaStream([track]);

			if (micSenderRef.current) {
				void micSenderRef.current.replaceTrack(track);
			} else {
				micSenderRef.current = pc.addTrack(track, outboundMicStreamRef.current);
			}
			onOutboundTrackUpdated();
		},
		[onOutboundTrackUpdated],
	);

	const handleMessage = useCallback(
		(event: MessageEvent) => {
			try {
				const evt = JSON.parse(event.data);
				const isLocked = useChatStore.getState().isInteractionLocked;

				switch (evt.type) {
					case "session.created":
						console.log("[Audio] Session created, sending config...");
						if (dcRef.current && pendingConfigRef.current) {
							const cfg = pendingConfigRef.current as Record<string, unknown>;
							const audio = cfg.audio as
								| Record<string, Record<string, unknown>>
								| undefined;
							const inputCfg = audio?.input as
								| Record<string, unknown>
								| undefined;
							const outputCfg = audio?.output as
								| Record<string, unknown>
								| undefined;
							dcRef.current.send(
								JSON.stringify({
									type: "session.update",
									session: {
										type: "realtime",
										model: (cfg.model as string) || "gpt-realtime",
										instructions:
											(cfg.instructions as string) ||
											"Você é LEIA, assistente virtual.",
										audio: {
											input: {
												transcription: { model: "whisper-1", language: "pt" },
												turn_detection: inputCfg?.turn_detection || {
													type: "server_vad",
													threshold: 0.5,
													prefix_padding_ms: 300,
													silence_duration_ms: 500,
												},
											},
											output: {
												voice: (outputCfg?.voice as string) || "marin",
											},
										},
									},
								}),
							);
							pendingConfigRef.current = null;
							console.log("[Audio] Session config sent");
						}
						break;

					case "conversation.item.input_audio_transcription.completed":
						if (isLocked) break;
						if (evt.transcript) {
							const ts = new Date();
							addLiveMessage({
								role: "user",
								content: evt.transcript,
								id: `user-rt-${ts.getTime()}`,
								createdAt: ts.toISOString(),
							});
							void saveTranscription(evt.transcript, false);
						}
						break;

					case "response.created":
						if (isLocked) break;
						onLeiaGeneratingChange(true);
						isGeneratingRef.current = true;
						onLeiaSpeakingChange(true);
						break;

					case "response.output_audio_transcript.delta":
						if (isLocked) break;
						onLeiaSpeakingChange(true);
						break;

					case "response.output_audio_transcript.done":
						if (isLocked) break;
						if (evt.transcript) {
							const ts = new Date();
							addLiveMessage({
								role: "assistant",
								content: evt.transcript,
								id: `asst-rt-${ts.getTime()}`,
								createdAt: ts.toISOString(),
							});
							void saveTranscription(evt.transcript, true);
						}
						break;

					case "response.output_audio.done":
					case "response.done":
						console.log("[Audio] Response generation done");
						onLeiaGeneratingChange(false);
						isGeneratingRef.current = false;
						if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
						silenceTimerRef.current = setTimeout(
							() => onLeiaSpeakingChange(false),
							2000,
						);
						break;

					case "error":
						console.error("[Audio] Realtime error:", evt.error);
						if (!useAudioStore.getState().isApiReady) {
							setBootError("Falha ao inicializar conexão de áudio.");
						}
						break;
				}
			} catch (e) {
				console.error("[Audio] Parse error:", e);
			}
		},
		[
			addLiveMessage,
			isGeneratingRef,
			onLeiaGeneratingChange,
			onLeiaSpeakingChange,
			saveTranscription,
			setBootError,
		],
	);

	const waitForDataChannelOpen = useCallback(
		async (dc: RTCDataChannel, timeoutMs: number) => {
			if (dc.readyState === "open") return;
			await new Promise<void>((resolve, reject) => {
				const timeout = setTimeout(() => {
					cleanup();
					reject(new Error("Timeout ao abrir canal de dados"));
				}, timeoutMs);
				const cleanup = () => {
					clearTimeout(timeout);
					dc.removeEventListener("open", onOpen);
					dc.removeEventListener("error", onError);
				};
				const onOpen = () => {
					cleanup();
					resolve();
				};
				const onError = () => {
					cleanup();
					reject(new Error("Falha ao abrir canal de dados"));
				};
				dc.addEventListener("open", onOpen);
				dc.addEventListener("error", onError);
			});
		},
		[],
	);

	const connect = useCallback(async () => {
		if (isConnectedRef.current || isConnectingRef.current) return;
		isConnectingRef.current = true;
		useAudioStore.getState().setApiConnecting(true);
		useAudioStore.getState().setApiReady(false);
		useAudioStore.getState().setConnected(false);
		useAudioStore.getState().setAudioInitError(null);
		dataChannelOpenRef.current = false;

		try {
			console.log("[Audio] Connecting to Realtime API...");
			const { clientSecret, sessionConfig } = await getRealtimeToken({
				data: { sessionId: sessionIdRef.current },
			});
			if (!isConnectingRef.current) return;

			pendingConfigRef.current = sessionConfig;

			const pc = new RTCPeerConnection();
			pcRef.current = pc;
			syncMicTrackToPeer(getCurrentInputStream());

			pc.ontrack = (e) => {
				console.log("[Audio] Remote audio track received");
				const remoteStream = e.streams[0];
				onRemoteStream(remoteStream);
			};

			const dc = pc.createDataChannel("oai-events");
			dcRef.current = dc;
			dc.onopen = () => {
				dataChannelOpenRef.current = true;
				console.log("[Audio] Data channel opened");
			};
			dc.onmessage = handleMessage;
			dc.onerror = (e) => {
				console.error("[Audio] DC error:", e);
			};

			const offer = await pc.createOffer();
			await pc.setLocalDescription(offer);
			if (!isConnectingRef.current) return;

			const sdpRes = await fetch("https://api.openai.com/v1/realtime/calls", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${clientSecret}`,
					"Content-Type": "application/sdp",
				},
				body: offer.sdp,
			});
			if (!sdpRes.ok) throw new Error(`SDP error: ${sdpRes.status}`);
			if (!isConnectingRef.current) return;

			await pc.setRemoteDescription({
				type: "answer",
				sdp: await sdpRes.text(),
			});
			await waitForDataChannelOpen(dc, 10000);
			if (!isConnectingRef.current) return;

			isConnectedRef.current = true;
			isConnectingRef.current = false;
			useAudioStore.getState().setConnected(true);
			useAudioStore.getState().setApiConnecting(false);
			useAudioStore.getState().setApiReady(true);
			console.log("[Audio] WebRTC connected!");
		} catch (error) {
			console.error("[Audio] Connect failed:", error);
			isConnectingRef.current = false;
			useAudioStore.getState().setApiConnecting(false);
			useAudioStore.getState().setApiReady(false);
			useAudioStore.getState().setConnected(false);
			const message =
				error instanceof Error
					? error.message
					: "Falha ao inicializar conexão de áudio";
			setBootError(message);
		}
	}, [
		getCurrentInputStream,
		handleMessage,
		onRemoteStream,
		sessionIdRef,
		setBootError,
		syncMicTrackToPeer,
		waitForDataChannelOpen,
	]);

	const disconnect = useCallback(() => {
		console.log("[Audio] Disconnecting...");

		isConnectingRef.current = false;
		dataChannelOpenRef.current = false;
		if (silenceTimerRef.current) {
			clearTimeout(silenceTimerRef.current);
			silenceTimerRef.current = null;
		}
		if (dcRef.current) {
			dcRef.current.close();
			dcRef.current = null;
		}
		if (pcRef.current) {
			pcRef.current.close();
			pcRef.current = null;
		}
		micSenderRef.current = null;
		if (outboundMicTrackRef.current) {
			outboundMicTrackRef.current.stop();
			outboundMicTrackRef.current = null;
		}
		outboundMicStreamRef.current = null;
		onConnectionReset();

		isConnectedRef.current = false;
		useAudioStore.getState().resetReadiness();
		useAudioStore.getState().setLeiaGenerating(false);
		useAudioStore.getState().setLeiaSpeaking(false);
		useAudioStore.getState().setMuted(false);
	}, [onConnectionReset]);

	const sendTextMessage = useCallback((text: string) => {
		const chatState = useChatStore.getState();
		if (
			!chatState.isSessionReady ||
			chatState.isInteractionLocked ||
			!isConnectedRef.current ||
			!dcRef.current ||
			!text.trim()
		)
			return;
		try {
			dcRef.current.send(
				JSON.stringify({
					type: "conversation.item.create",
					item: {
						type: "message",
						role: "user",
						content: [{ type: "input_text", text }],
					},
				}),
			);
			dcRef.current.send(JSON.stringify({ type: "response.create" }));
		} catch (e) {
			console.error("[Audio] Send text failed:", e);
		}
	}, []);

	const getOutboundMicTrack = useCallback(
		() => outboundMicTrackRef.current,
		[],
	);

	return {
		connect,
		disconnect,
		sendTextMessage,
		syncMicTrackToPeer,
		getOutboundMicTrack,
	};
}
