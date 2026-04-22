import { useTable } from "@refinedev/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";
import { Link } from "react-router";

import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView } from "@/components/refine-ui/views/list-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Sala = {
  id: string;
  nome: string;
  donoId: string;
  duracaoMinutos: number | null;
  ativo: boolean;
  criadoEm: string;
};

export const SalaList = () => {
  const columns = React.useMemo(() => {
    const columnHelper = createColumnHelper<Sala>();

    return [
      columnHelper.accessor("id", {
        id: "id",
        header: "ID",
        enableSorting: false,
      }),
      columnHelper.accessor("nome", {
        id: "nome",
        header: "Nome",
        enableSorting: true,
      }),
      columnHelper.accessor("donoId", {
        id: "donoId",
        header: "Dono",
        enableSorting: true,
      }),
      columnHelper.accessor("duracaoMinutos", {
        id: "duracaoMinutos",
        header: "Duração (min)",
        enableSorting: true,
        cell: ({ getValue }) => getValue() ?? "-",
      }),
      columnHelper.accessor("ativo", {
        id: "ativo",
        header: "Ativa",
        enableSorting: true,
        cell: ({ getValue }) => {
          const ativo = getValue();
          return (
            <Badge variant={ativo ? "default" : "secondary"}>
              {ativo ? "Sim" : "Não"}
            </Badge>
          );
        },
      }),
      columnHelper.accessor("criadoEm", {
        id: "criadoEm",
        header: "Criada em",
        enableSorting: true,
        cell: ({ getValue }) => {
          const date = getValue();
          return date ? new Date(date).toLocaleDateString() : "-";
        },
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to={`/salas/${row.original.id}/configuracao`}>Config</Link>
            </Button>
            <EditButton recordItemId={row.original.id} size="sm" />
            <ShowButton recordItemId={row.original.id} size="sm" />
            <DeleteButton recordItemId={row.original.id} size="sm" />
          </div>
        ),
        enableSorting: false,
        size: 360,
      }),
    ];
  }, []);

  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "salas",
      syncWithLocation: true,
    },
  });

  return (
    <ListView>
      <DataTable table={table} />
    </ListView>
  );
};
