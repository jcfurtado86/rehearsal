import { create } from 'zustand'
import type { ChatMessage } from '@/server/chat.functions'
import { getOrCreateSession, sendChatMessage } from '@/server/chat.functions'

export type { ChatMessage } from '@/server/chat.functions'

// ─── Store ─────────────────────────────────────────────────────────────

interface ChatStore {
    // ── State ──
    messages: ChatMessage[]
    isSending: boolean
    isTyping: boolean
    sessionId: string | null
    failedMessage: string | null
    isLoaded: boolean

    // ── Actions (stable by default in Zustand) ──
    loadSession: (sessionId: string) => Promise<void>
    sendMessage: (content: string) => Promise<void>
    addRealtimeMessage: (message: ChatMessage) => void
    retryFailedMessage: () => void
    clearMessages: () => void
    reset: () => void
}

const initialState = {
    messages: [] as ChatMessage[],
    isSending: false,
    isTyping: false,
    sessionId: null as string | null,
    failedMessage: null as string | null,
    isLoaded: false,
}

export const useChatStore = create<ChatStore>((set, get) => ({
    ...initialState,

    loadSession: async (sessionId: string) => {
        try {
            const result = await getOrCreateSession({ data: { sessionId } })
            set({
                sessionId: result.sessionId,
                messages: result.messages,
                isLoaded: true,
            })
        } catch (error) {
            console.error('Failed to load session:', error)
            set({ sessionId, isLoaded: true })
        }
    },

    sendMessage: async (content: string) => {
        const { sessionId, isSending, messages } = get()
        if (!sessionId || !content.trim() || isSending) return

        set({ isSending: true, failedMessage: null })

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: content.trim(),
            createdAt: new Date().toISOString(),
        }
        set((s) => ({ messages: [...s.messages, userMessage], isTyping: true }))

        try {
            const history = messages.map((m) => ({
                role: m.role as 'user' | 'assistant',
                content: m.content,
            }))
            const response = await sendChatMessage({
                data: { sessionId, message: content.trim(), history },
            })

            if (response instanceof Response && response.body) {
                const reader = response.body.getReader()
                const decoder = new TextDecoder()
                const assistantId = `asst-${Date.now()}`
                let fullContent = ''

                set((s) => ({
                    messages: [
                        ...s.messages,
                        { id: assistantId, role: 'assistant', content: '', createdAt: new Date().toISOString() },
                    ],
                }))

                while (true) {
                    const { done, value } = await reader.read()
                    if (done) break
                    fullContent += decoder.decode(value, { stream: true })
                    const captured = fullContent // capture for closure
                    set((s) => ({
                        messages: s.messages.map((m) =>
                            m.id === assistantId ? { ...m, content: captured } : m,
                        ),
                    }))
                }
            } else {
                const text = typeof response === 'string' ? response : JSON.stringify(response)
                set((s) => ({
                    messages: [
                        ...s.messages,
                        { id: `asst-${Date.now()}`, role: 'assistant', content: text, createdAt: new Date().toISOString() },
                    ],
                }))
            }
        } catch (error) {
            console.error('Failed to send message:', error)
            set((s) => ({
                failedMessage: content,
                messages: s.messages.filter((msg) => msg.id !== userMessage.id),
            }))
        } finally {
            set({ isSending: false, isTyping: false })
        }
    },

    addRealtimeMessage: (message: ChatMessage) => {
        set((s) => {
            if (s.messages.some((m) => m.id === message.id)) return s
            if (s.messages.length > 0) {
                const last = s.messages[s.messages.length - 1]
                if (last.content === message.content && last.role === message.role) return s
            }
            return { messages: [...s.messages, message] }
        })
    },

    retryFailedMessage: () => {
        const { failedMessage, sendMessage } = get()
        if (failedMessage) {
            set({ failedMessage: null })
            sendMessage(failedMessage)
        }
    },

    clearMessages: () => {
        set({ messages: [], failedMessage: null })
    },

    reset: () => {
        set(initialState)
    },
}))
