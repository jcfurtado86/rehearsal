import { createServerFn } from "@tanstack/react-start";
import { getActor, requireActor } from "./auth-session.server";
import { listSalas, listParticipantes, patchSala } from "./internal-api.server";
import type { Sala } from "@talkora/shared";

export interface SalaEntry {
	sala: Sala;
	concluidoEm: string | null;
}

function sortSalaEntriesByCreatedAt(a: SalaEntry, b: SalaEntry) {
	const aCreated = a.sala.criadoEm ? new Date(a.sala.criadoEm).getTime() : 0;
	const bCreated = b.sala.criadoEm ? new Date(b.sala.criadoEm).getTime() : 0;
	return bCreated - aCreated;
}

export const loadHomeSalas = createServerFn({ method: "POST" })
	.inputValidator((input: Record<string, never> | undefined) => input ?? {})
	.handler(async () => {
		try {
			const actor = await getActor();
			if (!actor) {
				return { salas: [], error: null as string | null };
			}

			const [salas, participacoes] = await Promise.all([
				listSalas(actor),
				listParticipantes(actor, { usuarioId: actor.userId }),
			]);

			const concluidoMap = new Map<string, string | null>();
			for (const p of participacoes) {
				const prev = concluidoMap.get(p.salaId);
				if (prev === null || prev === undefined) {
					concluidoMap.set(p.salaId, p.concluidoEm ?? null);
				}
			}

			const entries = salas
				.filter((s) => s.ativo || concluidoMap.has(s.id))
				.map((s) => ({
					sala: s,
					concluidoEm: concluidoMap.get(s.id) ?? null,
				}))
				.sort(sortSalaEntriesByCreatedAt);

			return { salas: entries, error: null as string | null };
		} catch (error) {
			console.error("[loadHomeSalas] Erro:", error);
			return {
				salas: [],
				error:
					"Não foi possível carregar as salas. Tente novamente mais tarde.",
			};
		}
	});

export const loadParticipatedSalas = createServerFn({ method: "POST" })
	.inputValidator((input: Record<string, never> | undefined) => input ?? {})
	.handler(async () => {
		try {
			const actor = await getActor();
			if (!actor) {
				return { salas: [], error: null as string | null };
			}

			const participacoes = await listParticipantes(actor, {
				usuarioId: actor.userId,
			});

			if (participacoes.length === 0) {
				return { salas: [], error: null as string | null };
			}

			const salaIds = [...new Set(participacoes.map((p) => p.salaId))];

			const salas = await listSalas(actor);
			const userSalas = salas.filter((s) => salaIds.includes(s.id));

			const concluidoMap = new Map<string, string | null>();
			for (const p of participacoes) {
				const prev = concluidoMap.get(p.salaId);
				if (prev === null || prev === undefined) {
					concluidoMap.set(p.salaId, p.concluidoEm ?? null);
				}
			}

			const sorted = userSalas
				.map((s) => ({
					sala: s,
					concluidoEm: concluidoMap.get(s.id) ?? null,
				}))
				.sort(sortSalaEntriesByCreatedAt);

			return { salas: sorted, error: null as string | null };
		} catch (error) {
			console.error("[loadParticipatedSalas] Erro:", error);
			return {
				salas: [],
				error:
					"Não foi possível carregar as salas. Tente novamente mais tarde.",
			};
		}
	});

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
				error:
					"Não foi possível carregar as salas. Tente novamente mais tarde.",
			};
		}
	});

export const patchSalaPausada = createServerFn({ method: "POST" })
	.inputValidator((input: { sessionId: string; pausada: boolean }) => input)
	.handler(async ({ data }) => {
		const actor = await requireActor();
		return patchSala(actor, data.sessionId, { pausada: data.pausada });
	});
