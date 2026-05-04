import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";

function getTrustedOrigins(): string[] {
	const configured = (process.env.WEB_TRUSTED_ORIGINS ?? "")
		.split(",")
		.map((o) => o.trim())
		.filter(Boolean);
	const defaults = [
		"http://localhost:5174",
		"http://127.0.0.1:5174",
	];
	return Array.from(new Set([...defaults, ...configured]));
}

let pool: Pool | null = null;
function getPool(): Pool {
	if (pool) return pool;
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required for admin Better Auth.");
	}
	pool = new Pool({ connectionString: databaseUrl });
	return pool;
}

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 16) {
	throw new Error("BETTER_AUTH_SECRET must be set (min 16 chars) for admin auth.");
}

export const auth = betterAuth({
	database: getPool(),
	secret,
	trustedOrigins: getTrustedOrigins(),
	emailAndPassword: { enabled: true },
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
	plugins: [admin()],
});
