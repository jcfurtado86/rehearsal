import { createAuthClient } from "better-auth/react";

const base =
	typeof window !== "undefined"
		? `${window.location.origin}/api/auth`
		: "http://localhost:5174/api/auth";

export const authClient = createAuthClient({
	baseURL: base,
});
