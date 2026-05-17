import { useCallback, useEffect, useRef } from "react";
import { isDebugAIModeClient } from "@/config/debug";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";
import { useRealtimeConnection } from "./realtime-audio/useRealtimeConnection";
import { useRealtimeMicrophone } from "./realtime-audio/useRealtimeMicrophone";
import { useRealtimePlayback } from "./realtime-audio/useRealtimePlayback";
import { useMockAudio } from "./use-mock-audio";

/**
 * useRealtimeAudio
 *
 * Orquestra o áudio em modo realtime delegando responsabilidades para hooks
 * especializados: playback, microfone/VAD e conexão com API.
 */
export function useRealtimeAudio(sessionId: string, enabled: boolean) {
	const store = useAudioStore;
	const isMuted = useAudioStore((s) => s.isMuted);
	const isInteractionLocked = useChatStore((s) => s.isInteractionLocked);
	const isDebugMode = isDebugAIModeClient();
	const debugEnabled = enabled && isDebugMode;
	const realtimeEnabled = enabled && !isDebugMode;

	const sessionIdRef = useRef(sessionId);
	const isGeneratingRef = useRef(false);
	const micInputStreamRef = useRef<MediaStream | null>(null);
	const applyMicGateRef = useRef<() => void>(() => {});

	useEffect(() => {
		sessionIdRef.current = sessionId;
	}, [sessionId]);

	// ── Track first user gesture so microphone permission can be requested ──
	useEffect(() => {
		let disposed = false;
		const events = ["click", "touchstart", "keydown"] as const;

		const handleInteraction = () => {
			if (disposed) return;
			const state = useAudioStore.getState();
			if (!state.hasUserInteracted) {
				state.setHasUserInteracted();
			}
			disposed = true;
			events.forEach((e) => {
				window.removeEventListener(e, handleInteraction);
			});
		};

		events.forEach((e) => {
			window.addEventListener(e, handleInteraction);
		});
		return () => {
			disposed = true;
			events.forEach((e) => {
				window.removeEventListener(e, handleInteraction);
			});
		};
	}, []);

	const setLeiaSpeaking = useCallback(
		(next: boolean) => {
			const state = store.getState();
			if (state.isLeiaSpeaking !== next) {
				state.setLeiaSpeaking(next);
			}
		},
		[store],
	);

	const setLeiaGenerating = useCallback(
		(next: boolean) => {
			const state = store.getState();
			if (state.isLeiaGenerating !== next) {
				state.setLeiaGenerating(next);
			}
		},
		[store],
	);

	const playback = useRealtimePlayback({
		isGeneratingRef,
		onLeiaSpeakingChange: setLeiaSpeaking,
	});

	const handleOutboundTrackUpdated = useCallback(() => {
		applyMicGateRef.current();
	}, []);

	const getCurrentInputStream = useCallback(
		() => micInputStreamRef.current,
		[],
	);

	const connection = useRealtimeConnection({
		sessionIdRef,
		getCurrentInputStream,
		onRemoteStream: playback.attachRemoteStream,
		onConnectionReset: playback.resetPlayback,
		onLeiaSpeakingChange: setLeiaSpeaking,
		onLeiaGeneratingChange: setLeiaGenerating,
		isGeneratingRef,
		onOutboundTrackUpdated: handleOutboundTrackUpdated,
	});

	const handleInputStreamChanged = useCallback(
		(stream: MediaStream | null) => {
			micInputStreamRef.current = stream;
			connection.syncMicTrackToPeer(stream);
		},
		[connection.syncMicTrackToPeer],
	);

	const microphone = useRealtimeMicrophone({
		enabled: realtimeEnabled,
		isMuted,
		isInteractionLocked,
		onInputStreamChanged: handleInputStreamChanged,
		getOutboundTrack: connection.getOutboundMicTrack,
	});

	applyMicGateRef.current = microphone.applyUserMicGate;

	const toggleMuteFn = useCallback(() => {
		if (useChatStore.getState().isInteractionLocked) return;
		const currentMuted = store.getState().isMuted;
		const nextMuted = !currentMuted;
		store.getState().setMuted(nextMuted);
		console.log("[Mic] Toggle mute", {
			previousMuted: currentMuted,
			nextMuted,
		});
		if (nextMuted) {
			microphone.resetSpeechState();
		}
		microphone.applyUserMicGate();
	}, [microphone.applyUserMicGate, microphone.resetSpeechState, store]);

	const sendTextMessageFn = useCallback(
		(text: string) => {
			if (useChatStore.getState().isInteractionLocked) return;
			connection.sendTextMessage(text);
		},
		[connection.sendTextMessage],
	);

	useEffect(() => {
		store.getState().setToggleMute(toggleMuteFn);
		store.getState().setSendTextMessage(sendTextMessageFn);
	}, [sendTextMessageFn, store, toggleMuteFn]);

	useEffect(() => {
		if (isDebugMode) {
			console.log(
				"[Audio] Debug AI mode is ENABLED - skipping real WebRTC connection",
			);
			connection.disconnect();
			return;
		}

		if (enabled) {
			void connection.connect();
		} else {
			connection.disconnect();
		}

		return () => {
			connection.disconnect();
		};
	}, [connection.connect, connection.disconnect, enabled, isDebugMode]);

	useEffect(() => {
		if (debugEnabled) {
			console.log(
				"[Audio] Mock audio mode activated - enabled:",
				enabled,
				"debugMode:",
				isDebugMode,
			);
		}
	}, [debugEnabled, enabled, isDebugMode]);

	useMockAudio(sessionId, debugEnabled);
}
