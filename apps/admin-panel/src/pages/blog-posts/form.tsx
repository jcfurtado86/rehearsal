import { useEffect, useMemo, useState } from "react";

import { AvatarPreview } from "@/components/avatar/avatar-preview";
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
import { toBackgroundOptions, type BackgroundOption } from "@/lib/backgrounds";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ASSETS_URL, REST_API_URL } from "@/providers/constants";
import { apiClient } from "@/providers/http";
import { normalizeBackgroundPath } from "@talkora/shared";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import type React from "react";

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AvatarOption {
  id: string;
  nome: string;
  nomeModelo: string;
}

interface AtividadeOption {
  id: string;
  titulo: string;
  tipo: string;
}

interface SalaFormProps {
  form: any;
  onSubmit: (values: Record<string, unknown>) => void | Promise<void>;
  submitLabel: string;
  onCancel: () => void;
}

export const parseJsonObject = (raw: unknown): Record<string, unknown> => {
  if (raw == null || String(raw).trim() === "") return {};
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const toSalaPayload = (values: Record<string, unknown>) => {
  const duration = Number(values.duracaoMinutos ?? 0);

  return {
    donoId: values.donoId,
    nome: values.nome,
    codigoConvite:
      values.codigoConvite === "" || values.codigoConvite == null
        ? null
        : String(values.codigoConvite),
    duracaoMinutos: duration > 0 ? duration : null,
    pausada: Boolean(values.pausada),
    ativo: values.ativo == null ? true : Boolean(values.ativo),
  };
};

export const toSalaConfiguracaoPayload = (values: Record<string, unknown>) => ({
  avatarId: values.avatarId,
  promptSistema: values.promptSistema,
  imagemFundo:
    values.imagemFundo === "" || values.imagemFundo == null
      ? null
      : String(values.imagemFundo),
  modo: values.modo || "api",
  microfonePermitido:
    values.microfonePermitido == null ? true : Boolean(values.microfonePermitido),
  pontuacaoHabilitada: Boolean(values.pontuacaoHabilitada),
  configExtra: parseJsonObject(values.configExtra),
});

export const getAtividadeIds = (values: Record<string, unknown>) =>
  Array.isArray(values.atividadeIds)
    ? values.atividadeIds.map(String).filter(Boolean)
    : [];

export function SalaForm({
  form,
  onSubmit,
  submitLabel,
  onCancel,
}: SalaFormProps) {
  const [avatares, setAvatares] = useState<AvatarOption[]>([]);
  const [backgrounds, setBackgrounds] = useState<BackgroundOption[]>([]);
  const [atividades, setAtividades] = useState<AtividadeOption[]>([]);
  const [usuarios, setUsuarios] = useState<UserOption[]>([]);

  const watchedAtividadeIds = form.watch("atividadeIds");
  const atividadeIds = useMemo(
    () => getAtividadeIds({ atividadeIds: watchedAtividadeIds }),
    [watchedAtividadeIds],
  );
  const imagemFundo = String(form.watch("imagemFundo") ?? "");
  const avatarId = String(form.watch("avatarId") ?? "");
  const donoId = String(form.watch("donoId") ?? "");

  const selectedAvatar = avatares.find((avatar) => avatar.id === avatarId);
  const selectedAtividades = atividadeIds
    .map((id) => atividades.find((atividade) => atividade.id === id))
    .filter((atividade): atividade is AtividadeOption => Boolean(atividade));
  const availableAtividades = atividades.filter(
    (atividade) => !atividadeIds.includes(atividade.id),
  );

  useEffect(() => {
    void Promise.all([
      apiClient.get(`${REST_API_URL}/avatares`),
      apiClient.get(`${REST_API_URL}/backgrounds`),
      apiClient.get(`${REST_API_URL}/atividades`, {
        params: { _sort: "titulo", _order: "asc" },
      }),
      apiClient.get(`${REST_API_URL}/usuarios`, {
        params: { _sort: "name", _order: "asc" },
      }),
    ])
      .then(([avatarResponse, backgroundResponse, atividadeResponse, usuarioResponse]) => {
        setAvatares(Array.isArray(avatarResponse.data) ? avatarResponse.data : []);
        setBackgrounds(toBackgroundOptions(backgroundResponse.data));
        setAtividades(
          Array.isArray(atividadeResponse.data) ? atividadeResponse.data : [],
        );
        const fetchedUsuarios = Array.isArray(usuarioResponse.data)
          ? usuarioResponse.data.map((u: Record<string, unknown>) => ({
              id: String(u.id ?? ""),
              name: String(u.name ?? ""),
              email: String(u.email ?? ""),
              role: String(u.role ?? "user"),
            }))
          : [];
        setUsuarios(fetchedUsuarios);
        if (!donoId && fetchedUsuarios.length > 0) {
          const adminUser = fetchedUsuarios.find((u) => u.role === "admin") ?? fetchedUsuarios[0];
          form.setValue("donoId", adminUser.id, { shouldDirty: false });
        }
      })
      .catch(() => {
        setAvatares([]);
        setBackgrounds([]);
        setAtividades([]);
        setUsuarios([]);
      });
  }, []);

  const setAtividadeIds = (next: string[]) => {
    form.setValue("atividadeIds", next, { shouldDirty: true });
  };

  const moveAtividade = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= atividadeIds.length) return;
    const next = [...atividadeIds];
    [next[index], next[target]] = [next[target], next[index]];
    setAtividadeIds(next);
  };

  const backgroundPreviewUrl = imagemFundo ? `${ASSETS_URL}${normalizeBackgroundPath(imagemFundo)}` : null;
  const modelPreviewUrl = selectedAvatar ? `${ASSETS_URL}/assets/models/${selectedAvatar.nomeModelo}.glb` : null;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-10">
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Dados da sala</h2>
            <p className="text-sm text-muted-foreground">
              Identificacao e acesso principal da sala.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="nome"
              rules={{ required: "Nome e obrigatorio" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input {...field} value={String(field.value ?? "")} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="donoId"
              rules={{ required: "Dono e obrigatorio" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dono</FormLabel>
                  <Select onValueChange={field.onChange} value={String(field.value ?? "")}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o dono da sala" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {usuarios.map((usuario) => (
                        <SelectItem key={usuario.id} value={usuario.id}>
                          {usuario.name} ({usuario.email}){usuario.role === "admin" ? " ★" : ""}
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
              name="codigoConvite"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Codigo de convite</FormLabel>
                  <FormControl>
                    <Input {...field} value={String(field.value ?? "")} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="duracaoMinutos"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Duracao em minutos</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={0}
                      value={String(field.value ?? 0)}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Use 0 para deixar a sala sem limite de tempo.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <SwitchField
              form={form}
              name="ativo"
              label="Sala ativa"
              description="Quando desativada, participantes nao conseguem iniciar ou continuar."
            />
            <SwitchField
              form={form}
              name="pausada"
              label="Interacoes pausadas"
              description="Use para interromper temporariamente o andamento da sala."
            />
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Configuracao da sala</h2>
            <p className="text-sm text-muted-foreground">
              Avatar, ambiente visual e comportamento da conversa.
            </p>
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
            <div className="min-w-0 space-y-4">
              <FormField
                control={form.control}
                name="avatarId"
                rules={{ required: "Avatar e obrigatorio" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Avatar</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={String(field.value ?? "")}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione um avatar" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {avatares.map((avatar) => (
                          <SelectItem key={avatar.id} value={avatar.id}>
                            {avatar.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedAvatar ? (
                      <p className="text-xs text-muted-foreground">
                        Modelo: {selectedAvatar.nomeModelo}.glb
                      </p>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="imagemFundo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={String(field.value ?? "")}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione um background" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {backgrounds.map((background) => (
                          <SelectItem key={background.path} value={background.path}>
                            {background.nome}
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
                name="promptSistema"
                rules={{ required: "Prompt de sistema e obrigatorio" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prompt de sistema</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        value={String(field.value ?? "")}
                        rows={8}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="min-w-0 space-y-3 xl:sticky xl:top-4">
              <AvatarPreview
                modelUrl={modelPreviewUrl}
                backgroundUrl={backgroundPreviewUrl}
                className="mx-auto w-full max-w-full xl:max-w-[340px]"
              />
              <SwitchField
                form={form}
                name="microfonePermitido"
                label="Microfone permitido"
                description="Habilita entrada de voz na sala."
              />
              <SwitchField
                form={form}
                name="pontuacaoHabilitada"
                label="Pontuacao habilitada"
                description="Exibe e calcula pontuacao das respostas."
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Atividades da sala</h2>
            <p className="text-sm text-muted-foreground">
              Escolha atividades do banco e organize a ordem de apresentacao.
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-md border p-3">
              <h3 className="text-sm font-medium">Banco de atividades</h3>
              {availableAtividades.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Todas as atividades disponiveis ja estao na sala.
                </p>
              ) : (
                availableAtividades.map((atividade) => (
                  <div
                    key={atividade.id}
                    className="flex flex-col gap-3 rounded-md border bg-background p-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {atividade.titulo}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {atividade.tipo}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAtividadeIds([...atividadeIds, atividade.id])}
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar
                    </Button>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2 rounded-md border p-3">
              <h3 className="text-sm font-medium">Selecionadas</h3>
              {selectedAtividades.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma atividade selecionada para esta sala.
                </p>
              ) : (
                selectedAtividades.map((atividade, index) => (
                  <div
                    key={atividade.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2"
                  >
                    <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {atividade.titulo}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {atividade.tipo}
                      </p>
                    </div>
                    <IconButton
                      label="Mover para cima"
                      disabled={index === 0}
                      onClick={() => moveAtividade(index, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label="Mover para baixo"
                      disabled={index === selectedAtividades.length - 1}
                      onClick={() => moveAtividade(index, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label="Remover"
                      onClick={() =>
                        setAtividadeIds(
                          atividadeIds.filter((id) => id !== atividade.id),
                        )
                      }
                    >
                      <X className="h-4 w-4" />
                    </IconButton>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Salvando..." : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </form>
    </Form>
  );
}

function SwitchField({
  form,
  name,
  label,
  description,
}: {
  form: any;
  name: string;
  label: string;
  description: string;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex items-center justify-between gap-4 rounded-md border p-3">
          <div className="space-y-0.5">
            <FormLabel>{label}</FormLabel>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <FormControl>
            <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

function IconButton({
  label,
  children,
  disabled,
  onClick,
}: {
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("h-8 w-8", disabled && "opacity-40")}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
}
