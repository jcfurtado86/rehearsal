"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConviteSchema = void 0;
const zod_1 = require("zod");
exports.ConviteSchema = zod_1.z.object({
    id: zod_1.z.string(),
    salaId: zod_1.z.string(),
    criadoPorId: zod_1.z.string(),
    tokenHash: zod_1.z.string(),
    descricao: zod_1.z.string().nullable(),
    maxUsos: zod_1.z.number().nullable(),
    usosRealizados: zod_1.z.number(),
    expiraEm: zod_1.z.string().nullable(),
    revogadoEm: zod_1.z.string().nullable(),
    ativo: zod_1.z.boolean(),
    criadoEm: zod_1.z.string().optional(),
    atualizadoEm: zod_1.z.string().optional(),
});
