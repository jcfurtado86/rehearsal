import { useMicVAD } from "@ricky0123/vad-react";
import { useCallback, useEffect, useRef } from "react";
import { useAudioStore } from "@/stores/audio-store";

const MICROPHONE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
	channelCount: 1,
	echoCancellation: true,
	noiseSuppression: true,
	autoGainControl: true,
};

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
	const vadInputStreamRef = useRef<MediaStream | null>(null);
	const directMicStreamRef = useRef<MediaStream | null>(null);
	const directMicStartPromiseRef = useRef<Promise<void> | null>(null);
	const lastFrameLogAtRef = useRef(0);
	const isMutedRef = useRef(isMuted);
	const isInteractionLockedRef = useRef(isInteractionLocked);
	const isDirectMicFallbackRef = useRef(false);
	const lifecycleTokenRef = useRef(0);
	const pauseRef = useRef(vadPauseNoop);

	const applyUserMicGate = useCallback(() => {
		const track = getOutboundTrack();
		if (!track) return;
		const inSpeechWindow =
			isClientSpeakingRef.current || Date.now() < speechGateUntilRef.current;
		track.enabled =
			!isMutedRef.current &&
			!isInteractionLockedRef.current &&
			(isDirectMicFallbackRef.current || inSpeechWindow);
	}, [getOutboundTrack]);

	const attachInputStream = useCallback(
		(stream: MediaStream) => {
			useAudioStore.getState().setUserMediaStream(stream);
			onInputStreamChanged(stream);
			applyUserMicGate();
		},
		[applyUserMicGate, onInputStreamChanged],
	);

	const detachInputStream = useCallback(
		(stream: MediaStream | null) => {
			stopMediaStream(stream);
			useAudioStore.getState().setUserMediaStream(null);
			onInputStreamChanged(null);
			useAudioStore.getState().setUserSpeaking(false);
			useAudioStore.getState().setMicReady(false);
		},
		[onInputStreamChanged],
	);

	const detachKnownInputStreams = useCallback(() => {
		const streams = new Set<MediaStream>();
		if (vadInputStreamRef.current) streams.add(vadInputStreamRef.current);
		if (directMicStreamRef.current) streams.add(directMicStreamRef.current);
		for (const stream of streams) {
			stopMediaStream(stream);
		}
		vadInputStreamRef.current = null;
		directMicStreamRef.current = null;
		useAudioStore.getState().setUserMediaStream(null);
		onInputStreamChanged(null);
		useAudioStore.getState().setUserSpeaking(false);
		useAudioStore.getState().setMicReady(false);
	}, [onInputStreamChanged]);

	const requestMicrophoneStream = useCallback(
		() =>
			navigator.mediaDevices.getUserMedia({
				audio: MICROPHONE_AUDIO_CONSTRAINTS,
			}),
		[],
	);

	const requestActiveMicrophoneStream = useCallback(async () => {
		const startToken = lifecycleTokenRef.current;
		const stream = await requestMicrophoneStream();
		if (startToken !== lifecycleTokenRef.current) {
			stopMediaStream(stream);
			throw new Error("Inicialização do microfone cancelada");
		}
		return stream;
	}, [requestMicrophoneStream]);

	const resetSpeechState = useCallback(() => {
		isClientSpeakingRef.current = false;
		speechGateUntilRef.current = 0;
		useAudioStore.getState().setUserSpeaking(false);
		if (speechGateTimerRef.current) {
			clearTimeout(speechGateTimerRef.current);
			speechGateTimerRef.current = null;
		}
	}, []);

	const startDirectMicrophoneFallback = useCallback(
		async (reason: unknown) => {
			if (directMicStartPromiseRef.current) {
				await directMicStartPromiseRef.current;
				return;
			}

			const startToken = lifecycleTokenRef.current;
			const startPromise = (async () => {
				console.warn(
					"[Audio] VAD indisponível; usando microfone direto como fallback:",
					reason,
				);
				isDirectMicFallbackRef.current = true;
				resetSpeechState();

				let stream = vadInputStreamRef.current;
				if (!stream || stream.getAudioTracks().length === 0) {
					stream = await requestActiveMicrophoneStream();
				}

				if (startToken !== lifecycleTokenRef.current) {
					stopMediaStream(stream);
					return;
				}

				directMicStreamRef.current = stream;

				attachInputStream(stream);
				useAudioStore.getState().setMicReady(true);
				useAudioStore.getState().setAudioInitError(null);
				applyUserMicGate();
			})();

			directMicStartPromiseRef.current = startPromise;
			try {
				await startPromise;
			} catch (err) {
				if (startToken !== lifecycleTokenRef.current) return;
				isDirectMicFallbackRef.current = false;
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
				useAudioStore.getState().setMicReady(false);
			} finally {
				directMicStartPromiseRef.current = null;
			}
		},
		[
			applyUserMicGate,
			attachInputStream,
			requestActiveMicrophoneStream,
			resetSpeechState,
		],
	);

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
			const stream = await requestActiveMicrophoneStream();
			vadInputStreamRef.current = stream;
			attachInputStream(stream);
			return stream;
		},
		pauseStream: async (stream) => {
			detachInputStream(stream);
			vadInputStreamRef.current = null;
		},
		resumeStream: async () => {
			const stream = await requestActiveMicrophoneStream();
			vadInputStreamRef.current = stream;
			attachInputStream(stream);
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
			lifecycleTokenRef.current += 1;
			if (vad.listening) {
				void vad.pause().catch((err) => {
					console.warn("[VAD] pause() failed while disabling:", err);
				});
			}
			detachKnownInputStreams();
			isDirectMicFallbackRef.current = false;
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
			void startDirectMicrophoneFallback(vad.errored);
			return;
		}

		if (vad.listening) {
			isDirectMicFallbackRef.current = false;
			useAudioStore.getState().setMicReady(true);
			useAudioStore.getState().setAudioInitError(null);
			applyUserMicGate();
			return;
		}

		const startToken = lifecycleTokenRef.current;
		void vad
			.start()
			.then(() => {
				if (startToken !== lifecycleTokenRef.current) return;
				isDirectMicFallbackRef.current = false;
				console.log("[VAD] start() ok");
				useAudioStore.getState().setMicReady(true);
				useAudioStore.getState().setAudioInitError(null);
				applyUserMicGate();
			})
			.catch((err) => {
				if (startToken !== lifecycleTokenRef.current) return;
				console.warn("[Audio] VAD client-side indisponível:", err);
				if (err instanceof DOMException && err.name === "NotAllowedError") {
					useAudioStore
						.getState()
						.setAudioInitError(
							"Microfone bloqueado. Permita o acesso e toque na tela para tentar novamente.",
						);
				} else {
					void startDirectMicrophoneFallback(err);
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
		detachKnownInputStreams,
		resetSpeechState,
		startDirectMicrophoneFallback,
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
			lifecycleTokenRef.current += 1;
			void pauseRef.current().catch((err) => {
				console.warn("[VAD] pause() cleanup failed:", err);
			});
			console.log("[VAD] pause() cleanup");
			detachKnownInputStreams();
			isDirectMicFallbackRef.current = false;
			resetSpeechState();
			useAudioStore.getState().setMicReady(false);
			onInputStreamChanged(null);
		};
	}, [detachKnownInputStreams, resetSpeechState, onInputStreamChanged]);

	return {
		applyUserMicGate,
		resetSpeechState,
	};
}

async function vadPauseNoop() {}

function stopMediaStream(stream: MediaStream | null) {
	if (!stream) return;
	for (const track of stream.getTracks()) {
		track.stop();
	}
}
