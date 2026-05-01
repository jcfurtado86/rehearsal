import { z } from "zod";
import { UserRoleSchema } from "./common";

export const UsuarioSchema = z.object({
	id: z.string(),
	email: z.string().optional(),
	name: z.string().optional(),
	role: UserRoleSchema.optional(),
	banned: z.boolean().nullable().optional(),
});

export type Usuario = z.infer<typeof UsuarioSchema>;
