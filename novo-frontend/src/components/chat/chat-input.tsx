import React, { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Send, Mic, Paperclip } from 'lucide-react'
import { useChat } from '@/contexts/chat-context'
import { useAudio } from '@/contexts/audio-context'
import { cn } from '@/lib/utils'

export function ChatInput() {
    const [input, setInput] = useState('')
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const { sendMessage, isSending } = useChat()
    const { audioMode } = useAudio()

    const isDisabled = audioMode === 'audio'

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
        }
    }, [input])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!input.trim() || isSending || isDisabled) return

        await sendMessage(input)
        setInput('')
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSubmit(e)
        }
    }

    return (
        <div className="p-4 border-t border-border bg-background">
            <form onSubmit={handleSubmit} className="flex gap-3 items-end">
                {/* Textarea */}
                <div className="flex-1 relative">
                    <textarea
                        ref={textareaRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isDisabled}
                        placeholder={
                            isDisabled
                                ? 'Modo de áudio ativo...'
                                : 'Digite sua mensagem...'
                        }
                        className={cn(
                            'w-full px-4 py-3 pr-12 rounded-xl resize-none',
                            'bg-card text-foreground placeholder:text-muted-foreground',
                            'border border-border focus:outline-none focus:ring-2 focus:ring-ring',
                            'max-h-32 min-h-[48px]',
                            isDisabled && 'opacity-50 cursor-not-allowed'
                        )}
                        rows={1}
                    />
                    <button
                        type="button"
                        className="absolute right-3 bottom-3 p-1.5 rounded-md hover:bg-muted transition-colors"
                        title="Anexar arquivo"
                    >
                        <Paperclip className="w-4 h-4 text-muted-foreground" />
                    </button>
                </div>

                {/* Mic/Send Buttons */}
                <div className="flex gap-2">
                    <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="p-3 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors"
                        title="Gravar áudio"
                    >
                        <Mic className="w-5 h-5 text-secondary-foreground" />
                    </motion.button>

                    <motion.button
                        type="submit"
                        disabled={!input.trim() || isSending || isDisabled}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                            'p-3 rounded-xl transition-colors',
                            input.trim() && !isSending && !isDisabled
                                ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
                                : 'bg-muted text-muted-foreground cursor-not-allowed'
                        )}
                        title="Enviar mensagem"
                    >
                        <Send className="w-5 h-5" />
                    </motion.button>
                </div>
            </form>
        </div>
    )
}
