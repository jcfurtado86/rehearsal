import { Bot, User, Copy, ThumbsUp, ThumbsDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import type { ChatMessage as Message } from "@/stores/chat-store"
import { memo } from "react"

const MessageActions = memo(function MessageActions() {
    return (
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <button
                className="p-1 rounded-md hover:bg-secondary transition-colors"
                aria-label="Copiar mensagem"
            >
                <Copy className="w-3 h-3 text-muted-foreground" />
            </button>
            <button
                className="p-1 rounded-md hover:bg-secondary transition-colors"
                aria-label="Curtir"
            >
                <ThumbsUp className="w-3 h-3 text-muted-foreground" />
            </button>
            <button
                className="p-1 rounded-md hover:bg-secondary transition-colors"
                aria-label="Nao curtir"
            >
                <ThumbsDown className="w-3 h-3 text-muted-foreground" />
            </button>
        </div>
    )
})

export const ChatMessage = memo(function ChatMessage({ message }: { message: Message }) {
    const isUser = message.role === "user"

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
            className={cn(
                "group flex gap-3",
                isUser ? "flex-row-reverse" : "flex-row"
            )}
        >
            {/* Avatar icon */}
            <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                    delay: 0.1,
                    type: "spring",
                    stiffness: 400,
                    damping: 20,
                }}
                className="flex-shrink-0 mt-0.5"
            >
                <div
                    className={cn(
                        "flex items-center justify-center w-7 h-7 rounded-lg",
                        isUser
                            ? "bg-primary/10 border border-primary/20"
                            : "bg-secondary border border-border"
                    )}
                >
                    {isUser ? (
                        <User className="w-3.5 h-3.5 text-primary" />
                    ) : (
                        <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                </div>
            </motion.div>

            {/* Message bubble */}
            <div
                className={cn(
                    "flex flex-col max-w-[80%]",
                    isUser ? "items-end" : "items-start"
                )}
            >
                <div
                    className={cn(
                        "px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed font-sans",
                        isUser
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-card text-foreground rounded-tl-sm border border-border shadow-sm"
                    )}
                >
                    {message.content}
                </div>
                <div
                    className={cn(
                        "flex items-center gap-2 mt-1 px-1",
                        isUser ? "flex-row-reverse" : "flex-row"
                    )}
                >
                    <span className="text-[10px] text-muted-foreground/50 font-sans">
                        {formatTime(new Date(message.createdAt))}
                    </span>
                    {!isUser && <MessageActions />}
                </div>
            </div>
        </motion.div>
    )
}, (prev, next) => {
    // Custom comparison to be absolutely sure we only re-render when strictly needed
    // The previous analysis showed immutable updates, but 'message' is an object.
    // If we rely on standard shallow compare ({message: m} === {message: m}), it works IF m is same ref.
    // With Zustant store as analyzed:
    // - New message: new ref.
    // - Existing message unchanged: same ref.
    // - Existing message updated (streaming): new ref.
    // So standard React.memo is sufficient (shallow compare of props object).
    // Props is { message: m }. Shallow compare checks prev.message === next.message.
    // So default behavior is correct. I will remove this custom comparison function in the final output to keep it clean, 
    // unless my deeper thought says otherwise. Use default.
    return prev.message === next.message
})
