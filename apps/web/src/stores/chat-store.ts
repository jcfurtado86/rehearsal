import { create } from "zustand";
import type { ChatMessage } from "@/server/chat.functions";
import { getOrCreateSession, sendChatMessage } from "@/server/chat.functions";

export type { ChatMessage } from "@/server/chat.functions";

const DEFAULT_SESSION_MINUTES = 10;

// ─── Store ─────────────────────────────────────────────────────────────

interface ChatStore {
	// ── State ──
	messages: ChatMessage[];
	isSending: boolean;
	isTyping: boolean;
	sessionId: string | null;
	failedMessage: string | null;
	isInteractionLocked: boolean;
	isSessionLoading: boolean;
	isSessionReady: boolean;
	sessionLoadError: string | null;
	/** Sala em pausa: bloqueia a interação no chat. */
	isSalaPaused: boolean;
	/** Tempo da sessão de interação esgotado. */
	isSessionTimeUp: boolean;
	/** Todas as atividades foram respondidas. */
	isAllAtividadesAnswered: boolean;
	/** Sessão de chat finalizada (tempo esgotado OU atividades concluídas). */
	isSessionFinished: boolean;
	/** Bloqueia microfone/áudio. */
	isAudioLocked: boolean;
	/** Timestamp alvo (ms) para fim do tempo; derivado de `duracaoMinutos` (default 10). */
	sessionDeadlineMs: number | null;
	/** Minutos usados no timer (API ou default). */
	effectiveDuracaoMinutos: number;

	// ── Actions (stable by default in Zustand) ──
	hydrateSession: (sessionId: string, messages: ChatMessage[]) => void;
	loadSession: (sessionId: string) => Promise<void>;
	sendMessage: (content: string) => Promise<void>;
	addRealtimeMessage: (
		message: ChatMessage,
		source?: "live" | "hydration",
	) => void;
	beginSessionHydration: (sessionId: string) => void;
	completeSessionHydration: (messages: ChatMessage[]) => void;
	failSessionHydration: (error: string) => void;
	/** Recalcula bloqueios do chat e do áudio a partir do estado da sessão. */
	syncInteractionLock: () => void;
	setSalaSessionConstraints: (opts: {
		pausada: boolean;
		duracaoMinutos: number | null;
		sessionStartedAtMs: number | null;
		concluidoEm?: string | null;
	}) => void;
	setSalaPaused: (paused: boolean) => void;
	markSessionTimeUp: () => void;
	setAllAtividadesAnswered: () => void;
	retryFailedMessage: () => void;
	clearMessages: () => void;
	reset: () => void;
}

const initialState = {
	messages: [] as ChatMessage[],
	isSending: false,
	isTyping: false,
	sessionId: null as string | null,
	failedMessage: null as string | null,
	isInteractionLocked: true,
	isSessionLoading: false,
	isSessionReady: false,
	sessionLoadError: null as string | null,
	isSalaPaused: false,
	isSessionTimeUp: false,
	isAllAtividadesAnswered: false,
	isSessionFinished: false,
	isAudioLocked: true,
	sessionDeadlineMs: null as number | null,
	effectiveDuracaoMinutos: DEFAULT_SESSION_MINUTES,
};

function computeLocked(state: {
	isSessionReady: boolean;
	isSalaPaused: boolean;
	isSessionTimeUp: boolean;
	isAllAtividadesAnswered: boolean;
	sessionDeadlineMs: number | null;
	effectiveDuracaoMinutos: number;
}): boolean {
	return (
		!state.isSessionReady ||
		state.isSalaPaused ||
		state.isSessionTimeUp ||
		state.isAllAtividadesAnswered ||
		(state.effectiveDuracaoMinutos > 0 && state.sessionDeadlineMs == null)
	);
}

function computeAudioLocked(state: {
	isSessionReady: boolean;
	isSalaPaused: boolean;
	isSessionTimeUp: boolean;
	isAllAtividadesAnswered: boolean;
	sessionDeadlineMs: number | null;
	effectiveDuracaoMinutos: number;
}): boolean {
	return (
		!state.isSessionReady ||
		state.isSalaPaused ||
		state.isSessionTimeUp ||
		state.isAllAtividadesAnswered ||
		(state.effectiveDuracaoMinutos > 0 && state.sessionDeadlineMs == null)
	);
}

function computeSessionFinished(state: {
	isSessionTimeUp: boolean;
	isAllAtividadesAnswered: boolean;
}): boolean {
	return state.isSessionTimeUp || state.isAllAtividadesAnswered;
}

