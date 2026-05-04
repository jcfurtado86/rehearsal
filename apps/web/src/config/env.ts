import { z } from "zod";

const booleanFlagSchema = z
	.enum(["true", "false"])
	.optional()
	.transform((value) => value === "true");

const serverEnvSchema = z
	.object({
		OPENAI_API_KEY: z.string().trim().min(1).optional(),
		VITE_DEBUG_AI_MODE: z.enum(["true", "false"]).optional(),
		VITE_DEBUG_AUDIO_MODE: z.enum(["true", "false"]).optional(),
		VITE_APP_BACKEND: z.url().optional(),
		// Server-only secrets.
		DATABASE_URL: z.string().trim().min(1).optional(),
		BETTER_AUTH_SECRET: z.string().trim().min(16).optional(),
		WEB_TRUSTED_ORIGINS: z.string().optional(),
		INTERNAL_API_URL: z.url().optional(),
		INTERNAL_API_TOKEN: z.string().trim().min(16).optional(),
		NODE_ENV: z.enum(["development", "production", "test"]).optional(),
	})
	.superRefine((env, ctx) => {
		const isDebugAIMode = env.VITE_DEBUG_AI_MODE === "true";
		if (!isDebugAIMode && !env.OPENAI_API_KEY) {
			ctx.addIssue({
				code: "custom",
				path: ["OPENAI_API_KEY"],
				message:
					"OPENAI_API_KEY is required when VITE_DEBUG_AI_MODE is not 'true'.",
			});
		}
	});

type RawServerEnv = Record<string, string | undefined>;

const clientEnvSchema = z.object({
	VITE_APP_BACKEND: z.url().optional(),
	VITE_DEBUG_AI_MODE: booleanFlagSchema,
	VITE_DEBUG_AUDIO_MODE: booleanFlagSchema,
	MODE: z.string().optional(),
	DEV: z.boolean().optional(),
	PROD: z.boolean().optional(),
	SSR: z.boolean().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;
let cachedClientEnv: ClientEnv | null = null;

export const getServerEnv = (): ServerEnv => {
	if (cachedServerEnv) {
		return cachedServerEnv;
	}

	const parsed = serverEnvSchema.safeParse(process.env);
	if (!parsed.success) {
		throw new Error(`Invalid server environment: ${parsed.error.message}`);
	}

	cachedServerEnv = parsed.data;
	return cachedServerEnv;
};

export const validateServerEnv = (rawEnv: RawServerEnv): ServerEnv => {
	const parsed = serverEnvSchema.safeParse(rawEnv);
	if (!parsed.success) {
		throw new Error(`Invalid build environment: ${parsed.error.message}`);
	}

	return parsed.data;
};

export const getClientEnv = (): ClientEnv => {
	if (cachedClientEnv) {
		return cachedClientEnv;
	}

	const parsed = clientEnvSchema.safeParse(import.meta.env);
	if (!parsed.success) {
		throw new Error(`Invalid client environment: ${parsed.error.message}`);
	}

	cachedClientEnv = parsed.data;
	return cachedClientEnv;
};
