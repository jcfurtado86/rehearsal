import { ApiConnectionStatus } from "@/components/refine-ui/layout/api-connection-status";
import { Breadcrumb } from "@/components/refine-ui/layout/breadcrumb";
import { ThemeToggle } from "@/components/refine-ui/theme/theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useBreadcrumb } from "@refinedev/core";
import type React from "react";

export const Header = () => {
  const { breadcrumbs } = useBreadcrumb();

  const currentPage = formatPageTitle(
    breadcrumbs.length > 0
      ? breadcrumbs[breadcrumbs.length - 1]?.label
      : undefined
  );

  return (
    <header
      className={cn(
        "sticky",
        "top-0",
        "z-40",
        "flex",
        "min-h-16",
        "shrink-0",
        "items-center",
        "gap-2",
        "border-b",
        "border-border",
        "bg-background/95",
        "px-3",
        "backdrop-blur",
        "md:px-4"
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <SidebarTrigger className="size-9 shrink-0 rounded-md border border-border bg-background shadow-xs" />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold leading-tight text-foreground md:text-base">
            {currentPage}
          </h1>
          <div className="mt-0.5 hidden min-w-0 text-xs text-muted-foreground md:block">
            <Breadcrumb />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ApiConnectionStatus compact labelClassName="hidden lg:inline" />
        <ThemeToggle className="h-9 w-9" />
      </div>
    </header>
  );
};

function formatPageTitle(label: React.ReactNode) {
  if (typeof label !== "string" || label.trim().length === 0) {
    return "Dashboard";
  }

  const normalized = label.replace(/[_-]+/g, " ").trim().toLowerCase();
  const knownLabels: Record<string, string> = {
    atividades: "Atividades",
    configuracao: "Configuracao",
    mensagens: "Mensagens",
    salas: "Salas",
    "sala configuracao": "Configuracao da sala",
  };

  return (
    knownLabels[normalized] ??
    normalized.replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

Header.displayName = "Header";
