import { normalizeApiBase } from "@talkora/shared";

const raw =
	typeof import.meta.env.VITE_API_URL === "string"
		? import.meta.env.VITE_API_URL.trim()
		: "";

export const REST_API_URL =
	raw.length === 0
		? "http://localhost:3001/api"
		: normalizeApiBase(raw);

const webRaw =
	typeof import.meta.env.VITE_WEB_APP_URL === "string"
		? import.meta.env.VITE_WEB_APP_URL.trim()
		: "";

export const WEB_APP_URL =
	webRaw.length === 0 ? "http://localhost:3000" : webRaw;
