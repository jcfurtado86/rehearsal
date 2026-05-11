import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff } from "lucide-react";
import { memo } from "react";
import { AvatarScene } from "@/components/avatar/AvatarScene";
import { LiveWaveform } from "@/components/ui/live-waveform";
import { useAudioStore } from "@/stores/audio-store";
import { useChatStore } from "@/stores/chat-store";

export const AvatarPanel = memo(function AvatarPanel() {
	const isMuted = useAudioStore((s) => s.isMuted);
	const isConnected = useAudioStore((s) => s.isConnected);
	const isUserSpeaking = useAudioStore((s) => s.isUserSpeaking);
	const toggleMute = useAudioStore((s) => s.toggleMute);
	const userMediaStream = useAudioStore((s) => s.userMediaStream);
	const hasUserInteracted = useAudioStore((s) => s.hasUserInteracted);
	const audioInitError = useAudioStore((s) => s.audioInitError);
	const isAudioLocked = useChatStore((s) => s.isAudioLocked);
	const isSessionFinished = useChatStore((s) => s.isSessionFinished);

	const isMicPipelineActive = !isMuted && isConnected && !isAudioLocked;
	const isVadActive =
		isMicPipelineActive && isUserSpeaking;

	const showMicHint = !hasUserInteracted && !isMuted && !isSessionFinished;
	const showVoiceControls = !isSessionFinished;

	return (
		<div className="relative flex h-full flex-col bg-secondary/30">
			<div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-secondary/20 via-background to-secondary/40">
				<AvatarScene />
			</div>

			<div className="pointer-events-none absolute right-0 bottom-0 left-0 flex flex-col items-center gap-2 pb-6">
				{isSessionFinished && (
					<div className="pointer-events-auto rounded-full bg-amber-500/90 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
						Sessão finalizada
					</div>
				)}
				{(audioInitError || showMicHint) && (
					<div
						className={`pointer-events-auto rounded-full px-3 py-1 text-xs text-white backdrop-blur-sm transition-opacity ${
							audioInitError
								? "bg-red-500/80"
								: "bg-black/60"
						}`}
					>
						{audioInitError ?? "Toque na tela para ativar o microfone"}
					</div>
				)}
				{showVoiceControls ? (
					<div className="pointer-events-auto relative flex items-center gap-3 rounded-[28px] border border-stone-200/60 bg-stone-50/75 px-2 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,250,240,0.45)] backdrop-blur-2xl dark:border-white/10 dark:bg-black/20">
						<div className="relative w-32 sm:w-40">
							<LiveWaveform
								active={isMicPipelineActive}
								vadActive={isVadActive}
								processing={false}
								stream={userMediaStream}
								height={44}
								barWidth={2}
								barGap={2}
								barRadius={1}
								sensitivity={2}
								mode="static"
								fadeEdges={true}
								fadeWidth={16}
								className="text-primary/80"
							/>
						</div>

						<div className="h-8 w-px bg-white/10 dark:bg-white/5" />

						<button
							type="button"
							onClick={() => {
								if (!isAudioLocked) toggleMute();
							}}
							disabled={isAudioLocked}
							aria-label={isMuted ? "Ativar microfone" : "Desativar microfone"}
							aria-pressed={!isMuted}
							className="relative z-10"
						>
							<div
								className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
									isMuted
										? "bg-red-500/90 text-white"
										: "bg-primary text-primary-foreground"
								}`}
							>
								<AnimatePresence mode="wait">
									<motion.div
										key={isMuted ? "muted" : "unmuted"}
										initial={{ scale: 0, opacity: 0 }}
										animate={{ scale: 1, opacity: 1 }}
										exit={{ scale: 0, opacity: 0 }}
										transition={{ duration: 0.15 }}
									>
										{isMuted ? (
											<MicOff className="h-6 w-6" />
										) : (
											<Mic className="h-6 w-6" />
										)}
									</motion.div>
								</AnimatePresence>
							</div>
						</button>
					</div>
				) : null}
			</div>
		</div>
	);
});
