import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { REST_API_URL } from "@/providers/constants";
import axios from "axios";
import { getTipoAtividadeLabel } from "./tipo-labels";

interface SalaOption {
  id: string;
  nome: string;
}

export interface AtividadeOrderItem {
  id: string;
  salaId: string;
  titulo: string;
  ordem: number;
}

const TIPOS_SUPORTADOS = ["texto_com_pergunta", "multipla_escolha"] as const;

const parseJsonObject = (raw: unknown): Record<string, unknown> => {
  if (raw == null || String(raw).trim() === "") return {};
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

type OpcaoItem = { id: string; rotulo: string };

const normalizeOpcoes = (raw: unknown): OpcaoItem[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, index) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const id =
        typeof row.id === "string" && row.id.trim().length > 0
          ? row.id.trim()
          : `opcao_${index + 1}`;
      const rotulo = typeof row.rotulo === "string" ? row.rotulo.trim() : "";
      return { id, rotulo };
    })
    .filter((item): item is OpcaoItem => Boolean(item));
};

const normalizeAtividadeOrderItem = (row: Record<string, unknown>): AtividadeOrderItem => ({
  id: String(row.id),
  salaId: String(row.salaId ?? ""),
  titulo: String(row.titulo ?? row.id),
  ordem: Number.isFinite(Number(row.ordem)) ? Number(row.ordem) : 0,
});

export const listAtividadesBySala = async (
  salaId: string,
): Promise<AtividadeOrderItem[]> => {
  const response = await axios.get(`${REST_API_URL}/atividades`, {
    params: {
      salaId,
      _sort: "ordem",
      _order: "asc",
    },
  });
  const rows = Array.isArray(response.data) ? response.data : [];
  return rows
    .map((row) => normalizeAtividadeOrderItem(row as Record<string, unknown>))
    .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));
};

export const reorderExistingAtividade = async (
  salaId: string,
  atividadeId: string,
  targetOrder: number,
) => {
  const atividades = await listAtividadesBySala(salaId);
  const current = atividades.find((atividade) => atividade.id === atividadeId);
  if (!current) return;

  const siblings = atividades.filter((atividade) => atividade.id !== atividadeId);
  const nextOrder = Math.min(Math.max(targetOrder, 0), siblings.length);
  const reordered = [...siblings];
  reordered.splice(nextOrder, 0, current);

  await Promise.all(
    reordered.map((atividade, index) => {
      if (atividade.ordem === index) return Promise.resolve();
      return axios.patch(`${REST_API_URL}/atividades/${atividade.id}`, {
        ordem: index,
      });
    }),
  );
};

export const buildConfigAtividade = (
  values: Record<string, unknown>,
): Record<string, unknown> => {
  const tipo = String(values.tipo ?? "texto_com_pergunta");

  if (tipo === "texto_com_pergunta") {
    return {
      pergunta: String(values.pergunta ?? "").trim(),
      avaliacao: {
        modo: values.avaliacaoModo === "com_gabarito" ? "com_gabarito" : "sem_gabarito",
        gabarito:
          values.avaliacaoModo === "com_gabarito"
            ? { valor: String(values.gabaritoTexto ?? "").trim() }
            : undefined,
      },
    };
  }

  if (tipo === "multipla_escolha") {
    const opcoes = normalizeOpcoes(values.opcoesItems).filter(
      (item) => item.rotulo.length > 0,
    );
    return {
      pergunta: String(values.pergunta ?? "").trim(),
      opcoes,
      avaliacao: {
        modo: values.avaliacaoModo === "com_gabarito" ? "com_gabarito" : "sem_gabarito",
        gabarito:
          values.avaliacaoModo === "com_gabarito"
            ? { opcaoId: String(values.gabaritoOpcaoId ?? "").trim() }
            : undefined,
      },
    };
  }

  return {};
};

function hydrateFormFromRecord(
  form: any,
  initializedRef: { current: boolean },
) {
  if (initializedRef.current) return;
  const tipo = String(form.getValues("tipo") ?? "");
  const config = parseJsonObject(form.getValues("configAtividade"));
  if (!tipo || Object.keys(config).length === 0) return;

  initializedRef.current = true;
  const supported = TIPOS_SUPORTADOS.includes(
    tipo as (typeof TIPOS_SUPORTADOS)[number],
  );
  if (!supported) return;

  if (typeof config.pergunta === "string") form.setValue("pergunta", config.pergunta);
  if (tipo === "multipla_escolha" && Array.isArray(config.opcoes)) {
    form.setValue("opcoesItems", normalizeOpcoes(config.opcoes));
  }

  const avaliacao = parseJsonObject(config.avaliacao);
  if (avaliacao.modo === "com_gabarito") {
    form.setValue("avaliacaoModo", "com_gabarito");
    const gabarito = parseJsonObject(avaliacao.gabarito);
    if (tipo === "texto_com_pergunta" && typeof gabarito.valor === "string") {
      form.setValue("gabaritoTexto", gabarito.valor);
    }
    if (tipo === "multipla_escolha" && typeof gabarito.opcaoId === "string") {
      form.setValue("gabaritoOpcaoId", gabarito.opcaoId);
    }
  } else {
    form.setValue("avaliacaoModo", "sem_gabarito");
  }
}

