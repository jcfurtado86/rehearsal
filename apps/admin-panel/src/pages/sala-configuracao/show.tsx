import { useShow } from "@refinedev/core";

import { ShowView } from "@/components/refine-ui/views/show-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const SalaConfiguracaoShow = () => {
  const { result: record } = useShow({});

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
            <p className="text-muted-foreground">{String(record?.avatarId ?? "-")}</p>
          </div>
          <div>
            <h4 className="font-medium">Imagem de fundo</h4>
            <p className="text-muted-foreground">
              {String(record?.imagemFundo ?? "-")}
            </p>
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
