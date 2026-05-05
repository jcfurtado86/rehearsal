"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeApiBase = normalizeApiBase;
exports.stripApiSuffix = stripApiSuffix;
/**
 * Normaliza uma URL base do backend garantindo que termina com `/api`.
 *
 * Usado por clientes REST (Refine `simple-rest`, fetch direto) que esperam
 * o sufixo `/api` na URL configurada via env (`VITE_APP_BACKEND` / `VITE_API_URL`).
 *
 * @example
 *   normalizeApiBase("http://localhost:3001")     // "http://localhost:3001/api"
 *   normalizeApiBase("http://localhost:3001/api") // "http://localhost:3001/api"
 *   normalizeApiBase("http://localhost:3001/")    // "http://localhost:3001/api"
 */
function normalizeApiBase(rawBase) {
    const trimmed = rawBase.replace(/\/+$/, "");
    return trimmed.endsWith("/api") ? trimmed : `${trimmed}/api`;
}
/**
 * Retorna a origem (sem `/api`) a partir de uma base já normalizada.
 *
 * Útil para montar URLs do Better Auth, que ficam em `/api/auth` sob a mesma
 * origem do backend mas geralmente são acessados a partir do origin completo.
 *
 * @example
 *   stripApiSuffix("http://localhost:3001/api") // "http://localhost:3001"
 */
function stripApiSuffix(apiBase) {
    return apiBase.replace(/\/api$/, "");
}
