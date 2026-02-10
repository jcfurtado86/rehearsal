"use client"

import { TopBar } from "@/components/chat/top-bar"
import { AvatarPanel } from "@/components/chat/avatar-panel"
import { ChatPanel } from "@/components/chat/chat-panel"
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable"

export default function Page() {
  return (
    <div className="flex flex-col h-dvh bg-background">
      <TopBar />
      <ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
        <ResizablePanel defaultSize={38} minSize={25} maxSize={55}>
          <AvatarPanel />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={62} minSize={35}>
          <ChatPanel />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
