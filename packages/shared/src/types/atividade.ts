import { z } from "zod";
import { JsonValueSchema } from "./common";

export const AtividadeSchema = z.object({
	id: z.string(),
	salaId: z.string(),
	titulo: z.string(),
	tipo: z.string(),
	ordem: z.number(),
	configAtividade: JsonValueSchema,
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export const SubmissaoSchema = z.object({
	id: z.string(),
	atividadeId: z.string(),
	participanteId: z.string(),
	resposta: z.string(),
	pontuacao: z.number().nullable(),
	submetidoEm: z.string(),
});

export type Atividade = z.infer<typeof AtividadeSchema>;
export type Submissao = z.infer<typeof SubmissaoSchema>;
