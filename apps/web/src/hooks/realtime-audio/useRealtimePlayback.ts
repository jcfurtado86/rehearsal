import { useCallback, useEffect, useRef } from "react";
import {
	connectAudioToLipsync,
	disconnectLipsyncInput,
	initLipsync,
} from "@/lib/lipsync";
import { useAudioStore } from "@/stores/audio-store";

interface UseRealtimePlaybackOptions {
	isGeneratingRef: { current: boolean };
	onLeiaSpeakingChange: (next: boolean) => void;
}

export function useRealtimePlayback({
	isGeneratingRef,
	onLeiaSpeakingChange,
}: UseRealtimePlaybackOptions) {
	const leiaAudioRef = useRef<HTMLAudioElement | null>(null);
	const leiaStreamRef = useRef<MediaStream | null>(null);
	const outputVolumeRef = useRef<number>(useAudioStore.getState().outputVolume);

	const audioCtxRef = useRef<AudioContext | null>(null);
	const analyserRef = useRef<AnalyserNode | null>(null);
	const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const activityCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const lipsyncRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	const lastActivityRef = useRef<number>(0);

	const applyOutputVolume = useCallback((value: number) => {
		const next = Math.max(0, Math.min(1, value));
		outputVolumeRef.current = next;
		if (leiaAudioRef.current) {
			leiaAudioRef.current.volume = next;
		}
	}, []);

	const stopAudioMonitor = useCallback(() => {
		if (activityCheckRef.current) {
			clearInterval(activityCheckRef.current);
			activityCheckRef.current = null;
		}
		if (silenceTimerRef.current) {
			clearTimeout(silenceTimerRef.current);
			silenceTimerRef.current = null;
		}
	}, []);

	const startAudioMonitor = useCallback(() => {
		const stream = leiaStreamRef.current;
		if (!stream) {
			console.log("[Audio] No stream to monitor yet");
			return;
		}
		stopAudioMonitor();

		if (!audioCtxRef.current) {
			const AudioCtx =
				window.AudioContext ||
				(window as unknown as { webkitAudioContext: typeof AudioContext })
					.webkitAudioContext;
			audioCtxRef.current = new AudioCtx();
		}

		const ctx = audioCtxRef.current;
		if (ctx.state === "suspended") {
			void ctx.resume();
		}

		if (!analyserRef.current) {
			analyserRef.current = ctx.createAnalyser();
			analyserRef.current.fftSize = 256;
			analyserRef.current.smoothingTimeConstant = 0.3;
		}

		try {
			const src = ctx.createMediaStreamSource(stream);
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

				if (
					!isGeneratingRef.current &&
					Date.now() - lastActivityRef.current > 800
				) {
					onLeiaSpeakingChange(false);
					stopAudioMonitor();
				}
			}, 100);
			console.log("[Audio] Started audio activity monitor");
		} catch (e) {
			console.error("[Audio] Monitor start failed:", e);
		}
	}, [isGeneratingRef, onLeiaSpeakingChange, stopAudioMonitor]);

	const attachRemoteStream = useCallback(
		(remoteStream: MediaStream) => {
			leiaStreamRef.current = remoteStream;
			useAudioStore.getState().setLeiaAudioStream(remoteStream);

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

			const audioEl = leiaAudioRef.current;
			if (!audioEl) return;

			audioEl.srcObject = remoteStream;
			applyOutputVolume(useAudioStore.getState().outputVolume);

			console.log("[Audio] Attached remote stream to hidden audio element", {
				readyState: audioEl.readyState,
				paused: audioEl.paused,
				hasSrcObject: Boolean(audioEl.srcObject),
				src: audioEl.src || "(empty)",
			});

			audioEl
				.play()
				.then(() => console.log("[Audio] Hidden audio playback started"))
				.catch((err) => console.warn("[Audio] Autoplay blocked:", err));

			const connectNow = async () => {
				await initLipsync();
				const ok = connectAudioToLipsync(audioEl);
				if (!ok) {
					console.warn(
						"[Audio] connectAudioToLipsync failed (will retry on media events)",
					);
				}
			};

			void connectNow();
			audioEl.addEventListener("loadedmetadata", connectNow, { once: true });
			audioEl.addEventListener("canplay", connectNow, { once: true });
			if (lipsyncRetryTimerRef.current) {
				clearTimeout(lipsyncRetryTimerRef.current);
			}
			lipsyncRetryTimerRef.current = setTimeout(() => {
				lipsyncRetryTimerRef.current = null;
				void connectNow();
			}, 500);

			setTimeout(() => startAudioMonitor(), 500);
		},
		[applyOutputVolume, startAudioMonitor],
	);

	const resetPlayback = useCallback(() => {
		stopAudioMonitor();
		if (lipsyncRetryTimerRef.current) {
			clearTimeout(lipsyncRetryTimerRef.current);
			lipsyncRetryTimerRef.current = null;
		}
		if (audioCtxRef.current) {
			audioCtxRef.current.close().catch(() => {});
			audioCtxRef.current = null;
			analyserRef.current = null;
		}

		disconnectLipsyncInput();
		leiaStreamRef.current = null;
		useAudioStore.getState().setLeiaAudioStream(null);

		if (leiaAudioRef.current) {
			leiaAudioRef.current.pause();
			leiaAudioRef.current.srcObject = null;
		}
	}, [stopAudioMonitor]);

	useEffect(() => {
		if (typeof window === "undefined") return;

		const audio = document.createElement("audio");
		audio.autoplay = true;
		audio.setAttribute("playsinline", "");
		audio.style.display = "none";
		document.body.appendChild(audio);
		leiaAudioRef.current = audio;
		applyOutputVolume(useAudioStore.getState().outputVolume);
		useAudioStore.getState().setAudioPlayerReady(true);

		const onPlaying = () => console.log("[Audio] Hidden audio event: playing");
		const onLoadedMetadata = () =>
			console.log("[Audio] Hidden audio event: loadedmetadata");
		const onPause = () => console.log("[Audio] Hidden audio event: pause");
		const onEnded = () => console.log("[Audio] Hidden audio event: ended");
		const onError = () =>
			console.error("[Audio] Hidden audio event: error", audio.error);

		audio.addEventListener("playing", onPlaying);
		audio.addEventListener("loadedmetadata", onLoadedMetadata);
		audio.addEventListener("pause", onPause);
		audio.addEventListener("ended", onEnded);
		audio.addEventListener("error", onError);

		void initLipsync();

		return () => {
			audio.removeEventListener("playing", onPlaying);
			audio.removeEventListener("loadedmetadata", onLoadedMetadata);
			audio.removeEventListener("pause", onPause);
			audio.removeEventListener("ended", onEnded);
			audio.removeEventListener("error", onError);
			resetPlayback();
			audio.remove();
			leiaAudioRef.current = null;
			useAudioStore.getState().setAudioPlayerReady(false);
		};
	}, [applyOutputVolume, resetPlayback]);

	useEffect(() => {
		const unsubscribe = useAudioStore.subscribe((state) => {
			if (state.outputVolume !== outputVolumeRef.current) {
				applyOutputVolume(state.outputVolume);
			}
		});

		return () => {
			unsubscribe();
		};
	}, [applyOutputVolume]);

	return {
		attachRemoteStream,
		resetPlayback,
	};
}
