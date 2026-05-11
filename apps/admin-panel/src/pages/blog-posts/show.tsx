import { useShow } from "@refinedev/core";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { ShowView } from "@/components/refine-ui/views/show-view";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { REST_API_URL } from "@/providers/constants";
import axios from "axios";

interface Participante {
  id: string;
  salaId: string;
  usuarioId: string;
  pontuacaoFinal: number | null;
  entrouEm: string;
  concluidoEm: string | null;
}

interface Atividade {
  id: string;
  salaId: string;
  titulo: string;
  tipo: string;
  ordem: number;
  configAtividade: Record<string, unknown>;
}

interface Submissao {
  id: string;
  atividadeId: string;
  participanteId: string;
  resposta: { tipo: string; valor?: string; opcaoId?: string };
  pontuacao: number | null;
  feedback: { correta: boolean; mensagem?: string } | null;
  submetidoEm: string;
}

export const SalaShow = () => {
  const { result: record } = useShow({});
  const salaId = record?.id as string | undefined;

  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [submissoes, setSubmissoes] = useState<Submissao[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!salaId) return;
    setLoading(true);
    Promise.all([
      axios.get(`${REST_API_URL}/participantes`, { params: { salaId } }),
      axios.get(`${REST_API_URL}/atividades`, { params: { salaId } }),
      axios.get(`${REST_API_URL}/submissoes`),
    ])
      .then(([partResp, ativResp, subResp]) => {
        setParticipantes(
          Array.isArray(partResp.data) ? partResp.data : []
        );
        const ativs = Array.isArray(ativResp.data) ? ativResp.data : [];
        setAtividades(ativs.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)));
        setSubmissoes(Array.isArray(subResp.data) ? subResp.data : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [salaId]);

  const getSubmissao = (participanteId: string, atividadeId: string) =>
    submissoes.find(
      (s) => s.participanteId === participanteId && s.atividadeId === atividadeId
    );

  const formatResposta = (s: Submissao | undefined) => {
    if (!s) return "-";
    if (s.resposta.tipo === "texto") return s.resposta.valor ?? "-";
    if (s.resposta.tipo === "opcao_unica") return `Opção: ${s.resposta.opcaoId}`;
    return JSON.stringify(s.resposta);
  };

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>{record?.nome}</CardTitle>
          <CardDescription>ID: {record?.id}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="text-sm font-medium mb-2">Dono</h4>
            <p className="text-sm text-muted-foreground">{record?.donoId}</p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Duração (min)</h4>
            <p className="text-sm text-muted-foreground">
              {record?.duracaoMinutos ?? "-"}
            </p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Pausada</h4>
            <p className="text-sm text-muted-foreground">
              {record?.pausada ? "Sim" : "Não"}
            </p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Ativa</h4>
            <p className="text-sm text-muted-foreground">
              {record?.ativo ? "Sim" : "Não"}
            </p>
          </div>
          <Separator />
          <Button asChild>
            <Link to={`/salas/${record?.id}/configuracao`}>
              Configurar Prompt/Avatar
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Participantes e Respostas</CardTitle>
          <CardDescription>
            {loading
              ? "Carregando..."
              : `${participantes.length} participante(s), ${atividades.length} atividade(s)`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {participantes.length === 0 && !loading && (
            <p className="text-sm text-muted-foreground">
              Nenhum participante nesta sala.
            </p>
          )}
          {participantes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-4 font-medium">
                      Participante
                    </th>
                    <th className="text-left py-2 pr-4 font-medium">
                      Entrou em
                    </th>
                    <th className="text-left py-2 pr-4 font-medium">
                      Concluído em
                    </th>
                    <th className="text-left py-2 pr-4 font-medium">
                      Pontuação
                    </th>
                    {atividades.map((atv) => (
                      <th
                        key={atv.id}
                        className="text-left py-2 pr-4 font-medium max-w-[200px]"
                      >
                        <span className="block truncate" title={atv.titulo}>
                          {atv.titulo}
                        </span>
                        <span className="text-xs text-muted-foreground font-normal">
                          {atv.tipo === "texto_com_pergunta"
                            ? "Texto"
                            : "Múltipla"}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {participantes.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">
                        <span className="font-mono text-xs">
                          {p.usuarioId?.substring(0, 8)}...
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {p.entrouEm
                          ? new Date(p.entrouEm).toLocaleString()
                          : "-"}
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {p.concluidoEm
                          ? new Date(p.concluidoEm).toLocaleString()
                          : "-"}
                      </td>
                      <td className="py-2 pr-4">
                        {p.pontuacaoFinal != null ? (
                          <Badge variant="outline">
                            {p.pontuacaoFinal}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </td>
                      {atividades.map((atv) => {
                        const sub = getSubmissao(p.id, atv.id);
                        return (
                          <td
                            key={atv.id}
                            className="py-2 pr-4 max-w-[200px]"
                          >
                            {sub ? (
                              <div>
                                <span
                                  className="block truncate"
                                  title={formatResposta(sub)}
                                >
                                  {formatResposta(sub)}
                                </span>
                                {sub.feedback && (
                                  <Badge
                                    variant={
                                      sub.feedback.correta
                                        ? "default"
                                        : "destructive"
                                    }
                                    className="mt-1 text-xs"
                                  >
                                    {sub.feedback.correta
                                      ? "Correta"
                                      : "Incorreta"}
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">
                                -
                              </span>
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
    </ShowView>
  );
};
