import { useShow } from "@refinedev/core";

import { ShowView } from "@/components/refine-ui/views/show-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const MensagemShow = () => {
  const { result: record } = useShow({});

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>Mensagem</CardTitle>
          <CardDescription>ID: {record?.id}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="font-medium mb-1">Sala</h4>
            <p className="text-muted-foreground">{record?.salaId ?? "-"}</p>
          </div>
          <div>
            <h4 className="font-medium mb-1">Papel</h4>
            <p className="text-muted-foreground">{String(record?.role ?? "-")}</p>
          </div>
          <div>
            <h4 className="font-medium mb-1">User / Avatar</h4>
            <p className="text-muted-foreground">
              {(record?.userId as string) ?? "—"} /{" "}
              {(record?.avatarId as string) ?? "—"}
            </p>
          </div>
          <div>
            <h4 className="font-medium mb-1">Conteúdo</h4>
            <p className="text-muted-foreground whitespace-pre-wrap">
              {String(record?.content ?? "")}
            </p>
          </div>
        </CardContent>
      </Card>
    </ShowView>
  );
};
