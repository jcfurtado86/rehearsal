import {
    createContext,
    useContext,
    useState,
    useCallback,
    useRef,
    useEffect,
    type ReactNode,
} from 'react'
import { getOrCreateSession, sendChatMessage, type ChatMessage } from '@/server/chat.functions'

// Re-export ChatMessage type for components
export type { ChatMessage as Message } from '@/server/chat.functions'

interface ChatContextValue {
    /** All messages in the conversation */
    messages: ChatMessage[]
    /** Whether a message is being sent */
    isSending: boolean
    /** Whether the assistant is currently typing (streaming) */
    isTyping: boolean
    /** Ref to the scroll container for auto-scroll */
    scrollRef: React.RefObject<HTMLDivElement | null>
    /** Current session ID */
    sessionId: string | null
    /** Failed message for retry */
    failedMessage: string | null
    /** Whether the session is loaded */
    isLoaded: boolean

    // ─── Actions ───────────────────────────────────────────────────────
    /** Send a new user message */
    sendMessage: (content: string) => Promise<void>
    /** Clear all messages */
    clearMessages: () => void
    /** Scroll to the bottom of the chat */
    scrollToBottom: () => void
    /** Retry failed message */
    retryFailedMessage: () => void
}

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({
    children,
    initialSessionId,
}: {
    children: ReactNode
    initialSessionId?: string
}) {
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [isSending, setIsSending] = useState(false)
    const [isTyping, setIsTyping] = useState(false)
    const [isLoaded, setIsLoaded] = useState(false)
    const [sessionId, setSessionId] = useState<string | null>(
        initialSessionId || null
    )
    const [failedMessage, setFailedMessage] = useState<string | null>(null)
    const scrollRef = useRef<HTMLDivElement | null>(null)

    /**
     * Load or create session via server function
     */
    useEffect(() => {
        if (!initialSessionId) return

        const loadSession = async () => {
            try {
                const result = await getOrCreateSession({
                    data: { sessionId: initialSessionId },
                })
                setSessionId(result.sessionId)
                setMessages(result.messages)
                setIsLoaded(true)
            } catch (error) {
                console.error('Failed to load session:', error)
                setIsLoaded(true) // Still mark as loaded to show UI
            }
        }

        loadSession()
    }, [initialSessionId])

    /**
     * Send message via server function with streaming
     */
    const sendMessage = useCallback(
        async (content: string) => {
            if (!sessionId) {
                console.error('Cannot send message: no sessionId')
                return
            }

            if (!content.trim() || isSending) return

            setIsSending(true)
            setFailedMessage(null)

            // Add user message optimistically
            const userMessage: ChatMessage = {
                id: `user-${Date.now()}`,
                role: 'user',
                content: content.trim(),
                createdAt: new Date().toISOString(),
            }

            setMessages((prev) => [...prev, userMessage])
            setIsTyping(true)

            try {
                // Build conversation history (exclude the just-added user message)
                const history = messages.map((m) => ({
                    role: m.role,
                    content: m.content,
                }))

                // Call server function — returns Response with streaming body
                const response = await sendChatMessage({
                    data: {
                        sessionId,
                        message: content.trim(),
                        history,
                    },
                })

                // Handle streaming response
                if (response instanceof Response && response.body) {
                    const reader = response.body.getReader()
                    const decoder = new TextDecoder()

                    const assistantId = `asst-${Date.now()}`
                    let fullContent = ''

                    // Add empty assistant message placeholder
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: assistantId,
                            role: 'assistant',
                            content: '',
                            createdAt: new Date().toISOString(),
                        },
                    ])

                    while (true) {
                        const { done, value } = await reader.read()
                        if (done) break

                        const chunk = decoder.decode(value, { stream: true })
                        fullContent += chunk

                        // Update the assistant message content
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === assistantId
                                    ? { ...m, content: fullContent }
                                    : m,
                            ),
                        )
                    }
                } else {
                    // Non-streaming fallback: response is the text itself
                    const text =
                        typeof response === 'string'
                            ? response
                            : JSON.stringify(response)

                    setMessages((prev) => [
                        ...prev,
                        {
                            id: `asst-${Date.now()}`,
                            role: 'assistant',
                            content: text,
                            createdAt: new Date().toISOString(),
                        },
                    ])
                }
            } catch (error) {
                console.error('Failed to send message:', error)
                setFailedMessage(content)
                // Remove the optimistic user message on failure
                setMessages((prev) =>
                    prev.filter((msg) => msg.id !== userMessage.id),
                )
            } finally {
                setIsSending(false)
                setIsTyping(false)
            }
        },
        [sessionId, isSending, messages],
    )

    /**
     * Retry failed message
     */
    const retryFailedMessage = useCallback(() => {
        if (failedMessage) {
            const messageToRetry = failedMessage
            setFailedMessage(null)
            sendMessage(messageToRetry)
        }
    }, [failedMessage, sendMessage])

    /**
     * Clear all messages
     */
    const clearMessages = useCallback(() => {
        setMessages([])
        setFailedMessage(null)
    }, [])

    /**
     * Auto-scroll to bottom when new messages arrive
     */
    const scrollToBottom = useCallback(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth',
            })
        }
    }, [])

    /**
     * Auto-scroll when messages change
     */
    useEffect(() => {
        scrollToBottom()
    }, [messages, scrollToBottom])

    const value: ChatContextValue = {
        messages,
        isSending,
        isTyping,
        scrollRef,
        sessionId,
        failedMessage,
        isLoaded,
        sendMessage,
        clearMessages,
        scrollToBottom,
        retryFailedMessage,
    }

    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

export function useChat() {
    const context = useContext(ChatContext)
    if (!context) {
        throw new Error('useChat must be used within a ChatProvider')
    }
    return context
}
