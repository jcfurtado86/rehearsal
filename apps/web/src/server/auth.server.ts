import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { Pool } from "pg";

/**
 * Better Auth instance for the web BFF.
 *
 * Authentication lives entirely in the public BFF layer. The browser sets its
 * session cookie against the web origin; server functions resolve the user via
 * `auth.api.getSession({ headers })` and forward identity to the private API
 * using internal token + actor headers. The Fastify API never sees the cookie.
 */
function getTrustedOrigins(): string[] {
	const configured = (process.env.WEB_TRUSTED_ORIGINS ?? "")
		.split(",")
		.map((origin) => origin.trim())
		.filter(Boolean);

	const defaults = ["http://localhost:5173", "http://127.0.0.1:5173"];

	return Array.from(new Set([...defaults, ...configured]));
}

let pool: Pool | null = null;
function getPool(): Pool {
	if (pool) return pool;
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required for the web BFF auth.");
	}
	pool = new Pool({ connectionString: databaseUrl });
	return pool;
}

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 16) {
	throw new Error(
		"BETTER_AUTH_SECRET must be set (min 16 chars) for web auth.",
	);
}

export const auth = betterAuth({
	database: getPool(),
	secret,
	trustedOrigins: getTrustedOrigins(),
	emailAndPassword: {
		enabled: true,
	},
	user: {
		additionalFields: {
			role: {
				type: ["user", "admin"],
				required: true,
				defaultValue: "user",
				input: false,
			},
		},
	},
	plugins: [admin(), tanstackStartCookies()],
});
