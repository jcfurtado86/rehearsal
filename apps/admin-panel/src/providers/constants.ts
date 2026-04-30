const raw =
  typeof import.meta.env.VITE_API_URL === "string"
    ? import.meta.env.VITE_API_URL.trim()
    : "";

/** Base URL incluindo `/api` (contrato `@refinedev/simple-rest`). */
function ensureRestApiSuffix(input: string): string {
  const t = input.replace(/\/+$/, "");
  return t.endsWith("/api") ? t : `${t}/api`;
}

export const REST_API_URL =
  raw.length === 0 ? "http://localhost:3000/api" : ensureRestApiSuffix(raw);

const apiOrigin = REST_API_URL.replace(/\/api$/, "");

/** Better Auth (`/admin/*` relativo a esta base). */
export const AUTH_API_ROOT = `${apiOrigin}/api/auth`;
