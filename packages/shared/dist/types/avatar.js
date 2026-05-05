"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AvatarSchema = void 0;
const zod_1 = require("zod");
exports.AvatarSchema = zod_1.z.object({
    id: zod_1.z.string(),
    nome: zod_1.z.string(),
    nomeModelo: zod_1.z.string(),
    descricao: zod_1.z.string().nullable(),
    criadoEm: zod_1.z.string().optional(),
    atualizadoEm: zod_1.z.string().optional(),
});
