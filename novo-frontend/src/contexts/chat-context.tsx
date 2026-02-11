import {
    createContext,
    useContext,
    useState,
    useCallback,
    useRef,
    useEffect,
    useMemo,
    type ReactNode,
} from 'react'
import { getOrCreateSession, sendChatMessage, type ChatMessage } from '@/server/chat.functions'

export type { ChatMessage as Message } from '@/server/chat.functions'

/* ────────────────────────────────────────────────────────────────────
 * Split into TWO contexts:
 *
 *  1. ChatDataContext    — messages, isSending, isTyping, sessionId, …
 *     Re-renders consumers only when data actually changes.
 *
 *  2. ChatActionsContext — sendMessage, addRealtimeMessage, scrollToBottom, …
 *     Stable references (empty deps + refs), NEVER triggers re-render.
 * ──────────────────────────────────────────────────────────────────── */

interface ChatDataValue {
    messages: ChatMessage[]
    isSending: boolean
    isTyping: boolean
    scrollRef: React.RefObject<HTMLDivElement | null>
    sessionId: string | null
    failedMessage: string | null
    isLoaded: boolean
}

interface ChatActionsValue {
    sendMessage: (content: string) => Promise<void>
    clearMessages: () => void
    scrollToBottom: () => void
    retryFailedMessage: () => void
    addRealtimeMessage: (message: ChatMessage) => void
}

const ChatDataContext = createContext<ChatDataValue | null>(null)
const ChatActionsContext = createContext<ChatActionsValue | null>(null)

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
    const [sessionId, setSessionId] = useState<string | null>(initialSessionId || null)
    const [failedMessage, setFailedMessage] = useState<string | null>(null)
    const scrollRef = useRef<HTMLDivElement | null>(null)

    // Refs for values used inside callbacks to keep callbacks stable
    const messagesRef = useRef(messages)
    const isSendingRef = useRef(isSending)
    const sessionIdRef = useRef(sessionId)
    const failedMessageRef = useRef(failedMessage)

    useEffect(() => { messagesRef.current = messages }, [messages])
    useEffect(() => { isSendingRef.current = isSending }, [isSending])
    useEffect(() => { sessionIdRef.current = sessionId }, [sessionId])
    useEffect(() => { failedMessageRef.current = failedMessage }, [failedMessage])

    useEffect(() => {
        if (!initialSessionId) return
        const loadSession = async () => {
            try {
                const result = await getOrCreateSession({ data: { sessionId: initialSessionId } })
                setSessionId(result.sessionId)
                setMessages(result.messages)
                setIsLoaded(true)
            } catch (error) {
                console.error('Failed to load session:', error)
                setIsLoaded(true)
            }
        }
        loadSession()
    }, [initialSessionId])

    // ── Stable callbacks (empty deps — read from refs) ──

    const sendMessage = useCallback(async (content: string) => {
        const sid = sessionIdRef.current
        if (!sid || !content.trim() || isSendingRef.current) return
        setIsSending(true)
        setFailedMessage(null)

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: content.trim(),
            createdAt: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, userMessage])
        setIsTyping(true)

        try {
            const history = messagesRef.current.map((m) => ({
                role: m.role as 'user' | 'assistant',
                content: m.content,
            }))
            const response = await sendChatMessage({
                data: { sessionId: sid, message: content.trim(), history },
            })

            if (response instanceof Response && response.body) {
                const reader = response.body.getReader()
                const decoder = new TextDecoder()
                const assistantId = `asst-${Date.now()}`
                let fullContent = ''
                setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '', createdAt: new Date().toISOString() }])

                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break
                    fullContent += decoder.decode(value, { stream: true })
                    setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, content: fullContent } : m))
                }
            } else {
                const text = typeof response === 'string' ? response : JSON.stringify(response)
                setMessages((prev) => [...prev, { id: `asst-${Date.now()}`, role: 'assistant', content: text, createdAt: new Date().toISOString() }])
            }
        } catch (error) {
            console.error('Failed to send message:', error)
            setFailedMessage(content)
            setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id))
        } finally {
            setIsSending(false)
            setIsTyping(false)
        }
    }, [])

    const addRealtimeMessage = useCallback((message: ChatMessage) => {
        setMessages((prev) => {
            if (prev.some(m => m.id === message.id)) return prev
            if (prev.length > 0) {
                const last = prev[prev.length - 1]
                if (last.content === message.content && last.role === message.role) return prev
            }
            return [...prev, message]
        })
    }, [])

    const retryFailedMessage = useCallback(() => {
        const fm = failedMessageRef.current
        if (fm) { setFailedMessage(null); sendMessage(fm) }
    }, [sendMessage])

    const clearMessages = useCallback(() => { setMessages([]); setFailedMessage(null) }, [])

    const scrollToBottom = useCallback(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
        }
    }, [])

    useEffect(() => { scrollToBottom() }, [messages, scrollToBottom])

    // ── Data context — changes when messages/state change ──
    const dataValue = useMemo<ChatDataValue>(() => ({
        messages, isSending, isTyping, scrollRef, sessionId, failedMessage, isLoaded,
    }), [
        messages, isSending, isTyping, sessionId, failedMessage, isLoaded,
    ])

    // ── Actions context — NEVER changes (all callbacks have stable identity) ──
    const actionsValue = useMemo<ChatActionsValue>(() => ({
        sendMessage, clearMessages, scrollToBottom, retryFailedMessage, addRealtimeMessage,
    }), [sendMessage, clearMessages, scrollToBottom, retryFailedMessage, addRealtimeMessage])

    return (
        <ChatDataContext.Provider value={dataValue}>
            <ChatActionsContext.Provider value={actionsValue}>
                {children}
            </ChatActionsContext.Provider>
        </ChatDataContext.Provider>
    )
}

/** Hook for components that read chat data (messages, isTyping, etc.) */
export function useChatData() {
    const context = useContext(ChatDataContext)
    if (!context) throw new Error('useChatData must be used within a ChatProvider')
    return context
}

/** Hook for components that only need actions (sendMessage, addRealtimeMessage, etc.) */
export function useChatActions() {
    const context = useContext(ChatActionsContext)
    if (!context) throw new Error('useChatActions must be used within a ChatProvider')
    return context
}

/** Convenience hook — backwards compatible, returns both data + actions */
export function useChat() {
    return { ...useChatData(), ...useChatActions() }
}