export const useChatStore = create<ChatStore>((set, get) => ({
	...initialState,

	syncInteractionLock: () => {
		const s = get();
		set({
			isInteractionLocked: computeLocked(s),
			isAudioLocked: computeAudioLocked(s),
			isSessionFinished: computeSessionFinished(s),
		});
	},

	setSalaSessionConstraints: ({
		pausada,
		duracaoMinutos,
		sessionStartedAtMs,
		concluidoEm,
	}) => {
		const isUnlimited = duracaoMinutos == null;
		const minutes = duracaoMinutos ?? DEFAULT_SESSION_MINUTES;
		const deadline = isUnlimited
			? null
			: sessionStartedAtMs == null
				? null
				: sessionStartedAtMs + minutes * 60 * 1000;
		const isTimeUp =
			Boolean(concluidoEm) ||
			(deadline != null && Number.isFinite(deadline) && Date.now() >= deadline);
		set({
			isSalaPaused: pausada,
			isSessionTimeUp: isTimeUp,
			sessionDeadlineMs: deadline,
			effectiveDuracaoMinutos: isUnlimited ? 0 : minutes,
		});
		get().syncInteractionLock();
	},

	setSalaPaused: (paused: boolean) => {
		set({ isSalaPaused: paused });
		get().syncInteractionLock();
	},

	markSessionTimeUp: () => {
		set({ isSessionTimeUp: true });
		get().syncInteractionLock();
	},

	setAllAtividadesAnswered: () => {
		set({ isAllAtividadesAnswered: true });
		get().syncInteractionLock();
	},

	hydrateSession: (sessionId: string, messages: ChatMessage[]) => {
		set({
			sessionId,
			messages,
			isSessionLoading: false,
			isSessionReady: true,
			sessionLoadError: null,
		});
		get().syncInteractionLock();
	},

	beginSessionHydration: (sessionId: string) => {
		set({
			sessionId,
			isSessionLoading: true,
			isSessionReady: false,
			sessionLoadError: null,
		});
		get().syncInteractionLock();
	},

	completeSessionHydration: (messages: ChatMessage[]) => {
		set({
			messages,
			isSessionLoading: false,
			isSessionReady: true,
			sessionLoadError: null,
		});
		get().syncInteractionLock();
	},

	failSessionHydration: (error: string) => {
		set({
			isSessionLoading: false,
			isSessionReady: false,
			sessionLoadError: error,
		});
		get().syncInteractionLock();
	},

	loadSession: async (sessionId: string) => {
		get().beginSessionHydration(sessionId);
		try {
			const result = await getOrCreateSession({ data: { sessionId } });
			get().hydrateSession(result.sessionId, result.messages);
		} catch (error) {
			console.error("Failed to load session:", error);
			const message =
				error instanceof Error ? error.message : "Falha ao carregar sessão";
			get().failSessionHydration(message);
		}
	},

	sendMessage: async (content: string) => {
		const { sessionId, isSending, messages, isInteractionLocked } = get();
		if (!sessionId || !content.trim() || isSending || isInteractionLocked)
			return;

		set({ isSending: true, failedMessage: null });

		const userMessage: ChatMessage = {
			id: `user-${Date.now()}`,
			role: "user",
			content: content.trim(),
			createdAt: new Date().toISOString(),
		};
		set((s) => ({ messages: [...s.messages, userMessage], isTyping: true }));

		try {
			const history = messages.map((m) => ({
				role: m.role as "user" | "assistant",
				content: m.content,
			}));
			const response = await sendChatMessage({
				data: { sessionId, message: content.trim(), history },
			});

			if (response instanceof Response && response.body) {
				const reader = response.body.getReader();
				const decoder = new TextDecoder();
				const assistantId = `asst-${Date.now()}`;
				let fullContent = "";

				set((s) => ({
					messages: [
						...s.messages,
						{
							id: assistantId,
							role: "assistant",
							content: "",
							createdAt: new Date().toISOString(),
						},
					],
				}));

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					fullContent += decoder.decode(value, { stream: true });
					const captured = fullContent; // capture for closure
					set((s) => ({
						messages: s.messages.map((m) =>
							m.id === assistantId ? { ...m, content: captured } : m,
						),
					}));
				}
			} else {
				const text =
					typeof response === "string" ? response : JSON.stringify(response);
				set((s) => ({
					messages: [
						...s.messages,
						{
							id: `asst-${Date.now()}`,
							role: "assistant",
							content: text,
							createdAt: new Date().toISOString(),
						},
					],
				}));
			}
		} catch (error) {
			console.error("Failed to send message:", error);
			set((s) => ({
				failedMessage: content,
				messages: s.messages.filter((msg) => msg.id !== userMessage.id),
			}));
		} finally {
			set({ isSending: false, isTyping: false });
		}
	},

	addRealtimeMessage: (message: ChatMessage, source = "live") => {
		set((s) => {
			if (s.isInteractionLocked && source === "live") return s;
			if (s.messages.some((m) => m.id === message.id)) return s;
			// Extra dedupe for hydration and realtime transcript collisions.
			if (s.messages.length > 0 && source !== "live") {
				const last = s.messages[s.messages.length - 1];
				if (last.content === message.content && last.role === message.role)
					return s;
			}
			return { messages: [...s.messages, message] };
		});
	},

	retryFailedMessage: () => {
		const { failedMessage, sendMessage } = get();
		if (failedMessage) {
			set({ failedMessage: null });
			sendMessage(failedMessage);
		}
	},

	clearMessages: () => {
		set({ messages: [], failedMessage: null });
	},

	reset: () => {
		set(initialState);
	},
}));
