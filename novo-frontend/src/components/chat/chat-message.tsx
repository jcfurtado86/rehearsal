'react'
import { motion } from 'framer-motion'
import { Copy, ThumbsUp, ThumbsDown } from 'lucide-react'
import type { Message } from '@/contexts/chat-context'
import { cn } from '@/lib/utils'

interface ChatMessageProps {
    message: Message
}

export function ChatMessage({ message }: ChatMessageProps) {
    const isUser = message.role === 'user'

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const handleCopy = () => {
        navigator.clipboard.writeText(message.content)
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className={cn(
                'flex gap-3',
                isUser ? 'justify-end' : 'justify-start'
            )}
        >
            <div
                className={cn(
                    'group relative max-w-[70%] rounded-2xl px-4 py-3',
                    isUser
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card text-card-foreground'
                )}
            >
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {message.content}
                </p>

                {/* Timestamp */}
                <div
                    className={cn(
                        'text-xs mt-1.5 opacity-60',
                        isUser ? 'text-right' : 'text-left'
                    )}
                >
                    {formatTime(message.timestamp)}
                </div>

                {/* Action buttons (only for assistant messages) */}
                {!isUser && (
                    <div className="absolute -bottom-8 left-0 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                        <button
                            onClick={handleCopy}
                            className="p-1.5 rounded-md bg-muted hover:bg-muted/80 transition-colors"
                            title="Copiar mensagem"
                        >
                            <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                        <button
                            className="p-1.5 rounded-md bg-muted hover:bg-muted/80 transition-colors"
                            title="Gostei"
                        >
                            <ThumbsUp className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                        <button
                            className="p-1.5 rounded-md bg-muted hover:bg-muted/80 transition-colors"
                            title="Não gostei"
                        >
                            <ThumbsDown className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                    </div>
                )}
            </div>
        </motion.div>
    )
}
