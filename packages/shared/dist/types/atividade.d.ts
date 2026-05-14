import { z } from "zod";
export declare const AvaliacaoAtividadeSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    modo: z.ZodLiteral<"sem_gabarito">;
}, z.core.$strip>, z.ZodObject<{
    modo: z.ZodLiteral<"com_gabarito">;
    gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
    feedbackCorreto: z.ZodOptional<z.ZodString>;
    feedbackIncorreto: z.ZodOptional<z.ZodString>;
}, z.core.$strip>], "modo">;
export declare const TextoComPerguntaConfigSchema: z.ZodObject<{
    pergunta: z.ZodString;
    avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
        modo: z.ZodLiteral<"sem_gabarito">;
    }, z.core.$strip>, z.ZodObject<{
        modo: z.ZodLiteral<"com_gabarito">;
        gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
        feedbackCorreto: z.ZodOptional<z.ZodString>;
        feedbackIncorreto: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "modo">>;
}, z.core.$strip>;
export declare const MultiplaEscolhaOpcaoSchema: z.ZodObject<{
    id: z.ZodString;
    rotulo: z.ZodString;
}, z.core.$strip>;
export declare const MultiplaEscolhaConfigSchema: z.ZodObject<{
    pergunta: z.ZodString;
    opcoes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        rotulo: z.ZodString;
    }, z.core.$strip>>;
    avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
        modo: z.ZodLiteral<"sem_gabarito">;
    }, z.core.$strip>, z.ZodObject<{
        modo: z.ZodLiteral<"com_gabarito">;
        gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
        feedbackCorreto: z.ZodOptional<z.ZodString>;
        feedbackIncorreto: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "modo">>;
}, z.core.$strip>;
export declare const ConfigAtividadeSchema: z.ZodUnion<readonly [z.ZodObject<{
    pergunta: z.ZodString;
    avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
        modo: z.ZodLiteral<"sem_gabarito">;
    }, z.core.$strip>, z.ZodObject<{
        modo: z.ZodLiteral<"com_gabarito">;
        gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
        feedbackCorreto: z.ZodOptional<z.ZodString>;
        feedbackIncorreto: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "modo">>;
}, z.core.$strip>, z.ZodObject<{
    pergunta: z.ZodString;
    opcoes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        rotulo: z.ZodString;
    }, z.core.$strip>>;
    avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
        modo: z.ZodLiteral<"sem_gabarito">;
    }, z.core.$strip>, z.ZodObject<{
        modo: z.ZodLiteral<"com_gabarito">;
        gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
        feedbackCorreto: z.ZodOptional<z.ZodString>;
        feedbackIncorreto: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "modo">>;
}, z.core.$strip>, z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>]>;
export declare const RespostaAtividadeSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    tipo: z.ZodLiteral<"texto">;
    valor: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    tipo: z.ZodLiteral<"opcao_unica">;
    opcaoId: z.ZodString;
}, z.core.$strip>], "tipo">;
export declare const FeedbackSubmissaoSchema: z.ZodObject<{
    correta: z.ZodBoolean;
    mensagem: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const AtividadeSchema: z.ZodObject<{
    id: z.ZodString;
    salaId: z.ZodOptional<z.ZodString>;
    salaAtividadeId: z.ZodOptional<z.ZodString>;
    titulo: z.ZodString;
    tipo: z.ZodEnum<{
        texto_com_pergunta: "texto_com_pergunta";
        multipla_escolha: "multipla_escolha";
    }>;
    ordem: z.ZodOptional<z.ZodNumber>;
    ativo: z.ZodOptional<z.ZodBoolean>;
    configAtividade: z.ZodUnion<readonly [z.ZodObject<{
        pergunta: z.ZodString;
        avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
            modo: z.ZodLiteral<"sem_gabarito">;
        }, z.core.$strip>, z.ZodObject<{
            modo: z.ZodLiteral<"com_gabarito">;
            gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
            feedbackCorreto: z.ZodOptional<z.ZodString>;
            feedbackIncorreto: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "modo">>;
    }, z.core.$strip>, z.ZodObject<{
        pergunta: z.ZodString;
        opcoes: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            rotulo: z.ZodString;
        }, z.core.$strip>>;
        avaliacao: z.ZodDefault<z.ZodDiscriminatedUnion<[z.ZodObject<{
            modo: z.ZodLiteral<"sem_gabarito">;
        }, z.core.$strip>, z.ZodObject<{
            modo: z.ZodLiteral<"com_gabarito">;
            gabarito: z.ZodOptional<z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>>;
            feedbackCorreto: z.ZodOptional<z.ZodString>;
            feedbackIncorreto: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "modo">>;
    }, z.core.$strip>, z.ZodType<import("./common").JsonValue, unknown, z.core.$ZodTypeInternals<import("./common").JsonValue, unknown>>]>;
    criadoEm: z.ZodOptional<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const SalaAtividadeSchema: z.ZodObject<{
    id: z.ZodString;
    salaId: z.ZodString;
    atividadeId: z.ZodString;
    ordem: z.ZodNumber;
    ativo: z.ZodBoolean;
    criadoEm: z.ZodOptional<z.ZodString>;
    atualizadoEm: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const SubmissaoSchema: z.ZodObject<{
    id: z.ZodString;
    atividadeId: z.ZodString;
    salaAtividadeId: z.ZodOptional<z.ZodString>;
    participanteId: z.ZodString;
    resposta: z.ZodDiscriminatedUnion<[z.ZodObject<{
        tipo: z.ZodLiteral<"texto">;
        valor: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        tipo: z.ZodLiteral<"opcao_unica">;
        opcaoId: z.ZodString;
    }, z.core.$strip>], "tipo">;
    pontuacao: z.ZodNullable<z.ZodNumber>;
    feedback: z.ZodOptional<z.ZodNullable<z.ZodObject<{
        correta: z.ZodBoolean;
        mensagem: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    submetidoEm: z.ZodString;
}, z.core.$strip>;
export type Atividade = z.infer<typeof AtividadeSchema>;
export type SalaAtividade = z.infer<typeof SalaAtividadeSchema>;
export type RespostaAtividade = z.infer<typeof RespostaAtividadeSchema>;
export type Submissao = z.infer<typeof SubmissaoSchema>;
//# sourceMappingURL=atividade.d.ts.map