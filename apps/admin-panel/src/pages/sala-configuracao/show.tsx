import { useShow } from "@refinedev/core";
import { useEffect, useState } from "react";

import { ShowView } from "@/components/refine-ui/views/show-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ASSETS_URL, REST_API_URL } from "@/providers/constants";
import { normalizeBackgroundPath } from "@talkora/shared";
import axios from "axios";

interface AvatarOption {
  id: string;
  nome: string;
  nomeModelo: string;
}

export const SalaConfiguracaoShow = () => {
  const { result: record } = useShow({});
  const [avatar, setAvatar] = useState<AvatarOption | null>(null);

  const avatarId = record?.avatarId as string | undefined;
  const imagemFundo = record?.imagemFundo as string | undefined;

  useEffect(() => {
    if (!avatarId) return;
    axios
      .get(`${REST_API_URL}/avatares/${avatarId}`)
      .then((r) => setAvatar(r.data))
      .catch(() => setAvatar(null));
  }, [avatarId]);

  const backgroundPreviewUrl = imagemFundo
    ? `${ASSETS_URL}${normalizeBackgroundPath(imagemFundo)}`
    : null;

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>Configuração da sala</CardTitle>
          <CardDescription>Sala: {String(record?.salaId ?? record?.id ?? "-")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <h4 className="font-medium">Avatar</h4>
            <p className="text-muted-foreground">
              {avatar ? `${avatar.nome} (${avatar.nomeModelo}.glb)` : String(record?.avatarId ?? "-")}
            </p>
          </div>
          <div>
            <h4 className="font-medium">Imagem de fundo</h4>
            <p className="text-muted-foreground">
              {String(record?.imagemFundo ?? "-")}
            </p>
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
          </div>
          <div>
            <h4 className="font-medium">Modo</h4>
            <p className="text-muted-foreground">{String(record?.modo ?? "-")}</p>
          </div>
          <div>
            <h4 className="font-medium">Prompt</h4>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {String(record?.promptSistema ?? "")}
            </p>
          </div>
          <div>
            <h4 className="font-medium">Extra (JSON)</h4>
            <pre className="text-xs text-muted-foreground whitespace-pre-wrap">
              {JSON.stringify(record?.configExtra ?? {}, null, 2)}
            </pre>
          </div>
        </CardContent>
      </Card>
    </ShowView>
  );
};
