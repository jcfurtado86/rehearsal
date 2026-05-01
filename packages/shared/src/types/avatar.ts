import { z } from "zod";

export const AvatarSchema = z.object({
	id: z.string(),
	nome: z.string(),
	nomeModelo: z.string(),
	descricao: z.string().nullable(),
	criadoEm: z.string().optional(),
	atualizadoEm: z.string().optional(),
});

export type Avatar = z.infer<typeof AvatarSchema>;
