import {
    createContext,
    useContext,
    useState,
    useCallback,
    useMemo,
    type ReactNode,
} from 'react'

// ─── Types ───────────────────────────────────────────────────────────
export type AvatarEmotion = 'neutral' | 'speaking' | 'listening' | 'thinking'

interface AvatarContextValue {
    /** Current avatar emotion state */
    emotion: AvatarEmotion
    /** Whether the avatar is animating */
    isAnimating: boolean
    /** Scenario title (from exercise/session) */
    scenarioTitle: string
    /** Scenario description */
    scenarioDescription: string

    // ─── Actions ───────────────────────────────────────────────────────
    /** Update avatar emotion */
    setEmotion: (emotion: AvatarEmotion) => void
    /** Set scenario information */
    setScenario: (title: string, description?: string) => void
}

const AvatarContext = createContext<AvatarContextValue | null>(null)

export function AvatarProvider({
    children,
    initialEmotion = 'neutral',
    initialScenarioTitle = '',
    initialScenarioDescription = '',
}: {
    children: ReactNode
    initialEmotion?: AvatarEmotion
    initialScenarioTitle?: string
    initialScenarioDescription?: string
}) {
    const [emotion, setEmotion] = useState<AvatarEmotion>(initialEmotion)
    const [isAnimating, setIsAnimating] = useState(false)
    const [scenarioTitle, setScenarioTitle] = useState(initialScenarioTitle)
    const [scenarioDescription, setScenarioDescription] = useState(
        initialScenarioDescription
    )

    /**
     * Set scenario information
     */
    const setScenario = useCallback((title: string, description?: string) => {
        setScenarioTitle(title)
        if (description !== undefined) {
            setScenarioDescription(description)
        }
    }, [])

    /**
     * Handle emotion changes with animation
     */
    const handleSetEmotion = useCallback((newEmotion: AvatarEmotion) => {
        setIsAnimating(true)
        setEmotion(newEmotion)
        // Reset animation flag after a short delay
        setTimeout(() => setIsAnimating(false), 300)
    }, [])

    const value = useMemo<AvatarContextValue>(() => ({
        emotion,
        isAnimating,
        scenarioTitle,
        scenarioDescription,
        setEmotion: handleSetEmotion,
        setScenario,
    }), [emotion, isAnimating, scenarioTitle, scenarioDescription, handleSetEmotion, setScenario])

    return (
        <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>
    )
}

export function useAvatar() {
    const context = useContext(AvatarContext)
    if (!context) {
        throw new Error('useAvatar must be used within an AvatarProvider')
    }
    return context
}
