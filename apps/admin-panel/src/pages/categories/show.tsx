import { useShow } from "@refinedev/core";

import { ShowView } from "@/components/refine-ui/views/show-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTipoAtividadeLabel } from "./tipo-labels";

export const AtividadeShow = () => {
  const { result: record } = useShow({});

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>{record?.titulo}</CardTitle>
          <CardDescription>Atividade ID: {record?.id}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-medium mb-2">Sala</h4>
              <p className="text-sm text-muted-foreground">
                {record?.salaId || "-"}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-medium mb-2">Tipo</h4>
              <p className="text-sm text-muted-foreground">
                {getTipoAtividadeLabel(record?.tipo)}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-medium mb-2">Ordem</h4>
              <p className="text-sm text-muted-foreground">
                {record?.ordem ?? "-"}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-medium mb-2">Configuração</h4>
              <pre className="text-xs text-muted-foreground whitespace-pre-wrap">
                {JSON.stringify(record?.configAtividade ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        </CardContent>
      </Card>
    </ShowView>
  );
};
