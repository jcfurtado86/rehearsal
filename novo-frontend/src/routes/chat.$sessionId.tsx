import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useChatStore } from '@/stores/chat-store'
import { useRealtimeAudio } from '@/hooks/useRealtimeAudio'
import { AvatarProvider } from '@/contexts/avatar-context'
import { TopBar } from '@/components/chat/top-bar'
import { AvatarPanel } from '@/components/chat/avatar-panel'
import { ChatPanel } from '@/components/chat/chat-panel'
import {
    ResizablePanelGroup,
    ResizablePanel,
    ResizableHandle,
} from '@/components/ui/resizable'

export const Route = createFileRoute('/chat/$sessionId')({
    component: ChatRoute,
})

function ChatRoute() {
    const { sessionId } = Route.useParams()

    // ── Initialize chat session (load from DB) ──
    const loadSession = useChatStore((s) => s.loadSession)
    const isLoaded = useChatStore((s) => s.isLoaded)

    useEffect(() => {
        loadSession(sessionId)
        return () => {
            // Reset store when leaving the route
            useChatStore.getState().reset()
        }
    }, [sessionId, loadSession])

    // ── Initialize WebRTC audio (writes to audio store, zero re-renders) ──
    useRealtimeAudio(sessionId, isLoaded)

    return (
        <AvatarProvider>
            <div className="flex flex-col h-dvh bg-background">
                <TopBar />
                <ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
                    <ResizablePanel defaultSize={32} minSize={20} maxSize={45}>
                        <ChatPanel />
                    </ResizablePanel>
                    <ResizableHandle withHandle />
                    <ResizablePanel defaultSize={68} minSize={45}>
                        <AvatarPanel />
                    </ResizablePanel>
                </ResizablePanelGroup>
            </div>
        </AvatarProvider>
    )
}
