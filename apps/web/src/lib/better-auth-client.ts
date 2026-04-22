import { createAuthClient } from "better-auth/react";
import { getBackendApiBaseUrl } from "@/lib/backend-api";

const authBaseUrl = getBackendApiBaseUrl().replace(/\/api$/, "");

export const authClient = createAuthClient({
	baseURL: authBaseUrl,
});
