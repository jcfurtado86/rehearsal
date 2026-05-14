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

interface Participante {
  id: string;
  usuarioId: string;
  pontuacaoFinal: number | null;
  entrouEm: string;
  concluidoEm: string | null;
}

interface Atividade {
  id: string;
  salaAtividadeId: string;
  titulo: string;
  tipo: string;
  ordem: number;
}

interface Submissao {
  id: string;
  atividadeId?: string;
  salaAtividadeId?: string;
  participanteId: string;
  resposta: Record<string, unknown>;
  pontuacao: number | null;
  feedback?: { correta?: boolean; mensagem?: string } | null;
  submetidoEm?: string;
}

interface Mensagem {
  id: string;
  role: string;
  content: string;
  userId?: string | null;
  avatarId?: string | null;
  createdAt?: string;
}

export const SalaShow = () => {
  const { result: record } = useShow({});
  const salaId = record?.id as string | undefined;

  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [submissoes, setSubmissoes] = useState<Submissao[]>([]);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!salaId) return;

    setLoading(true);
    void Promise.all([
      axios.get(`${REST_API_URL}/salas/${salaId}/configuracao`).catch(() => ({ data: null })),
      axios.get(`${REST_API_URL}/participantes`, { params: { salaId } }),
      axios.get(`${REST_API_URL}/salas/${salaId}/atividades`),
      axios.get(`${REST_API_URL}/submissoes`),
      axios.get(`${REST_API_URL}/mensagens`, { params: { salaId } }),
    ])
      .then(
        ([
          configResponse,
          participantesResponse,
          atividadesResponse,
          submissoesResponse,
          mensagensResponse,
        ]) => {
          setConfig(configResponse.data ?? null);
          setParticipantes(
            Array.isArray(participantesResponse.data)
              ? participantesResponse.data
              : [],
          );
          setAtividades(
            (Array.isArray(atividadesResponse.data)
              ? atividadesResponse.data
              : []
            ).sort((a, b) => Number(a.ordem ?? 0) - Number(b.ordem ?? 0)),
          );
          setSubmissoes(
            Array.isArray(submissoesResponse.data) ? submissoesResponse.data : [],
          );
          setMensagens(
            Array.isArray(mensagensResponse.data) ? mensagensResponse.data : [],
          );
        },
      )
      .finally(() => setLoading(false));
  }, [salaId]);

  const salaAtividadeIds = useMemo(
    () => new Set(atividades.map((atividade) => atividade.salaAtividadeId)),
    [atividades],
  );

  const salaSubmissoes = useMemo(
    () =>
      submissoes.filter(
        (submissao) =>
          submissao.salaAtividadeId &&
          salaAtividadeIds.has(submissao.salaAtividadeId),
      ),
    [salaAtividadeIds, submissoes],
  );

  const getSubmissao = (participanteId: string, atividade: Atividade) =>
    salaSubmissoes.find(
      (submissao) =>
        submissao.participanteId === participanteId &&
        (submissao.salaAtividadeId === atividade.salaAtividadeId ||
          submissao.atividadeId === atividade.id),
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
              <CardTitle>{String(record?.nome ?? "Sala")}</CardTitle>
              <CardDescription>ID: {String(record?.id ?? "-")}</CardDescription>
            </div>
            <div className="flex gap-2">
              <Badge variant={record?.ativo ? "default" : "secondary"}>
                {record?.ativo ? "Ativa" : "Inativa"}
              </Badge>
              <Badge variant={record?.pausada ? "destructive" : "outline"}>
                {record?.pausada ? "Pausada" : "Aberta"}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <Metric label="Dono" value={String(record?.donoId ?? "-")} />
          <Metric
            label="Convite"
            value={String(record?.codigoConvite ?? "-")}
          />
          <Metric
            label="Duracao"
            value={
              record?.duracaoMinutos == null
                ? "Sem limite"
                : `${record.duracaoMinutos} min`
            }
          />
          <Metric
            label="Resumo"
            value={`${participantes.length} participantes, ${atividades.length} atividades`}
          />
        </CardContent>
      </Card>

      <Tabs defaultValue="configuracao" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="configuracao">Configuracao</TabsTrigger>
          <TabsTrigger value="atividades">Atividades</TabsTrigger>
          <TabsTrigger value="participantes">Participantes</TabsTrigger>
          <TabsTrigger value="mensagens">Mensagens</TabsTrigger>
        </TabsList>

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
                  value={config?.pontuacaoHabilitada ? "Habilitada" : "Desabilitada"}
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

        <TabsContent value="participantes">
          <Card>
            <CardHeader>
              <CardTitle>Participantes e respostas</CardTitle>
              <CardDescription>
                {loading
                  ? "Carregando..."
                  : `${participantes.length} participante(s), ${salaSubmissoes.length} resposta(s)`}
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
                        <th className="py-2 pr-4 text-left font-medium">
                          Participante
                        </th>
                        <th className="py-2 pr-4 text-left font-medium">
                          Pontuacao
                        </th>
                        {atividades.map((atividade) => (
                          <th
                            key={atividade.salaAtividadeId}
                            className="max-w-[220px] py-2 pr-4 text-left font-medium"
                          >
                            <span className="block truncate">
                              {atividade.titulo}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {participantes.map((participante) => (
                        <tr key={participante.id} className="border-b last:border-0">
                          <td className="py-2 pr-4 font-mono text-xs">
                            {participante.usuarioId}
                          </td>
                          <td className="py-2 pr-4">
                            {participante.pontuacaoFinal ?? "-"}
                          </td>
                          {atividades.map((atividade) => {
                            const submissao = getSubmissao(participante.id, atividade);
                            return (
                              <td
                                key={atividade.salaAtividadeId}
                                className="max-w-[220px] py-2 pr-4"
                              >
                                {submissao ? (
                                  <span
                                    className="block truncate"
                                    title={formatResposta(submissao)}
                                  >
                                    {formatResposta(submissao)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                            );
                          })}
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
              <CardTitle>Mensagens</CardTitle>
              <CardDescription>Historico de conversa desta sala.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {mensagens.length === 0 && !loading ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma mensagem registrada.
                </p>
              ) : (
                mensagens.map((mensagem) => (
                  <div key={mensagem.id} className="rounded-md border p-3">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{mensagem.role}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {mensagem.createdAt
                          ? new Date(mensagem.createdAt).toLocaleString()
                          : "-"}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{mensagem.content}</p>
                  </div>
                ))
              )}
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

function formatResposta(submissao: Submissao) {
  const resposta = submissao.resposta ?? {};
  if (resposta.tipo === "texto") return String(resposta.valor ?? "-");
  if (resposta.tipo === "opcao_unica") return `Opcao: ${String(resposta.opcaoId ?? "-")}`;
  return JSON.stringify(resposta);
}
