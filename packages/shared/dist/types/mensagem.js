"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MensagemInputSchema = exports.MensagemSchema = void 0;
const zod_1 = require("zod");
const common_1 = require("./common");
exports.MensagemSchema = zod_1.z.object({
    id: zod_1.z.string(),
    salaId: zod_1.z.string(),
    role: common_1.ChatRoleSchema,
    content: zod_1.z.string(),
    createdAt: zod_1.z.string(),
    userId: zod_1.z.string().nullable().optional(),
    avatarId: zod_1.z.string().nullable().optional(),
});
exports.MensagemInputSchema = zod_1.z.object({
    role: common_1.ChatRoleSchema.optional(),
    content: zod_1.z.string().optional(),
    userId: zod_1.z.string().optional(),
    avatarId: zod_1.z.string().optional(),
    salaId: zod_1.z.string().optional(),
});
