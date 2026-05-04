import { create } from "zustand";

export type AvatarEmotion = "neutral" | "speaking" | "listening" | "thinking";

interface AvatarStore {
	emotion: AvatarEmotion;
	isAnimating: boolean;
	isAvatarReady: boolean;
	scenarioTitle: string;
	scenarioDescription: string;
	/** Public URL path to GLB under `public/models/`. */
	modelPath: string;
	/** Public URL path to background texture (e.g. `/bg2.png`). */
	backgroundImage: string;
	setEmotion: (emotion: AvatarEmotion) => void;
	setAvatarReady: (ready: boolean) => void;
	setScenario: (title: string, description?: string) => void;
	setAvatarVisual: (modelPath: string, backgroundImage: string) => void;
	reset: () => void;
}

const DEFAULT_MODEL_PATH = "/models/avatar2highquality-oc.glb";
const DEFAULT_BACKGROUND = "/bg2.png";

const initialState = {
	emotion: "neutral" as AvatarEmotion,
	isAnimating: false,
	isAvatarReady: false,
	scenarioTitle: "Sessao de Treino",
	scenarioDescription: "",
	modelPath: DEFAULT_MODEL_PATH,
	backgroundImage: DEFAULT_BACKGROUND,
};

export const useAvatarStore = create<AvatarStore>((set) => ({
	...initialState,

	setEmotion: (emotion) => {
		set({ emotion, isAnimating: true });
		setTimeout(() => {
			set((state) =>
				state.emotion === emotion ? { isAnimating: false } : state,
			);
		}, 300);
	},

	setAvatarReady: (ready) => set({ isAvatarReady: ready }),

	setScenario: (title, description) =>
		set({
			scenarioTitle: title,
			scenarioDescription: description ?? "",
		}),

	setAvatarVisual: (modelPath, backgroundImage) =>
		set({
			modelPath: modelPath.trim() || DEFAULT_MODEL_PATH,
			backgroundImage: backgroundImage.trim() || DEFAULT_BACKGROUND,
		}),

	reset: () => set(initialState),
}));
