import { normalizeApiBase, normalizeBackgroundPath, stripApiSuffix } from "@talkora/shared";
import { getClientEnv } from "@/config/env";

export type {
	Atividade,
	Avatar,
	ChatRole,
	JsonValue,
	Mensagem,
	Participante,
	RespostaAtividade,
	Sala,
	SalaConfiguracao,
	Submissao,
} from "@talkora/shared";

/** @deprecated use `Mensagem` from `@talkora/shared` */
export type BackendChatMessage = import("@talkora/shared").Mensagem;

/**
 * Legacy URL helper. Prefer `INTERNAL_API_URL` on the server; the browser should
 * not call the Fastify API directly for protected resources.
 */
export const getBackendApiBaseUrl = (): string => {
	if (typeof window === "undefined") {
		return normalizeApiBase(
			process.env.INTERNAL_API_URL ??
				process.env.VITE_APP_BACKEND ??
				"http://localhost:3001",
		);
	}

	const env = getClientEnv();
	return normalizeApiBase(env.VITE_APP_BACKEND ?? "http://localhost:3001");
};

/**
 * Resolve a background image path to a full URL.
 *
 * Paths starting with `/assets/` are served by the Fastify API's static plugin
 * and need the API origin prepended. Legacy paths (e.g. `/bg2.png`, `/background-1.jpg`)
 * are normalized to `/assets/backgrounds/<filename>` before prepending the API origin.
 */
export const resolveBackgroundUrl = (path: string): string => {
	const normalized = normalizeBackgroundPath(path);
	return `${stripApiSuffix(getBackendApiBaseUrl())}${normalized}`;
};
