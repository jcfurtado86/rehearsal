import { z } from "zod";

export const ConviteSchema = z.object({
	id: z.string(),
	salaId: z.string(),
	criadoPorId: z.string(),
	tokenHash: z.string(),
	descricao: z.string().nullable(),
	maxUsos: z.number().nullable(),
	usosRealizados: z.number(),
	expiraEm: z.string().nullable(),
	revogadoEm: z.string().nullable(),
	ativo: z.boolean(),
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export type Convite = z.infer<typeof ConviteSchema>;
