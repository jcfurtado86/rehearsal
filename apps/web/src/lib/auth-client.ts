import { createAuthClient } from "better-auth/react";
import { tanstackStartCookies } from "better-auth/tanstack-start";

/**
 * Browser-side Better Auth client.
 *
 * The auth handler is hosted at `/api/auth/*` on the web BFF itself, so the
 * client uses a relative base URL. The session cookie is therefore set on the
 * web origin and every server function automatically receives it.
 */
export const authClient = createAuthClient({
	plugins: [tanstackStartCookies()],
});
