import { Agent, run } from "@openai/agents";

/**
 * Default Talkora system prompt (Portuguese).
 * Can be overridden per-session via the database.
 */
export const DEFAULT_SYSTEM_PROMPT = `Você é a Talkora (Linguagem de Ensino com Inteligencia Artificial), uma assistente virtual inteligente criada para ajudar estudantes universitarios.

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

/**
 * Defaults based on the official Realtime/Voice Agents guidance.
 */
export const REALTIME_MODEL = "gpt-realtime-mini";
export const REALTIME_TRANSCRIPTION_MODEL = "gpt-4o-mini-transcribe";

/**
 * Realtime Session configuration in SDK-style (camelCase).
 * This mirrors the official Building Voice Agents docs.
 */
export function buildRealtimeSessionConfig(systemPrompt: string) {
	return {
		model: REALTIME_MODEL,
		instructions: systemPrompt,
		config: {
			inputAudioFormat: "pcm16" as const,
			outputAudioFormat: "pcm16" as const,
			inputAudioTranscription: {
				model: REALTIME_TRANSCRIPTION_MODEL,
				language: "pt",
			},
			turnDetection: {
				type: "semantic_vad" as const,
				eagerness: "medium" as const,
				createResponse: true,
				interruptResponse: true,
			},
		},
		providerData: {
			audio: {
				output: {
					voice: "marin",
				},
			},
		},
	};
}

/**
 * Converts SDK-style realtime config to the Realtime REST API session payload.
 */
export function toRealtimeApiSession(
	realtimeConfig: ReturnType<typeof buildRealtimeSessionConfig>,
) {
	const { config } = realtimeConfig;
	const toAudioFormat = (format: "pcm16" | "g711_ulaw" | "g711_alaw") => {
		if (format === "g711_ulaw") return { type: "audio/pcmu" as const };
		if (format === "g711_alaw") return { type: "audio/pcma" as const };
		return { type: "audio/pcm" as const, rate: 24000 as const };
	};

	return {
		type: "realtime" as const,
		model: realtimeConfig.model,
		instructions: realtimeConfig.instructions,
		audio: {
			input: {
				format: toAudioFormat(config.inputAudioFormat),
				transcription: config.inputAudioTranscription,
				turn_detection: {
					type: config.turnDetection.type,
					eagerness: config.turnDetection.eagerness,
					create_response: config.turnDetection.createResponse,
					interrupt_response: config.turnDetection.interruptResponse,
				},
			},
			output: {
				format: toAudioFormat(config.outputAudioFormat),
				voice: realtimeConfig.providerData.audio.output.voice,
			},
		},
	};
}

type ChatMessageInput = {
	role: "user" | "assistant";
	content: string;
};

export async function generateAssistantText(params: {
	systemPrompt: string;
	history: ChatMessageInput[];
	message: string;
}) {
	const { systemPrompt, history, message } = params;

	const agent = new Agent({
		name: "Talkora Assistant",
		instructions: systemPrompt,
		model: CHAT_MODEL,
	});

	const serializedHistory = history
		.map((item) =>
			item.role === "user"
				? `Usuário: ${item.content}`
				: `Assistente: ${item.content}`,
		)
		.join("\n");
	const composedInput = serializedHistory
		? `${serializedHistory}\nUsuário: ${message}`
		: `Usuário: ${message}`;

	const result = await run(agent, composedInput);

	const output =
		typeof result.finalOutput === "string"
			? result.finalOutput
			: String(result.finalOutput ?? "");

	return output.trim();
}
