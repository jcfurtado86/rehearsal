/**
 * Server-only OpenAI configuration.
 * This file should ONLY be imported inside server function handlers.
 */
import { createOpenAI } from "@ai-sdk/openai";
import { getServerEnv } from "@/config/env";

export const openai = createOpenAI({
	apiKey: getServerEnv().OPENAI_API_KEY,
});

/**
 * Default LEIA system prompt (Portuguese).
 * Can be overridden per-session via the database.
 */
export const DEFAULT_SYSTEM_PROMPT = `Você é a LEIA (Linguagem de Ensino com Inteligência Artificial), uma assistente virtual inteligente criada para ajudar estudantes universitários.

Diretrizes:
- Responda SEMPRE em Português Brasileiro
- Seja amigável, clara e didática
- Use exemplos práticos quando possível
- Mantenha respostas concisas mas completas
- Adapte a linguagem ao nível do estudante`;

/**
 * Model to use for text chat completions.
 */
export const CHAT_MODEL = "gpt-4o-mini";
