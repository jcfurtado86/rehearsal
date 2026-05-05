import { z } from "zod";
export declare const SalaSchema: z.ZodObject<{
    id: z.ZodString;
    nome: z.ZodString;
    donoId: z.ZodString;
    duracaoMinutos: z.ZodNullable<z.ZodNumber>;
    pausada: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    ativo: z.ZodBoolean;
    criadoEm: z.ZodString;
    atualizadoEm: z.ZodString;
}, z.core.$strip>;
export declare const SalaConfiguracaoSchema: z.ZodObject<{
    salaId: z.ZodString;
    avatarId: z.ZodString;
    promptSistema: z.ZodString;
    imagemFundo: z.ZodNullable<z.ZodString>;
    modo: z.ZodEnum<{
        api: "api";
        servidor_local: "servidor_local";
    }>;
    configExtra: z.ZodNullable<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
    microfonePermitido: z.ZodBoolean;
    pontuacaoHabilitada: z.ZodBoolean;
    criadoEm: z.ZodOptional<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Sala = z.infer<typeof SalaSchema>;
export type SalaConfiguracao = z.infer<typeof SalaConfiguracaoSchema>;
//# sourceMappingURL=sala.d.ts.map