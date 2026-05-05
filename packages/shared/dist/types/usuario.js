"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsuarioSchema = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.UsuarioSchema = zod_1.z.object({
    id: zod_1.z.string(),
    email: zod_1.z.string().optional(),
    name: zod_1.z.string().optional(),
    role: common_1.UserRoleSchema.optional(),
    banned: zod_1.z.boolean().nullable().optional(),
});
