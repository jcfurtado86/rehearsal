import { Mic, MicOff, Volume2, Wifi, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AudioVisualizer } from "./audio-visualizer"
import { AvatarScene } from "@/components/avatar/AvatarScene"
import { useAudio } from "@/contexts/audio-context"
import { useAvatar } from "@/contexts/avatar-context"
import { motion, AnimatePresence } from "framer-motion"
import { memo, useEffect, useRef, useState } from "react"
import { lipsyncManager } from "@/lib/lipsync"

// Memoize AvatarScene to prevent re-rendering when parent state changes
const MemoizedAvatarScene = memo(AvatarScene)

export function AvatarPanel() {
    const { isMuted, isConnected, toggleMute, leiaAudioRef, userAudioStream } = useAudio()
    const { scenarioTitle } = useAvatar()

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

            {/* Avatar area */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
                <MemoizedAvatarScene />
                {/* Lipsync connector — connects the <audio> element to wawa-lipsync */}
                <LipsyncConnector leiaAudioRef={leiaAudioRef} />
            </div>

            {/* Audio controls */}
            <div className="border-t border-border/60 bg-card/80 backdrop-blur-sm">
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
                    <MicVolumeMeter userAudioStream={userAudioStream} isConnected={isConnected} />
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
            </div>
        </div>
    )
}

/**
 * Connects the <audio> element to wawa-lipsync using lipsyncManager.connectAudio(),
 * exactly like the reference demo. This is the correct approach — wawa-lipsync
 * handles all the FFT analysis internally when given an HTMLAudioElement.
 */
function LipsyncConnector({ leiaAudioRef }: { leiaAudioRef: React.RefObject<HTMLAudioElement | null> }) {
    const connectedRef = useRef(false)

    useEffect(() => {
        const el = leiaAudioRef.current
        if (!el) return

        // Connect when audio starts playing
        const handlePlay = () => {
            if (!connectedRef.current) {
                console.log('[Lipsync] Connecting audio element to lipsync manager')
                lipsyncManager.connectAudio(el)
                connectedRef.current = true
            }
        }

        // If already playing, connect immediately
        if (!el.paused && el.srcObject) {
            handlePlay()
        }

        el.addEventListener('play', handlePlay)

        return () => {
            el.removeEventListener('play', handlePlay)
            // Don't disconnect on cleanup — the lipsync should persist
            // as long as the audio element exists
        }
    }, [leiaAudioRef])

    return null // No DOM output
}

/**
 * Separated mic volume meter so its frequent state updates
 * don't re-render the parent AvatarPanel
 */
function MicVolumeMeter({ userAudioStream, isConnected }: { userAudioStream: MediaStream | null, isConnected: boolean }) {
    const [inputVolume, setInputVolume] = useState(0)
    const analyserRef = useRef<AnalyserNode | null>(null)
    const audioCtxRef = useRef<AudioContext | null>(null)
    const animFrameRef = useRef<number>(0)

    useEffect(() => {
        if (!userAudioStream || !isConnected) {
            setInputVolume(0)
            return
        }

        try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
            const ctx = new AudioCtx()
            audioCtxRef.current = ctx
            const analyser = ctx.createAnalyser()
            analyser.fftSize = 256
            analyser.smoothingTimeConstant = 0.4
            analyserRef.current = analyser

            const source = ctx.createMediaStreamSource(userAudioStream)
            source.connect(analyser)

            const dataArray = new Uint8Array(analyser.frequencyBinCount)

            const measure = () => {
                if (!analyserRef.current) return
                analyserRef.current.getByteFrequencyData(dataArray)
                let sum = 0
                for (let i = 0; i < dataArray.length; i++) sum += dataArray[i]
                const avg = sum / dataArray.length / 255
                setInputVolume(avg)
                animFrameRef.current = requestAnimationFrame(measure)
            }
            measure()

            return () => {
                cancelAnimationFrame(animFrameRef.current)
                source.disconnect()
                ctx.close().catch(() => {})
                audioCtxRef.current = null
                analyserRef.current = null
            }
        } catch (e) {
            console.error("Error initializing mic visualizer:", e)
        }
    }, [userAudioStream, isConnected])

    return (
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
    )
}
