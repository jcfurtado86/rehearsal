import { AvatarPreview } from "@/components/avatar/avatar-preview";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toBackgroundOptions, type BackgroundOption } from "@/lib/backgrounds";
import { ASSETS_URL, REST_API_URL } from "@/providers/constants";
import { apiClient } from "@/providers/http";
import { normalizeBackgroundPath } from "@talkora/shared";

interface AvatarOption {
  id: string;
  nome: string;
  nomeModelo: string;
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

export const toSalaConfiguracaoPayload = (
  values: Record<string, unknown>,
): Record<string, unknown> => ({
  avatarId: values.avatarId,
  promptSistema: values.promptSistema,
  imagemFundo:
    values.imagemFundo === "" || values.imagemFundo == null
      ? null
      : String(values.imagemFundo),
  modo: values.modo || "api",
  microfonePermitido:
    values.microfonePermitido === true || values.microfonePermitido === "true",
  pontuacaoHabilitada:
    values.pontuacaoHabilitada === true || values.pontuacaoHabilitada === "true",
  configExtra: parseJsonObject(values.configExtra),
});

interface Props {
  form: any;
  onSubmit: (values: Record<string, unknown>) => void;
  submitLabel: string;
  cancelLabel?: string;
  onCancel: () => void;
}

export const SalaConfiguracaoForm = ({
  form,
  onSubmit,
  submitLabel,
  cancelLabel = "Cancelar",
  onCancel,
}: Props) => {
  const [avatares, setAvatares] = useState<AvatarOption[]>([]);
  const [backgrounds, setBackgrounds] = useState<BackgroundOption[]>([]);

  const avatarId = form.watch("avatarId");
  const imagemFundo = form.watch("imagemFundo");
  const selectedAvatar = avatares.find((a) => a.id === avatarId);

  useEffect(() => {
    apiClient
      .get(`${REST_API_URL}/avatares`)
      .then((r) => setAvatares(Array.isArray(r.data) ? r.data : []))
      .catch(() => setAvatares([]));
  }, []);

  useEffect(() => {
    apiClient
      .get(`${REST_API_URL}/backgrounds`)
      .then((r) => setBackgrounds(toBackgroundOptions(r.data)))
      .catch(() => setBackgrounds([]));
  }, []);

  const backgroundPreviewUrl = imagemFundo
    ? `${ASSETS_URL}${normalizeBackgroundPath(String(imagemFundo))}`
    : null;
  const modelPreviewUrl = selectedAvatar ? `${ASSETS_URL}/assets/models/${selectedAvatar.nomeModelo}.glb` : null;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            <FormField
              control={form.control}
              name="avatarId"
              rules={{ required: "Avatar é obrigatório" }}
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
                      {avatares.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedAvatar && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Modelo: {selectedAvatar.nomeModelo}.glb
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="imagemFundo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Imagem de fundo</FormLabel>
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
                      {backgrounds.map((bg) => (
                        <SelectItem key={bg.path} value={bg.path}>
                        {bg.nome}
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
              rules={{ required: "Prompt de sistema é obrigatório" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prompt de Sistema</FormLabel>
                  <FormControl>
                    <Textarea {...field} value={String(field.value ?? "")} rows={6} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="modo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Modo</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={String(field.value ?? "api")}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione o modo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="api">api</SelectItem>
                        <SelectItem value="servidor_local">servidor_local</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="microfonePermitido"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Microfone Permitido</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={String(field.value ?? "true")}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="true">Sim</SelectItem>
                        <SelectItem value="false">Não</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="pontuacaoHabilitada"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pontuação Habilitada</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value ?? "false")}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="true">Sim</SelectItem>
                      <SelectItem value="false">Não</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="configExtra"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Config Extra (JSON)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={
                        typeof field.value === "string"
                          ? field.value
                          : JSON.stringify(field.value ?? {}, null, 2)
                      }
                      rows={4}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="space-y-4">
            <AvatarPreview modelUrl={modelPreviewUrl} backgroundUrl={backgroundPreviewUrl} />
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Salvando..." : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            {cancelLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
};
