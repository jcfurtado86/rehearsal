"use client"

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  type ReactNode,
} from "react"

// ─── Types ───────────────────────────────────────────────────────────
export type Message = {
  id: string
  role: "assistant" | "user"
  content: string
  timestamp: string
}

interface ChatContextValue {
  /** All messages in the conversation */
  messages: Message[]
  /** Whether the assistant is currently typing */
  isTyping: boolean
  /** Ref to the scroll container for auto-scroll */
  scrollRef: React.RefObject<HTMLDivElement | null>

  // ─── Actions ───────────────────────────────────────────────────────
  /** Send a new user message */
  sendMessage: (content: string) => void
  /** Clear all messages */
  clearMessages: () => void
  /** Scroll to the bottom of the chat */
  scrollToBottom: () => void
}

const ChatContext = createContext<ChatContextValue | null>(null)

const INITIAL_MESSAGES: Message[] = [
  {
    id: "1",
    role: "assistant",
    content:
      "Ola! Tudo bem? Que bom falar com voce. Vamos conversar sobre o seu negocio. Como e que eu posso te ajudar hoje?",
    timestamp: "14:32",
  },
  {
    id: "2",
    role: "user",
    content: "Oi, como ce ta?",
    timestamp: "14:32",
  },
  {
    id: "3",
    role: "assistant",
    content:
      "Claro, vamos la. Primeiro, me conta um pouquinho do que voce esta pensando. E sobre algum processo especifico da nossa operacao? Ou voce quer entender melhor como a gente faz alguma atividade do dia a dia? Assim eu posso te explicar com mais detalhes e a gente vai montando as informacoes que voce precisa.",
    timestamp: "14:33",
  },
  {
    id: "4",
    role: "user",
    content: "Voce e que me diz.",
    timestamp: "14:33",
  },
  {
    id: "5",
    role: "assistant",
    content:
      "Oi! Tudo bom? Eu sou o Paulo Souza, dono de uma pequena empresa. Como e que eu posso te ajudar hoje?",
    timestamp: "14:34",
  },
]

const MOCK_RESPONSES = [
  "Entendi! Vou analisar isso com mais detalhes. Me fala um pouco mais sobre o contexto, por favor.",
  "Otima pergunta! Isso e algo que a gente pode resolver juntos. Deixa eu te mostrar como funciona.",
  "Perfeito. Vou preparar uma analise completa sobre esse tema. Podemos discutir os proximos passos?",
  "Interessante! Esse e exatamente o tipo de situacao que a gente trabalha. Me conta mais.",
]

// ─── Provider ────────────────────────────────────────────────────────
export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES)
  const [isTyping, setIsTyping] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      })
    }
  }, [])

  // Auto-scroll when messages change or typing state changes
  useEffect(() => {
    // Small delay to ensure DOM is updated
    const timer = setTimeout(scrollToBottom, 50)
    return () => clearTimeout(timer)
  }, [messages, isTyping, scrollToBottom])

  const sendMessage = useCallback((content: string) => {
    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content,
      timestamp: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    }
    setMessages((prev) => [...prev, userMsg])
    setIsTyping(true)

    setTimeout(() => {
      const response =
        MOCK_RESPONSES[Math.floor(Math.random() * MOCK_RESPONSES.length)]
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: response,
        timestamp: new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      }
      setMessages((prev) => [...prev, assistantMsg])
      setIsTyping(false)
    }, 1500 + Math.random() * 1000)
  }, [])

  const clearMessages = useCallback(() => {
    setMessages([])
  }, [])

  return (
    <ChatContext.Provider
      value={{
        messages,
        isTyping,
        scrollRef,
        sendMessage,
        clearMessages,
        scrollToBottom,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

// ─── Hook ────────────────────────────────────────────────────────────
export function useChat() {
  const context = useContext(ChatContext)
  if (!context) {
    throw new Error("useChat deve ser usado dentro de um ChatProvider")
  }
  return context
}
