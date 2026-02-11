import { memo, useMemo } from "react"

const BAR_COUNT = 28

type BarConfig = {
  id: number
  baseHeight: number
  delayMs: number
  durationMs: number
  lightness: number
}

export const AudioVisualizer = memo(function AudioVisualizer({
  isActive,
}: {
  isActive: boolean
}) {
  const bars = useMemo<BarConfig[]>(
    () =>
      Array.from({ length: BAR_COUNT }, (_, i) => ({
        id: i,
        baseHeight: 4 + (i % 6) * 2,
        delayMs: i * 45,
        durationMs: 600 + (i % 5) * 120,
        lightness: 48 + (i % 7) * 2,
      })),
    []
  )

  return (
    <div className="flex items-center justify-center gap-[2px] h-7 w-full rounded-lg bg-secondary/60 px-3 overflow-hidden">
      {bars.map((bar) => (
        <div
          key={bar.id}
          className={`audio-bar ${isActive ? "audio-bar-active" : ""}`}
          style={{
            height: `${bar.baseHeight}px`,
            animationDelay: `${bar.delayMs}ms`,
            animationDuration: `${bar.durationMs}ms`,
            backgroundColor: isActive
              ? `hsl(222 62% ${bar.lightness}%)`
              : "hsl(220 16% 82%)",
            opacity: isActive ? 0.72 : 0.28,
          }}
        />
      ))}
    </div>
  )
})
