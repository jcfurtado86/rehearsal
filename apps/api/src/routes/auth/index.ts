import { type FastifyPluginAsync } from 'fastify'
import { fromNodeHeaders } from "better-auth/node";

/** Autoload skips folder prefix so these paths stay `/api/auth/...`. */
export const prefixOverride = ''

const auth: FastifyPluginAsync = async (fastify, opts): Promise<void> => {
  fastify.route({
    method: ["GET", "POST", "OPTIONS"],
    url: "/api/auth/*",
    async handler(request, reply) {
      try {
        // Construct request URL
        const url = new URL(request.url, `http://${request.headers.host}`);

        // Convert Fastify headers to standard Headers object
        const headers = fromNodeHeaders(request.headers);
        // Create Fetch API-compatible request
        const req = new Request(url.toString(), {
          method: request.method,
          headers,
          ...(request.method === 'POST' && request.body !== undefined && request.body !== null
            ? {
                body: typeof request.body === 'string' ? request.body : JSON.stringify(request.body)
              }
            : {}),
        });
        // Process authentication request
        const response = await fastify.auth.handler(req);
        // Forward response to client
        reply.status(response.status);
        response.headers.forEach((value, key) => reply.header(key, value));
        return reply.send(response.body ? await response.text() : null);
      } catch (error) {
        if (error instanceof Error) {
          fastify.log.error(`Authentication Error: ${error.message}`);
        }
        return reply.status(500).send({
          error: "Internal authentication error",
          code: "AUTH_FAILURE"
        });
      }
    }
  });
}

export default auth
