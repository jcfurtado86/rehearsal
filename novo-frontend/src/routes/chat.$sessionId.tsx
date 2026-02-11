import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useChatStore } from '@/stores/chat-store'
import { useRealtimeAudio } from '@/hooks/useRealtimeAudio'
import { useAvatarStore } from '@/stores/avatar-store'
import { TopBar } from '@/components/chat/top-bar'
import { AvatarPanel } from '@/components/chat/avatar-panel'
import { ChatPanel } from '@/components/chat/chat-panel'
import {
    ResizablePanelGroup,
    ResizablePanel,
    ResizableHandle,
} from '@/components/ui/resizable'
import { isDebugAIModeClient } from '@/config/debug'

export const Route = createFileRoute('/chat/$sessionId')({
    component: ChatRoute,
})

function ChatRoute() {
    const { sessionId } = Route.useParams()

    // ── Initialize chat session (load from DB) ──
    const loadSession = useChatStore((s) => s.loadSession)
    const isLoaded = useChatStore((s) => s.isLoaded)
    const isAvatarReady = useAvatarStore((s) => s.isAvatarReady)

    useEffect(() => {
        loadSession(sessionId)
        return () => {
            // Reset store when leaving the route
            useChatStore.getState().reset()
            useAvatarStore.getState().reset()
        }
    }, [sessionId, loadSession])

    // ── In debug mode, auto-start when avatar is ready; otherwise wait for isLoaded ──
    const isDebug = isDebugAIModeClient()
    const audioEnabled = isDebug
        ? isLoaded && isAvatarReady
        : isLoaded

    // Log state changes for debugging
    useEffect(() => {
        console.log("[ChatRoute] State changed:", {
            isDebug,
            isLoaded,
            isAvatarReady,
            audioEnabled,
        });
    }, [isDebug, isLoaded, isAvatarReady, audioEnabled]);

    // ── Initialize WebRTC audio (writes to audio store, zero re-renders) ──
    useRealtimeAudio(sessionId, audioEnabled)

    return (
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
    )
}
