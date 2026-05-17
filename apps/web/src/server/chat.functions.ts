import type { RespostaAtividade } from "@talkora/shared";
import { createServerFn } from "@tanstack/react-start";
import { isDebugAIModeServer } from "@/config/debug";
import { getServerEnv } from "@/config/env";
import {
	buildRealtimeSessionConfig,
	DEFAULT_SYSTEM_PROMPT,
	generateAssistantText,
	toRealtimeApiSession,
} from "./ai.server";
import { requireActor } from "./auth-session.server";
import { createMockChatResponse } from "./debug/mock-ai.server";
import {
	concluirSalaParticipante,
	createSalaMensagem,
	ensureSalaParticipante,
	getSalaByCodigoConvite,
	listSalaMensagens,
	listSalaSubmissoes,
	loadSalaBootstrap,
	submitSalaAtividade,
} from "./internal-api.server";

export type ChatMessage = {
	id: string;
	role: "user" | "assistant";
	content: string;
	createdAt: string;
};

export type ChatBootstrap = Awaited<ReturnType<typeof loadSalaBootstrap>>;

export const getOrCreateSession = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		try {
			const actor = await requireActor();
			let { sessionId } = data;

			let bootstrap = await loadSalaBootstrap(actor, sessionId);
			if (!bootstrap.sala) {
				const salaPorCodigo = await getSalaByCodigoConvite(actor, sessionId);
				if (salaPorCodigo?.id) {
					sessionId = salaPorCodigo.id;
					bootstrap = await loadSalaBootstrap(actor, sessionId);
				}
			}

			if (!bootstrap.sala) {
				throw new Error(`Sala ${sessionId} not found in backend API`);
			}

			const msgs = await listSalaMensagens(actor, sessionId);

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

export const sendChatMessage = createServerFn({ method: "POST" })
	.inputValidator(
		(input: {
			sessionId: string;
			message: string;
			history: Array<{ role: "user" | "assistant"; content: string }>;
		}) => input,
	)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		const { sessionId, message, history } = data;
		const bootstrap = await loadSalaBootstrap(actor, sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");
		const systemPrompt =
			bootstrap.configuracao?.promptSistema ?? DEFAULT_SYSTEM_PROMPT;

		await createSalaMensagem(actor, sessionId, {
			role: "user",
			content: message,
		});

		if (isDebugAIModeServer()) {
			const { stream, fullText } = await createMockChatResponse({
				systemPrompt,
				history,
				message,
			});

			await createSalaMensagem(actor, sessionId, {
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

					await createSalaMensagem(actor, sessionId, {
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

		return new Response(readable, {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Transfer-Encoding": "chunked",
			},
		});
	});

export const getRealtimeToken = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		const { sessionId } = data;
		const bootstrap = await loadSalaBootstrap(actor, sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");
		const systemPrompt =
			bootstrap.configuracao?.promptSistema ?? DEFAULT_SYSTEM_PROMPT;

		const realtimeSessionConfig = buildRealtimeSessionConfig(systemPrompt);
		const sessionConfig = {
			session: toRealtimeApiSession(realtimeSessionConfig),
		};

		if (isDebugAIModeServer()) {
			return {
				clientSecret: "debug-mock-client-secret",
				sessionConfig: sessionConfig.session,
			};
		}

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

export const saveTranscription = createServerFn({ method: "POST" })
	.inputValidator(
		(input: { sessionId: string; transcript: string; isLeia: boolean }) =>
			input,
	)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		const { sessionId, transcript, isLeia } = data;
		const bootstrap = await loadSalaBootstrap(actor, sessionId);
		if (!bootstrap.sala) throw new Error("Sala not found");

		const saved = await createSalaMensagem(actor, sessionId, {
			role: isLeia ? "assistant" : "user",
			content: transcript,
			avatarId: isLeia ? bootstrap.configuracao?.avatarId : undefined,
		});

		return { messageId: saved?.id ?? null };
	});

export const listSalaSubmissoesFn = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return listSalaSubmissoes(actor, data.sessionId);
	});

export const startSalaParticipanteFn = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return ensureSalaParticipante(actor, data.sessionId);
	});

export const submitSalaAtividadeFn = createServerFn({ method: "POST" })
	.inputValidator(
		(input: {
			sessionId: string;
			atividadeId: string;
			resposta: RespostaAtividade;
		}) => input,
	)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return submitSalaAtividade(actor, data.sessionId, {
			atividadeId: data.atividadeId,
			resposta: data.resposta,
		});
	});

export const concluirSalaParticipanteFn = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return concluirSalaParticipante(actor, data.sessionId);
	});
