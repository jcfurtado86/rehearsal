import { MockLanguageModelV3 } from 'ai/test'
import { streamText, simulateReadableStream } from 'ai'

type ChatMessageInput = {
    role: 'user' | 'assistant'
    content: string
}

const mockModel = new MockLanguageModelV3({
    doGenerate: async () => ({
        content: [
            {
                type: 'text' as const,
                text: 'Olá! (modo debug) Esta é uma resposta simulada da LEIA para facilitar o desenvolvimento local sem chamar a API real.',
            },
        ],
        finishReason: { unified: 'stop', raw: undefined },
        usage: {
            inputTokens: {
                total: 10,
                noCache: 10,
                cacheRead: undefined,
                cacheWrite: undefined,
            },
            outputTokens: {
                total: 20,
                text: 20,
                reasoning: undefined,
            },
        },
        warnings: [],
    }),
})

function splitIntoChunks(text: string, size: number): string[] {
    const chunks: string[] = []
    let i = 0
    while (i < text.length) {
        chunks.push(text.slice(i, i + size))
        i += size
    }
    return chunks
}

export async function createMockChatResponse(params: {
    systemPrompt: string
    history: ChatMessageInput[]
    message: string
}) {
    const { systemPrompt, history, message } = params

    const result = streamText({
        model: mockModel,
        system: systemPrompt,
        messages: [
            ...history.map((m) => ({
                role: m.role,
                content: m.content,
            })),
            { role: 'user' as const, content: message },
        ],
    })

    const fullText = await result.text
    const finalText =
        fullText ||
        `LEIA (debug): Recebi sua mensagem "${message}". Esta é uma resposta simulada apenas para desenvolvimento.`

    const encoder = new TextEncoder()
    const textChunks = splitIntoChunks(finalText, 48)

    const stream = simulateReadableStream<Uint8Array>({
        initialDelayInMs: 200,
        chunkDelayInMs: 120,
        chunks: textChunks.map((chunk) => encoder.encode(chunk)),
    })

    return {
        stream,
        fullText: finalText,
    }
}

