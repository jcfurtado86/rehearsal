import {
	ArrowUpRight,
	BookOpen,
	ChevronDown,
	LogOut,
	Pause,
	Play,
	X,
	User,
	Volume2,
	VolumeX,
	Zap,
} from "lucide-react";
import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { SessionTimer } from "@/components/chat/session-timer";
import { authClient } from "@/lib/auth-client";
import { patchSalaPausada } from "@/server/sala.functions";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";

export const TopBar = memo(function TopBar() {
	const params = useParams({ strict: false }) as { sessionId?: string };
	const sessionId = params.sessionId;

	const isConnected = useAudioStore((s) => s.isConnected);
	const outputVolume = useAudioStore((s) => s.outputVolume);
	const setOutputVolume = useAudioStore((s) => s.setOutputVolume);
	const isInteractionLocked = useChatStore((s) => s.isInteractionLocked);
	const isSalaPaused = useChatStore((s) => s.isSalaPaused);
	const isSessionFinished = useChatStore((s) => s.isSessionFinished);
	const setSalaPaused = useChatStore((s) => s.setSalaPaused);
	const sessionLoadError = useChatStore((s) => s.sessionLoadError);
	const [isUpdatingPause, setIsUpdatingPause] = useState(false);
	const hasBootError = Boolean(sessionLoadError);
	const statusLabel = hasBootError
		? "Erro de inicialização"
		: isSessionFinished
			? "Finalizado"
			: isInteractionLocked
				? "Carregando..."
				: isConnected
					? "Conectado"
					: "Conectando...";

	return (
		<header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
			<div className="flex items-center gap-3">
				<div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
					<Zap className="h-4 w-4 text-primary" />
				</div>
				<div className="flex items-center gap-1.5">
					<h1 className="font-slab text-base font-bold tracking-tight text-foreground">
						TALKORA
					</h1>
				</div>
			</div>

			<nav className="flex items-center gap-2">
				<div className="mr-2 hidden items-center gap-3 rounded-full border border-border/40 bg-secondary/50 px-3 py-1.5 md:flex">
					<div className="flex items-center gap-1.5">
						<div
							className={`h-1.5 w-1.5 rounded-full ${
								hasBootError
									? "bg-red-500"
									: isSessionFinished
										? "bg-amber-500"
										: isConnected && !isInteractionLocked
											? "bg-emerald-500"
											: "bg-muted-foreground/40"
							}`}
						/>
						<span className="font-sans text-[10px] text-muted-foreground">
							{statusLabel}
						</span>
					</div>
					<div className="h-3 w-px bg-border/60" />
					<OutputVolumeControl
						outputVolume={outputVolume}
						onVolumeChange={setOutputVolume}
					/>
					<div className="h-3 w-px bg-border/60" />
					<SessionTimer />
					{!isSessionFinished && (
						<Button
							variant="ghost"
							size="sm"
							disabled={!sessionId || isUpdatingPause}
							onClick={async () => {
								if (!sessionId || isUpdatingPause) return;
								const nextPaused = !isSalaPaused;
								setIsUpdatingPause(true);
								setSalaPaused(nextPaused);
								try {
									const updated = await patchSalaPausada({
										data: {
											sessionId,
											pausada: nextPaused,
										},
									});
									if (!updated) {
										setSalaPaused(!nextPaused);
									}
								} catch {
									setSalaPaused(!nextPaused);
								} finally {
									setIsUpdatingPause(false);
								}
							}}
							className="h-7 gap-1.5 px-2 font-sans text-[10px] text-muted-foreground hover:text-foreground"
						>
							{isSalaPaused ? (
								<>
									<Play className="h-3 w-3" />
									Retomar
								</>
							) : (
								<>
									<Pause className="h-3 w-3" />
									Pausar
								</>
							)}
						</Button>
					)}
				</div>

				<InstrucoesModal />
				{sessionId ? (
					<Button
						size="sm"
						className="ml-1 h-8 gap-1.5 rounded-lg bg-primary font-sans text-xs font-semibold text-primary-foreground hover:bg-primary/90"
						asChild
					>
						<Link to="/chat/$sessionId/atividade" params={{ sessionId }}>
							Ir para Atividade
							<ArrowUpRight className="h-3 w-3" />
						</Link>
					</Button>
				) : null}
				<UserMenu />
			</nav>
		</header>
	);
});

