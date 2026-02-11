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

    return (
        <div className="relative flex flex-col h-full bg-secondary/30">
            {/* Avatar area - full height */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
                <AvatarScene />
            </div>

            {/* Minimal floating audio controls */}
            <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-4 pointer-events-none">
                <motion.div 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="flex items-center gap-2 pointer-events-auto"
                >
                    {/* Compact waveform */}
                    <div className="w-24 hidden sm:block">
                        <LiveWaveform 
                            active={!isMuted && isConnected} 
                            processing={isLeiaGenerating}
                            stream={userMediaStream}
                            height={36}
                            barWidth={2}
                            barGap={1}
                            barRadius={1}
                            sensitivity={1.8}
                            mode="static"
                            className="rounded-full bg-card/90 backdrop-blur-sm px-3 text-primary border border-border/40 shadow-lg"
                        />
                    </div>

                    {/* Mic button */}
                    <motion.button
                        onClick={toggleMute}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        aria-label={isMuted ? "Ativar microfone" : "Desativar microfone"}
                        aria-pressed={!isMuted}
                        className={`flex items-center justify-center w-12 h-12 rounded-full shadow-lg backdrop-blur-sm border transition-colors ${
                            isMuted
                                ? "bg-destructive/90 text-destructive-foreground border-destructive/50 hover:bg-destructive"
                                : "bg-primary/90 text-primary-foreground border-primary/50 hover:bg-primary"
                        }`}
                    >
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={isMuted ? "muted" : "unmuted"}
                                initial={{ scale: 0.5, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.5, opacity: 0 }}
                                transition={{ duration: 0.15 }}
                            >
                                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            </motion.div>
                        </AnimatePresence>
                    </motion.button>
                </motion.div>
            </div>
        </div>
    )
})
