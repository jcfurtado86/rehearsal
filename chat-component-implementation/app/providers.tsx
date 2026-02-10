"use client"

import type { ReactNode } from "react"
import { AudioProvider } from "@/contexts/audio-context"
import { AvatarProvider } from "@/contexts/avatar-context"
import { ChatProvider } from "@/contexts/chat-context"

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AudioProvider>
      <AvatarProvider>
        <ChatProvider>{children}</ChatProvider>
      </AvatarProvider>
    </AudioProvider>
  )
}
