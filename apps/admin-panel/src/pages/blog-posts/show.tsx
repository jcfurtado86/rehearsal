import { useShow } from "@refinedev/core";
import { useEffect, useMemo, useState } from "react";

import { ShowView } from "@/components/refine-ui/views/show-view";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ASSETS_URL, REST_API_URL } from "@/providers/constants";
import { normalizeBackgroundPath } from "@talkora/shared";
import axios from "axios";
import { getTipoAtividadeLabel } from "../categories/tipo-labels";

interface SalaReview {
  sala: {
    id: string;
    nome: string;
    donoId: string;
    codigoConvite: string | null;
    duracaoMinutos: number | null;
    pausada: boolean;
    ativo: boolean;
  };
  config: {
    avatarId?: string;
    promptSistema?: string;
    imagemFundo?: string | null;
    microfonePermitido?: boolean;
    pontuacaoHabilitada?: boolean;
  } | null;
  atividades: Atividade[];
  participantes: ParticipanteReview[];
  mensagens: Mensagem[];
}

interface ParticipanteReview {
  id: string;
  usuarioId: string;
  usuarioNome: string | null;
  usuarioEmail: string | null;
  pontuacaoFinal: number | null;
  entrouEm: string;
  concluidoEm: string | null;
  submissoes: Submissao[];
  mensagens: Mensagem[];
}

interface Atividade {
  id: string;
  salaAtividadeId: string;
  titulo: string;
  tipo: string;
  ordem: number;
  ativo: boolean;
  configAtividade?: Record<string, unknown>;
}

interface Submissao {
  id: string;
  atividadeId: string;
  salaAtividadeId: string;
  participanteId: string;
  resposta: Record<string, unknown>;
  pontuacao: number | null;
  feedback?: { correta?: boolean; mensagem?: string } | null;
  submetidoEm?: string | null;
}

interface Mensagem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  userId?: string | null;
  avatarId?: string | null;
  usuarioNome?: string | null;
  usuarioEmail?: string | null;
  createdAt?: string;
}

