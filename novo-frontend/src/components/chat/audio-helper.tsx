import { useRef, useEffect } from "react"

export function UseRealtimeAudioHelper({
    leiaAudioStream,
    audioElementRef
}: {
    leiaAudioStream: MediaStream | null,
    audioElementRef: React.MutableRefObject<HTMLAudioElement | null>
}) {
    // This helper component ensures the audio element is mounted and stream attached
    const audioRef = useRef<HTMLAudioElement>(null)

    useEffect(() => {
        if (audioRef.current && leiaAudioStream) {
            console.log("[AudioHelper] Attaching media stream to audio element")
            audioRef.current.srcObject = leiaAudioStream

            // Attempt to play immediately
            const playPromise = audioRef.current.play()
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    console.error("[AudioHelper] Auto-play failed:", error)
                })
            }

            // Sync ref for context
            if (audioElementRef) {
                audioElementRef.current = audioRef.current
            }
        }
    }, [leiaAudioStream, audioElementRef])

    // Minimal audio element without 'controls' so it's invisible but active
    return (
        <audio
            ref={audioRef}
            autoPlay
            playsInline
        >
            <track kind="captions" />
        </audio>
    )
}
