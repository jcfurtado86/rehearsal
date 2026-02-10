import React, {
    createContext,
    useContext,
    useState,
    useCallback,
    useRef,
    useEffect,
    type ReactNode,
} from 'react'

// ─── Types ───────────────────────────────────────────────────────────
export type Message = {
    id: string
    role: 'assistant' | 'user'
    content: string
    timestamp: Date
}

interface ChatContextValue {
    /** All messages in the conversation */
    messages: Message[]
    /** Whether a message is being sent */
    isSending: boolean
    /** Whether the assistant is currently typing */
    isTyping: boolean
    /** Ref to the scroll container for auto-scroll */
    scrollRef: React.RefObject<HTMLDivElement | null>
    /** Current session ID */
    sessionId: string | null
    /** Failed message for retry */
    failedMessage: string | null

    // ─── Actions ───────────────────────────────────────────────────────
    /** Send a new user message */
    sendMessage: (content: string) => Promise<void>
    /** Clear all messages */
    clearMessages: () => void
    /** Scroll to the bottom of the chat */
    scrollToBottom: () => void
    /** Retry failed message */
    retryFailedMessage: () => void
    /** Load messages for a session */
    loadSession: (sessionId: string) => Promise<void>
}

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({
    children,
    initialSessionId,
}: {
    children: ReactNode
    initialSessionId?: string
}) {
    const [messages, setMessages] = useState<Message[]>([])
    const [isSending, setIsSending] = useState(false)
    const [isTyping, setIsTyping] = useState(false)
    const [sessionId, setSessionId] = useState<string | null>(
        initialSessionId || null
    )
    const [failedMessage, setFailedMessage] = useState<string | null>(null)
    const scrollRef = useRef<HTMLDivElement | null>(null)

    /**
     * Load session data from backend
     */
    const loadSession = useCallback(async (sid: string) => {
        try {
            const response = await fetch(
                `${import.meta.env.VITE_APP_BACKEND}/api/v1/interactions/${sid}`,
                {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                }
            )

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const data = await response.json()
            setSessionId(sid)

            // Load messages if they exist
            if (data.messages && Array.isArray(data.messages)) {
                const loadedMessages: Message[] = data.messages.map(
                    (msg: any, index: number) => ({
                        id: msg.id || `msg-${index}`,
                        role: msg.isLeia ? 'assistant' : 'user',
                        content: msg.message || msg.content || '',
                        timestamp: msg.timestamp ? new Date(msg.timestamp) : new Date(),
                    })
                )
                setMessages(loadedMessages)
            }
        } catch (error) {
            console.error('Failed to load session:', error)
            throw error
        }
    }, [])

    /**
     * Auto-load session on mount if initialSessionId is provided
     */
    useEffect(() => {
        if (initialSessionId) {
            loadSession(initialSessionId)
        }
    }, [initialSessionId, loadSession])

    /**
     * Send message to backend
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
            const userMessage: Message = {
                id: `user-${Date.now()}`,
                role: 'user',
                content: content.trim(),
                timestamp: new Date(),
            }

            setMessages((prev) => [...prev, userMessage])

            try {
                // Send message to backend
                const response = await fetch(
                    `${import.meta.env.VITE_APP_BACKEND}/api/v1/interactions/${sessionId}/messages`,
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            message: content.trim(),
                        }),
                    }
                )

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`)
                }

                const data = await response.json()

                // Show typing indicator
                setIsTyping(true)

                // Simulate thinking delay (can be removed if backend is fast)
                await new Promise((resolve) => setTimeout(resolve, 500))

                setIsTyping(false)

                // Add assistant response
                if (data.response) {
                    const assistantMessage: Message = {
                        id: data.id || `assistant-${Date.now()}`,
                        role: 'assistant',
                        content: data.response,
                        timestamp: data.timestamp ? new Date(data.timestamp) : new Date(),
                    }
                    setMessages((prev) => [...prev, assistantMessage])
                }
            } catch (error) {
                console.error('Failed to send message:', error)
                setFailedMessage(content)
                setIsTyping(false)
                // Remove the optimistic user message on failure
                setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id))
            } finally {
                setIsSending(false)
            }
        },
        [sessionId, isSending]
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
        sendMessage,
        clearMessages,
        scrollToBottom,
        retryFailedMessage,
        loadSession,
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
