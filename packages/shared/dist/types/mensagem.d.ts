import { z } from "zod";
export declare const MensagemSchema: z.ZodObject<{
    id: z.ZodString;
    salaId: z.ZodString;
    role: z.ZodEnum<{
        user: "user";
        assistant: "assistant";
        system: "system";
    }>;
    content: z.ZodString;
    createdAt: z.ZodString;
    userId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    avatarId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, z.core.$strip>;
export declare const MensagemInputSchema: z.ZodObject<{
    role: z.ZodOptional<z.ZodEnum<{
        user: "user";
        assistant: "assistant";
        system: "system";
    }>>;
    content: z.ZodOptional<z.ZodString>;
    userId: z.ZodOptional<z.ZodString>;
    avatarId: z.ZodOptional<z.ZodString>;
    salaId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type Mensagem = z.infer<typeof MensagemSchema>;
export type MensagemInput = z.infer<typeof MensagemInputSchema>;
//# sourceMappingURL=mensagem.d.ts.map