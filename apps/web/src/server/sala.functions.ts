import { createServerFn } from "@tanstack/react-start";
import { getActor, requireActor } from "./auth-session.server";
import { listSalas, patchSala } from "./internal-api.server";

export const loadActiveSalas = createServerFn({ method: "POST" })
	.inputValidator((input: Record<string, never> | undefined) => input ?? {})
	.handler(async () => {
		try {
			const actor = await getActor();
			if (!actor) {
				return { activeSalas: [], error: null as string | null };
			}
			const data = await listSalas(actor);
			return {
				activeSalas: data.filter((s) => s.ativo),
				error: null as string | null,
			};
		} catch (error) {
			console.error("[loadActiveSalas] Erro ao carregar salas:", error);
			return {
				activeSalas: [],
				error: "Não foi possível carregar as salas. Tente novamente mais tarde.",
			};
		}
	});

export const patchSalaPausada = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string; pausada: boolean }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return patchSala(actor, data.sessionId, { pausada: data.pausada });
	});
