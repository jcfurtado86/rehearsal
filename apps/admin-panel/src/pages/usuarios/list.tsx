import { useTable } from "@refinedev/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";

import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView } from "@/components/refine-ui/views/list-view";

type UsuarioRecord = {
  id: string;
  email?: string;
  name?: string;
  role?: string;
  banned?: boolean | null;
};

export const UsuarioList = () => {
  const columns = React.useMemo(() => {
    const columnHelper = createColumnHelper<UsuarioRecord>();

    return [
      columnHelper.accessor("id", {
        id: "id",
        header: "ID",
        enableSorting: false,
      }),
      columnHelper.accessor("email", {
        id: "email",
        header: "E-mail",
        enableSorting: true,
      }),
      columnHelper.accessor("name", {
        id: "name",
        header: "Nome",
        enableSorting: true,
      }),
      columnHelper.accessor("role", {
        id: "role",
        header: "Papel",
        enableSorting: true,
      }),
      columnHelper.accessor("banned", {
        id: "banned",
        header: "Banido",
        cell: ({ getValue }) => (getValue() ? "sim" : "não"),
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
      resource: "usuarios",
      syncWithLocation: true,
    },
  });

  return (
    <ListView>
      <DataTable table={table} />
    </ListView>
  );
};
