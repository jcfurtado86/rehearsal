import {
	ArrowUpRight,
	BookOpen,
	Settings,
	Volume2,
	VolumeX,
	Zap,
} from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";

export const TopBar = memo(function TopBar() {
	const isConnected = useAudioStore((s) => s.isConnected);
	const outputVolume = useAudioStore((s) => s.outputVolume);
	const setOutputVolume = useAudioStore((s) => s.setOutputVolume);
	const isInteractionLocked = useChatStore((s) => s.isInteractionLocked);
	const sessionLoadError = useChatStore((s) => s.sessionLoadError);
	const hasBootError = Boolean(sessionLoadError);
	const statusLabel = hasBootError
		? "Erro de inicialização"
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
						Talkora
					</h1>
					<span className="font-sans text-[11px] font-medium tracking-widest text-muted-foreground uppercase">
						Workbench
					</span>
				</div>
				<div className="ml-2 hidden items-center rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 sm:flex">
					<span className="font-sans text-[10px] font-semibold tracking-wider text-primary uppercase">
						Beta
					</span>
				</div>
			</div>

			<nav className="flex items-center gap-2">
				<div className="mr-2 hidden items-center gap-3 rounded-full border border-border/40 bg-secondary/50 px-3 py-1.5 sm:flex">
					<div className="flex items-center gap-1.5">
						<div
							className={`h-1.5 w-1.5 rounded-full ${
								hasBootError
									? "bg-red-500"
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
				</div>

				<Button
					variant="ghost"
					size="sm"
					className="h-8 gap-1.5 font-sans text-xs text-muted-foreground hover:text-foreground"
				>
					<BookOpen className="h-3.5 w-3.5" />
					<span className="hidden sm:inline">Instruções</span>
				</Button>
				<Button
					variant="ghost"
					size="sm"
					className="h-8 gap-1.5 font-sans text-xs text-muted-foreground hover:text-foreground"
				>
					<Settings className="h-3.5 w-3.5" />
					<span className="hidden sm:inline">Configurações</span>
				</Button>
				<Button
					size="sm"
					className="ml-1 h-8 gap-1.5 rounded-lg bg-primary font-sans text-xs font-semibold text-primary-foreground hover:bg-primary/90"
				>
					Ir para Editor
					<ArrowUpRight className="h-3 w-3" />
				</Button>
			</nav>
		</header>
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
