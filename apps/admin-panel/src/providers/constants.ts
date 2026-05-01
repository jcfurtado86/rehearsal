import { normalizeApiBase, stripApiSuffix } from "@talkora/shared";

const raw =
  typeof import.meta.env.VITE_API_URL === "string"
    ? import.meta.env.VITE_API_URL.trim()
    : "";

/** Base URL incluindo `/api` (contrato `@refinedev/simple-rest`). */
export const REST_API_URL =
  raw.length === 0
    ? "http://localhost:3001/api"
    : normalizeApiBase(raw);

/** Better Auth (`/admin/*` relativo a esta base). */
export const AUTH_API_ROOT = `${stripApiSuffix(REST_API_URL)}/api/auth`;
