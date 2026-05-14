import { normalizeApiBase, stripApiSuffix } from "@talkora/shared";

const raw =
	typeof import.meta.env.VITE_API_URL === "string"
		? import.meta.env.VITE_API_URL.trim()
		: "";

export const REST_API_URL =
	raw.length === 0
		? "http://localhost:3001/api"
		: normalizeApiBase(raw);

export const ASSETS_URL = stripApiSuffix(REST_API_URL);
