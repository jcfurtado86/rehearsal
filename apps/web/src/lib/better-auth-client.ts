import { stripApiSuffix } from "@talkora/shared";
import { createAuthClient } from "better-auth/react";
import { getBackendApiBaseUrl } from "@/lib/backend-api";

const authBaseUrl = stripApiSuffix(getBackendApiBaseUrl());

export const authClient = createAuthClient({
	baseURL: authBaseUrl,
});
