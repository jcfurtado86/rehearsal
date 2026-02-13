import { create } from "zustand";

// ─── Store ─────────────────────────────────────────────────────────────

interface AudioStore {
	// ── State ──
	isConnected: boolean;
	isMuted: boolean;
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
	setMuted: (v: boolean) => void;
	setLeiaSpeaking: (v: boolean) => void;
	setLeiaGenerating: (v: boolean) => void;
	setOutputVolume: (v: number) => void;
	setLeiaAudioStream: (stream: MediaStream | null) => void;
	setUserMediaStream: (stream: MediaStream | null) => void;
	setToggleMute: (fn: () => void) => void;
	setSendTextMessage: (fn: (text: string) => void) => void;
	reset: () => void;
}

const noop = () => {};
const noopText = (_text: string) => {};

const initialState = {
	isConnected: false,
	isMuted: false,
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
	setMuted: (v) => set({ isMuted: v }),
	setLeiaSpeaking: (v) => set({ isLeiaSpeaking: v }),
	setLeiaGenerating: (v) => set({ isLeiaGenerating: v }),
	setOutputVolume: (v) => set({ outputVolume: Math.max(0, Math.min(1, v)) }),
	setLeiaAudioStream: (stream) => set({ leiaAudioStream: stream }),
	setUserMediaStream: (stream) => set({ userMediaStream: stream }),
	setToggleMute: (fn) => set({ toggleMute: fn }),
	setSendTextMessage: (fn) => set({ sendTextMessage: fn }),

	reset: () => set(initialState),
}));
