"use client"

import { Mic, MicOff, Volume2, Wifi, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AudioVisualizer } from "./audio-visualizer"
import { AvatarScene } from "./avatar-scene"
import { useAudio } from "@/contexts/audio-context"
import { useAvatar } from "@/contexts/avatar-context"
import { motion, AnimatePresence } from "framer-motion"

export function AvatarPanel() {
  const { isMuted, isConnected, toggleMute, inputVolume } = useAudio()
  const { scenarioTitle } = useAvatar()

  return (
    <div className="flex flex-col h-full bg-secondary/30">
      {/* Cenario - Cabecalho */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="flex items-center justify-between px-5 py-3 border-b border-border/60"
      >
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-sans font-semibold text-primary tracking-widest uppercase mb-0.5">
            Cenario
          </p>
          <h2 className="font-serif text-sm font-semibold text-foreground truncate">
            {scenarioTitle}
          </h2>
        </div>
      </motion.div>

      {/* Area do Avatar - sera substituida por Canvas Three.js */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
        <AvatarScene />
      </div>

      {/* Controles de Audio */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.4 }}
        className="border-t border-border/60 bg-card/80 backdrop-blur-sm"
      >
        {/* Conexao + Volume */}
        <div className="flex items-center justify-between px-5 py-2 border-b border-border/40">
          <div className="flex items-center gap-2">
            {isConnected ? (
              <Wifi className="w-3 h-3 text-emerald-500" />
            ) : (
              <WifiOff className="w-3 h-3 text-destructive" />
            )}
            <span className="text-[11px] font-sans text-muted-foreground">
              {isConnected ? "Conectado" : "Desconectado"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Volume2 className="w-3 h-3 text-muted-foreground/60" />
            <div className="w-16 h-1 rounded-full bg-border overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${inputVolume * 100}%` }}
                transition={{ delay: 0.6, duration: 0.5, ease: "easeOut" }}
                className="h-full rounded-full bg-primary/50"
              />
            </div>
          </div>
        </div>

        {/* Forma de onda */}
        <div className="px-5 py-3">
          <AudioVisualizer isActive={!isMuted} />
        </div>

        {/* Botao do Microfone - corrigido contraste de acessibilidade */}
        <div className="px-5 pb-4">
          <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
            <Button
              onClick={toggleMute}
              aria-label={isMuted ? "Ativar microfone" : "Desativar microfone"}
              aria-pressed={!isMuted}
              className={`w-full h-10 rounded-xl font-sans text-xs font-semibold gap-2 transition-colors ${
                isMuted
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.span
                  key={isMuted ? "muted" : "unmuted"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="flex items-center gap-2"
                >
                  {isMuted ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      Ativar Microfone
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Ouvindo...
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </Button>
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}
