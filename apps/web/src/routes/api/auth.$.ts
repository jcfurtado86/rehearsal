import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/server/auth.server";

/**
 * Catch-all Better Auth handler mounted at `/api/auth/*` on the web origin.
 *
 * The browser-side `authClient` posts here for sign-in / session reads, which
 * lets Better Auth set its session cookie against this origin. The cookie is
 * later read by `requireActor()` inside server functions.
 */
export const Route = createFileRoute("/api/auth/$")({
	server: {
		handlers: {
			GET: ({ request }) => auth.handler(request),
			POST: ({ request }) => auth.handler(request),
		},
	},
});