interface Props {
  form: any;
  onSubmit: (values: Record<string, unknown>) => void;
  submitLabel: string;
  onCancel: () => void;
  currentAtividadeId?: string;
}

export const AtividadeForm = ({
  form,
  onSubmit,
  submitLabel,
  onCancel,
  currentAtividadeId,
}: Props) => {
  const [salas, setSalas] = useState<SalaOption[]>([]);
  const [atividades, setAtividades] = useState<AtividadeOrderItem[]>([]);
  const [loadingAtividades, setLoadingAtividades] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const previousSalaIdRef = useRef("");

  useEffect(() => {
    axios
      .get(`${REST_API_URL}/salas`)
      .then((r) => {
        const rows = Array.isArray(r.data) ? r.data : [];
        setSalas(rows.map((row) => ({ id: String(row.id), nome: String(row.nome ?? row.id) })));
      })
      .catch(() => setSalas([]));
  }, []);

  useEffect(() => {
    if (initialized) return;
    const ref = { current: false };
    hydrateFormFromRecord(form, ref);
    if (ref.current) setInitialized(true);
  }, [form, initialized]);

  const selectedSalaId = String(form.watch("salaId") ?? "");
  const tipo = String(form.watch("tipo") ?? "texto_com_pergunta");
  const atividadeTitle = String(form.watch("titulo") ?? "").trim();
  const selectedOrder = Number(form.watch("ordem") ?? 0);
  const opcoesDisponiveis = useMemo(() => {
    if (tipo !== "multipla_escolha") return [];
    return normalizeOpcoes(form.watch("opcoesItems"));
  }, [form, tipo]);

  useEffect(() => {
    if (!selectedSalaId) {
      setAtividades([]);
      return;
    }

    let cancelled = false;
    setLoadingAtividades(true);
    listAtividadesBySala(selectedSalaId)
      .then((rows) => {
        if (!cancelled) setAtividades(rows);
      })
      .catch(() => {
        if (!cancelled) setAtividades([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingAtividades(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSalaId]);

  const siblingAtividades = useMemo(
    () =>
      atividades
        .filter((atividade) => atividade.id !== currentAtividadeId)
        .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo)),
    [atividades, currentAtividadeId],
  );

  const maxOrder = siblingAtividades.length;
  const clampedOrder = Math.min(
    Math.max(Number.isFinite(selectedOrder) ? selectedOrder : 0, 0),
    maxOrder,
  );

  useEffect(() => {
    if (!selectedSalaId || loadingAtividades) return;

    const salaChanged = previousSalaIdRef.current !== selectedSalaId;
    previousSalaIdRef.current = selectedSalaId;

    const rawOrder = Number(form.getValues("ordem"));
    const shouldResetOrder =
      salaChanged && !currentAtividadeId
        ? true
        : !Number.isFinite(rawOrder) || rawOrder < 0 || rawOrder > maxOrder;

    if (shouldResetOrder) {
      form.setValue("ordem", maxOrder, { shouldDirty: salaChanged });
    }
  }, [currentAtividadeId, form, loadingAtividades, maxOrder, selectedSalaId]);

  const orderedPreview = useMemo(() => {
    const preview = [...siblingAtividades];
    preview.splice(clampedOrder, 0, {
      id: "__current__",
      salaId: selectedSalaId,
      titulo: atividadeTitle || "Esta atividade",
      ordem: clampedOrder,
    });
    return preview;
  }, [atividadeTitle, clampedOrder, selectedSalaId, siblingAtividades]);

  const setOpcoes = (next: OpcaoItem[]) => {
    form.setValue("opcoesItems", next, { shouldDirty: true });
    const selected = String(form.getValues("gabaritoOpcaoId") ?? "");
    if (selected && !next.some((item) => item.id === selected)) {
      form.setValue("gabaritoOpcaoId", "", { shouldDirty: true });
    }
  };

  const addOpcao = () => {
    const nextIndex = opcoesDisponiveis.length + 1;
    setOpcoes([
      ...opcoesDisponiveis,
      { id: `opcao_${nextIndex}`, rotulo: "" },
    ]);
  };

  const updateOpcao = (index: number, rotulo: string) => {
    const next = [...opcoesDisponiveis];
    if (!next[index]) return;
    next[index] = { ...next[index], rotulo };
    setOpcoes(next);
  };

  const removeOpcao = (index: number) => {
    const next = opcoesDisponiveis.filter((_, i) => i !== index);
    setOpcoes(
      next.map((item, i) => ({
        ...item,
        id: `opcao_${i + 1}`,
      })),
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="salaId"
          rules={{ required: "Sala é obrigatória" }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sala</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={String(field.value ?? "")}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma sala" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {salas.map((sala) => (
                    <SelectItem key={sala.id} value={sala.id}>
                      {sala.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="titulo"
          rules={{ required: "Título é obrigatório" }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Título</FormLabel>
              <FormControl>
                <Input {...field} value={String(field.value ?? "")} placeholder="Atividade 1" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={String(field.value ?? "texto_com_pergunta")}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o tipo" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="texto_com_pergunta">
                    {getTipoAtividadeLabel("texto_com_pergunta")}
                  </SelectItem>
                  <SelectItem value="multipla_escolha">
                    {getTipoAtividadeLabel("multipla_escolha")}
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="ordem"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Posição na sala</FormLabel>
              <Select
                disabled={!selectedSalaId || loadingAtividades}
                onValueChange={(value) => field.onChange(Number(value))}
                value={String(clampedOrder)}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a posição" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Array.from({ length: maxOrder + 1 }, (_, order) => (
                    <SelectItem key={order} value={String(order)}>
                      {order + 1} de {maxOrder + 1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedSalaId ? (
                <div className="rounded-md border bg-muted/25 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Ordem atual
                  </p>
                  <ol className="space-y-1 text-sm">
                    {orderedPreview.map((atividade, index) => (
                      <li
                        key={`${atividade.id}-${index}`}
                        className={cn(
                          "flex items-center gap-2 rounded px-2 py-1",
                          atividade.id === "__current__" &&
                            "bg-background font-medium text-foreground shadow-xs",
                        )}
                      >
                        <span className="w-6 shrink-0 text-xs text-muted-foreground">
                          {index + 1}
                        </span>
                        <span className="truncate">{atividade.titulo}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Selecione uma sala para escolher a posição da atividade.
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <>
            <FormField
              control={form.control}
              name="pergunta"
              rules={{ required: "Pergunta é obrigatória no modo guiado" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pergunta</FormLabel>
                  <FormControl>
                    <Textarea {...field} value={String(field.value ?? "")} rows={4} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {tipo === "multipla_escolha" ? (
              <FormItem>
                <div className="flex items-center justify-between gap-3">
                  <FormLabel>Opções</FormLabel>
                  <Button type="button" variant="outline" size="sm" onClick={addOpcao}>
                    Adicionar opção
                  </Button>
                </div>
                <div className="space-y-2">
                  {opcoesDisponiveis.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma opção ainda. Clique em "Adicionar opção".
                    </p>
                  ) : (
                    opcoesDisponiveis.map((opcao, index) => (
                      <div
                        key={opcao.id}
                        className="flex items-center gap-2 rounded-md border p-2"
                      >
                        <input
                          type="radio"
                          name="opcao-correta-inline"
                          className="h-4 w-4"
                          checked={String(form.watch("gabaritoOpcaoId") ?? "") === opcao.id}
                          onChange={() =>
                            form.setValue("gabaritoOpcaoId", opcao.id, {
                              shouldDirty: true,
                            })
                          }
                        />
                        <Input
                          value={opcao.rotulo}
                          onChange={(e) => updateOpcao(index, e.target.value)}
                          placeholder={`Opção ${index + 1}`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOpcao(index)}
                        >
                          Remover
                        </Button>
                      </div>
                    ))
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Marque o círculo da alternativa correta.
                </p>
              </FormItem>
            ) : null}

            <FormField
              control={form.control}
              name="avaliacaoModo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Avaliação</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value ?? "sem_gabarito")}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="sem_gabarito">Sem gabarito</SelectItem>
                      <SelectItem value="com_gabarito">Com gabarito</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {String(form.watch("avaliacaoModo") ?? "sem_gabarito") === "com_gabarito" ? (
              tipo === "texto_com_pergunta" ? (
                <FormField
                  control={form.control}
                  name="gabaritoTexto"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gabarito (texto)</FormLabel>
                      <FormControl>
                        <Input {...field} value={String(field.value ?? "")} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : (
                <FormField
                  control={form.control}
                  name="gabaritoOpcaoId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Opção correta</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={String(field.value ?? "")}
                          readOnly
                          placeholder="Selecione na lista de opções acima"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )
            ) : null}
          </>

        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Saving..." : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
};
