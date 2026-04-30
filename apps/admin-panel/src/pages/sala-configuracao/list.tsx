import { useTable } from "@refinedev/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import React from "react";

import { DeleteButton } from "@/components/refine-ui/buttons/delete";
import { EditButton } from "@/components/refine-ui/buttons/edit";
import { ShowButton } from "@/components/refine-ui/buttons/show";
import { DataTable } from "@/components/refine-ui/data-table/data-table";
import { ListView } from "@/components/refine-ui/views/list-view";

type SalaConfigRow = {
  id: string;
  salaId: string;
  avatarId: string;
  modo: string;
  criadoEm?: string;
};

export const SalaConfiguracaoList = () => {
  const columns = React.useMemo(() => {
    const columnHelper = createColumnHelper<SalaConfigRow>();

    return [
      columnHelper.accessor("salaId", {
        id: "salaId",
        header: "Sala (ID)",
        enableSorting: true,
      }),
      columnHelper.accessor("avatarId", {
        id: "avatarId",
        header: "Avatar",
        enableSorting: false,
      }),
      columnHelper.accessor("modo", {
        id: "modo",
        header: "Modo",
      }),
      columnHelper.accessor("criadoEm", {
        id: "criadoEm",
        header: "Criada em",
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
            <EditButton recordItemId={row.original.salaId} size="sm" />
            <ShowButton recordItemId={row.original.salaId} size="sm" />
            <DeleteButton recordItemId={row.original.salaId} size="sm" />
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
      resource: "sala_configuracao",
      syncWithLocation: true,
    },
  });

  return (
    <ListView>
      <DataTable table={table} />
    </ListView>
  );
};