export const SalaShow = () => {
  const { result: record } = useShow({});
  const salaId = record?.id as string | undefined;

  const [review, setReview] = useState<SalaReview | null>(null);
  const [selectedParticipanteId, setSelectedParticipanteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!salaId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    void axios
      .get<SalaReview>(`${REST_API_URL}/salas/${salaId}/review`)
      .then((response) => {
        if (cancelled) return;
        setReview(response.data);
        setSelectedParticipanteId((current) => {
          if (current && response.data.participantes.some((p) => p.id === current)) {
            return current;
          }
          return response.data.participantes[0]?.id ?? null;
        });
      })
      .catch(() => {
        if (!cancelled) setError("Nao foi possivel carregar os dados de revisao.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [salaId]);

  const sala = review?.sala ?? record;
  const config = review?.config ?? null;
  const atividades = review?.atividades ?? [];
  const participantes = review?.participantes ?? [];
  const mensagens = review?.mensagens ?? [];
  const pontuacaoHabilitada = Boolean(config?.pontuacaoHabilitada);

  const selectedParticipante = useMemo(
    () =>
      participantes.find((p) => p.id === selectedParticipanteId) ??
      participantes[0] ??
      null,
    [participantes, selectedParticipanteId],
  );

  const totalSubmissoes = useMemo(
    () => participantes.reduce((sum, p) => sum + p.submissoes.length, 0),
    [participantes],
  );

  const backgroundUrl =
    typeof config?.imagemFundo === "string" && config.imagemFundo
      ? `${ASSETS_URL}${normalizeBackgroundPath(config.imagemFundo)}`
      : null;

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{String(sala?.nome ?? "Sala")}</CardTitle>
              <CardDescription>
                Codigo: {String(sala?.codigoConvite ?? "-")} · ID:{" "}
                {String(sala?.id ?? "-")}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Badge variant={sala?.ativo ? "default" : "secondary"}>
                {sala?.ativo ? "Ativa" : "Inativa"}
              </Badge>
              <Badge variant={sala?.pausada ? "destructive" : "outline"}>
                {sala?.pausada ? "Pausada" : "Aberta"}
              </Badge>
              <Badge variant={pontuacaoHabilitada ? "default" : "outline"}>
                {pontuacaoHabilitada ? "Pontuacao ativa" : "Sem pontuacao"}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <Metric label="Participantes" value={String(participantes.length)} />
          <Metric label="Mensagens" value={String(mensagens.length)} />
          <Metric label="Respostas" value={String(totalSubmissoes)} />
          <Metric
            label="Duracao"
            value={
              sala?.duracaoMinutos == null
                ? "Sem limite"
                : `${String(sala.duracaoMinutos)} min`
            }
          />
        </CardContent>
      </Card>

      {error ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : null}

      <Tabs defaultValue="revisao" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="revisao">Revisao</TabsTrigger>
          <TabsTrigger value="participantes">Participantes</TabsTrigger>
          <TabsTrigger value="mensagens">Transcricao geral</TabsTrigger>
          <TabsTrigger value="atividades">Atividades</TabsTrigger>
          <TabsTrigger value="configuracao">Configuracao</TabsTrigger>
        </TabsList>

        <TabsContent value="revisao">
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Participantes</CardTitle>
                <CardDescription>
                  {loading
                    ? "Carregando..."
                    : "Selecione alguem para revisar a interacao."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {participantes.length === 0 && !loading ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhum participante nesta sala.
                  </p>
                ) : (
                  participantes.map((participante) => (
                    <button
                      key={participante.id}
                      type="button"
                      onClick={() => setSelectedParticipanteId(participante.id)}
                      className={`w-full rounded-md border p-3 text-left transition-colors ${
                        selectedParticipante?.id === participante.id
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {displayParticipant(participante)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {participante.usuarioEmail ?? participante.usuarioId}
                          </p>
                        </div>
                        <Badge variant={participante.concluidoEm ? "default" : "outline"}>
                          {participante.concluidoEm ? "Concluiu" : "Em aberto"}
                        </Badge>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                        <span>{participante.mensagens.length} msg</span>
                        <span>{participante.submissoes.length} resp</span>
                        <span>{formatScore(participante, pontuacaoHabilitada)}</span>
                      </div>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {selectedParticipante
                    ? displayParticipant(selectedParticipante)
                    : "Interacao"}
                </CardTitle>
                <CardDescription>
                  {selectedParticipante
                    ? selectedParticipante.usuarioEmail ?? selectedParticipante.usuarioId
                    : "Selecione um participante."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {selectedParticipante ? (
                  <>
                    <div className="grid gap-3 md:grid-cols-4">
                      <Metric
                        label="Entrada"
                        value={formatDateTime(selectedParticipante.entrouEm)}
                      />
                      <Metric
                        label="Conclusao"
                        value={formatDateTime(selectedParticipante.concluidoEm)}
                      />
                      <Metric
                        label="Pontuacao"
                        value={formatScore(selectedParticipante, pontuacaoHabilitada)}
                      />
                      <Metric
                        label="Respostas"
                        value={`${selectedParticipante.submissoes.length}/${atividades.length}`}
                      />
                    </div>

                    <section>
                      <h3 className="mb-2 text-sm font-medium">Respostas das atividades</h3>
                      <div className="space-y-2">
                        {atividades.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            Nenhuma atividade configurada.
                          </p>
                        ) : (
                          atividades.map((atividade) => {
                            const submissao = findSubmissao(selectedParticipante, atividade);
                            return (
                              <div key={atividade.salaAtividadeId} className="rounded-md border p-3">
                                <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-medium">{atividade.titulo}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {getTipoAtividadeLabel(atividade.tipo)}
                                    </p>
                                  </div>
                                  {pontuacaoHabilitada ? (
                                    <Badge variant="outline">
                                      {submissao?.pontuacao == null
                                        ? "Sem ponto"
                                        : `${submissao.pontuacao} ponto(s)`}
                                    </Badge>
                                  ) : null}
                                </div>
                                {submissao ? (
                                  <p className="whitespace-pre-wrap text-sm">
                                    {formatResposta(submissao)}
                                  </p>
                                ) : (
                                  <p className="text-sm text-muted-foreground">
                                    Sem resposta.
                                  </p>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </section>

                    <section>
                      <h3 className="mb-2 text-sm font-medium">Transcricao da sessao</h3>
                      <Transcript mensagens={selectedParticipante.mensagens} />
                    </section>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhum participante selecionado.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="participantes">
          <Card>
            <CardHeader>
              <CardTitle>Participantes e pontuacao</CardTitle>
              <CardDescription>
                Nome, email, status e progresso em atividades.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {participantes.length === 0 && !loading ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum participante nesta sala.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="py-2 pr-4 text-left font-medium">Nome</th>
                        <th className="py-2 pr-4 text-left font-medium">Email</th>
                        <th className="py-2 pr-4 text-left font-medium">Status</th>
                        <th className="py-2 pr-4 text-left font-medium">Mensagens</th>
                        <th className="py-2 pr-4 text-left font-medium">Respostas</th>
                        <th className="py-2 pr-4 text-left font-medium">Pontuacao</th>
                      </tr>
                    </thead>
                    <tbody>
                      {participantes.map((participante) => (
                        <tr key={participante.id} className="border-b last:border-0">
                          <td className="py-2 pr-4">{displayParticipant(participante)}</td>
                          <td className="py-2 pr-4">{participante.usuarioEmail ?? "-"}</td>
                          <td className="py-2 pr-4">
                            {participante.concluidoEm ? "Concluiu" : "Em aberto"}
                          </td>
                          <td className="py-2 pr-4">{participante.mensagens.length}</td>
                          <td className="py-2 pr-4">
                            {participante.submissoes.length}/{atividades.length}
                          </td>
                          <td className="py-2 pr-4">
                            {formatScore(participante, pontuacaoHabilitada)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mensagens">
          <Card>
            <CardHeader>
              <CardTitle>Transcricao geral</CardTitle>
              <CardDescription>
                Historico completo da sala em ordem cronologica.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Transcript mensagens={mensagens} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="atividades">
          <Card>
            <CardHeader>
              <CardTitle>Atividades selecionadas</CardTitle>
              <CardDescription>
                Ordem em que as atividades aparecem nesta sala.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {atividades.length === 0 && !loading ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma atividade vinculada.
                </p>
              ) : (
                atividades.map((atividade, index) => (
                  <div
                    key={atividade.salaAtividadeId}
                    className="flex items-center gap-3 rounded-md border p-3"
                  >
                    <span className="w-8 text-sm text-muted-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{atividade.titulo}</p>
                      <p className="text-sm text-muted-foreground">
                        {getTipoAtividadeLabel(atividade.tipo)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="configuracao">
          <Card>
            <CardHeader>
              <CardTitle>Configuracao da sala</CardTitle>
              <CardDescription>
                Avatar, prompt, background e controles da experiencia.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-[280px_1fr]">
              <div className="space-y-3">
                <div className="aspect-video overflow-hidden rounded-md border bg-muted">
                  {backgroundUrl ? (
                    <img
                      src={backgroundUrl}
                      alt="Background da sala"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      Sem background
                    </div>
                  )}
                </div>
                <Metric label="Avatar" value={String(config?.avatarId ?? "-")} />
                <Metric
                  label="Microfone"
                  value={config?.microfonePermitido ? "Permitido" : "Bloqueado"}
                />
                <Metric
                  label="Pontuacao"
                  value={pontuacaoHabilitada ? "Habilitada" : "Desabilitada"}
                />
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium">Prompt de sistema</h3>
                <pre className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
                  {String(config?.promptSistema ?? "Nenhuma configuracao encontrada.")}
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ShowView>
  );
};

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
      <p className="break-words text-sm">{value}</p>
    </div>
  );
}

function Transcript({ mensagens }: { mensagens: Mensagem[] }) {
  if (mensagens.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhuma mensagem registrada.</p>
    );
  }

  return (
    <div className="space-y-2">
      {mensagens.map((mensagem) => (
        <div key={mensagem.id} className="rounded-md border p-3">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge variant={mensagem.role === "user" ? "default" : "outline"}>
              {roleLabel(mensagem.role)}
            </Badge>
            {mensagem.usuarioEmail ? (
              <span className="text-xs text-muted-foreground">
                {mensagem.usuarioNome ?? mensagem.usuarioEmail}
              </span>
            ) : null}
            <span className="text-xs text-muted-foreground">
              {formatDateTime(mensagem.createdAt)}
            </span>
          </div>
          <p className="whitespace-pre-wrap text-sm">{mensagem.content}</p>
        </div>
      ))}
    </div>
  );
}

function displayParticipant(participante: ParticipanteReview) {
  return participante.usuarioNome ?? participante.usuarioEmail ?? participante.usuarioId;
}

function findSubmissao(participante: ParticipanteReview, atividade: Atividade) {
  return participante.submissoes.find(
    (submissao) =>
      submissao.salaAtividadeId === atividade.salaAtividadeId ||
      submissao.atividadeId === atividade.id,
  );
}

function formatScore(participante: ParticipanteReview, enabled: boolean) {
  if (!enabled) return "-";
  if (participante.pontuacaoFinal != null) return String(participante.pontuacaoFinal);
  const score = participante.submissoes.reduce(
    (sum, submissao) => sum + (submissao.pontuacao ?? 0),
    0,
  );
  return String(score);
}

function formatResposta(submissao: Submissao) {
  const resposta = submissao.resposta ?? {};
  if (resposta.tipo === "texto") return String(resposta.valor ?? "-");
  if (resposta.tipo === "opcao_unica") {
    return `Opcao: ${String(resposta.opcaoId ?? "-")}`;
  }
  return JSON.stringify(resposta);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}

function roleLabel(role: Mensagem["role"]) {
  if (role === "user") return "Participante";
  if (role === "assistant") return "Stakeholder";
  return "Sistema";
}
