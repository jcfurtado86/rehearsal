import { useShow } from "@refinedev/core";
import { Link } from "react-router";

import { ShowView } from "@/components/refine-ui/views/show-view";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const SalaShow = () => {
  const { result: record } = useShow({});

  return (
    <ShowView>
      <Card>
        <CardHeader>
          <CardTitle>{record?.nome}</CardTitle>
          <CardDescription>ID: {record?.id}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="text-sm font-medium mb-2">Dono</h4>
            <p className="text-sm text-muted-foreground">{record?.donoId}</p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Duração (min)</h4>
            <p className="text-sm text-muted-foreground">
              {record?.duracaoMinutos ?? "-"}
            </p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Pausada</h4>
            <p className="text-sm text-muted-foreground">
              {record?.pausada ? "Sim" : "Não"}
            </p>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-2">Ativa</h4>
            <p className="text-sm text-muted-foreground">
              {record?.ativo ? "Sim" : "Não"}
            </p>
          </div>
          <Separator />
          <Button asChild>
            <Link to={`/salas/${record?.id}/configuracao`}>
              Configurar Prompt/Avatar
            </Link>
          </Button>
        </CardContent>
      </Card>
    </ShowView>
  );
};
