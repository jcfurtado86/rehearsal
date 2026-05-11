import { create } from "zustand";

// ─── Store ─────────────────────────────────────────────────────────────

interface AudioStore {
	// ── State ──
	isConnected: boolean;
	isApiConnecting: boolean;
	isApiReady: boolean;
	isMicReady: boolean;
	isAudioPlayerReady: boolean;
	audioInitError: string | null;
	hasUserInteracted: boolean;
	isMuted: boolean;
	isUserSpeaking: boolean;
	isLeiaSpeaking: boolean;
	isLeiaGenerating: boolean;
	outputVolume: number;
	leiaAudioStream: MediaStream | null;
	userMediaStream: MediaStream | null;

	// ── Imperative actions (set by useRealtimeAudio when WebRTC is ready) ──
	toggleMute: () => void;
	sendTextMessage: (text: string) => void;

	// ── State setters (used by the hook) ──
	setConnected: (v: boolean) => void;
	setApiConnecting: (v: boolean) => void;
	setApiReady: (v: boolean) => void;
	setMicReady: (v: boolean) => void;
	setAudioPlayerReady: (v: boolean) => void;
	setAudioInitError: (v: string | null) => void;
	setHasUserInteracted: () => void;
	setMuted: (v: boolean) => void;
	setUserSpeaking: (v: boolean) => void;
	setLeiaSpeaking: (v: boolean) => void;
	setLeiaGenerating: (v: boolean) => void;
	setOutputVolume: (v: number) => void;
	setLeiaAudioStream: (stream: MediaStream | null) => void;
	setUserMediaStream: (stream: MediaStream | null) => void;
	setToggleMute: (fn: () => void) => void;
	setSendTextMessage: (fn: (text: string) => void) => void;
	resetReadiness: () => void;
	reset: () => void;
}

const noop = () => {};
const noopText = (_text: string) => {};

const initialState = {
	isConnected: false,
	isApiConnecting: false,
	isApiReady: false,
	isMicReady: false,
	isAudioPlayerReady: false,
	audioInitError: null as string | null,
	hasUserInteracted: false,
	isMuted: false,
	isUserSpeaking: false,
	isLeiaSpeaking: false,
	isLeiaGenerating: false,
	outputVolume: 1,
	leiaAudioStream: null as MediaStream | null,
	userMediaStream: null as MediaStream | null,
	toggleMute: noop,
	sendTextMessage: noopText,
};

export const useAudioStore = create<AudioStore>((set) => ({
	...initialState,

	setConnected: (v) => set({ isConnected: v }),
	setApiConnecting: (v) => set({ isApiConnecting: v }),
	setApiReady: (v) => set({ isApiReady: v }),
	setMicReady: (v) => set({ isMicReady: v }),
	setAudioPlayerReady: (v) => set({ isAudioPlayerReady: v }),
	setAudioInitError: (v) => set({ audioInitError: v }),
	setHasUserInteracted: () => set({ hasUserInteracted: true }),
	setMuted: (v) => set({ isMuted: v }),
	setUserSpeaking: (v) => set({ isUserSpeaking: v }),
	setLeiaSpeaking: (v) => set({ isLeiaSpeaking: v }),
	setLeiaGenerating: (v) => set({ isLeiaGenerating: v }),
	setOutputVolume: (v) => set({ outputVolume: Math.max(0, Math.min(1, v)) }),
	setLeiaAudioStream: (stream) => set({ leiaAudioStream: stream }),
	setUserMediaStream: (stream) => set({ userMediaStream: stream }),
	setToggleMute: (fn) => set({ toggleMute: fn }),
	setSendTextMessage: (fn) => set({ sendTextMessage: fn }),

	resetReadiness: () =>
		set((state) => ({
			isConnected: false,
			isApiConnecting: false,
			isApiReady: false,
			isMicReady: false,
			// O elemento de áudio pode já estar montado; não derrubar esse readiness.
			isAudioPlayerReady: state.isAudioPlayerReady,
			audioInitError: null,
			isUserSpeaking: false,
			leiaAudioStream: null,
			userMediaStream: null,
		})),

	reset: () => set(initialState),
}));
