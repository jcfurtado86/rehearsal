import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { isDebugAIModeServer } from "@/config/debug"
import { getServerEnv } from "@/config/env"
import {
  buildRealtimeSessionConfig,
  DEFAULT_SYSTEM_PROMPT,
  generateAssistantText,
  toRealtimeApiSession,
} from "./ai.server"
import { db } from "./db"
import { messages, sessions } from "./db/schema"
import { createMockChatResponse } from "./debug/mock-ai.server"

// ─── Types (shared with client) ─────────────────────────────────────────

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: string
}

// ─── Load or create session ─────────────────────────────────────────────

console.log("OPENAPI KEY", getServerEnv().OPENAI_API_KEY)

export const getOrCreateSession = createServerFn({ method: "POST" })
  .inputValidator((input: { sessionId: string }) => input)
  .handler(async ({ data }) => {
    console.log("OPENAPI KEY", getServerEnv().OPENAI_API_KEY)
    try {
      const { sessionId } = data

      // Check if session exists
      const existing = await db.query.sessions.findFirst({
        where: eq(sessions.id, sessionId),
      })

      if (existing) {
        // Load existing messages
        const msgs = await db.query.messages.findMany({
          where: eq(messages.sessionId, sessionId),
          orderBy: (messages, { asc }) => [asc(messages.createdAt)],
        })

        return {
          sessionId,
          messages: msgs.map((m) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
            createdAt: m.createdAt.toISOString(),
          })),
        }
      }

      // Create new session
      await db.insert(sessions).values({
        id: sessionId,
        createdAt: new Date(),
        systemPrompt: DEFAULT_SYSTEM_PROMPT,
      })

      return { sessionId, messages: [] as ChatMessage[] }
    } catch (error) {
      console.error("[getOrCreateSession] Server error:", error)
      throw error
    }
  })

// ─── Send chat message (streaming) ──────────────────────────────────────

export const sendChatMessage = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      sessionId: string
      message: string
      history: Array<{ role: "user" | "assistant"; content: string }>
    }) => input,
  )
  .handler(async ({ data }) => {
    const { sessionId, message, history } = data

    // Ensure session exists
    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, sessionId),
    })

    if (!session) {
      throw new Error("Session not found")
    }

    const systemPrompt = session.systemPrompt || DEFAULT_SYSTEM_PROMPT

    // Save user message to DB
    const userMsgId = `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    await db.insert(messages).values({
      id: userMsgId,
      sessionId,
      role: "user",
      content: message,
      createdAt: new Date(),
    })

    // ── Debug AI mode: short-circuit to mock implementation ──
    if (isDebugAIModeServer()) {
      const { stream, fullText } = await createMockChatResponse({
        systemPrompt,
        history,
        message,
      })

      const assistantMsgId = `asst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      await db.insert(messages).values({
        id: assistantMsgId,
        sessionId,
        role: "assistant",
        content: fullText,
        createdAt: new Date(),
      })

      return new Response(stream, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Transfer-Encoding": "chunked",
        },
      })
    }

    const fullResponse = await generateAssistantText({
      systemPrompt,
      history,
      message,
    })

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(fullResponse))

          // Save assistant response to DB after streaming completes
          const assistantMsgId = `asst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
          await db.insert(messages).values({
            id: assistantMsgId,
            sessionId,
            role: "assistant",
            content: fullResponse,
            createdAt: new Date(),
          })

          controller.close()
        } catch (error) {
          controller.error(error)
        }
      },
    })

    // Return raw Response with streaming body
    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    })
  })

// ─── Get OpenAI Realtime ephemeral token ───────────────────────────────

export const getRealtimeToken = createServerFn({ method: "POST" })
  .inputValidator((input: { sessionId: string }) => input)
  .handler(async ({ data }) => {
    const { sessionId } = data

    // Ensure session exists
    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, sessionId),
    })

    if (!session) {
      throw new Error("Session not found")
    }

    const systemPrompt = session.systemPrompt || DEFAULT_SYSTEM_PROMPT

    // Realtime Session configuration aligned with official Voice Agents docs.
    const realtimeSessionConfig = buildRealtimeSessionConfig(systemPrompt)
    const sessionConfig = {
      session: toRealtimeApiSession(realtimeSessionConfig),
    }

    // In debug AI mode, do not call the OpenAI Realtime API.
    if (isDebugAIModeServer()) {
      return {
        clientSecret: "debug-mock-client-secret",
        sessionConfig: sessionConfig.session,
      }
    }

    // Get ephemeral client secret from OpenAI
    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getServerEnv().OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sessionConfig),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`OpenAI Realtime API error: ${response.status} - ${errorText}`)
      throw new Error(`OpenAI Realtime API error: ${response.status}`)
    }

    const responseData = await response.json()

    return {
      clientSecret: responseData.value,
      sessionConfig: sessionConfig.session,
    }
  })

// ─── Save audio transcription ──────────────────────────────────────────

export const saveTranscription = createServerFn({ method: "POST" })
  .inputValidator((input: { sessionId: string; transcript: string; isLeia: boolean }) => input)
  .handler(async ({ data }) => {
    const { sessionId, transcript, isLeia } = data

    const msgId = `${isLeia ? "asst" : "user"}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

    await db.insert(messages).values({
      id: msgId,
      sessionId,
      role: isLeia ? "assistant" : "user",
      content: transcript,
      createdAt: new Date(),
    })

    return { messageId: msgId }
  })
