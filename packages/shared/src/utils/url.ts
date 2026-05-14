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
export function normalizeApiBase(rawBase: string): string {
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
export function stripApiSuffix(apiBase: string): string {
	return apiBase.replace(/\/api$/, "");
}

const ASSETS_BG_PREFIX = "/assets/backgrounds/";

/**
 * Normaliza um caminho de imagem de fundo para o formato canônico usado pelo
 * Fastify API (`/assets/backgrounds/<file>`).
 *
 * Caminhos que já começam com `/assets/backgrounds/` são retornados sem alteração.
 * Caminhos legados (ex: `/bg1.png`, `/background-1.jpg`) são mapeados para
 * `/assets/backgrounds/<file>`.
 *
 * @example
 *   normalizeBackgroundPath("/assets/backgrounds/bg1.png")   // "/assets/backgrounds/bg1.png"
 *   normalizeBackgroundPath("/bg1.png")                       // "/assets/backgrounds/bg1.png"
 *   normalizeBackgroundPath("/background-1.jpg")              // "/assets/backgrounds/background-1.jpg"
 */
export function normalizeBackgroundPath(path: string): string {
	if (path.startsWith(ASSETS_BG_PREFIX)) return path;
	const filename = path.replace(/^\//, "");
	return `${ASSETS_BG_PREFIX}${filename}`;
}
