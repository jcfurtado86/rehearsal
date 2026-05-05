"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParticipanteSchema = void 0;
const zod_1 = require("zod");
exports.ParticipanteSchema = zod_1.z.object({
    id: zod_1.z.string(),
    salaId: zod_1.z.string(),
    usuarioId: zod_1.z.string(),
    pontuacaoFinal: zod_1.z.number().nullable(),
    entrouEm: zod_1.z.string(),
    concluidoEm: zod_1.z.string().nullable(),
    atualizadoEm: zod_1.z.string().optional(),
});
