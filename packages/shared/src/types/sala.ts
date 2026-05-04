import { z } from "zod";
import { JsonValueSchema, ModoSalaSchema } from "./common";

export const SalaSchema = z.object({
	id: z.string(),
	nome: z.string(),
	donoId: z.string(),
	duracaoMinutos: z.number().nullable(),
	pausada: z.boolean().optional().default(false),
	ativo: z.boolean(),
	criadoEm: z.string(),
	atualizadoEm: z.string(),
});

export const SalaConfiguracaoSchema = z.object({
	salaId: z.string(),
	avatarId: z.string(),
	promptSistema: z.string(),
	imagemFundo: z.string().nullable(),
	modo: ModoSalaSchema,
	configExtra: JsonValueSchema.nullable(),
	microfonePermitido: z.boolean(),
	pontuacaoHabilitada: z.boolean(),
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export type Sala = z.infer<typeof SalaSchema>;
export type SalaConfiguracao = z.infer<typeof SalaConfiguracaoSchema>;
