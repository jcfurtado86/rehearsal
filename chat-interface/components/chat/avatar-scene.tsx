"use client"

/**
 * AvatarScene - Placeholder for the Three.js / React Three Fiber avatar.
 *
 * Architecture notes for real implementation:
 * - This component should use @react-three/fiber <Canvas> and @react-three/drei helpers.
 * - It reads `isPlaybackActive` and `audioElementRef` from AudioContext
 *   to synchronize avatar lip-sync/animations with the received audio playback.
 * - It reads `emotion` from AvatarContext to drive facial expression blendshapes.
 * - The audio analyser (THREE.AudioAnalyser) should be attached to the shared
 *   <audio> element via audioElementRef to get frequency data in real-time.
 *
 * Example integration pattern:
 *   const { audioElementRef, isPlaybackActive } = useAudio()
 *   const { emotion } = useAvatar()
 *   // Inside Canvas: create THREE.Audio from audioElementRef.current
 *   // Use AudioAnalyser.getFrequencyData() to drive morph targets
 */

import { useAudio } from "@/contexts/audio-context"
import { useAvatar } from "@/contexts/avatar-context"
import { motion } from "framer-motion"

export function AvatarScene() {
  const { isPlaybackActive } = useAudio()
  const { emotion, isAnimating } = useAvatar()

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Decorative rings - will be replaced by Canvas */}
      <motion.div
        animate={isAnimating ? { rotate: 360 } : {}}
        transition={{ duration: 60, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
        className="absolute w-72 h-72 rounded-full border border-border/30"
      />
      <motion.div
        animate={isAnimating ? { rotate: -360 } : {}}
        transition={{ duration: 90, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
        className="absolute w-56 h-56 rounded-full border border-primary/10 border-dashed"
      />

      {/* Avatar placeholder - will become <Canvas> with GLTF model */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 20 }}
        className="relative z-10 flex flex-col items-center"
      >
        <div className="relative">
          <div className="w-36 h-36 rounded-full bg-card border-2 border-border flex items-center justify-center overflow-hidden shadow-lg">
            <svg
              viewBox="0 0 120 120"
              className="w-28 h-28 text-muted-foreground/25"
              fill="currentColor"
            >
              <circle cx="60" cy="40" r="22" />
              <ellipse cx="60" cy="100" rx="35" ry="25" />
            </svg>
          </div>
          {/* Pulse ring - reacts to playback state */}
          {isPlaybackActive && (
            <motion.div
              animate={{
                scale: [0.95, 1.08, 0.95],
                opacity: [0.3, 0.15, 0.3],
              }}
              transition={{
                duration: 2,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeInOut",
              }}
              className="absolute inset-0 rounded-full border-2 border-primary/30"
            />
          )}
          {/* Idle pulse when not playing */}
          {!isPlaybackActive && (
            <motion.div
              animate={{
                scale: [0.95, 1.05, 0.95],
                opacity: [0.3, 0.15, 0.3],
              }}
              transition={{
                duration: 3,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeInOut",
              }}
              className="absolute inset-0 rounded-full border-2 border-primary/20"
            />
          )}
        </div>
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-3 flex items-center gap-1.5"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-sans text-muted-foreground font-medium">
            {emotion === "speaking"
              ? "Falando..."
              : emotion === "listening"
                ? "Ouvindo..."
                : emotion === "thinking"
                  ? "Pensando..."
                  : "Avatar ativo"}
          </span>
        </motion.div>
      </motion.div>
    </div>
  )
}
