import { z } from "zod";
export const JsonValueSchema = z.lazy(() => z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(JsonValueSchema), z.record(z.string(), JsonValueSchema)]));
export const JsonObjectSchema = z.record(z.string(), JsonValueSchema);
export const ChatRoleSchema = z.enum(["user", "assistant", "system"]);
export const ChatPapelSchema = z.enum(["usuario", "assistente", "sistema"]);
export const ModoSalaSchema = z.enum(["api", "servidor_local"]);
export const TipoAtividadeSchema = z.literal("texto_com_pergunta");
export const UserRoleSchema = z.enum(["user", "admin"]);
