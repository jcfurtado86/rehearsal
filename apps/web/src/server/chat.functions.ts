import { createServerFn } from "@tanstack/react-start";
import { isDebugAIModeServer } from "@/config/debug";
import { getServerEnv } from "@/config/env";
import {
	createSalaMensagem,
	listSalaMensagens,
	loadSalaBootstrap,
} from "@/lib/backend-api";
import {
	buildRealtimeSessionConfig,
	DEFAULT_SYSTEM_PROMPT,
	generateAssistantText,
	toRealtimeApiSession,
} from "./ai.server";
import { createMockChatResponse } from "./debug/mock-ai.server";

// ─── Types (shared with client) ─────────────────────────────────────────

export type ChatMessage = {
	id: string;
	role: "user" | "assistant";
	content: string;
	createdAt: string;
};

export type ChatBootstrap = {
	sala: Awaited<ReturnType<typeof loadSalaBootstrap>>["sala"];
	configuracao: Awaited<ReturnType<typeof loadSalaBootstrap>>["configuracao"];
	atividades: Awaited<ReturnType<typeof loadSalaBootstrap>>["atividades"];
};

// ─── Load or create session ─────────────────────────────────────────────

export const getOrCreateSession = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		try {
			const { sessionId } = data;
			const bootstrap = await loadSalaBootstrap(sessionId);
			if (!bootstrap.sala) {
				throw new Error(`Sala ${sessionId} not found in backend API`);
			}

			const msgs = await listSalaMensagens(sessionId);

			return {
				sessionId,
				bootstrap,
				messages: msgs
					.filter((m) => m.role === "user" || m.role === "assistant")
					.map((m) => ({
						id: m.id,
						role: m.role as "user" | "assistant",
						content: m.content,
						createdAt: m.createdAt,
					})),
			};
		} catch (error) {
			console.error("[getOrCreateSession] Server error:", error);
			throw error;
		}
	});

// ─── Send chat message (streaming) ──────────────────────────────────────

export const sendChatMessage = createServerFn({ method: "POST" })
	.inputValidator(
		(input: {
			sessionId: string;
			message: string;
			history: Array<{ role: "user" | "assistant"; content: string }>;
		}) => input,
	)
	.handler(async ({ data }) => {
		const { sessionId, message, history } = data;
		const bootstrap = await loadSalaBootstrap(sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");
		const systemPrompt =
			bootstrap.configuracao?.promptSistema ?? DEFAULT_SYSTEM_PROMPT;

		await createSalaMensagem(sessionId, {
			role: "user",
			content: message,
			userId: bootstrap.sala.donoId,
		});

		// ── Debug AI mode: short-circuit to mock implementation ──
		if (isDebugAIModeServer()) {
			const { stream, fullText } = await createMockChatResponse({
				systemPrompt,
				history,
				message,
			});

			await createSalaMensagem(sessionId, {
				role: "assistant",
				content: fullText,
				avatarId: bootstrap.configuracao?.avatarId,
			});

			return new Response(stream, {
				headers: {
					"Content-Type": "text/plain; charset=utf-8",
					"Transfer-Encoding": "chunked",
				},
			});
		}

		const fullResponse = await generateAssistantText({
			systemPrompt,
			history,
			message,
		});

		const encoder = new TextEncoder();
		const readable = new ReadableStream({
			async start(controller) {
				try {
					controller.enqueue(encoder.encode(fullResponse));

					// Save assistant response to DB after streaming completes
					await createSalaMensagem(sessionId, {
						role: "assistant",
						content: fullResponse,
						avatarId: bootstrap.configuracao?.avatarId,
					});

					controller.close();
				} catch (error) {
					controller.error(error);
				}
			},
		});

		// Return raw Response with streaming body
		return new Response(readable, {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Transfer-Encoding": "chunked",
			},
		});
	});

// ─── Get OpenAI Realtime ephemeral token ───────────────────────────────

export const getRealtimeToken = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		const { sessionId } = data;
		const bootstrap = await loadSalaBootstrap(sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");
		const systemPrompt =
			bootstrap.configuracao?.promptSistema ?? DEFAULT_SYSTEM_PROMPT;

		// Realtime Session configuration aligned with official Voice Agents docs.
		const realtimeSessionConfig = buildRealtimeSessionConfig(systemPrompt);
		const sessionConfig = {
			session: toRealtimeApiSession(realtimeSessionConfig),
		};

		// In debug AI mode, do not call the OpenAI Realtime API.
		if (isDebugAIModeServer()) {
			return {
				clientSecret: "debug-mock-client-secret",
				sessionConfig: sessionConfig.session,
			};
		}

		// Get ephemeral client secret from OpenAI
		const response = await fetch(
			"https://api.openai.com/v1/realtime/client_secrets",
			{
				method: "POST",
				headers: {
					Authorization: `Bearer ${getServerEnv().OPENAI_API_KEY}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(sessionConfig),
			},
		);

		if (!response.ok) {
			const errorText = await response.text();
			console.error(
				`OpenAI Realtime API error: ${response.status} - ${errorText}`,
			);
			throw new Error(`OpenAI Realtime API error: ${response.status}`);
		}

		const responseData = await response.json();

		return {
			clientSecret: responseData.value,
			sessionConfig: sessionConfig.session,
		};
	});

// ─── Save audio transcription ──────────────────────────────────────────

export const saveTranscription = createServerFn({ method: "POST" })
	.inputValidator(
		(input: { sessionId: string; transcript: string; isLeia: boolean }) =>
			input,
	)
	.handler(async ({ data }) => {
		const { sessionId, transcript, isLeia } = data;
		const bootstrap = await loadSalaBootstrap(sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");

		const saved = await createSalaMensagem(sessionId, {
			role: isLeia ? "assistant" : "user",
			content: transcript,
			userId: isLeia ? undefined : bootstrap.sala.donoId,
			avatarId: isLeia ? bootstrap.configuracao?.avatarId : undefined,
		});

		return { messageId: saved?.id ?? null };
	});
