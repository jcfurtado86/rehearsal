import { getRequest } from "@tanstack/react-start/server";
import { auth } from "./auth.server";

export type Actor = {
	userId: string;
	role: string;
	email?: string | null;
	name?: string | null;
};

export class UnauthorizedError extends Error {
	readonly statusCode = 401;
	constructor(message = "Unauthorized") {
		super(message);
		this.name = "UnauthorizedError";
	}
}

/**
 * Resolve the authenticated user for the current server-function or route
 * loader. The Better Auth session cookie is attached to the web origin, so we
 * forward the inbound request headers to `auth.api.getSession` to validate it.
 */
export async function getActor(): Promise<Actor | null> {
	const request = getRequest();
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session?.user?.id) return null;
	return {
		userId: session.user.id,
		role: (session.user as { role?: string }).role ?? "user",
		email: session.user.email ?? null,
		name: session.user.name ?? null,
	};
}

/** Throw `UnauthorizedError` when there is no authenticated user. */
export async function requireActor(): Promise<Actor> {
	const actor = await getActor();
	if (!actor) {
		throw new UnauthorizedError();
	}
	return actor;
}
