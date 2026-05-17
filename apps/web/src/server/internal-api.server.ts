import type {
	Atividade,
	Avatar,
	Mensagem,
	Participante,
	RespostaAtividade,
	Sala,
	SalaConfiguracao,
	Submissao,
} from "@talkora/shared";
import { normalizeApiBase } from "@talkora/shared";
import type { Actor } from "./auth-session.server";

/**
 * Server-only client for the private Fastify API.
 *
 * Every call attaches the shared internal token plus the actor identity that
 * the BFF resolved from Better Auth. The Fastify side trusts these headers
 * because only processes that hold INTERNAL_API_TOKEN can reach the API.
 */
function getInternalApiBase(): string {
	const url = process.env.INTERNAL_API_URL ?? process.env.VITE_APP_BACKEND;
	if (!url) {
		throw new Error("INTERNAL_API_URL is required for server-side API calls.");
	}
	return normalizeApiBase(url);
}

function getInternalApiToken(): string {
	const token = process.env.INTERNAL_API_TOKEN;
	if (!token) {
		throw new Error(
			"INTERNAL_API_TOKEN is required for server-side API calls.",
		);
	}
	return token;
}

function buildHeaders(actor: Actor, extra?: HeadersInit): HeadersInit {
	const headers = new Headers(extra);
	headers.set("Content-Type", "application/json");
	headers.set("Authorization", `Bearer ${getInternalApiToken()}`);
	headers.set("x-actor-user-id", actor.userId);
	headers.set("x-actor-role", actor.role);
	return headers;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
	try {
		return (await response.json()) as T;
	} catch {
		return null;
	}
}

export class InternalApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly path: string,
	) {
		super(message);
		this.name = "InternalApiError";
	}
}

async function internalFetch(
	actor: Actor,
	path: string,
	init: RequestInit = {},
): Promise<Response> {
	const url = `${getInternalApiBase()}${path}`;
	const response = await fetch(url, {
		...init,
		headers: buildHeaders(actor, init.headers),
	});
	return response;
}

async function internalRequest<T>(
	actor: Actor,
	path: string,
	init: RequestInit = {},
): Promise<T | null> {
	const response = await internalFetch(actor, path, init);
	if (response.status === 404) return null;
	if (!response.ok) {
		const detail = await parseJsonSafe<{ message?: string }>(response);
		throw new InternalApiError(
			response.status,
			detail?.message ?? `Internal API ${path} failed: ${response.status}`,
			path,
		);
	}
	return await parseJsonSafe<T>(response);
}

export async function listSalas(actor: Actor): Promise<Sala[]> {
	const list = await internalRequest<Sala[]>(
		actor,
		`/salas?_start=0&_end=50&_sort=criado_em&_order=desc`,
	);
	return list ?? [];
}

export async function getSala(actor: Actor, salaId: string) {
	return internalRequest<Sala>(actor, `/salas/${salaId}`);
}

export async function getSalaByCodigoConvite(actor: Actor, codigo: string) {
	return internalRequest<Sala>(
		actor,
		`/salas/resolve?codigo=${encodeURIComponent(codigo)}`,
	);
}

export async function patchSala(
	actor: Actor,
	salaId: string,
	input: Partial<Pick<Sala, "pausada">>,
) {
	return internalRequest<Sala>(actor, `/salas/${salaId}`, {
		method: "PATCH",
		body: JSON.stringify(input),
	});
}

export async function getSalaConfiguracao(actor: Actor, salaId: string) {
	return internalRequest<SalaConfiguracao>(
		actor,
		`/salas/${salaId}/configuracao`,
	);
}

export async function getAvatar(actor: Actor, avatarId: string) {
	return internalRequest<Avatar>(actor, `/avatares/${avatarId}`);
}

export async function listSalaAtividades(actor: Actor, salaId: string) {
	const list = await internalRequest<Atividade[]>(
		actor,
		`/salas/${salaId}/atividades`,
	);
	return list ?? [];
}

export async function listSalaMensagens(actor: Actor, salaId: string) {
	const list = await internalRequest<Mensagem[]>(
		actor,
		`/salas/${salaId}/mensagens`,
	);
	return list ?? [];
}

export async function createSalaMensagem(
	actor: Actor,
	salaId: string,
	input: {
		role: "user" | "assistant" | "system";
		content: string;
		avatarId?: string;
	},
) {
	return internalRequest<Mensagem>(actor, `/salas/${salaId}/mensagens`, {
		method: "POST",
		body: JSON.stringify(input),
	});
}

export async function ensureSalaParticipante(actor: Actor, salaId: string) {
	return internalRequest<Participante & { deadlineEm?: string | null }>(
		actor,
		`/salas/${salaId}/participantes`,
		{ method: "POST", body: "{}" },
	);
}

export async function concluirSalaParticipante(actor: Actor, salaId: string) {
	return internalRequest<Participante>(
		actor,
		`/salas/${salaId}/participantes/concluir`,
		{ method: "POST", body: "{}" },
	);
}

export async function listSalaSubmissoes(actor: Actor, salaId: string) {
	const list = await internalRequest<Submissao[]>(
		actor,
		`/salas/${salaId}/submissoes`,
	);
	return list ?? [];
}

export async function submitSalaAtividade(
	actor: Actor,
	salaId: string,
	input: { atividadeId: string; resposta: RespostaAtividade },
) {
	return internalRequest<Submissao>(actor, `/salas/${salaId}/submissoes`, {
		method: "POST",
		body: JSON.stringify(input),
	});
}

export async function listParticipantes(
	actor: Actor,
	params: { usuarioId?: string; salaId?: string } = {},
) {
	const query = new URLSearchParams();
	if (params.usuarioId) query.set("usuarioId", params.usuarioId);
	if (params.salaId) query.set("salaId", params.salaId);
	const qs = query.toString();
	const list = await internalRequest<Participante[]>(
		actor,
		`/participantes${qs ? `?${qs}` : ""}`,
	);
	return list ?? [];
}

export async function loadSalaBootstrap(actor: Actor, salaId: string) {
	const [salaResult, configuracaoResult, atividadesResult] =
		await Promise.allSettled([
			getSala(actor, salaId),
			getSalaConfiguracao(actor, salaId),
			listSalaAtividades(actor, salaId),
		]);

	const sala = salaResult.status === "fulfilled" ? salaResult.value : null;
	const configuracao =
		configuracaoResult.status === "fulfilled" ? configuracaoResult.value : null;
	const atividades =
		atividadesResult.status === "fulfilled" ? atividadesResult.value : [];

	if (salaResult.status === "rejected") {
		console.error("[loadSalaBootstrap] getSala failed:", salaResult.reason);
	}
	if (configuracaoResult.status === "rejected") {
		console.error(
			"[loadSalaBootstrap] getSalaConfiguracao failed:",
			configuracaoResult.reason,
		);
	}
	if (atividadesResult.status === "rejected") {
		console.error(
			"[loadSalaBootstrap] listSalaAtividades failed:",
			atividadesResult.reason,
		);
	}

	const participantes = sala
		? await listParticipantes(actor, {
				usuarioId: actor.userId,
				salaId,
			})
		: [];
	const participante = participantes[0] ?? null;
	const avatar = configuracao?.avatarId
		? await getAvatar(actor, configuracao.avatarId)
		: null;

	return { sala, configuracao, atividades, avatar, participante };
}
