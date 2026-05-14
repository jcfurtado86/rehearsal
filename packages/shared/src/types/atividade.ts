import { z } from "zod";
import { JsonValueSchema } from "./common";

export const AvaliacaoAtividadeSchema = z.discriminatedUnion("modo", [
	z.object({
		modo: z.literal("sem_gabarito"),
	}),
	z.object({
		modo: z.literal("com_gabarito"),
		gabarito: JsonValueSchema.optional(),
		feedbackCorreto: z.string().optional(),
		feedbackIncorreto: z.string().optional(),
	}),
]);

export const TextoComPerguntaConfigSchema = z.object({
	pergunta: z.string(),
	avaliacao: AvaliacaoAtividadeSchema.default({ modo: "sem_gabarito" }),
});

export const MultiplaEscolhaOpcaoSchema = z.object({
	id: z.string(),
	rotulo: z.string(),
});

export const MultiplaEscolhaConfigSchema = z.object({
	pergunta: z.string(),
	opcoes: z.array(MultiplaEscolhaOpcaoSchema).min(1),
	avaliacao: AvaliacaoAtividadeSchema.default({ modo: "sem_gabarito" }),
});

export const ConfigAtividadeSchema = z.union([
	TextoComPerguntaConfigSchema,
	MultiplaEscolhaConfigSchema,
	JsonValueSchema,
]);

export const RespostaAtividadeSchema = z.discriminatedUnion("tipo", [
	z.object({
		tipo: z.literal("texto"),
		valor: z.string(),
	}),
	z.object({
		tipo: z.literal("opcao_unica"),
		opcaoId: z.string(),
	}),
]);

export const FeedbackSubmissaoSchema = z.object({
	correta: z.boolean(),
	mensagem: z.string().optional(),
});

export const AtividadeSchema = z.object({
	id: z.string(),
	salaId: z.string().optional(),
	salaAtividadeId: z.string().optional(),
	titulo: z.string(),
	tipo: z.enum(["texto_com_pergunta", "multipla_escolha"]),
	ordem: z.number().optional(),
	ativo: z.boolean().optional(),
	configAtividade: ConfigAtividadeSchema,
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export const SalaAtividadeSchema = z.object({
	id: z.string(),
	salaId: z.string(),
	atividadeId: z.string(),
	ordem: z.number(),
	ativo: z.boolean(),
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export const SubmissaoSchema = z.object({
	id: z.string(),
	atividadeId: z.string(),
	salaAtividadeId: z.string().optional(),
	participanteId: z.string(),
	resposta: RespostaAtividadeSchema,
	pontuacao: z.number().nullable(),
	feedback: FeedbackSubmissaoSchema.nullable().optional(),
	submetidoEm: z.string(),
});

export type Atividade = z.infer<typeof AtividadeSchema>;
export type SalaAtividade = z.infer<typeof SalaAtividadeSchema>;
export type RespostaAtividade = z.infer<typeof RespostaAtividadeSchema>;
export type Submissao = z.infer<typeof SubmissaoSchema>;
