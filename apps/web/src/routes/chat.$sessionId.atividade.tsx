import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle, Home } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { RespostaAtividade, Submissao } from "@talkora/shared";
import {
	concluirSalaParticipanteFn,
	listSalaSubmissoesFn,
	submitSalaAtividadeFn,
} from "@/server/chat.functions";
import { getOrCreateSession } from "@/server/chat.functions";
import { useChatStore } from "@/stores/chat-store";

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
	const params = Route.useParams();
	const navigate = useNavigate();
	const atividades = data.bootstrap?.atividades ?? [];
	const salaNome = data.bootstrap?.sala?.nome ?? "Sala";
	const participante = data.bootstrap?.participante ?? null;

	const [answers, setAnswers] = useState<Record<string, string>>({});
	const [submissoes, setSubmissoes] = useState<Record<string, Submissao>>({});
	const [savingId, setSavingId] = useState<string | null>(null);
	const [status, setStatus] = useState<Record<string, string>>({});
	const [isClosed, setIsClosed] = useState(false);
	const hasRequestedConclusionRef = useRef(Boolean(participante?.concluidoEm));

	useEffect(() => {
		if (params.sessionId === data.sessionId) return;
		navigate({
			to: "/chat/$sessionId/atividade",
			params: { sessionId: data.sessionId },
			replace: true,
		});
	}, [data.sessionId, navigate, params.sessionId]);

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

	const submissoesCount = useMemo(
		() => Object.keys(submissoes).length,
		[submissoes],
	);

	const allAnswered =
		atividades.length > 0 && submissoesCount >= atividades.length;

	const setAllAtividadesAnswered = useChatStore(
		(s) => s.setAllAtividadesAnswered,
	);

	useEffect(() => {
		if (!allAnswered) return;
		setIsClosed(true);
		setAllAtividadesAnswered();
		if (hasRequestedConclusionRef.current) return;
		hasRequestedConclusionRef.current = true;
		void concluirSalaParticipanteFn({
			data: { sessionId: data.sessionId },
		}).catch(() => {
			hasRequestedConclusionRef.current = false;
		});
	}, [allAnswered, data.sessionId, setAllAtividadesAnswered]);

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
							<CardHeader className="-mb-4">
								<CardTitle className="font-slab text-base p-0 m-0">
									{a.titulo}
								</CardTitle>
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

				{allAnswered ? (
					<Card className="border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20">
						<CardContent className="flex flex-col items-center gap-3 py-8">
							<CheckCircle className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
							<div className="text-center space-y-1">
								<h3 className="font-slab text-lg font-bold text-emerald-800 dark:text-emerald-200">
									Todas as atividades respondidas!
								</h3>
								<p className="font-sans text-sm text-emerald-700 dark:text-emerald-300">
									A sessão foi concluída. Você pode voltar ao chat para
									conversar com o avatar ou retornar à página inicial.
								</p>
							</div>
							<div className="flex gap-3">
								<Button asChild variant="outline" size="sm">
									<Link
										to="/chat/$sessionId"
										params={{ sessionId: data.sessionId }}
									>
										<ArrowLeft className="h-4 w-4 mr-1" />
										Voltar ao chat
									</Link>
								</Button>
								<Button asChild size="sm">
									<Link to="/">
										<Home className="h-4 w-4 mr-1" />
										Ir para Salas Disponíveis
									</Link>
								</Button>
							</div>
						</CardContent>
					</Card>
				) : null}

				{isClosed ? (
					<p className="font-sans text-xs text-muted-foreground">
						Todas as atividades desta sala já foram respondidas.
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
