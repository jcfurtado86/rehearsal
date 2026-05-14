import { useEffect, useMemo, useState } from "react";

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
import { getTipoAtividadeLabel } from "./tipo-labels";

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
}

export const AtividadeForm = ({
  form,
  onSubmit,
  submitLabel,
  onCancel,
}: Props) => {
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (initialized) return;
    const ref = { current: false };
    hydrateFormFromRecord(form, ref);
    if (ref.current) setInitialized(true);
  }, [form, initialized]);

  const tipo = String(form.watch("tipo") ?? "texto_com_pergunta");
  const opcoesDisponiveis = useMemo(() => {
    if (tipo !== "multipla_escolha") return [];
    return normalizeOpcoes(form.watch("opcoesItems"));
  }, [form, tipo]);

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
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="mx-auto w-full max-w-3xl space-y-8"
      >
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Dados principais</h2>
            <p className="text-sm text-muted-foreground">
              Defina o título e o formato da atividade.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="titulo"
              rules={{ required: "Título é obrigatório" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Título</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={String(field.value ?? "")}
                      placeholder="Atividade 1"
                    />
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
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Conteúdo</h2>
            <p className="text-sm text-muted-foreground">
              Configure a pergunta e, se necessário, as alternativas.
            </p>
          </div>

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
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <FormLabel>Opções</FormLabel>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto"
                  onClick={addOpcao}
                >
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
                      className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <input
                          type="radio"
                          name="opcao-correta-inline"
                          className="mt-2 h-4 w-4 shrink-0 sm:mt-0"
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
                          className="min-w-0"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full sm:w-auto"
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
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Avaliação</h2>
            <p className="text-sm text-muted-foreground">
              Escolha se a atividade terá ou não gabarito.
            </p>
          </div>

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
        </section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="submit"
            className="w-full sm:w-auto"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Salvando..." : submitLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={onCancel}
          >
            Cancelar
          </Button>
        </div>
      </form>
    </Form>
  );
};
