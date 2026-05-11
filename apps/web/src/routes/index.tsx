import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { loadParticipatedSalas, type SalaEntry } from "@/server/sala.functions";

export const Route = createFileRoute("/")({
	loader: async () => {
		return loadParticipatedSalas({ data: {} });
	},
	component: HomeComponent,
});

function HomeComponent() {
	const loaderData = Route.useLoaderData();
	const navigate = useNavigate();
	const sessionInputId = useId();
	const { data: authSession, isPending } = authClient.useSession();
	const sessionInputRef = useRef<HTMLInputElement | null>(null);

	const [sessionId, setSessionId] = useState("");
	const [salasEntries, setSalasEntries] = useState<SalaEntry[]>(
		loaderData.salas,
	);
	const [isLoadingSalas, setIsLoadingSalas] = useState(false);
	const [salasError, setSalasError] = useState<string | null>(loaderData.error);
	const [isLoggingOut, setIsLoggingOut] = useState(false);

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
				const result = await loadParticipatedSalas({ data: {} });
				if (!active) return;
				setSalasEntries(result.salas);
				setSalasError(result.error);
			} catch {
				if (!active) return;
				setSalasError(
					"Não foi possível carregar as salas. Tente novamente mais tarde.",
				);
			} finally {
				if (active) setIsLoadingSalas(false);
			}
		})();

		return () => {
			active = false;
		};
	}, []);

	const handleLogout = async () => {
		setIsLoggingOut(true);
		try {
			await authClient.signOut();
			navigate({ to: "/login" });
		} catch {
			setIsLoggingOut(false);
		}
	};

	const handleStart = (e: React.FormEvent) => {
		e.preventDefault();
		if (!authSession?.user) {
			navigate({ to: "/login" });
			return;
		}
		const code = sessionId.trim();
		if (code) {
			navigate({
				to: "/chat/$sessionId",
				params: { sessionId: code },
			});
		}
	};

	const selectedCode = sessionId.trim().toUpperCase();

	return (
		<div className="flex items-center justify-center min-h-screen bg-background px-4 py-8">
			<div className="w-full max-w-2xl p-6 space-y-5 bg-card rounded-2xl shadow-lg border border-border/40">
				{/* Header */}
				<div className="flex items-start justify-between gap-4">
					<div className="flex-1">
						<h1 className="text-3xl font-bold tracking-tight text-foreground">
							Talkora
						</h1>
						<p className="text-sm text-muted-foreground mt-1">
							Treinamento de elicitação de requisitos
						</p>
					</div>
					<div className="text-right min-w-[8rem]">
						<div className="text-xs text-muted-foreground truncate max-w-[12rem]">
							{authSession?.user?.email}
						</div>
						<button
							type="button"
							disabled={isLoggingOut}
							onClick={handleLogout}
							className="mt-1 text-xs font-medium text-destructive hover:text-destructive/80 disabled:opacity-50 transition-colors"
						>
							{isLoggingOut ? "Saindo..." : "Sair"}
						</button>
					</div>
				</div>

				{/* Form */}
				<form onSubmit={handleStart} className="space-y-3">
					<div>
						<label
							htmlFor={sessionInputId}
							className="block text-sm font-medium mb-1.5"
						>
							Código da Sala
						</label>
						<input
							id={sessionInputId}
							ref={sessionInputRef}
							value={sessionId}
							onChange={(e) => setSessionId(e.target.value.toUpperCase())}
							placeholder="Ex: TALK01"
							className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm tracking-wide placeholder:tracking-normal"
							autoComplete="off"
							required
						/>
					</div>

					<button
						type="submit"
						disabled={!selectedCode}
						className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary/90 disabled:bg-primary/60 text-primary-foreground font-medium text-sm transition-colors"
					>
						Iniciar Sessão
					</button>
				</form>

				{/* Divider */}
				<div className="relative">
					<div className="absolute inset-0 flex items-center">
						<span className="w-full border-t border-border" />
					</div>
					<div className="relative flex justify-center text-xs uppercase">
						<span className="bg-card px-2 text-muted-foreground">
							Suas Salas
						</span>
					</div>
				</div>

				{/* Salas list */}
				<div>
					{isLoadingSalas ? (
						<p className="text-sm text-muted-foreground text-center py-4">
							Carregando salas...
						</p>
					) : salasError ? (
						<div className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3">
							<p className="text-sm text-destructive">{salasError}</p>
						</div>
					) : salasEntries.length === 0 ? (
						<p className="text-sm text-muted-foreground text-center py-4">
							Nenhuma sala encontrada.
						</p>
					) : (
						<div className="grid gap-2 sm:grid-cols-2">
							{salasEntries.map(({ sala, concluidoEm }) => {
								const code = sala.codigoConvite ?? sala.id;
								const isSelected = selectedCode === code.toUpperCase();
								const isFinished = Boolean(concluidoEm);
								return (
									<button
										key={sala.id}
										type="button"
										onClick={() => {
											setSessionId(code);
											sessionInputRef.current?.focus();
										}}
										className={`group rounded-lg border px-4 py-3 text-left transition-all ${
											isSelected
												? "border-primary bg-primary/5 ring-1 ring-primary/20"
												: isFinished
													? "border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/10 hover:border-amber-500/40"
													: "border-border bg-background hover:border-primary/30 hover:bg-accent/50"
										}`}
									>
										<div className="flex items-center justify-between gap-2">
											<span className="font-semibold text-sm truncate">
												{sala.nome}
											</span>
											{isSelected ? (
												<span className="shrink-0 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
													Selecionado
												</span>
											) : isFinished ? (
												<span className="shrink-0 inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
													Finalizada
												</span>
											) : null}
										</div>
										<div className="text-xs text-muted-foreground mt-0.5 truncate">
											{code}
										</div>
									</button>
								);
							})}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
