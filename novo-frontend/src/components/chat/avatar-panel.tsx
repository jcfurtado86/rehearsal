import { Mic, MicOff, Volume2, Wifi, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AudioVisualizer } from "./audio-visualizer"
import { AvatarScene } from "@/components/avatar/AvatarScene"
import { useAudio } from "@/contexts/audio-context"
import { useAvatar } from "@/contexts/avatar-context"
import { motion, AnimatePresence } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { lipsyncManager } from "@/lib/lipsync"

export function AvatarPanel() {
    const { isMuted, isConnected, toggleMute, leiaAudioStream, userAudioStream } = useAudio()
    const { scenarioTitle } = useAvatar()
    const lastStreamRef = useRef<MediaStream | null>(null)
    const [inputVolume, setInputVolume] = useState(0)
    const analyserRef = useRef<AnalyserNode | null>(null)
    const audioCtxRef = useRef<AudioContext | null>(null)
    const animFrameRef = useRef<number>(0)

    /**
     * Connect LEIA audio stream to lipsync manager
     */
    useEffect(() => {
        if (leiaAudioStream && leiaAudioStream !== lastStreamRef.current) {
            console.log('[AvatarPanel] Connecting LEIA audio to lipsync')

            if (lastStreamRef.current) {
                lipsyncManager.disconnectMediaStream()
            }

            lipsyncManager.connectMediaStream(leiaAudioStream)
            lastStreamRef.current = leiaAudioStream
        }

        return () => {
            if (lastStreamRef.current) {
                lipsyncManager.disconnectMediaStream()
                lastStreamRef.current = null
            }
        }
    }, [leiaAudioStream])

    /**
     * Real-time mic volume meter
     */
    useEffect(() => {
        if (!userAudioStream || !isConnected) {
            setInputVolume(0)
            return
        }

        const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
        audioCtxRef.current = ctx
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.4
        analyserRef.current = analyser

        const source = ctx.createMediaStreamSource(userAudioStream)
        source.connect(analyser)

        const dataArray = new Uint8Array(analyser.frequencyBinCount)

        const measure = () => {
            analyser.getByteFrequencyData(dataArray)
            let sum = 0
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i]
            }
            const avg = sum / dataArray.length / 255 // normalise 0..1
            setInputVolume(avg)
            animFrameRef.current = requestAnimationFrame(measure)
        }

        measure()

        return () => {
            cancelAnimationFrame(animFrameRef.current)
            source.disconnect()
            ctx.close().catch(() => { })
            audioCtxRef.current = null
            analyserRef.current = null
        }
    }, [userAudioStream, isConnected])

    return (
        <div className="flex flex-col h-full bg-secondary/30">
            {/* Scenario header */}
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
                        {scenarioTitle || "Sessao de Treino"}
                    </h2>
                </div>
            </motion.div>

            {/* Avatar area - Real Three.js Canvas */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
                <AvatarScene />
            </div>

            {/* Audio controls */}
            <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4, duration: 0.4 }}
                className="border-t border-border/60 bg-card/80 backdrop-blur-sm"
            >
                {/* Connection + Volume */}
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
                                animate={{ width: `${Math.min(inputVolume * 300, 100)}%` }}
                                transition={{ duration: 0.05 }}
                                className="h-full rounded-full bg-primary/50"
                            />
                        </div>
                    </div>
                </div>

                {/* Waveform */}
                <div className="px-5 py-3">
                    <AudioVisualizer isActive={!isMuted && isConnected} />
                </div>

                {/* Microphone button */}
                <div className="px-5 pb-4">
                    <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                        <Button
                            onClick={toggleMute}
                            aria-label={isMuted ? "Ativar microfone" : "Desativar microfone"}
                            aria-pressed={!isMuted}
                            className={`w-full h-10 rounded-xl font-sans text-xs font-semibold gap-2 transition-colors ${isMuted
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
