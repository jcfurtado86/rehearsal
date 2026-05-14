import { Clock, Pause } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { concluirSalaParticipanteFn } from "@/server/chat.functions";
import { useChatStore } from "@/stores/chat-store";

function formatMmSs(totalSeconds: number): string {
	const m = Math.floor(totalSeconds / 60);
	const s = Math.max(0, totalSeconds % 60);
	return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const SessionTimer = memo(function SessionTimer() {
	const deadlineMs = useChatStore((s) => s.sessionDeadlineMs);
	const effectiveMin = useChatStore((s) => s.effectiveDuracaoMinutos);
	const paused = useChatStore((s) => s.isSalaPaused);
	const isSessionFinished = useChatStore((s) => s.isSessionFinished);
	const sessionId = useChatStore((s) => s.sessionId);
	const markSessionTimeUp = useChatStore((s) => s.markSessionTimeUp);
	const [, setTick] = useState(0);

	const isUnlimited = effectiveMin === 0;

	useEffect(() => {
		if (isUnlimited || deadlineMs == null || isSessionFinished) return;
		const id = window.setInterval(() => {
			setTick((t) => t + 1);
			if (Date.now() >= deadlineMs) {
				markSessionTimeUp();
				if (sessionId) {
					void concluirSalaParticipanteFn({ data: { sessionId } });
				}
				window.clearInterval(id);
			}
		}, 1000);
		return () => window.clearInterval(id);
	}, [deadlineMs, isSessionFinished, isUnlimited, markSessionTimeUp, sessionId]);

	if (isUnlimited) {
		return paused ? (
			<div className="flex items-center gap-2 rounded-full border border-border/40 bg-secondary/50 px-2.5 py-1">
				<div className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5">
					<Pause className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400" />
					<span className="font-sans text-[9px] font-medium text-amber-800 dark:text-amber-200">
						Pausada
					</span>
				</div>
			</div>
		) : null;
	}

	if (deadlineMs == null) {
		return null;
	}

	const remainingSec = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));

	return (
		<div className="flex items-center gap-2 rounded-full border border-border/40 bg-secondary/50 px-2.5 py-1">
			<div className="flex items-center gap-1.5">
				<Clock className="h-3 w-3 text-muted-foreground" />
				<span className="font-sans text-[10px] font-medium tabular-nums text-foreground">
					{formatMmSs(remainingSec)}
				</span>
				<span className="font-sans text-[9px] text-muted-foreground">
					/ {effectiveMin} min
				</span>
			</div>
			{paused ? (
				<div className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5">
					<Pause className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400" />
					<span className="font-sans text-[9px] font-medium text-amber-800 dark:text-amber-200">
						Pausada
					</span>
				</div>
			) : null}
			{isSessionFinished ? (
				<div className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5">
					<span className="font-sans text-[9px] font-medium text-amber-800 dark:text-amber-200">
						Finalizado
					</span>
				</div>
			) : null}
		</div>
	);
});
