import { z } from "zod";
import { ChatRoleSchema } from "./common";

export const MensagemSchema = z.object({
	id: z.string(),
	salaId: z.string(),
	role: ChatRoleSchema,
	content: z.string(),
	createdAt: z.string(),
	userId: z.string().nullable().optional(),
	avatarId: z.string().nullable().optional(),
});

export const MensagemInputSchema = z.object({
	role: ChatRoleSchema.optional(),
	content: z.string().optional(),
	userId: z.string().optional(),
	avatarId: z.string().optional(),
	salaId: z.string().optional(),
});

export type Mensagem = z.infer<typeof MensagemSchema>;
export type MensagemInput = z.infer<typeof MensagemInputSchema>;
