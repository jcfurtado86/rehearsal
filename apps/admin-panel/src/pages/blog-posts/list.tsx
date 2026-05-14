import { useTable } from "@refinedev/react-table";
import type { Sala } from "@talkora/shared";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";
import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView, ListViewHeader } from "@/components/refine-ui/views/list-view";
import { Badge } from "@/components/ui/badge";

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
        header: "Duração",
        enableSorting: true,
        cell: ({ getValue }) => {
          const value = getValue();
          return value == null ? "Sem limite" : `${value} min`;
        },
      }),
      columnHelper.accessor("pausada", {
        id: "pausada",
        header: "Pausada",
        enableSorting: true,
        cell: ({ getValue }) => (
          <Badge variant={getValue() ? "destructive" : "outline"}>
            {getValue() ? "Sim" : "Não"}
          </Badge>
        ),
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
        header: "Ações",
        cell: ({ row }) => (
          <div className="flex gap-2">
            <EditButton recordItemId={row.original.id} size="sm" />
            <ShowButton recordItemId={row.original.id} size="sm" />
            <DeleteButton recordItemId={row.original.id} size="sm" />
          </div>
        ),
        enableSorting: false,
        size: 280,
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
      <ListViewHeader />
      <DataTable table={table} />
    </ListView>
  );
};
