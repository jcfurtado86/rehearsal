import { getClientEnv, getServerEnv } from "./env";

const DEBUG_FLAG_VALUE = "true";

export const isDebugAIModeServer = (): boolean => {
	return getServerEnv().VITE_DEBUG_AI_MODE === DEBUG_FLAG_VALUE;
};

export const isDebugAIModeClient = (): boolean => {
	if (typeof window === "undefined" || typeof import.meta === "undefined") {
		return false;
	}
	return getClientEnv().VITE_DEBUG_AI_MODE === true;
};
