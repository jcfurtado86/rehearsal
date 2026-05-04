import { normalizeApiBase, stripApiSuffix } from "@talkora/shared";

const raw =
	typeof import.meta.env.VITE_API_URL === "string"
		? import.meta.env.VITE_API_URL.trim()
		: "";

/**
 * In dev, point at the Vite dev server so `/api/*` is handled by the BFF
 * middleware (see `vite-plugin-talkora-admin-bff.ts`).
 */
export const REST_API_URL =
	raw.length === 0
		? "http://localhost:5174/api"
		: normalizeApiBase(raw);

/** Better Auth (`/admin/*` relativo a esta base). */
export const AUTH_API_ROOT = `${stripApiSuffix(REST_API_URL)}/api/auth`;
