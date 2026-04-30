import { useTable } from "@refinedev/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";

import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView } from "@/components/refine-ui/views/list-view";

type Mensagem = {
  id: string;
  salaId: string;
  role: string;
  content: string;
  createdAt?: string;
};

export const MensagemList = () => {
  const columns = React.useMemo(() => {
    const columnHelper = createColumnHelper<Mensagem>();

    return [
      columnHelper.accessor("id", {
        id: "id",
        header: "ID",
        enableSorting: false,
      }),
      columnHelper.accessor("salaId", {
        id: "salaId",
        header: "Sala",
      }),
      columnHelper.accessor("role", {
        id: "role",
        header: "Papel",
      }),
      columnHelper.accessor("content", {
        id: "content",
        header: "Conteúdo",
        cell: ({ getValue }) => {
          const t = String(getValue() ?? "");
          return t.length > 80 ? `${t.slice(0, 80)}…` : t || "-";
        },
      }),
      columnHelper.accessor("createdAt", {
        id: "createdAt",
        header: "Criado em",
        cell: ({ getValue }) => {
          const v = getValue();
          return v ? new Date(v).toLocaleString() : "-";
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
      resource: "mensagens",
      syncWithLocation: true,
    },
  });

  return (
    <ListView>
      <DataTable table={table} />
    </ListView>
  );
};
