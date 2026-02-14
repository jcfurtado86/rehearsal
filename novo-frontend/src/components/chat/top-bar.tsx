import { motion } from "framer-motion";
import {
	ArrowUpRight,
	BookOpen,
	Settings,
	Volume2,
	VolumeX,
	Zap,
} from "lucide-react";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";

/** Gimmick: floating particle that orbits the logo */
function FloatingParticle({
	delay,
	size,
	duration,
}: {
	delay: number;
	size: number;
	duration: number;
}) {
	return (
		<motion.div
			className="absolute rounded-full bg-primary/30"
			style={{ width: size, height: size }}
			animate={{
				x: [0, 12, -8, 6, 0],
				y: [-4, 8, 4, -10, -4],
				opacity: [0.2, 0.6, 0.3, 0.5, 0.2],
			}}
			transition={{
				duration,
				repeat: Number.POSITIVE_INFINITY,
				delay,
				ease: "easeInOut",
			}}
		/>
	);
}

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
		<motion.header
			initial={{ y: -20, opacity: 0 }}
			animate={{ y: 0, opacity: 1 }}
			transition={{ duration: 0.4, ease: "easeOut" }}
			className="flex items-center justify-between px-5 h-14 border-b border-border bg-card"
		>
			<div className="flex items-center gap-3">
				<motion.div
					whileHover={{ rotate: 15, scale: 1.1 }}
					transition={{ type: "spring", stiffness: 400, damping: 15 }}
					className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20"
				>
					<Zap className="w-4 h-4 text-primary" />
					{/* Gimmick floating particles */}
					<FloatingParticle delay={0} size={3} duration={4} />
					<FloatingParticle delay={1.3} size={2} duration={5} />
					<FloatingParticle delay={2.6} size={2.5} duration={3.5} />
				</motion.div>
				<div className="flex items-center gap-1.5">
					<motion.h1
						className="font-slab text-base font-bold tracking-tight text-foreground"
						initial={{ opacity: 0, x: -10 }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ delay: 0.2 }}
					>
						LEIA
					</motion.h1>
					<motion.span
						className="text-muted-foreground font-sans text-[11px] tracking-widest uppercase font-medium"
						initial={{ opacity: 0, x: -6 }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ delay: 0.35 }}
					>
						Workbench
					</motion.span>
				</div>
				<motion.div
					className="hidden sm:flex items-center ml-2 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20"
					initial={{ scale: 0 }}
					animate={{ scale: 1 }}
					transition={{
						delay: 0.5,
						type: "spring",
						stiffness: 500,
						damping: 20,
					}}
				>
					<span className="text-[10px] font-sans font-semibold text-primary tracking-wider uppercase">
						Beta
					</span>
				</motion.div>
			</div>

			<nav className="flex items-center gap-2">
				{/* Connection status + Volume meter */}
				<div className="hidden sm:flex items-center gap-3 mr-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/40">
					<div className="flex items-center gap-1.5">
						<div
							className={`w-1.5 h-1.5 rounded-full ${
								hasBootError
									? "bg-red-500"
									: isConnected && !isInteractionLocked
										? "bg-emerald-500 animate-pulse"
										: "bg-muted-foreground/40"
							}`}
						/>
						<span className="text-[10px] font-sans text-muted-foreground">
							{statusLabel}
						</span>
					</div>
					<div className="w-px h-3 bg-border/60" />
					<OutputVolumeControl
						outputVolume={outputVolume}
						onVolumeChange={setOutputVolume}
					/>
				</div>

				<Button
					variant="ghost"
					size="sm"
					className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
				>
					<BookOpen className="w-3.5 h-3.5" />
					<span className="hidden sm:inline">Instrucoes</span>
				</Button>
				<Button
					variant="ghost"
					size="sm"
					className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-sans h-8"
				>
					<Settings className="w-3.5 h-3.5" />
					<span className="hidden sm:inline">Configuracoes</span>
				</Button>
				<motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
					<Button
						size="sm"
						className="ml-1 bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 text-xs font-sans font-semibold h-8 rounded-lg"
					>
						Ir para Editor
						<ArrowUpRight className="w-3 h-3" />
					</Button>
				</motion.div>
			</nav>
		</motion.header>
	);
});

/**
 * Output volume control for LEIA playback
 */
const OutputVolumeControl = memo(function OutputVolumeControl({
	outputVolume,
	onVolumeChange,
}: {
	outputVolume: number;
	onVolumeChange: (v: number) => void;
}) {
	const percentValue = Math.max(0, Math.min(100, outputVolume * 100));
	const isMuted = percentValue <= 0.5;

	return (
		<div className="flex items-center gap-2">
			{isMuted ? (
				<VolumeX className="w-3 h-3 text-muted-foreground/70" />
			) : (
				<Volume2 className="w-3 h-3 text-muted-foreground/70" />
			)}
			<Slider
				aria-label="Volume de saída"
				min={0}
				max={100}
				step={1}
				value={[percentValue]}
				onValueChange={(next: number[]) => {
					const raw = next[0] ?? 0;
					const clamped = Math.max(0, Math.min(100, raw));
					onVolumeChange(clamped / 100);
				}}
				className="w-20"
			/>
		</div>
	);
});
