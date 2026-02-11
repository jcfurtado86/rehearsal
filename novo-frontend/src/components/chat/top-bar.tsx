import { Settings, BookOpen, ArrowUpRight, Zap, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"
import { useAudioStore } from "@/stores/audio-store"
import { memo, useEffect, useRef } from "react"

/** Gimmick: floating particle that orbits the logo */
function FloatingParticle({
    delay,
    size,
    duration,
}: {
    delay: number
    size: number
    duration: number
}) {
    return (
        <motion.div
            className="absolute rounded-full bg-primary/30"
            style={{ width: size, height: size }}
            animate={{
                x: [0, 12, -8, 6, 0],
                y: [-4, 8, 4, -10, -4],
                opacity: [0.2, 0.6, 0.3, 0.5, 0.2],
            }}
            transition={{
                duration,
                repeat: Number.POSITIVE_INFINITY,
                delay,
                ease: "easeInOut",
            }}
        />
    )
}

export const TopBar = memo(function TopBar() {
    const isConnected = useAudioStore((s) => s.isConnected)
    const userMediaStream = useAudioStore((s) => s.userMediaStream)

    return (
        <motion.header
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex items-center justify-between px-5 h-14 border-b border-border bg-card"
        >
            <div className="flex items-center gap-3">
                <motion.div
                    whileHover={{ rotate: 15, scale: 1.1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20"
                >
                    <Zap className="w-4 h-4 text-primary" />
                    {/* Gimmick floating particles */}
                    <FloatingParticle delay={0} size={3} duration={4} />
                    <FloatingParticle delay={1.3} size={2} duration={5} />
                    <FloatingParticle delay={2.6} size={2.5} duration={3.5} />
                </motion.div>
                <div className="flex items-center gap-1.5">
                    <motion.h1
                        className="font-slab text-base font-bold tracking-tight text-foreground"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        LEIA
                    </motion.h1>
                    <motion.span
                        className="text-muted-foreground font-sans text-[11px] tracking-widest uppercase font-medium"
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.35 }}
                    >
                        Workbench
                    </motion.span>
                </div>
                <motion.div
                    className="hidden sm:flex items-center ml-2 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.5, type: "spring", stiffness: 500, damping: 20 }}
                >
                    <span className="text-[10px] font-sans font-semibold text-primary tracking-wider uppercase">
                        Beta
                    </span>
                </motion.div>
            </div>

            <nav className="flex items-center gap-2">
                {/* Connection status + Volume meter */}
                <div className="hidden sm:flex items-center gap-3 mr-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/40">
                    <div className="flex items-center gap-1.5">
                        <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/40"}`} />
                        <span className="text-[10px] font-sans text-muted-foreground">
                            {isConnected ? "Online" : "Offline"}
                        </span>
                    </div>
                    <div className="w-px h-3 bg-border/60" />
                    <MicVolumeMeter userAudioStream={userMediaStream} isConnected={isConnected} />
                </div>

                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
                >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Instrucoes</span>
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
                >
                    <Settings className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Configuracoes</span>
                </Button>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                        size="sm"
                        className="ml-1 bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 text-xs font-sans font-semibold h-8 rounded-lg"
                    >
                        Ir para Editor
                        <ArrowUpRight className="w-3 h-3" />
                    </Button>
                </motion.div>
            </nav>
        </motion.header>
    )
})

/**
 * Mic volume meter for the top bar
 */
const MicVolumeMeter = memo(function MicVolumeMeter({ userAudioStream, isConnected }: { userAudioStream: MediaStream | null, isConnected: boolean }) {
    const analyserRef = useRef<AnalyserNode | null>(null)
    const audioCtxRef = useRef<AudioContext | null>(null)
    const animFrameRef = useRef<number>(0)
    const fillRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (!userAudioStream || !isConnected) {
            if (fillRef.current) {
                fillRef.current.style.transform = "scaleX(0)"
            }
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
            let smoothed = 0

            const measure = () => {
                if (!analyserRef.current) return
                analyserRef.current.getByteFrequencyData(dataArray)
                let sum = 0
                for (let i = 0; i < dataArray.length; i++) sum += dataArray[i]
                const avg = sum / dataArray.length / 255
                smoothed = smoothed * 0.78 + avg * 0.22
                const normalized = Math.min(smoothed * 3, 1)
                if (fillRef.current) {
                    fillRef.current.style.transform = `scaleX(${normalized})`
                }
                animFrameRef.current = requestAnimationFrame(measure)
            }
            measure()

            return () => {
                cancelAnimationFrame(animFrameRef.current)
                source.disconnect()
                ctx.close().catch(() => { })
                audioCtxRef.current = null
                analyserRef.current = null
                if (fillRef.current) {
                    fillRef.current.style.transform = "scaleX(0)"
                }
            }
        } catch (e) {
            console.error("Error initializing mic visualizer:", e)
        }
    }, [userAudioStream, isConnected])

    return (
        <div className="flex items-center gap-1.5">
            <Volume2 className="w-3 h-3 text-muted-foreground/60" />
            <div className="w-12 h-1 rounded-full bg-border overflow-hidden">
                <div
                    ref={fillRef}
                    className="h-full rounded-full bg-primary/60 origin-left transition-transform duration-75 ease-linear"
                    style={{ transform: "scaleX(0)" }}
                />
            </div>
        </div>
    )
})
