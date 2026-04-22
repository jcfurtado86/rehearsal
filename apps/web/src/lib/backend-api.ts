import { getClientEnv } from "@/config/env";

export type Sala = {
	id: string;
	nome: string;
	donoId: string;
	duracaoMinutos: number | null;
	ativo: boolean;
	criadoEm: string;
	atualizadoEm: string;
};

export type JsonValue =
	| string
	| number
	| boolean
	| null
	| { [key: string]: JsonValue }
	| JsonValue[];

export type SalaConfiguracao = {
	salaId: string;
	avatarId: string;
	promptSistema: string;
	modo: "api" | "servidor_local";
	configExtra: JsonValue | null;
	microfonePermitido: boolean;
	pontuacaoHabilitada: boolean;
	criadoEm?: string;
	atualizadoEm?: string;
};

export type Atividade = {
	id: string;
	salaId: string;
	titulo: string;
	tipo: string;
	ordem: number;
	configAtividade: JsonValue;
	criadoEm?: string;
	atualizadoEm?: string;
};

export type BackendChatMessage = {
	id: string;
	salaId: string;
	role: "user" | "assistant" | "system";
	content: string;
	createdAt: string;
	userId?: string | null;
	avatarId?: string | null;
};

const normalizeApiBase = (rawBase: string): string => {
	const normalized = rawBase.replace(/\/+$/, "");
	return normalized.endsWith("/api") ? normalized : `${normalized}/api`;
};

export const getBackendApiBaseUrl = (): string => {
	if (typeof window === "undefined") {
		return normalizeApiBase(process.env.VITE_APP_BACKEND ?? "http://localhost:3000");
	}

	const env = getClientEnv();
	return normalizeApiBase(env.VITE_APP_BACKEND ?? "http://localhost:3000");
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

export async function listSalaMensagens(
	salaId: string,
): Promise<BackendChatMessage[]> {
	const response = await fetch(`${getBackendApiBaseUrl()}/salas/${salaId}/mensagens`);
	if (!response.ok) return [];
	return (await parseJsonSafe<BackendChatMessage[]>(response)) ?? [];
}

export async function createSalaMensagem(
	salaId: string,
	input: {
		role: "user" | "assistant" | "system";
		content: string;
		userId?: string;
		avatarId?: string;
	},
): Promise<BackendChatMessage | null> {
	const response = await fetch(`${getBackendApiBaseUrl()}/salas/${salaId}/mensagens`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(input),
	});
	if (!response.ok) return null;
	return await parseJsonSafe<BackendChatMessage>(response);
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
	const response = await fetch(`${getBackendApiBaseUrl()}/salas/${salaId}/atividades`);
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
