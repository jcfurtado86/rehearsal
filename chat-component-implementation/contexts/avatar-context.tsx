"use client"

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react"

// ─── Types ───────────────────────────────────────────────────────────
export type AvatarEmotion = "neutral" | "speaking" | "listening" | "thinking"

interface AvatarContextValue {
  /** Current emotional state for the 3D avatar */
  emotion: AvatarEmotion
  /** Whether the avatar animation is enabled */
  isAnimating: boolean
  /** Current scenario name displayed above the avatar */
  scenarioTitle: string
  /** Current scenario description */
  scenarioDescription: string

  // ─── Actions ───────────────────────────────────────────────────────
  /** Set avatar emotional state (used by audio playback events) */
  setEmotion: (emotion: AvatarEmotion) => void
  /** Toggle avatar animation */
  setAnimating: (animating: boolean) => void
  /** Update scenario info */
  setScenario: (title: string, description: string) => void
}

const AvatarContext = createContext<AvatarContextValue | null>(null)

// ─── Provider ────────────────────────────────────────────────────────
export function AvatarProvider({ children }: { children: ReactNode }) {
  const [emotion, setEmotion] = useState<AvatarEmotion>("neutral")
  const [isAnimating, setAnimating] = useState(true)
  const [scenarioTitle, setScenarioTitle] = useState(
    "Treinar habilidades de elicitacao"
  )
  const [scenarioDescription, setScenarioDescription] = useState(
    "Sessao de treino com avatar IA"
  )

  const setScenario = useCallback((title: string, description: string) => {
    setScenarioTitle(title)
    setScenarioDescription(description)
  }, [])

  return (
    <AvatarContext.Provider
      value={{
        emotion,
        isAnimating,
        scenarioTitle,
        scenarioDescription,
        setEmotion,
        setAnimating,
        setScenario,
      }}
    >
      {children}
    </AvatarContext.Provider>
  )
}

// ─── Hook ────────────────────────────────────────────────────────────
export function useAvatar() {
  const context = useContext(AvatarContext)
  if (!context) {
    throw new Error("useAvatar deve ser usado dentro de um AvatarProvider")
  }
  return context
}
