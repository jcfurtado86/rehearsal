import { useMicVAD } from "@ricky0123/vad-react";
import { useCallback, useEffect, useRef } from "react";
import { useAudioStore } from "@/stores/audio-store";

interface UseRealtimeMicrophoneOptions {
	enabled: boolean;
	isMuted: boolean;
	isInteractionLocked: boolean;
	onInputStreamChanged: (stream: MediaStream | null) => void;
	getOutboundTrack: () => MediaStreamTrack | null;
}

export function useRealtimeMicrophone({
	enabled,
	isMuted,
	isInteractionLocked,
	onInputStreamChanged,
	getOutboundTrack,
}: UseRealtimeMicrophoneOptions) {
	const isClientSpeakingRef = useRef(false);
	const speechGateUntilRef = useRef(0);
	const speechGateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const vadReadyRef = useRef(false);
	const vadInputStreamRef = useRef<MediaStream | null>(null);
	const lastFrameLogAtRef = useRef(0);
	const isMutedRef = useRef(isMuted);
	const isInteractionLockedRef = useRef(isInteractionLocked);
	const pauseRef = useRef(vadPauseNoop);

	const applyUserMicGate = useCallback(() => {
		const track = getOutboundTrack();
		if (!track) return;
		const inSpeechWindow =
			isClientSpeakingRef.current || Date.now() < speechGateUntilRef.current;
		track.enabled =
			!isMutedRef.current && !isInteractionLockedRef.current && inSpeechWindow;
	}, [getOutboundTrack]);

	const resetSpeechState = useCallback(() => {
		isClientSpeakingRef.current = false;
		speechGateUntilRef.current = 0;
		useAudioStore.getState().setUserSpeaking(false);
		if (speechGateTimerRef.current) {
			clearTimeout(speechGateTimerRef.current);
			speechGateTimerRef.current = null;
		}
	}, []);

	const hasUserInteracted = useAudioStore((s) => s.hasUserInteracted);

	const vad = useMicVAD({
		// Defer actual mic stream acquisition until the first user gesture
		// so getUserMedia is not rejected by the browser’s permission policy.
		startOnLoad: false,
		baseAssetPath: "/",
		onnxWASMBasePath: "/",
		positiveSpeechThreshold: 0.45,
		negativeSpeechThreshold: 0.35,
		redemptionMs: 900,
		preSpeechPadMs: 500,
		minSpeechMs: 250,
		getStream: async () => {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					channelCount: 1,
					echoCancellation: true,
					noiseSuppression: true,
					autoGainControl: true,
				},
			});
			vadInputStreamRef.current = stream;
			useAudioStore.getState().setUserMediaStream(stream);
			onInputStreamChanged(stream);
			applyUserMicGate();
			return stream;
		},
		pauseStream: async (stream) => {
			for (const t of stream.getTracks()) t.stop();
			vadInputStreamRef.current = null;
			useAudioStore.getState().setUserMediaStream(null);
			onInputStreamChanged(null);
			useAudioStore.getState().setUserSpeaking(false);
			useAudioStore.getState().setMicReady(false);
		},
		resumeStream: async () => {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					channelCount: 1,
					echoCancellation: true,
					noiseSuppression: true,
					autoGainControl: true,
				},
			});
			vadInputStreamRef.current = stream;
			useAudioStore.getState().setUserMediaStream(stream);
			onInputStreamChanged(stream);
			applyUserMicGate();
			useAudioStore.getState().setMicReady(true);
			return stream;
		},
		onSpeechStart: () => {
			console.log("[VAD] onSpeechStart");
			isClientSpeakingRef.current = true;
			useAudioStore.getState().setUserSpeaking(true);
			speechGateUntilRef.current = Date.now() + 1200;
			if (speechGateTimerRef.current) {
				clearTimeout(speechGateTimerRef.current);
				speechGateTimerRef.current = null;
			}
			applyUserMicGate();
		},
		onSpeechEnd: (audio) => {
			isClientSpeakingRef.current = false;
			useAudioStore.getState().setUserSpeaking(false);
			speechGateUntilRef.current = Date.now() + 700;
			if (speechGateTimerRef.current) clearTimeout(speechGateTimerRef.current);
			speechGateTimerRef.current = setTimeout(() => {
				applyUserMicGate();
			}, 720);

			const durationFromArrayMs = Math.round((audio.length / 16000) * 1000);
			console.log("[VAD] onSpeechEnd", {
				samples: audio.length,
				durationMs: durationFromArrayMs,
			});
		},
		onVADMisfire: () => {
			console.warn("[VAD] onVADMisfire");
			isClientSpeakingRef.current = false;
			useAudioStore.getState().setUserSpeaking(false);
			speechGateUntilRef.current = Date.now() + 200;
			applyUserMicGate();
		},
		onFrameProcessed: (probabilities) => {
			const now = Date.now();
			if (now - lastFrameLogAtRef.current < 1000) return;
			lastFrameLogAtRef.current = now;
			console.log("[VAD] frame", {
				isSpeech: Number(probabilities.isSpeech.toFixed(3)),
				notSpeech: Number(probabilities.notSpeech.toFixed(3)),
				userSpeaking: isClientSpeakingRef.current,
			});
		},
	});

	useEffect(() => {
		pauseRef.current = vad.pause;
	}, [vad.pause]);

	useEffect(() => {
		isMutedRef.current = isMuted;
		isInteractionLockedRef.current = isInteractionLocked;
		if (isMuted) {
			resetSpeechState();
		}
		applyUserMicGate();
	}, [isMuted, isInteractionLocked, applyUserMicGate, resetSpeechState]);

	useEffect(() => {
		if (!enabled) {
			if (vad.listening) {
				void vad.pause().catch((err) => {
					console.warn("[VAD] pause() failed while disabling:", err);
				});
			}
			vadReadyRef.current = false;
			resetSpeechState();
			useAudioStore.getState().setMicReady(false);
			applyUserMicGate();
			return;
		}

		if (!hasUserInteracted) {
			console.log("[VAD] aguardando interação do usuário para iniciar...");
			return;
		}

		if (vad.loading) {
			console.log("[VAD] aguardando load para iniciar...");
			return;
		}

		if (vad.errored) {
			console.warn("[VAD] erro ao carregar:", vad.errored);
			vadReadyRef.current = false;
			useAudioStore.getState().setMicReady(false);
			return;
		}

		if (vad.listening) {
			vadReadyRef.current = true;
			useAudioStore.getState().setMicReady(true);
			useAudioStore.getState().setAudioInitError(null);
			applyUserMicGate();
			return;
		}

		void vad
			.start()
			.then(() => {
				vadReadyRef.current = true;
				console.log("[VAD] start() ok");
				useAudioStore.getState().setMicReady(true);
				useAudioStore.getState().setAudioInitError(null);
				applyUserMicGate();
			})
			.catch((err) => {
				console.warn("[Audio] VAD client-side indisponível:", err);
				vadReadyRef.current = false;
				useAudioStore.getState().setMicReady(false);
				if (err instanceof DOMException && err.name === "NotAllowedError") {
					useAudioStore
						.getState()
						.setAudioInitError(
							"Microfone bloqueado. Permita o acesso e toque na tela para tentar novamente.",
						);
				} else {
					useAudioStore
						.getState()
						.setAudioInitError(
							err instanceof Error ? err.message : "Erro ao iniciar microfone",
						);
				}
			});
	}, [
		enabled,
		hasUserInteracted,
		vad.loading,
		vad.errored,
		vad.listening,
		vad.start,
		vad.pause,
		applyUserMicGate,
		resetSpeechState,
	]);

	useEffect(() => {
		console.log("[VAD] state snapshot", {
			loading: vad.loading,
			listening: vad.listening,
			userSpeaking: vad.userSpeaking,
			errored: vad.errored,
		});
	}, [vad.loading, vad.listening, vad.userSpeaking, vad.errored]);

	useEffect(() => {
		return () => {
			void pauseRef.current().catch((err) => {
				console.warn("[VAD] pause() cleanup failed:", err);
			});
			console.log("[VAD] pause() cleanup");
			vadReadyRef.current = false;
			resetSpeechState();
			useAudioStore.getState().setMicReady(false);
			onInputStreamChanged(null);
		};
	}, [resetSpeechState, onInputStreamChanged]);

	return {
		applyUserMicGate,
		resetSpeechState,
	};
}

async function vadPauseNoop() {}
