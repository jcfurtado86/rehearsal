import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { AvatarPanel } from "@/components/chat/avatar-panel";
import { ChatPanel } from "@/components/chat/chat-panel";
import { TopBar } from "@/components/chat/top-bar";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { isDebugAIModeClient } from "@/config/debug";
import { useRealtimeAudio } from "@/hooks/useRealtimeAudio";
import { useAudioStore } from "@/stores/audio-store";
import { useAvatarStore } from "@/stores/avatar-store";
import { useChatStore } from "@/stores/chat-store";

export const Route = createFileRoute("/chat/$sessionId")({
	component: ChatRoute,
});

function ChatRoute() {
	const { sessionId } = Route.useParams();
	const MIN_LOADING_MS = 900;
	const [bootCycle, setBootCycle] = useState(0);
	const [minLoadingElapsed, setMinLoadingElapsed] = useState(false);

	// ── Initialize chat session (load from DB) ──
	const loadSession = useChatStore((s) => s.loadSession);
	const isSessionReady = useChatStore((s) => s.isSessionReady);
	const isSessionLoading = useChatStore((s) => s.isSessionLoading);
	const sessionLoadError = useChatStore((s) => s.sessionLoadError);
	const isAvatarReady = useAvatarStore((s) => s.isAvatarReady);
	const isAudioPlayerReady = useAudioStore((s) => s.isAudioPlayerReady);
	const resetReadiness = useAudioStore((s) => s.resetReadiness);

	useEffect(() => {
		loadSession(sessionId);
		return () => {
			// Reset store when leaving the route
			useChatStore.getState().reset();
			useAvatarStore.getState().reset();
		};
	}, [sessionId, loadSession]);

	// ── In debug mode, auto-start when avatar is ready; otherwise wait for session hydration ──
	const isDebug = isDebugAIModeClient();
	const audioEnabled = isDebug
		? isSessionReady && isAvatarReady && isAudioPlayerReady
		: isSessionReady && isAudioPlayerReady;
	const hasBootError = Boolean(sessionLoadError);
	const isBootReady = isSessionReady && isAvatarReady;
	const isBootLoading = !hasBootError && (isSessionLoading || !isBootReady);
	const shouldShowOverlay = hasBootError || isBootLoading || !minLoadingElapsed;
	const isInteractionLocked = shouldShowOverlay;
	const bootSteps = [
		{ label: "Mensagens", ready: isSessionReady },
		{ label: "Avatar 3D", ready: isAvatarReady },
	];
	const readyCount = bootSteps.filter((s) => s.ready).length;
	const progressPercent = Math.round((readyCount / bootSteps.length) * 100);

	useEffect(() => {
		setMinLoadingElapsed(false);
		const timer = window.setTimeout(() => {
			setMinLoadingElapsed(true);
		}, MIN_LOADING_MS);
		return () => {
			window.clearTimeout(timer);
		};
	}, [sessionId, bootCycle]);

	// Log state changes for debugging
	useEffect(() => {
		console.log("[ChatRoute] State changed:", {
			isDebug,
			isSessionReady,
			isSessionLoading,
			isAvatarReady,
			isAudioPlayerReady,
			audioEnabled,
			isBootLoading,
			hasBootError,
		});
	}, [
		isDebug,
		isSessionReady,
		isSessionLoading,
		isAvatarReady,
		isAudioPlayerReady,
		audioEnabled,
		isBootLoading,
		hasBootError,
	]);

	// ── Initialize WebRTC audio (writes to audio store, zero re-renders) ──
	useRealtimeAudio(sessionId, audioEnabled);

	useEffect(() => {
		useChatStore.getState().setInteractionLocked(isInteractionLocked);
		return () => {
			useChatStore.getState().setInteractionLocked(true);
		};
	}, [isInteractionLocked]);

	const retryBoot = () => {
		setBootCycle((v) => v + 1);
		resetReadiness();
		loadSession(sessionId);
	};

	return (
		<div className="relative h-dvh w-full overflow-hidden">
			<div className="relative flex h-full flex-col bg-background">
				<TopBar />
				<ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
					<ResizablePanel defaultSize={32} minSize={20} maxSize={45}>
						<ChatPanel />
					</ResizablePanel>
					<ResizableHandle withHandle />
					<ResizablePanel defaultSize={68} minSize={45}>
						<AvatarPanel />
					</ResizablePanel>
				</ResizablePanelGroup>
			</div>

			<AnimatePresence>
				{shouldShowOverlay && (
					<motion.div
						key="boot-overlay"
						initial={{ opacity: 1 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.35 }}
						className="absolute inset-0 z-50 bg-[radial-gradient(circle_at_20%_10%,hsl(var(--primary)/0.28),transparent_35%),radial-gradient(circle_at_80%_85%,hsl(var(--primary)/0.18),transparent_35%),linear-gradient(135deg,hsl(var(--background)),hsl(var(--secondary)/0.45))]"
					>
						<div className="mx-auto flex h-full w-full max-w-4xl flex-col items-center justify-center px-6">
							<motion.div
								initial={{ y: 20, opacity: 0, scale: 0.98 }}
								animate={{ y: 0, opacity: 1, scale: 1 }}
								transition={{ duration: 0.45, ease: "easeOut" }}
								className="w-full max-w-xl rounded-2xl border border-border/60 bg-card/70 p-6 backdrop-blur-xl"
							>
								<div className="mb-4 flex items-center justify-between">
									<h1 className="font-slab text-xl font-bold tracking-tight">
										Inicializando sessão
									</h1>
									<span className="text-xs font-sans text-muted-foreground">
										{progressPercent}%
									</span>
								</div>

								<div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-secondary/60">
									<motion.div
										className="h-full rounded-full bg-primary"
										initial={{ width: 0 }}
										animate={{
											width: `${progressPercent}%`,
										}}
										transition={{ duration: 0.35, ease: "easeOut" }}
									/>
								</div>

								<div className="space-y-2">
									{bootSteps.map((step) => (
										<div
											key={step.label}
											className="flex items-center justify-between rounded-lg border border-border/50 bg-background/50 px-3 py-2"
										>
											<span className="text-xs font-sans">{step.label}</span>
											<span
												className={`text-[11px] font-medium ${
													step.ready
														? "text-emerald-500"
														: "text-muted-foreground"
												}`}
											>
												{step.ready ? "Pronto" : "Carregando"}
											</span>
										</div>
									))}
								</div>

								{hasBootError ? (
									<div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3">
										<p className="text-xs text-red-300">{sessionLoadError}</p>
										<button
											type="button"
											onClick={retryBoot}
											className="mt-3 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
										>
											Tentar novamente
										</button>
									</div>
								) : (
									<p className="mt-5 text-xs text-muted-foreground">
										Aguarde enquanto carregamos mensagens e inicializamos o
										avatar.
									</p>
								)}
							</motion.div>
						</div>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}
