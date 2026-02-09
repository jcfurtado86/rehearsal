import React, { useEffect, useRef } from "react";
import { AvatarScene } from "./avatar/AvatarScene";
import { AudioVisualizer } from "./AudioVisualizer";
import { connectMediaStreamToLipsync, disconnectMediaStream } from "../lib/lipsync";

interface VoiceCenterStageProps {
    isLeiaSpeaking: boolean;
    isConnected: boolean;
    isMuted: boolean;
    audioStream: MediaStream | null;
    audioElement?: HTMLAudioElement | null;
    mediaStream?: MediaStream | null;
    personaName?: string;
    onToggleMute?: () => void;
    onEndSession?: () => void;
}

export const VoiceCenterStage: React.FC<VoiceCenterStageProps> = React.memo(({
    isLeiaSpeaking,
    isConnected,
    isMuted,
    audioStream,
    audioElement,
    mediaStream,
    personaName = "LEIA",
    onToggleMute,
    onEndSession,
}) => {
    const lastStreamRef = useRef<MediaStream | null>(null);

    useEffect(() => {
        if (audioStream && audioStream !== lastStreamRef.current) {
            connectMediaStreamToLipsync(audioStream);
            lastStreamRef.current = audioStream;
        }

        return () => {
            if (lastStreamRef.current) {
                disconnectMediaStream();
                lastStreamRef.current = null;
            }
        };
    }, [audioStream]);

    // Determine the current state for visual feedback
    const getStatusText = () => {
        if (!isConnected) return "Connecting...";
        if (isLeiaSpeaking) return "LEIA is speaking...";
        if (isMuted) return "Microphone muted";
        return "Listening...";
    };

    const getStatusColor = () => {
        if (!isConnected) return "text-yellow-400";
        if (isLeiaSpeaking) return "text-blue-400";
        if (isMuted) return "text-gray-400";
        return "text-green-400";
    };

    return (
        <div className="relative flex-1 flex flex-col items-center justify-center overflow-hidden bg-[#2d2d2d]">
            {/* 3D Avatar Container */}
            <div className="absolute inset-0 z-0">
                <AvatarScene />
            </div>

            {/* Persona Name Label */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 z-10 px-6 py-2 bg-black/40 backdrop-blur-md rounded-full border border-white/10">
                <h2 className="text-xl font-bold text-white tracking-wider">{personaName}</h2>
            </div>

            {/* Audio Controls Panel (Bottom Center) */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 bg-black/60 backdrop-blur-md rounded-2xl border border-white/10 p-4 w-80">
                {/* Connection Status */}
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <div
                            className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500 animate-pulse" : "bg-yellow-500 animate-pulse"
                                }`}
                        />
                        <span className="text-xs font-medium text-white/70">
                            {isConnected ? "Connected" : "Connecting..."}
                        </span>
                    </div>
                    {onEndSession && (
                        <button
                            onClick={onEndSession}
                            className="text-white/40 hover:text-white/80 transition-colors"
                            title="End session"
                        >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    )}
                </div>

                {/* Audio Visualizer */}
                <div className="mb-3">
                    <div className="w-full h-16 rounded-lg overflow-hidden bg-black/40">
                        <AudioVisualizer
                            isActive={isConnected}
                            isSpeaking={isLeiaSpeaking}
                            audioElement={audioElement}
                            mediaStream={mediaStream}
                            leiaAudioStream={audioStream}
                        />
                    </div>
                </div>

                {/* Status Text */}
                <div className="text-center mb-3">
                    <div className="flex items-center justify-center gap-2">
                        {isLeiaSpeaking ? (
                            <svg className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                            </svg>
                        ) : isMuted ? (
                            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
                            </svg>
                        ) : (
                            <svg className="w-5 h-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                            </svg>
                        )}
                        <p className={`text-sm font-medium ${getStatusColor()}`}>
                            {getStatusText()}
                        </p>
                    </div>
                </div>

                {/* Mute/Unmute Button */}
                {onToggleMute && (
                    <button
                        onClick={onToggleMute}
                        disabled={!isConnected}
                        className={`w-full py-2.5 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${isMuted
                                ? "bg-gray-600 hover:bg-gray-500 text-white"
                                : "bg-green-600 hover:bg-green-500 text-white"
                            }`}
                    >
                        {isMuted ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
                                </svg>
                                Unmute Microphone
                            </span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                </svg>
                                Mute Microphone
                            </span>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
});
