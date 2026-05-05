import { z } from "zod";
export declare const ParticipanteSchema: z.ZodObject<{
    id: z.ZodString;
    salaId: z.ZodString;
    usuarioId: z.ZodString;
    pontuacaoFinal: z.ZodNullable<z.ZodNumber>;
    entrouEm: z.ZodString;
    concluidoEm: z.ZodNullable<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Participante = z.infer<typeof ParticipanteSchema>;
//# sourceMappingURL=participante.d.ts.map