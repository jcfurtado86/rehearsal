import { Textarea } from "@/components/ui/textarea";
import { useForm } from "@refinedev/react-hook-form";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";

import { EditView } from "@/components/refine-ui/views/edit-view";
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
import { REST_API_URL, WEB_APP_URL } from "@/providers/constants";
import axios from "axios";

interface AvatarOption {
  id: string;
  nome: string;
  nomeModelo: string;
}

interface BackgroundOption {
  path: string;
  nome: string;
}

const parseJsonObject = (raw: unknown): Record<string, unknown> => {
  if (raw == null || String(raw).trim() === "") return {};
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const SalaConfiguracaoEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [avatares, setAvatares] = useState<AvatarOption[]>([]);
  const [backgrounds, setBackgrounds] = useState<BackgroundOption[]>([]);

  const {
    refineCore: { onFinish },
    ...form
  } = useForm({
    refineCoreProps: {},
  });

  const avatarId = form.watch("avatarId");
  const imagemFundo = form.watch("imagemFundo");

  const selectedAvatar = avatares.find((a) => a.id === avatarId);

  useEffect(() => {
    axios
      .get(`${REST_API_URL}/avatares`)
      .then((r) => setAvatares(Array.isArray(r.data) ? r.data : []))
      .catch(() => setAvatares([]));
  }, []);

  useEffect(() => {
    axios
      .get(`${REST_API_URL}/backgrounds`)
      .then((r) => setBackgrounds(Array.isArray(r.data) ? r.data : []))
      .catch(() => setBackgrounds([]));
  }, []);

  function onSubmit(values: Record<string, unknown>) {
    onFinish({
      salaId: id,
      avatarId: values.avatarId,
      promptSistema: values.promptSistema,
      imagemFundo:
        values.imagemFundo === "" || values.imagemFundo == null
          ? null
          : String(values.imagemFundo),
      modo: values.modo || "api",
      microfonePermitido:
        values.microfonePermitido === true ||
        values.microfonePermitido === "true",
      pontuacaoHabilitada:
        values.pontuacaoHabilitada === true ||
        values.pontuacaoHabilitada === "true",
      configExtra: parseJsonObject(values.configExtra),
    });
  }

  const backgroundPreviewUrl = imagemFundo
    ? `${WEB_APP_URL}${String(imagemFundo)}`
    : null;

  return (
    <EditView>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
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
            name="promptSistema"
            rules={{ required: "Prompt de sistema é obrigatório" }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prompt de Sistema</FormLabel>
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
                        {bg.nome} ({bg.path})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {backgroundPreviewUrl && (
                  <div className="mt-2">
                    <img
                      src={backgroundPreviewUrl}
                      alt="Preview do fundo"
                      className="max-h-40 rounded border object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  </div>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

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
                    rows={8}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-2">
            <Button
              type="submit"
              {...form.saveButtonProps}
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? "Saving..." : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(-1)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Form>
    </EditView>
  );
};
