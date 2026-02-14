import { Bot, Copy, ThumbsDown, ThumbsUp, User } from "lucide-react";
import { memo } from "react";
import { cn } from "@/lib/utils";
import type { ChatMessage as Message } from "@/stores/chat-store";

const MessageActions = memo(function MessageActions() {
	return (
		<div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
			<button
				type="button"
				className="rounded-md p-1 transition-colors hover:bg-secondary"
				aria-label="Copiar mensagem"
			>
				<Copy className="h-3 w-3 text-muted-foreground" />
			</button>
			<button
				type="button"
				className="rounded-md p-1 transition-colors hover:bg-secondary"
				aria-label="Curtir"
			>
				<ThumbsUp className="h-3 w-3 text-muted-foreground" />
			</button>
			<button
				type="button"
				className="rounded-md p-1 transition-colors hover:bg-secondary"
				aria-label="Não curtir"
			>
				<ThumbsDown className="h-3 w-3 text-muted-foreground" />
			</button>
		</div>
	);
});

export const ChatMessage = memo(
	function ChatMessage({ message }: { message: Message }) {
		const isUser = message.role === "user";
		const formatTime = (date: Date) => {
			return date.toLocaleTimeString("pt-BR", {
				hour: "2-digit",
				minute: "2-digit",
			});
		};

		return (
			<div
				className={cn(
					"group flex gap-3",
					isUser ? "flex-row-reverse" : "flex-row",
				)}
			>
				<div className="mt-0.5 shrink-0">
					<div
						className={cn(
							"flex h-7 w-7 items-center justify-center rounded-lg",
							isUser
								? "border border-primary/20 bg-primary/10"
								: "border border-border bg-secondary",
						)}
					>
						{isUser ? (
							<User className="h-3.5 w-3.5 text-primary" />
						) : (
							<Bot className="h-3.5 w-3.5 text-muted-foreground" />
						)}
					</div>
				</div>

				<div
					className={cn(
						"flex max-w-[80%] flex-col",
						isUser ? "items-end" : "items-start",
					)}
				>
					<div
						className={cn(
							"rounded-2xl px-4 py-2.5 font-sans text-[13px] leading-relaxed",
							isUser
								? "rounded-tr-sm bg-primary text-primary-foreground"
								: "rounded-tl-sm border border-border bg-card text-foreground shadow-sm",
						)}
					>
						{message.content}
					</div>
					<div
						className={cn(
							"mt-1 flex items-center gap-2 px-1",
							isUser ? "flex-row-reverse" : "flex-row",
						)}
					>
						<span className="font-sans text-[10px] text-muted-foreground/50">
							{formatTime(new Date(message.createdAt))}
						</span>
						{!isUser && <MessageActions />}
					</div>
				</div>
			</div>
		);
	},
	(prev, next) => prev.message === next.message,
);
