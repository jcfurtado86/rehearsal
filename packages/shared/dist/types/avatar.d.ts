import { z } from "zod";
export declare const AvatarSchema: z.ZodObject<{
    id: z.ZodString;
    nome: z.ZodString;
    nomeModelo: z.ZodString;
    descricao: z.ZodNullable<z.ZodString>;
    criadoEm: z.ZodOptional<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Avatar = z.infer<typeof AvatarSchema>;
//# sourceMappingURL=avatar.d.ts.map