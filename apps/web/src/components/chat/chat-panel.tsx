import { MessageSquare, Sparkles, Wifi, WifiOff } from "lucide-react";
import { memo, useEffect, useRef } from "react";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";
import type { ChatMessage as ChatMessageModel } from "@/stores/chat-store";
import type { ChatBootstrap } from "@/server/chat.functions";
import { ChatInput } from "./chat-input";
import { ChatMessage } from "./chat-message";
import { TypingIndicator } from "./typing-indicator";

interface ChatPanelProps {
	initialMessages?: ChatMessageModel[];
	initialSessionId?: string;
	bootstrap?: ChatBootstrap;
}

export const ChatPanel = memo(function ChatPanel({
	initialMessages = [],
	initialSessionId,
	bootstrap,
}: ChatPanelProps) {
	const messages = useChatStore((s) => s.messages);
	const isTyping = useChatStore((s) => s.isTyping);
	const sessionId = useChatStore((s) => s.sessionId);
	const isSessionReady = useChatStore((s) => s.isSessionReady);
	const isConnected = useAudioStore((s) => s.isConnected);
	const sendTextMessage = useAudioStore((s) => s.sendTextMessage);
	const addRealtimeMessage = useChatStore((s) => s.addRealtimeMessage);
	const isInteractionLocked = useChatStore((s) => s.isInteractionLocked);
	const isSessionFinished = useChatStore((s) => s.isSessionFinished);
	const displayedMessages = isSessionReady ? messages : initialMessages;
	const displaySessionId = sessionId ?? initialSessionId ?? null;
	const displayAvatarName = bootstrap?.avatar?.nome?.trim() || null;
	const displaySalaName = bootstrap?.sala?.nome ?? null;
	const displayInviteCode = bootstrap?.sala?.codigoConvite ?? null;
	const messageCount = displayedMessages.length;

	const scrollRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		if (messageCount > 0 && scrollRef.current) {
			scrollRef.current.scrollTo({
				top: scrollRef.current.scrollHeight,
				behavior: "smooth",
			});
		}
	}, [messageCount]);

	const handleSend = (text: string) => {
		if (isInteractionLocked) return;
		addRealtimeMessage(
			{
				role: "user",
				content: text,
				id: `user-text-${Date.now()}`,
				createdAt: new Date().toISOString(),
			},
			"live",
		);
		sendTextMessage(text);
	};

	return (
		<div className="flex h-full min-w-0 flex-col bg-background">
			<div className="flex items-center justify-between border-b border-border/30 bg-card/40 px-5 py-3">
				<div className="flex items-center gap-3">
					<div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
						<MessageSquare className="h-4 w-4 text-primary" />
					</div>
					<div>
						<h3 className="font-slab text-sm font-semibold text-foreground">
							{displayAvatarName ?? displaySalaName ?? "Conversa"}
						</h3>
						<p className="font-sans text-[10px] text-muted-foreground">
							{displaySalaName ? displaySalaName : "Sessão"}{" "}
							{displayInviteCode
								? `#${displayInviteCode}`
								: displaySessionId
									? `#${displaySessionId.slice(0, 8)}`
									: ""}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<div className="flex items-center gap-1.5 rounded-full border border-border/30 bg-secondary/50 px-2 py-1">
						{isConnected ? (
							<Wifi className="h-2.5 w-2.5 text-emerald-500" />
						) : (
							<WifiOff className="h-2.5 w-2.5 text-muted-foreground/50" />
						)}
						<span className="font-sans text-[9px] text-muted-foreground">
							{isConnected ? "Conectado" : "Conectando..."}
						</span>
					</div>

					<div className="flex items-center gap-1.5 rounded-full border border-border/40 bg-secondary px-2.5 py-1">
						<Sparkles className="h-3 w-3 text-primary" />
						<span className="font-sans text-[10px] font-medium text-muted-foreground">
							{messageCount}
						</span>
					</div>
				</div>
			</div>

			<div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
				<div className="mx-auto flex max-w-3xl flex-col gap-4">
					<div className="flex items-center justify-center py-3">
						<div className="flex items-center gap-2 rounded-full border border-border/30 bg-secondary/50 px-3 py-1.5">
							<div className="h-1 w-1 rounded-full bg-primary" />
							<span className="font-sans text-[10px] text-muted-foreground">
								{isSessionFinished
									? "Sessão finalizada"
									: "Sessão iniciada"}
							</span>
							<div className="h-1 w-1 rounded-full bg-primary" />
						</div>
					</div>
					{displayedMessages.map((msg) => (
						<ChatMessage key={msg.id} message={msg} />
					))}
					{isTyping && <TypingIndicator />}
				</div>
			</div>

			<ChatInput
				onSend={handleSend}
				disabled={isTyping || isInteractionLocked}
				isFinished={isSessionFinished}
			/>
		</div>
	);
});
