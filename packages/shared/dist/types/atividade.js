"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubmissaoSchema = exports.AtividadeSchema = exports.FeedbackSubmissaoSchema = exports.RespostaAtividadeSchema = exports.ConfigAtividadeSchema = exports.MultiplaEscolhaConfigSchema = exports.MultiplaEscolhaOpcaoSchema = exports.TextoComPerguntaConfigSchema = exports.AvaliacaoAtividadeSchema = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.AvaliacaoAtividadeSchema = zod_1.z.discriminatedUnion("modo", [
    zod_1.z.object({
        modo: zod_1.z.literal("sem_gabarito"),
    }),
    zod_1.z.object({
        modo: zod_1.z.literal("com_gabarito"),
        gabarito: common_1.JsonValueSchema.optional(),
        feedbackCorreto: zod_1.z.string().optional(),
        feedbackIncorreto: zod_1.z.string().optional(),
    }),
]);
exports.TextoComPerguntaConfigSchema = zod_1.z.object({
    pergunta: zod_1.z.string(),
    avaliacao: exports.AvaliacaoAtividadeSchema.default({ modo: "sem_gabarito" }),
});
exports.MultiplaEscolhaOpcaoSchema = zod_1.z.object({
    id: zod_1.z.string(),
    rotulo: zod_1.z.string(),
});
exports.MultiplaEscolhaConfigSchema = zod_1.z.object({
    pergunta: zod_1.z.string(),
    opcoes: zod_1.z.array(exports.MultiplaEscolhaOpcaoSchema).min(1),
    avaliacao: exports.AvaliacaoAtividadeSchema.default({ modo: "sem_gabarito" }),
});
exports.ConfigAtividadeSchema = zod_1.z.union([
    exports.TextoComPerguntaConfigSchema,
    exports.MultiplaEscolhaConfigSchema,
    common_1.JsonValueSchema,
]);
exports.RespostaAtividadeSchema = zod_1.z.discriminatedUnion("tipo", [
    zod_1.z.object({
        tipo: zod_1.z.literal("texto"),
        valor: zod_1.z.string(),
    }),
    zod_1.z.object({
        tipo: zod_1.z.literal("opcao_unica"),
        opcaoId: zod_1.z.string(),
    }),
]);
exports.FeedbackSubmissaoSchema = zod_1.z.object({
    correta: zod_1.z.boolean(),
    mensagem: zod_1.z.string().optional(),
});
exports.AtividadeSchema = zod_1.z.object({
    id: zod_1.z.string(),
    salaId: zod_1.z.string(),
    titulo: zod_1.z.string(),
    tipo: zod_1.z.enum(["texto_com_pergunta", "multipla_escolha"]),
    ordem: zod_1.z.number(),
    configAtividade: exports.ConfigAtividadeSchema,
    criadoEm: zod_1.z.string().optional(),
    atualizadoEm: zod_1.z.string().optional(),
});
exports.SubmissaoSchema = zod_1.z.object({
    id: zod_1.z.string(),
    atividadeId: zod_1.z.string(),
    participanteId: zod_1.z.string(),
    resposta: exports.RespostaAtividadeSchema,
    pontuacao: zod_1.z.number().nullable(),
    feedback: exports.FeedbackSubmissaoSchema.nullable().optional(),
    submetidoEm: zod_1.z.string(),
});
