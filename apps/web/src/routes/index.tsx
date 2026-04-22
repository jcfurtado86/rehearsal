import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { authClient } from "@/lib/better-auth-client";
import { listSalas, type Sala } from "@/lib/backend-api";

export const Route = createFileRoute("/")({
	loader: async () => {
		try {
			const data = await listSalas();
			return {
				activeSalas: data.filter((s) => s.ativo),
				error: null as string | null,
			};
		} catch (error) {
			return {
				activeSalas: [] as Sala[],
				error:
					error instanceof Error ? error.message : "Falha ao carregar salas",
			};
		}
	},
	component: HomeComponent,
});

function HomeComponent() {
	const loaderData = Route.useLoaderData();
	const navigate = useNavigate();
	const sessionInputId = useId();
	const { data: authSession, isPending } = authClient.useSession();
	const sessionInputRef = useRef<HTMLTextAreaElement | null>(null);

	const [sessionId, setSessionId] = useState("");
	const [salas, setSalas] = useState<Sala[]>(loaderData.activeSalas);
	const [isLoadingSalas, setIsLoadingSalas] = useState(false);
	const [salasError, setSalasError] = useState<string | null>(loaderData.error);

	useEffect(() => {
		if (!isPending && !authSession?.user) {
			navigate({ to: "/login" });
		}
	}, [authSession?.user, isPending, navigate]);

	useEffect(() => {
		let active = true;
		void (async () => {
			try {
				setIsLoadingSalas(true);
				const data = await listSalas();
				if (!active) return;
				setSalas(data.filter((s) => s.ativo));
				setSalasError(null);
			} catch (error) {
				if (!active) return;
				setSalasError(
					error instanceof Error ? error.message : "Falha ao carregar salas",
				);
			} finally {
				if (active) setIsLoadingSalas(false);
			}
		})();

		return () => {
			active = false;
		};
	}, []);

	const handleStart = (e: React.FormEvent) => {
		e.preventDefault();
		if (!authSession?.user) {
			navigate({ to: "/login" });
			return;
		}
		if (sessionId.trim()) {
			navigate({
				to: "/chat/$sessionId",
				params: { sessionId: sessionId.trim() },
			});
		}
	};

	return (
		<div className="flex items-center justify-center min-h-screen bg-background">
			<div className="w-full max-w-3xl p-8 space-y-6 bg-card rounded-2xl shadow-lg">
				<div className="flex items-center justify-between gap-3">
					<div className="text-center space-y-2 flex-1">
						<img
							src="/logo/talkora.png"
							alt="Talkora"
							className="h-16 w-auto mx-auto mb-4"
						/>
					</div>
					<div className="text-right text-xs text-muted-foreground">
						<div>{authSession?.user?.email}</div>
						<button
							type="button"
							className="underline"
							onClick={() => authClient.signOut()}
						>
							Sair
						</button>
					</div>
				</div>

				<form onSubmit={handleStart} className="space-y-4">
					<div className="text-sm font-medium">Entrar na sala</div>
					<div>
						<label
							htmlFor={sessionInputId}
							className="block text-sm font-medium mb-2"
						>
							ID da Sessão (salaId)
						</label>
						<textarea
							id={sessionInputId}
							ref={sessionInputRef}
							value={sessionId}
							onChange={(e) => setSessionId(e.target.value)}
							placeholder="Digite ou cole o ID da sala"
							rows={3}
							className="w-full px-4 py-3 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring resize-y"
							required
						/>
					</div>

					<button
						type="submit"
						className="w-full py-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium transition-colors"
					>
						Iniciar Sessão
					</button>
				</form>

				<div className="space-y-3">
					<div className="text-sm font-medium">Salas ativas</div>
					{isLoadingSalas ? (
						<p className="text-sm text-muted-foreground">Carregando salas...</p>
					) : salasError ? (
						<p className="text-sm text-red-500">{salasError}</p>
					) : salas.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							Nenhuma sala ativa encontrada.
						</p>
					) : (
						<div className="grid gap-2 sm:grid-cols-2">
							{salas.map((sala) => (
								<button
									key={sala.id}
									type="button"
									onClick={() => {
										setSessionId(sala.id);
										sessionInputRef.current?.focus();
									}}
									className={`rounded-lg border bg-background px-3 py-2 text-left hover:border-primary/40 ${
										sessionId.trim() === sala.id
											? "border-primary ring-1 ring-primary/30"
											: "border-border"
									}`}
								>
									<div className="font-medium text-sm">{sala.nome}</div>
									<div className="text-xs text-muted-foreground">
										{sala.id}
									</div>
								</button>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
