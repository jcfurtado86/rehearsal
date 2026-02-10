import { ChatMessage } from "./chat-message"
import { ChatInput } from "./chat-input"
import { TypingIndicator } from "./typing-indicator"
import { useChat } from "@/contexts/chat-context"
import { MessageSquare, Sparkles } from "lucide-react"
import { motion } from "framer-motion"

export function ChatPanel() {
    const { messages, isTyping, scrollRef, sendMessage } = useChat()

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
                            {"Paulo Souza"} &middot; {"Sessao de treino"}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <motion.div
                        key={messages.length}
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 20 }}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary border border-border/40"
                    >
                        <Sparkles className="w-3 h-3 text-primary" />
                        <span className="text-[10px] font-sans font-medium text-muted-foreground">
                            {messages.length} mensagens
                        </span>
                    </motion.div>
                </div>
            </div>

            {/* Messages - scrollable area with auto-scroll */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-5 py-4"
            >
                <div className="max-w-3xl mx-auto flex flex-col gap-4">
                    {/* Session start indicator */}
                    <div className="flex items-center justify-center py-3">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.1 }}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/30"
                        >
                            <div className="w-1 h-1 rounded-full bg-primary" />
                            <span className="text-[10px] font-sans text-muted-foreground">
                                Sessao iniciada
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

            {/* Message input */}
            <ChatInput onSend={sendMessage} disabled={isTyping} />
        </div>
    )
}
