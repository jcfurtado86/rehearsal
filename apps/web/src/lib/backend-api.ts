import {
	type Atividade,
	type Mensagem,
	normalizeApiBase,
	type Sala,
	type SalaConfiguracao,
} from "@talkora/shared";
import { getClientEnv } from "@/config/env";

export type {
	Atividade,
	ChatRole,
	JsonValue,
	Mensagem,
	Sala,
	SalaConfiguracao,
} from "@talkora/shared";

/** @deprecated use `Mensagem` from `@talkora/shared` */
export type BackendChatMessage = Mensagem;

export const getBackendApiBaseUrl = (): string => {
	if (typeof window === "undefined") {
		return normalizeApiBase(
			process.env.VITE_APP_BACKEND ?? "http://localhost:3001",
		);
	}

	const env = getClientEnv();
	return normalizeApiBase(env.VITE_APP_BACKEND ?? "http://localhost:3001");
};

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
	try {
		return (await response.json()) as T;
	} catch {
		return null;
	}
}

export async function listSalas(): Promise<Sala[]> {
	const response = await fetch(
		`${getBackendApiBaseUrl()}/salas?_start=0&_end=50&_sort=criado_em&_order=desc`,
	);
	if (!response.ok) return [];
	return (await parseJsonSafe<Sala[]>(response)) ?? [];
}

export async function listSalaMensagens(salaId: string): Promise<Mensagem[]> {
	const response = await fetch(
		`${getBackendApiBaseUrl()}/salas/${salaId}/mensagens`,
	);
	if (!response.ok) return [];
	return (await parseJsonSafe<Mensagem[]>(response)) ?? [];
}

export async function createSalaMensagem(
	salaId: string,
	input: {
		role: "user" | "assistant" | "system";
		content: string;
		userId?: string;
		avatarId?: string;
	},
): Promise<Mensagem | null> {
	const response = await fetch(
		`${getBackendApiBaseUrl()}/salas/${salaId}/mensagens`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(input),
		},
	);
	if (!response.ok) return null;
	return await parseJsonSafe<Mensagem>(response);
}

export async function getSala(salaId: string): Promise<Sala | null> {
	const response = await fetch(`${getBackendApiBaseUrl()}/salas/${salaId}`);
	if (!response.ok) return null;
	return await parseJsonSafe<Sala>(response);
}

export async function getSalaConfiguracao(
	salaId: string,
): Promise<SalaConfiguracao | null> {
	const response = await fetch(
		`${getBackendApiBaseUrl()}/salas/${salaId}/configuracao`,
	);
	if (!response.ok) return null;
	return await parseJsonSafe<SalaConfiguracao>(response);
}

export async function listSalaAtividades(salaId: string): Promise<Atividade[]> {
	const response = await fetch(
		`${getBackendApiBaseUrl()}/salas/${salaId}/atividades`,
	);
	if (!response.ok) return [];
	return (await parseJsonSafe<Atividade[]>(response)) ?? [];
}

export async function loadSalaBootstrap(salaId: string): Promise<{
	sala: Sala | null;
	configuracao: SalaConfiguracao | null;
	atividades: Atividade[];
}> {
	const [sala, configuracao, atividades] = await Promise.all([
		getSala(salaId),
		getSalaConfiguracao(salaId),
		listSalaAtividades(salaId),
	]);

	return { sala, configuracao, atividades };
}
