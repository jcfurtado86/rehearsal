import {
	createFileRoute,
	Outlet,
	useNavigate,
	useRouterState,
} from "@tanstack/react-router";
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
import { resolveBackgroundUrl } from "@/lib/backend-api";
import {
	getOrCreateSession,
	startSalaParticipanteFn,
} from "@/server/chat.functions";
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
	const params = Route.useParams();
	const navigate = useNavigate();
	const isAtividadeView = useRouterState({
		select: (s) => s.location.pathname.endsWith("/atividade"),
	});

	const hydrateSession = useChatStore((s) => s.hydrateSession);
	const isAudioPlayerReady = useAudioStore((s) => s.isAudioPlayerReady);
	const isAudioLocked = useChatStore((s) => s.isAudioLocked);
	const isSessionReady = useChatStore((s) => s.isSessionReady);

	useEffect(() => {
		if (params.sessionId === sessionData.sessionId) return;
		navigate({
			to: "/chat/$sessionId",
			params: { sessionId: sessionData.sessionId },
			replace: true,
		});
	}, [navigate, params.sessionId, sessionData.sessionId]);

	useEffect(() => {
		const state = useChatStore.getState();
		if (state.sessionId === sessionData.sessionId && state.isSessionReady)
			return;
		hydrateSession(sessionData.sessionId, sessionData.messages);
	}, [sessionData.sessionId, sessionData.messages, hydrateSession]);

	useEffect(() => {
		const bootstrap = sessionData.bootstrap;
		const sala = bootstrap?.sala;
		const configuracao = bootstrap?.configuracao;
		const avatar = bootstrap?.avatar;
		if (!sala) return;

		const nomeModelo = avatar?.nomeModelo?.trim() || "avatar2highquality-oc";
		const modelBase = nomeModelo.replace(/\.glb$/i, "");
		const modelPath = `/models/${modelBase}.glb`;
		const bg =
			configuracao?.imagemFundo?.trim() && configuracao.imagemFundo.length > 0
				? resolveBackgroundUrl(configuracao.imagemFundo.trim())
				: "/bg2.png";
		useAvatarStore.getState().setAvatarVisual(modelPath, bg);

		const entrouEmMs =
			typeof bootstrap?.participante?.entrouEm === "string"
				? new Date(bootstrap.participante.entrouEm).getTime()
				: null;
		useChatStore.getState().setSalaSessionConstraints({
			pausada: Boolean(sala.pausada),
			duracaoMinutos: sala.duracaoMinutos,
			sessionStartedAtMs:
				entrouEmMs != null && Number.isFinite(entrouEmMs) ? entrouEmMs : null,
			concluidoEm: bootstrap?.participante?.concluidoEm ?? null,
		});
	}, [sessionData.bootstrap]);

	useEffect(() => {
		if (isAtividadeView || !isSessionReady || !isAudioPlayerReady) return;

		const sala = sessionData.bootstrap?.sala;
		if (!sala) return;

		const currentState = useChatStore.getState();
		if (
			currentState.sessionDeadlineMs != null ||
			currentState.effectiveDuracaoMinutos === 0
		) {
			return;
		}

		let cancelled = false;
		void startSalaParticipanteFn({ data: { sessionId: sessionData.sessionId } })
			.then((participante) => {
				if (cancelled) return;
				const entrouEmMs =
					typeof participante?.entrouEm === "string"
						? new Date(participante.entrouEm).getTime()
						: null;
				useChatStore.getState().setSalaSessionConstraints({
					pausada: Boolean(sala.pausada),
					duracaoMinutos: sala.duracaoMinutos,
					sessionStartedAtMs:
						entrouEmMs != null && Number.isFinite(entrouEmMs)
							? entrouEmMs
							: Date.now(),
					concluidoEm: participante?.concluidoEm ?? null,
				});
			})
			.catch((error) => {
				console.error(
					"[ChatRoute] Failed to start participante session:",
					error,
				);
			});

		return () => {
			cancelled = true;
		};
	}, [
		isAtividadeView,
		isAudioPlayerReady,
		isSessionReady,
		sessionData.bootstrap?.sala,
		sessionData.sessionId,
	]);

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
	const audioEnabled =
		hasSessionFromLoader &&
		isAudioPlayerReady &&
		!isAtividadeView &&
		!isAudioLocked;

	// ── Initialize WebRTC audio (writes to audio store, zero re-renders) ──
	useRealtimeAudio(sessionData.sessionId, audioEnabled);

	if (isAtividadeView) {
		return <Outlet />;
	}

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
