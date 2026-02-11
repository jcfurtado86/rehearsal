import { create } from 'zustand'

export type AvatarEmotion = 'neutral' | 'speaking' | 'listening' | 'thinking'

interface AvatarStore {
    emotion: AvatarEmotion
    isAnimating: boolean
    isAvatarReady: boolean
    scenarioTitle: string
    scenarioDescription: string
    setEmotion: (emotion: AvatarEmotion) => void
    setAvatarReady: (ready: boolean) => void
    setScenario: (title: string, description?: string) => void
    reset: () => void
}

const initialState = {
    emotion: 'neutral' as AvatarEmotion,
    isAnimating: false,
    isAvatarReady: false,
    scenarioTitle: 'Sessao de Treino',
    scenarioDescription: '',
}

export const useAvatarStore = create<AvatarStore>((set) => ({
    ...initialState,

    setEmotion: (emotion) => {
        set({ emotion, isAnimating: true })
        setTimeout(() => {
            set((state) => (state.emotion === emotion ? { isAnimating: false } : state))
        }, 300)
    },

    setAvatarReady: (ready) => set({ isAvatarReady: ready }),

    setScenario: (title, description) =>
        set({
            scenarioTitle: title,
            scenarioDescription: description ?? '',
        }),

    reset: () => set(initialState),
}))
