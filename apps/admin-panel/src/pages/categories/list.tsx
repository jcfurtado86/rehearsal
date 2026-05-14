import { useTable } from "@refinedev/react-table";
import type { Atividade } from "@talkora/shared";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";

import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView, ListViewHeader } from "@/components/refine-ui/views/list-view";
import { getTipoAtividadeLabel } from "./tipo-labels";

export const AtividadeList = () => {
  const columns = React.useMemo(() => {
    const columnHelper = createColumnHelper<Atividade>();

    return [
      columnHelper.accessor("id", {
        id: "id",
        header: "ID",
        enableSorting: false,
      }),
      columnHelper.accessor("salaId", {
        id: "salaId",
        header: "Sala",
        enableSorting: true,
      }),
      columnHelper.accessor("titulo", {
        id: "titulo",
        header: "Título",
        enableSorting: true,
      }),
      columnHelper.accessor("tipo", {
        id: "tipo",
        header: "Tipo",
        enableSorting: true,
        cell: ({ getValue }) => getTipoAtividadeLabel(getValue()),
      }),
      columnHelper.accessor("ordem", {
        id: "ordem",
        header: "Ordem",
        enableSorting: true,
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
            <EditButton recordItemId={row.original.id} size="sm" />
            <ShowButton recordItemId={row.original.id} size="sm" />
            <DeleteButton recordItemId={row.original.id} size="sm" />
          </div>
        ),
        enableSorting: false,
        size: 290,
      }),
    ];
  }, []);

  const table = useTable({
    columns,
    refineCoreProps: {
      resource: "atividades",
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
