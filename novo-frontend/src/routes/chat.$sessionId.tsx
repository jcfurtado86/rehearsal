import { createFileRoute } from '@tanstack/react-router'
'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { ChatProvider } from '@/contexts/chat-context'
import { AudioProvider } from '@/contexts/audio-context'
import { AvatarProvider } from '@/contexts/avatar-context'
import { TopBar } from '@/components/chat/top-bar'
import { AvatarPanel } from '@/components/chat/avatar-panel'
import { ChatPanel } from '@/components/chat/chat-panel'
import { ChatInput } from '@/components/chat/chat-input'

export const Route = createFileRoute('/chat/$sessionId')({
    component: ChatRoute,
})

function ChatRoute() {
    const { sessionId } = Route.useParams()

    return (
        <ChatProvider initialSessionId={sessionId}>
            <AudioProvider sessionId={sessionId} enabled={true}>
                <AvatarProvider>
                    <div className="flex flex-col h-screen">
                        {/* Top Bar */}
                        <TopBar />

                        {/* Main Content */}
                        <div className="flex-1 overflow-hidden">
                            <PanelGroup direction="horizontal">
                                {/* Avatar Panel (Left) */}
                                <Panel defaultSize={40} minSize={30} maxSize={60}>
                                    <AvatarPanel />
                                </Panel>

                                <PanelResizeHandle className="w-1 bg-border hover:bg-primary transition-colors" />

                                {/* Chat Panel (Right) */}
                                <Panel defaultSize={60} minSize={40}>
                                    <div className="flex flex-col h-full">
                                        <ChatPanel />
                                        <ChatInput />
                                    </div>
                                </Panel>
                            </PanelGroup>
                        </div>
                    </div>
                </AvatarProvider>
            </AudioProvider>
        </ChatProvider>
    )
}
