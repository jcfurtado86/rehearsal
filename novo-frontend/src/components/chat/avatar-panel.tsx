import React, { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Mic, MicOff, Circle } from 'lucide-react'
import { useAudio } from '@/contexts/audio-context'
import { useAvatar } from '@/contexts/avatar-context'
import { AvatarScene } from '@/components/avatar/AvatarScene'
import { AudioVisualizer } from './audio-visualizer'
import { lipsyncManager } from '@/lib/lipsync'
import { cn } from '@/lib/utils'

export function AvatarPanel() {
    const {
        isMuted,
        isConnected,
        toggleMute,
        leiaAudioStream,
        userAudioStream,
        audioElementRef,
        isLeiaSpeaking,
    } = useAudio()

    const { emotion, scenarioTitle } = useAvatar()
    const lastStreamRef = useRef<MediaStream | null>(null)

    /**
     * Connect LEIA audio stream to lipsync manager
     */
    useEffect(() => {
        if (leiaAudioStream && leiaAudioStream !== lastStreamRef.current) {
            console.log('[AvatarPanel] Connecting LEIA audio to lipsync')

            // Disconnect previous stream
            if (lastStreamRef.current) {
                lipsyncManager.disconnectMediaStream()
            }

            // Connect new stream
            lipsyncManager.connectMediaStream(leiaAudioStream)
            lastStreamRef.current = leiaAudioStream
        }

        // Cleanup on unmount
        return () => {
            if (lastStreamRef.current) {
                lipsyncManager.disconnectMediaStream()
                lastStreamRef.current = null
            }
        }
    }, [leiaAudioStream])

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col h-full bg-card"
        >
            {/* 3D Avatar Scene */}
            <div className="flex-1 relative overflow-hidden">
                <AvatarScene />

                {/* Connection Status Indicator */}
                <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/80 backdrop-blur-sm">
                    <Circle
                        className={cn(
                            'w-2 h-2',
                            isConnected ? 'fill-green-500 text-green-500' : 'fill-muted text-muted'
                        )}
                    />
                    <span className="text-xs font-medium">
                        {isConnected ? 'Conectado' : 'Desconectado'}
                    </span>
                </div>

                {/* Scenario Title */}
                {scenarioTitle && (
                    <div className="absolute top-4 left-4 px-4 py-2 rounded-lg bg-background/80 backdrop-blur-sm">
                        <p className="text-sm font-medium">{scenarioTitle}</p>
                    </div>
                )}
            </div>

            {/* Audio Visualizer */}
            <div className="h-24 border-t border-border bg-background/50">
                <AudioVisualizer
                    isActive={isConnected}
                    isSpeaking={isLeiaSpeaking}
                    audioElement={audioElementRef}
                    mediaStream={userAudioStream}
                    leiaAudioStream={leiaAudioStream}
                />
            </div>

            {/* Controls */}
            <div className="p-4 border-t border-border bg-background flex items-center justify-center gap-3">
                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleMute}
                    disabled={!isConnected}
                    className={cn(
                        'p-4 rounded-full transition-colors',
                        isMuted
                            ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'
                            : 'bg-primary hover:bg-primary/90 text-primary-foreground',
                        !isConnected && 'opacity-50 cursor-not-allowed'
                    )}
                    title={isMuted ? 'Ativar microfone' : 'Silenciar microfone'}
                >
                    {isMuted ? (
                        <MicOff className="w-6 h-6" />
                    ) : (
                        <Mic className="w-6 h-6" />
                    )}
                </motion.button>
            </div>
        </motion.div>
    )
}
