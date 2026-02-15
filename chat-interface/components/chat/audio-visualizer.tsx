"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"

export function AudioVisualizer({ isActive }: { isActive: boolean }) {
  const [bars, setBars] = useState<number[]>(Array(28).fill(3))

  useEffect(() => {
    if (!isActive) {
      setBars(Array(28).fill(3))
      return
    }
    const interval = setInterval(() => {
      setBars(
        Array(28)
          .fill(0)
          .map(() => Math.random() * 20 + 2)
      )
    }, 130)
    return () => clearInterval(interval)
  }, [isActive])

  return (
    <div className="flex items-center justify-center gap-[2px] h-7 w-full rounded-lg bg-secondary/60 px-3 overflow-hidden">
      {bars.map((height, i) => (
        <motion.div
          key={i}
          animate={{ height }}
          transition={{ duration: 0.12, ease: "easeOut" }}
          className="w-[3px] rounded-full"
          style={{
            backgroundColor: isActive
              ? `hsl(222 62% ${44 + Math.random() * 16}%)`
              : "hsl(220 16% 82%)",
            opacity: isActive ? 0.7 : 0.3,
          }}
        />
      ))}
    </div>
  )
}
