import React, { useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChat } from '@/contexts/chat-context'
import { ChatMessage } from './chat-message'
import { TypingIndicator } from './typing-indicator'
import { scrollUtils } from '@/lib/utils'

export function ChatPanel() {
    const { messages, isTyping, scrollRef } = useChat()
    const containerRef = useRef<HTMLDivElement>(null)

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        if (containerRef.current) {
            scrollUtils.scrollToBottom(containerRef, true)
        }
    }, [messages])

    return (
        <div className="flex flex-col h-full bg-background">
            {/* Messages Container */}
            <div
                ref={(el) => {
                    containerRef.current = el
                    if (scrollRef) {
                        scrollRef.current = el
                    }
                }}
                className="flex-1 overflow-y-auto px-4 py-6 space-y-4"
            >
                <AnimatePresence mode="popLayout">
                    {messages.map((message) => (
                        <ChatMessage key={message.id} message={message} />
                    ))}
                    {isTyping && (
                        <motion.div
                            key="typing"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                        >
                            <TypingIndicator />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    )
}
