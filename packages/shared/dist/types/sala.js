"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalaConfiguracaoSchema = exports.SalaSchema = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.SalaSchema = zod_1.z.object({
    id: zod_1.z.string(),
    nome: zod_1.z.string(),
    donoId: zod_1.z.string(),
    duracaoMinutos: zod_1.z.number().nullable(),
    pausada: zod_1.z.boolean().optional().default(false),
    ativo: zod_1.z.boolean(),
    criadoEm: zod_1.z.string(),
    atualizadoEm: zod_1.z.string(),
});
exports.SalaConfiguracaoSchema = zod_1.z.object({
    salaId: zod_1.z.string(),
    avatarId: zod_1.z.string(),
    promptSistema: zod_1.z.string(),
    imagemFundo: zod_1.z.string().nullable(),
    modo: common_1.ModoSalaSchema,
    configExtra: common_1.JsonValueSchema.nullable(),
    microfonePermitido: zod_1.z.boolean(),
    pontuacaoHabilitada: zod_1.z.boolean(),
    criadoEm: zod_1.z.string().optional(),
    atualizadoEm: zod_1.z.string().optional(),
});
