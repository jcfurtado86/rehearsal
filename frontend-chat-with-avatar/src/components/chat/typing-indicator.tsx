import { Bot } from "lucide-react";

export function TypingIndicator() {
	return (
		<div className="flex gap-3">
			<div className="mt-0.5 shrink-0">
				<div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-secondary">
					<Bot className="h-3.5 w-3.5 text-muted-foreground" />
				</div>
			</div>
			<div className="rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 shadow-sm">
				<div className="flex items-center gap-1.5">
					<div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary/50 [animation-delay:0ms]" />
					<div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary/50 [animation-delay:120ms]" />
					<div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary/50 [animation-delay:240ms]" />
				</div>
			</div>
		</div>
	);
}
