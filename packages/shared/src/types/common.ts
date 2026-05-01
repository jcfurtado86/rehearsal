import { z } from "zod";

export type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

export const JsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
	z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(JsonValueSchema), z.record(z.string(), JsonValueSchema)]),
);

export const JsonObjectSchema = z.record(z.string(), JsonValueSchema);

export const ChatRoleSchema = z.enum(["user", "assistant", "system"]);

export const ChatPapelSchema = z.enum(["usuario", "assistente", "sistema"]);

export const ModoSalaSchema = z.enum(["api", "servidor_local"]);

export const TipoAtividadeSchema = z.literal("texto_com_pergunta");

export const UserRoleSchema = z.enum(["user", "admin"]);

export type JsonObject = z.infer<typeof JsonObjectSchema>;
export type ChatRole = z.infer<typeof ChatRoleSchema>;
export type ChatPapel = z.infer<typeof ChatPapelSchema>;
export type ModoSala = z.infer<typeof ModoSalaSchema>;
export type TipoAtividade = z.infer<typeof TipoAtividadeSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