function InstrucoesModal() {
	const [open, setOpen] = useState(false);
	const titleId = useId();

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setOpen(false);
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [open]);

	return (
		<>
			<Button
				variant="ghost"
				size="sm"
				className="h-8 gap-1.5 font-sans text-xs text-muted-foreground hover:text-foreground"
				onClick={() => setOpen(true)}
			>
				<BookOpen className="h-3.5 w-3.5" />
				<span className="hidden sm:inline">Guia</span>
			</Button>

			{open ? (
				<div className="fixed inset-0 z-50 flex items-center justify-center px-4">
					<button
						type="button"
						aria-label="Fechar guia"
						className="absolute inset-0 bg-background/80 backdrop-blur-sm"
						onClick={() => setOpen(false)}
					/>
					<div
						role="dialog"
						aria-modal="true"
						aria-labelledby={titleId}
						className="relative w-full max-w-md rounded-xl border border-border bg-card shadow-2xl"
					>
						<div className="flex items-start justify-between border-b border-border/60 px-5 py-4">
							<div className="space-y-1">
								<p className="font-sans text-[11px] font-medium uppercase tracking-wide text-primary">
									Guia rápido
								</p>
								<h2
									id={titleId}
									className="font-slab text-lg font-bold text-foreground"
								>
									Como usar esta sala
								</h2>
								<p className="font-sans text-sm text-muted-foreground">
									Leia. Faça. Conclua.
								</p>
							</div>
							<Button
								variant="ghost"
								size="icon"
								className="h-8 w-8 shrink-0"
								onClick={() => setOpen(false)}
							>
								<X className="h-4 w-4" />
								<span className="sr-only">Fechar</span>
							</Button>
						</div>

						<div className="space-y-3 px-5 py-4">
							<InstructionBlock
								title="Objetivo"
								body="Conduza a conversa e responda as atividades da sala."
							/>
							<InstructionBlock
								title="Durante o tempo"
								body="Fale com o avatar ou digite no chat. Vá para Atividade quando precisar responder."
							/>
							<InstructionBlock
								title="Quando o tempo acabar"
								body="O chat é bloqueado. Você não pode mais enviar mensagens."
							/>
							<InstructionBlock
								title="O que continua liberado"
								body="As atividades seguem abertas até todas as respostas serem enviadas."
							/>
						</div>

						<div className="flex items-center justify-end border-t border-border/60 px-5 py-4">
							<Button
								size="sm"
								className="h-9 rounded-lg px-4 font-sans text-xs font-semibold"
								onClick={() => setOpen(false)}
							>
								Entendi
							</Button>
						</div>
					</div>
				</div>
			) : null}
		</>
	);
}

function InstructionBlock({
	title,
	body,
}: {
	title: string;
	body: string;
}) {
	return (
		<div className="rounded-lg border border-border/60 bg-secondary/35 px-4 py-3">
			<p className="font-sans text-[11px] font-semibold uppercase tracking-wide text-foreground">
				{title}
			</p>
			<p className="mt-1 font-sans text-sm leading-5 text-muted-foreground">
				{body}
			</p>
		</div>
	);
}

const UserMenu = memo(function UserMenu() {
	const [open, setOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);
	const { data: authSession } = authClient.useSession();

	const handleToggle = useCallback(() => setOpen((prev) => !prev), []);

	useEffect(() => {
		if (!open) return;
		const handler = (e: MouseEvent) => {
			if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
				setOpen(false);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [open]);

	if (!authSession?.user) return null;

	const displayName = authSession.user.name || authSession.user.email;

	return (
		<div ref={menuRef} className="relative">
			<Button
				variant="ghost"
				size="sm"
				onClick={handleToggle}
				className="h-8 gap-1.5 font-sans text-xs text-muted-foreground hover:text-foreground"
			>
				<User className="h-3.5 w-3.5" />
				<span className="hidden md:inline max-w-[120px] truncate">
					{displayName}
				</span>
				<ChevronDown
					className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
				/>
			</Button>
			{open ? (
				<div className="absolute right-0 top-full mt-1 w-56 rounded-lg border border-border bg-card shadow-lg z-50">
					<div className="px-3 py-2 text-xs text-muted-foreground border-b border-border truncate">
						{authSession.user.email}
					</div>
					<button
						type="button"
						onClick={() => {
							authClient.signOut();
							setOpen(false);
						}}
						className="flex w-full items-center gap-2 px-3 py-2 text-xs text-left hover:bg-secondary rounded-b-lg transition-colors"
					>
						<LogOut className="h-3.5 w-3.5" />
						Sair
					</button>
				</div>
			) : null}
		</div>
	);
});

const OutputVolumeControl = memo(function OutputVolumeControl({
	outputVolume,
	onVolumeChange,
}: {
	outputVolume: number;
	onVolumeChange: (v: number) => void;
}) {
	const percentValue = Math.max(0, Math.min(100, outputVolume * 100));
	const isMuted = percentValue <= 0.5;
	const [draftPercent, setDraftPercent] = useState(percentValue);
	const draggingRef = useRef(false);

	useEffect(() => {
		if (!draggingRef.current) {
			setDraftPercent(percentValue);
		}
	}, [percentValue]);

	return (
		<div className="flex items-center gap-2">
			{isMuted ? (
				<VolumeX className="h-3 w-3 text-muted-foreground/70" />
			) : (
				<Volume2 className="h-3 w-3 text-muted-foreground/70" />
			)}
			<Slider
				aria-label="Volume de saída"
				min={0}
				max={100}
				step={1}
				value={[draftPercent]}
				onValueChange={(next: number[]) => {
					draggingRef.current = true;
					const raw = next[0] ?? 0;
					const clamped = Math.max(0, Math.min(100, raw));
					setDraftPercent(clamped);
					onVolumeChange(clamped / 100);
				}}
				onValueCommit={(next: number[]) => {
					draggingRef.current = false;
					const raw = next[0] ?? 0;
					const clamped = Math.max(0, Math.min(100, raw));
					setDraftPercent(clamped);
					onVolumeChange(clamped / 100);
				}}
				className="w-20"
			/>
		</div>
	);
});
