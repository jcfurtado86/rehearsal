import { useShow } from "@refinedev/core";

import { ShowView } from "@/components/refine-ui/views/show-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const UsuarioShow = () => {
  const { result: record } = useShow({});

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>{String(record?.name ?? "Usuário")}</CardTitle>
          <CardDescription>{String(record?.email ?? "")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="font-medium">ID</h4>
            <p className="text-muted-foreground">{String(record?.id ?? "")}</p>
          </div>
          <div>
            <h4 className="font-medium">Papel</h4>
            <p className="text-muted-foreground">{String(record?.role ?? "-")}</p>
          </div>
          <div>
            <h4 className="font-medium">Banido</h4>
            <p className="text-muted-foreground">
              {record?.banned ? "sim" : "não"}
            </p>
          </div>
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap">
            {JSON.stringify(record ?? {}, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </ShowView>
  );
};
