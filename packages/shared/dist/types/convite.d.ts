import { z } from "zod";
export declare const ConviteSchema: z.ZodObject<{
    id: z.ZodString;
    salaId: z.ZodString;
    criadoPorId: z.ZodString;
    tokenHash: z.ZodString;
    descricao: z.ZodNullable<z.ZodString>;
    maxUsos: z.ZodNullable<z.ZodNumber>;
    usosRealizados: z.ZodNumber;
    expiraEm: z.ZodNullable<z.ZodString>;
    revogadoEm: z.ZodNullable<z.ZodString>;
    ativo: z.ZodBoolean;
    criadoEm: z.ZodOptional<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Convite = z.infer<typeof ConviteSchema>;
//# sourceMappingURL=convite.d.ts.map