import { useCallback, useRef, useEffect } from "react"
import { ChatMessage } from "./chat-message"
import { ChatInput } from "./chat-input"
import { TypingIndicator } from "./typing-indicator"
import { useChatStore } from "@/stores/chat-store"
import { useAudioStore } from "@/stores/audio-store"
import { MessageSquare, Sparkles, Wifi, WifiOff } from "lucide-react"
import { motion } from "framer-motion"

export function ChatPanel() {
    // Zustand selectors — each subscribes to ONE slice
    const messages = useChatStore((s) => s.messages)
    const isTyping = useChatStore((s) => s.isTyping)
    const sessionId = useChatStore((s) => s.sessionId)
    const isConnected = useAudioStore((s) => s.isConnected)
    const sendTextMessage = useAudioStore((s) => s.sendTextMessage)
    const addRealtimeMessage = useChatStore((s) => s.addRealtimeMessage)

    const scrollRef = useRef<HTMLDivElement | null>(null)

    // Auto-scroll to bottom on new messages
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
        }
    }, [messages])

    /**
     * Send typed text via the Realtime API data channel.
     * Also add the user's message to the chat so it appears immediately.
     */
    const handleSend = useCallback((text: string) => {
        addRealtimeMessage({
            role: 'user',
            content: text,
            id: `user-text-${Date.now()}`,
            createdAt: new Date().toISOString(),
        })
        sendTextMessage(text)
    }, [addRealtimeMessage, sendTextMessage])

    return (
        <div className="flex flex-col h-full min-w-0 bg-background">
            {/* Chat header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border/30 bg-card/40">
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20">
                        <MessageSquare className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                        <h3 className="text-sm font-serif font-semibold text-foreground">
                            Conversa
                        </h3>
                        <p className="text-[10px] font-sans text-muted-foreground">
                            Sessão {sessionId ? `#${sessionId.slice(0, 8)}` : ""}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {/* Connection status */}
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-secondary/50 border border-border/30">
                        {isConnected ? (
                            <Wifi className="w-2.5 h-2.5 text-emerald-500" />
                        ) : (
                            <WifiOff className="w-2.5 h-2.5 text-muted-foreground/50" />
                        )}
                        <span className="text-[9px] font-sans text-muted-foreground">
                            {isConnected ? "Online" : "Conectando..."}
                        </span>
                    </div>

                    {/* Message count */}
                    <motion.div
                        key={messages.length}
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 20 }}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary border border-border/40"
                    >
                        <Sparkles className="w-3 h-3 text-primary" />
                        <span className="text-[10px] font-sans font-medium text-muted-foreground">
                            {messages.length}
                        </span>
                    </motion.div>
                </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
                <div className="max-w-3xl mx-auto flex flex-col gap-4">
                    <div className="flex items-center justify-center py-3">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.1 }}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/30"
                        >
                            <div className="w-1 h-1 rounded-full bg-primary" />
                            <span className="text-[10px] font-sans text-muted-foreground">
                                Sessão iniciada
                            </span>
                            <div className="w-1 h-1 rounded-full bg-primary" />
                        </motion.div>
                    </div>
                    {messages.map((msg) => (
                        <ChatMessage key={msg.id} message={msg} />
                    ))}
                    {isTyping && <TypingIndicator />}
                </div>
            </div>

            <ChatInput onSend={handleSend} disabled={isTyping} />
        </div>
    )
}
