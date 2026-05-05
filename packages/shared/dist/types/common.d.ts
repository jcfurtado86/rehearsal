import { z } from "zod";
export type JsonValue = string | number | boolean | null | {
    [key: string]: JsonValue;
} | JsonValue[];
export declare const JsonValueSchema: z.ZodType<JsonValue>;
export declare const JsonObjectSchema: z.ZodRecord<z.ZodString, z.ZodType<JsonValue, unknown, z.core.$ZodTypeInternals<JsonValue, unknown>>>;
export declare const ChatRoleSchema: z.ZodEnum<{
    user: "user";
    assistant: "assistant";
    system: "system";
}>;
export declare const ChatPapelSchema: z.ZodEnum<{
    usuario: "usuario";
    assistente: "assistente";
    sistema: "sistema";
}>;
export declare const ModoSalaSchema: z.ZodEnum<{
    api: "api";
    servidor_local: "servidor_local";
}>;
export declare const TipoAtividadeSchema: z.ZodLiteral<"texto_com_pergunta">;
export declare const UserRoleSchema: z.ZodEnum<{
    user: "user";
    admin: "admin";
}>;
export type JsonObject = z.infer<typeof JsonObjectSchema>;
export type ChatRole = z.infer<typeof ChatRoleSchema>;
export type ChatPapel = z.infer<typeof ChatPapelSchema>;
export type ModoSala = z.infer<typeof ModoSalaSchema>;
export type TipoAtividade = z.infer<typeof TipoAtividadeSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
//# sourceMappingURL=common.d.ts.map