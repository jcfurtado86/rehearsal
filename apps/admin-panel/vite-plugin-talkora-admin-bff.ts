import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";
import { loadEnv } from "vite";

async function readBody(req: IncomingMessage): Promise<Buffer> {
	const chunks: Buffer[] = [];
	for await (const chunk of req) {
		chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
	}
	return Buffer.concat(chunks);
}

/**
 * Dev-server BFF: `/api/auth/*` is handled by Better Auth on the admin origin;
 * all other `/api/*` traffic is forwarded to the private Fastify API with the
 * internal token plus actor headers derived from the Better Auth session.
 */
export function talkoraAdminBff(): Plugin {
	return {
		name: "talkora-admin-bff",
		configureServer(server) {
			server.middlewares.use(async (req, res, next) => {
				const url = req.url?.split("?")[0] ?? "";
				if (!url.startsWith("/api")) {
					next();
					return;
				}

				const env = loadEnv(server.config.mode, process.cwd(), "");
				const internalBase = (env.INTERNAL_API_URL ?? "http://localhost:3001")
					.replace(/\/+$/, "");
				const internalToken = env.INTERNAL_API_TOKEN;
				if (!internalToken) {
					res.statusCode = 500;
					res.setHeader("content-type", "text/plain; charset=utf-8");
					res.end(
						"INTERNAL_API_TOKEN is missing. Configure apps/admin-panel/.env for the dev BFF.",
					);
					return;
				}

				if (url.startsWith("/api/auth")) {
					const { toNodeHandler } = await import("better-auth/node");
					const { auth } = await import("./src/better-auth-instance");
					const handler = toNodeHandler(auth);
					await handler(req, res);
					return;
				}

				const { fromNodeHeaders } = await import("better-auth/node");
				const { auth } = await import("./src/better-auth-instance");
				const session = await auth.api.getSession({
					headers: fromNodeHeaders(req.headers),
				});
				if (!session?.user?.id) {
					res.statusCode = 401;
					res.setHeader("content-type", "application/json");
					res.end(JSON.stringify({ message: "Unauthorized" }));
					return;
				}

				const role =
					(session.user as { role?: string }).role?.trim() || "user";
				const targetUrl = new URL(req.url ?? "/", `${internalBase}/`);

				const method = req.method ?? "GET";
				const body =
					method === "GET" || method === "HEAD" ? undefined : await readBody(req);

				const headers = new Headers();
				headers.set("Authorization", `Bearer ${internalToken}`);
				headers.set("x-actor-user-id", session.user.id);
				headers.set("x-actor-role", role);
				if (method !== "GET" && method !== "HEAD") {
					const ct = req.headers["content-type"];
					if (typeof ct === "string") headers.set("content-type", ct);
					else headers.set("content-type", "application/json");
				}

				const upstream = await fetch(targetUrl, { method, headers, body });

				res.statusCode = upstream.status;
				upstream.headers.forEach((value, key) => {
					if (key.toLowerCase() === "transfer-encoding") return;
					res.setHeader(key, value);
				});
				const buf = Buffer.from(await upstream.arrayBuffer());
				res.end(buf);
			});
		},
	};
}
