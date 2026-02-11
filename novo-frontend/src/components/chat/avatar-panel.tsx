import { Mic, MicOff } from "lucide-react"
import { LiveWaveform } from "@/components/ui/live-waveform"
import { AvatarScene } from "@/components/avatar/AvatarScene"
import { useAudioStore } from "@/stores/audio-store"
import { motion, AnimatePresence } from "framer-motion"
import { memo } from "react"

export const AvatarPanel = memo(function AvatarPanel() {
    const isMuted = useAudioStore((s) => s.isMuted)
    const isConnected = useAudioStore((s) => s.isConnected)
    const toggleMute = useAudioStore((s) => s.toggleMute)
    const userMediaStream = useAudioStore((s) => s.userMediaStream)
    const isLeiaGenerating = useAudioStore((s) => s.isLeiaGenerating)

    const isActive = !isMuted && isConnected

    return (
        <div className="relative flex flex-col h-full bg-secondary/30">
            {/* Avatar area - full height */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
                <AvatarScene />
            </div>

            {/* iOS 17 Liquid Glass Floating Island */}
            <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-6 pointer-events-none">
                <motion.div 
                    initial={{ y: 40, opacity: 0, scale: 0.9 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ 
                        type: "spring",
                        stiffness: 300,
                        damping: 25,
                        delay: 0.2 
                    }}
                    className="pointer-events-auto"
                >
                    {/* Glass container */}
                    <motion.div 
                        className="relative flex items-center gap-3 px-2 py-2 rounded-[28px] bg-white/10 dark:bg-black/20 backdrop-blur-2xl border border-white/20 dark:border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.1)]"
                        animate={{
                            boxShadow: isActive 
                                ? "0 8px 40px rgba(var(--primary-rgb, 59, 130, 246), 0.15), inset 0 1px 0 rgba(255,255,255,0.15)"
                                : "0 8px 32px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.1)"
                        }}
                        transition={{ duration: 0.4 }}
                    >
                        {/* Waveform area */}
                        <div className="relative w-32 sm:w-40">
                            <LiveWaveform 
                                active={isActive} 
                                processing={isLeiaGenerating}
                                stream={userMediaStream}
                                height={44}
                                barWidth={2}
                                barGap={2}
                                barRadius={1}
                                sensitivity={2}
                                mode="static"
                                fadeEdges={true}
                                fadeWidth={16}
                                className="text-primary/80"
                            />
                        </div>

                        {/* Divider */}
                        <div className="w-px h-8 bg-white/10 dark:bg-white/5" />

                        {/* Mic button with pulsing ring */}
                        <div className="relative">
                            {/* Pulsing ring when active */}
                            <AnimatePresence>
                                {isActive && (
                                    <motion.div
                                        initial={{ scale: 0.8, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0.8, opacity: 0 }}
                                        className="absolute inset-0 rounded-full"
                                    >
                                        <motion.div
                                            className="absolute inset-0 rounded-full bg-primary/30"
                                            animate={{ 
                                                scale: [1, 1.3, 1],
                                                opacity: [0.4, 0, 0.4]
                                            }}
                                            transition={{ 
                                                duration: 2,
                                                repeat: Infinity,
                                                ease: "easeInOut"
                                            }}
                                        />
                                        <motion.div
                                            className="absolute inset-0 rounded-full bg-primary/20"
                                            animate={{ 
                                                scale: [1, 1.5, 1],
                                                opacity: [0.3, 0, 0.3]
                                            }}
                                            transition={{ 
                                                duration: 2,
                                                repeat: Infinity,
                                                ease: "easeInOut",
                                                delay: 0.3
                                            }}
                                        />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Main button */}
                            <motion.button
                                onClick={toggleMute}
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                aria-label={isMuted ? "Ativar microfone" : "Desativar microfone"}
                                aria-pressed={!isMuted}
                                className="relative z-10"
                            >
                                <motion.div
                                    className={`flex items-center justify-center w-14 h-14 rounded-full transition-colors duration-300 ${
                                        isMuted
                                            ? "bg-red-500/90 text-white shadow-[0_4px_20px_rgba(239,68,68,0.4)]"
                                            : "bg-primary text-primary-foreground shadow-[0_4px_20px_rgba(var(--primary-rgb,59,130,246),0.4)]"
                                    }`}
                                    animate={{
                                        scale: isActive ? [1, 1.02, 1] : 1
                                    }}
                                    transition={{
                                        duration: 0.6,
                                        repeat: isActive ? Infinity : 0,
                                        ease: "easeInOut"
                                    }}
                                >
                                    <AnimatePresence mode="wait">
                                        <motion.div
                                            key={isMuted ? "muted" : "unmuted"}
                                            initial={{ scale: 0, rotate: -90, opacity: 0 }}
                                            animate={{ scale: 1, rotate: 0, opacity: 1 }}
                                            exit={{ scale: 0, rotate: 90, opacity: 0 }}
                                            transition={{ 
                                                type: "spring",
                                                stiffness: 400,
                                                damping: 20
                                            }}
                                        >
                                            {isMuted ? (
                                                <MicOff className="w-6 h-6" />
                                            ) : (
                                                <Mic className="w-6 h-6" />
                                            )}
                                        </motion.div>
                                    </AnimatePresence>
                                </motion.div>
                            </motion.button>
                        </div>
                    </motion.div>

                    {/* Status text */}
                    <motion.div 
                        className="flex justify-center mt-2"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                    >
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={isMuted ? "muted" : isConnected ? "connected" : "disconnected"}
                                initial={{ y: 4, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -4, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className={`text-[11px] font-medium tracking-wide ${
                                    isMuted 
                                        ? "text-red-400" 
                                        : isConnected 
                                            ? "text-primary/70" 
                                            : "text-muted-foreground/50"
                                }`}
                            >
                                {isMuted ? "Microfone desativado" : isConnected ? "Ouvindo..." : "Conectando..."}
                            </motion.span>
                        </AnimatePresence>
                    </motion.div>
                </motion.div>
            </div>
        </div>
    )
})
