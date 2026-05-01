import { z } from "zod";

export const ParticipanteSchema = z.object({
	id: z.string(),
	salaId: z.string(),
	usuarioId: z.string(),
	pontuacaoFinal: z.number().nullable(),
	entrouEm: z.string(),
	concluidoEm: z.string().nullable(),
	atualizadoEm: z.string().optional(),
});

export type Participante = z.infer<typeof ParticipanteSchema>;
