import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { RespostaAtividade, Submissao } from "@talkora/shared";
import {
	listSalaSubmissoesFn,
	submitSalaAtividadeFn,
} from "@/server/chat.functions";
import { getOrCreateSession } from "@/server/chat.functions";

export const Route = createFileRoute("/chat/$sessionId/atividade")({
	loader: async ({ params }) => {
		return getOrCreateSession({ data: { sessionId: params.sessionId } });
	},
	component: AtividadeRoute,
});

function asRecord(value: unknown): Record<string, unknown> {
	if (value && typeof value === "object" && !Array.isArray(value)) {
		return value as Record<string, unknown>;
	}
	return {};
}

function AtividadeRoute() {
	const data = Route.useLoaderData();
	const atividades = data.bootstrap?.atividades ?? [];
	const salaNome = data.bootstrap?.sala?.nome ?? "Sala";
	const participante = data.bootstrap?.participante ?? null;
	const deadlineMs = participante?.deadlineEm
		? new Date(participante.deadlineEm).getTime()
		: null;
	const initiallyClosed =
		Boolean(participante?.concluidoEm) ||
		(deadlineMs != null && Date.now() >= deadlineMs);

	const [answers, setAnswers] = useState<Record<string, string>>({});
	const [submissoes, setSubmissoes] = useState<Record<string, Submissao>>({});
	const [savingId, setSavingId] = useState<string | null>(null);
	const [status, setStatus] = useState<Record<string, string>>({});
	const [isClosed, setIsClosed] = useState(initiallyClosed);

	useEffect(() => {
		let cancelled = false;
		void listSalaSubmissoesFn({ data: { sessionId: data.sessionId } }).then(
			(items) => {
				if (cancelled) return;
				const nextAnswers: Record<string, string> = {};
				const nextSubmissoes: Record<string, Submissao> = {};
				for (const submissao of items) {
					nextSubmissoes[submissao.atividadeId] = submissao;
					if (submissao.resposta.tipo === "texto") {
						nextAnswers[submissao.atividadeId] = submissao.resposta.valor;
					} else {
						nextAnswers[submissao.atividadeId] = submissao.resposta.opcaoId;
					}
				}
				setSubmissoes(nextSubmissoes);
				setAnswers(nextAnswers);
			},
		);
		return () => {
			cancelled = true;
		};
	}, [data.sessionId]);

	useEffect(() => {
		if (deadlineMs == null || isClosed) return;
		const timeoutMs = Math.max(0, deadlineMs - Date.now());
		const id = window.setTimeout(() => setIsClosed(true), timeoutMs);
		return () => window.clearTimeout(id);
	}, [deadlineMs, isClosed]);

	const submissoesCount = useMemo(
		() => Object.keys(submissoes).length,
		[submissoes],
	);

	const handleSave = async (
		atividadeId: string,
		resposta: RespostaAtividade,
	) => {
		if (isClosed) return;
		setSavingId(atividadeId);
		setStatus((prev) => ({ ...prev, [atividadeId]: "" }));
		const saved = await submitSalaAtividadeFn({
			data: {
				sessionId: data.sessionId,
				atividadeId,
				resposta,
			},
		});
		setSavingId(null);
		if (!saved) {
			setStatus((prev) => ({
				...prev,
				[atividadeId]: "Não foi possível salvar a resposta.",
			}));
			return;
		}
		setSubmissoes((prev) => ({ ...prev, [atividadeId]: saved }));
		setStatus((prev) => ({ ...prev, [atividadeId]: "Resposta salva." }));
	};

	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<header className="flex h-14 items-center gap-4 border-b border-border bg-card px-5">
				<Button variant="ghost" size="sm" className="gap-2" asChild>
					<Link to="/chat/$sessionId" params={{ sessionId: data.sessionId }}>
						<ArrowLeft className="h-4 w-4" />
						Voltar ao chat
					</Link>
				</Button>
				<div className="flex flex-col">
					<span className="font-slab text-sm font-semibold text-foreground">
						Atividades
					</span>
					<span className="font-sans text-[10px] text-muted-foreground">
						{salaNome} · {submissoesCount} salva(s)
					</span>
				</div>
			</header>

			<main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6">
				{atividades.length === 0 ? (
					<p className="font-sans text-sm text-muted-foreground">
						Nenhuma atividade configurada para esta sala.
					</p>
				) : null}

				{atividades.map((a) => {
					const cfg = asRecord(a.configAtividade);
					const pergunta =
						typeof cfg.pergunta === "string" ? cfg.pergunta : null;

					return (
						<Card key={a.id}>
							<CardHeader>
								<CardTitle className="font-slab text-base">
									{a.titulo}
								</CardTitle>
								<CardDescription className="font-sans text-xs">
									Tipo: {a.tipo}
									{a.ordem != null ? ` · Ordem ${a.ordem}` : ""}
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-3">
								{a.tipo === "texto_com_pergunta" && pergunta ? (
									<>
										<p className="font-sans text-sm leading-relaxed text-foreground">
											{pergunta}
										</p>
										<Textarea
											placeholder="Sua resposta..."
											rows={4}
											value={answers[a.id] ?? ""}
											onChange={(e) => {
												setAnswers((prev) => ({
													...prev,
													[a.id]: e.target.value,
												}));
											}}
											disabled={isClosed}
											className="font-sans text-sm"
										/>
										<div className="flex items-center gap-3">
											<Button
												type="button"
												size="sm"
												disabled={isClosed || savingId === a.id}
												onClick={() =>
													handleSave(a.id, {
														tipo: "texto",
														valor: answers[a.id] ?? "",
													})
												}
											>
												{savingId === a.id ? "Salvando..." : "Salvar resposta"}
											</Button>
											<ActivityStatus
												message={status[a.id]}
												submissao={submissoes[a.id]}
											/>
										</div>
									</>
								) : a.tipo === "multipla_escolha" && pergunta ? (
									<>
										<p className="font-sans text-sm leading-relaxed text-foreground">
											{pergunta}
										</p>
										<div className="space-y-2">
											{Array.isArray(cfg.opcoes)
												? cfg.opcoes.map((raw) => {
														const opcao = asRecord(raw);
														const id =
															typeof opcao.id === "string" ? opcao.id : "";
														const rotulo =
															typeof opcao.rotulo === "string"
																? opcao.rotulo
																: id;
														if (!id) return null;
														return (
															<label
																key={id}
																className="flex items-center gap-2 rounded-md border border-border px-3 py-2 font-sans text-sm"
															>
																<input
																	type="radio"
																	name={`atividade-${a.id}`}
																	value={id}
																	checked={answers[a.id] === id}
																	disabled={isClosed}
																	onChange={() =>
																		setAnswers((prev) => ({
																			...prev,
																			[a.id]: id,
																		}))
																	}
																/>
																<span>{rotulo}</span>
															</label>
														);
													})
												: null}
										</div>
										<div className="flex items-center gap-3">
											<Button
												type="button"
												size="sm"
												disabled={
													isClosed || savingId === a.id || !answers[a.id]
												}
												onClick={() =>
													handleSave(a.id, {
														tipo: "opcao_unica",
														opcaoId: answers[a.id] ?? "",
													})
												}
											>
												{savingId === a.id ? "Salvando..." : "Salvar resposta"}
											</Button>
											<ActivityStatus
												message={status[a.id]}
												submissao={submissoes[a.id]}
											/>
										</div>
									</>
								) : (
									<p className="font-sans text-xs text-muted-foreground">
										Conteúdo desta atividade não tem formulário específico no
										Workbench.
									</p>
								)}
							</CardContent>
						</Card>
					);
				})}

				{isClosed ? (
					<p className="font-sans text-xs text-muted-foreground">
						O tempo da sala acabou. As atividades estão bloqueadas.
					</p>
				) : null}
			</main>
		</div>
	);
}

function ActivityStatus({
	message,
	submissao,
}: {
	message?: string;
	submissao?: Submissao;
}) {
	const feedback = submissao?.feedback;
	return (
		<div className="font-sans text-xs">
			{message ? (
				<span
					className={
						message.includes("salva")
							? "text-emerald-600 dark:text-emerald-400"
							: "text-destructive"
					}
				>
					{message}
				</span>
			) : submissao ? (
				<span className="text-muted-foreground">Resposta salva.</span>
			) : null}
			{feedback?.mensagem ? (
				<span className="ml-2 text-muted-foreground">{feedback.mensagem}</span>
			) : null}
		</div>
	);
}
