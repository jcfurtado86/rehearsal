import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AvatarPanel } from "@/components/chat/avatar-panel";
import { ChatPanel } from "@/components/chat/chat-panel";
import { TopBar } from "@/components/chat/top-bar";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useRealtimeAudio } from "@/hooks/useRealtimeAudio";
import { getOrCreateSession } from "@/server/chat.functions";
import { useAudioStore } from "@/stores/audio-store";
import { useAvatarStore } from "@/stores/avatar-store";
import { useChatStore } from "@/stores/chat-store";

export const Route = createFileRoute("/chat/$sessionId")({
	loader: async ({ params }) => {
		return getOrCreateSession({ data: { sessionId: params.sessionId } });
	},
	component: ChatRoute,
});

function ChatRoute() {
	const sessionData = Route.useLoaderData();

	const hydrateSession = useChatStore((s) => s.hydrateSession);
	const isSessionReady = useChatStore((s) => s.isSessionReady);
	const isAudioPlayerReady = useAudioStore((s) => s.isAudioPlayerReady);

	useEffect(() => {
		const state = useChatStore.getState();
		if (state.sessionId === sessionData.sessionId && state.isSessionReady)
			return;
		hydrateSession(sessionData.sessionId, sessionData.messages);
	}, [sessionData.sessionId, sessionData.messages, hydrateSession]);

	useEffect(() => {
		const sala = sessionData.bootstrap?.sala;
		const atividades = sessionData.bootstrap?.atividades ?? [];
		if (!sala) return;
		const subtitle =
			atividades.length > 0
				? `${atividades.length} atividade(s) configurada(s)`
				: "Sem atividades configuradas";
		useAvatarStore.getState().setScenario(sala.nome, subtitle);
	}, [sessionData.bootstrap]);

	useEffect(() => {
		return () => {
			// Reset store when leaving the route
			useChatStore.getState().reset();
			useAvatarStore.getState().reset();
		};
	}, []);

	// ── Audio starts as soon as route loader data exists and audio player is ready ──
	// This avoids SPA-navigation timing gaps before store hydration settles.
	const hasSessionFromLoader = Boolean(sessionData.sessionId);
	const audioEnabled = hasSessionFromLoader && isAudioPlayerReady;

	// Log state changes for debugging
	useEffect(() => {
		console.log("[ChatRoute] State changed:", {
			isSessionReady,
			isAudioPlayerReady,
			audioEnabled,
		});
	}, [isSessionReady, isAudioPlayerReady, audioEnabled]);

	// ── Initialize WebRTC audio (writes to audio store, zero re-renders) ──
	useRealtimeAudio(sessionData.sessionId, audioEnabled);

	useEffect(() => {
		useChatStore.getState().setInteractionLocked(!isSessionReady);
		return () => {
			useChatStore.getState().setInteractionLocked(true);
		};
	}, [isSessionReady]);

	return (
		<div className="relative h-dvh w-full overflow-hidden">
			<div className="relative flex h-full flex-col bg-background">
				<TopBar />
				<ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
					<ResizablePanel defaultSize={32} minSize={20} maxSize={45}>
						<ChatPanel
							initialSessionId={sessionData.sessionId}
							initialMessages={sessionData.messages}
							bootstrap={sessionData.bootstrap}
						/>
					</ResizablePanel>
					<ResizableHandle withHandle />
					<ResizablePanel defaultSize={68} minSize={45}>
						<AvatarPanel />
					</ResizablePanel>
				</ResizablePanelGroup>
			</div>
		</div>
	);
}
