"use client";

import {
  Breadcrumb as ShadcnBreadcrumb,
  BreadcrumbItem as ShadcnBreadcrumbItem,
  BreadcrumbList as ShadcnBreadcrumbList,
  BreadcrumbLink as ShadcnBreadcrumbLink,
  BreadcrumbPage as ShadcnBreadcrumbPage,
  BreadcrumbSeparator as ShadcnBreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  useBreadcrumb,
  useLink,
} from "@refinedev/core";
import { Fragment, useMemo } from "react";

export function Breadcrumb() {
  const Link = useLink();
  const { breadcrumbs } = useBreadcrumb();

  const breadCrumbItems = useMemo(() => {
    const list: {
      key: string;
      href: string;
      Component: React.ReactNode;
    }[] = [];

    list.push({
      key: "breadcrumb-item-home",
      href: "/",
      Component: (
        <ShadcnBreadcrumbLink asChild>
          <Link to="/" className="font-medium">
            Talkora
          </Link>
        </ShadcnBreadcrumbLink>
      ),
    });

    for (const { label, href } of breadcrumbs) {
      list.push({
        key: `breadcrumb-item-${label}`,
        href: href ?? "",
        Component: href ? (
          <ShadcnBreadcrumbLink asChild>
            <Link to={href}>{formatBreadcrumbLabel(label)}</Link>
          </ShadcnBreadcrumbLink>
        ) : (
          <span>{formatBreadcrumbLabel(label)}</span>
        ),
      });
    }

    return list;
  }, [breadcrumbs, Link]);

  return (
    <ShadcnBreadcrumb>
      <ShadcnBreadcrumbList className="flex-nowrap gap-1.5 text-xs">
        {breadCrumbItems.map((item, index) => {
          if (index === breadCrumbItems.length - 1) {
            return (
              <ShadcnBreadcrumbPage key={item.key} className="truncate">
                {item.Component}
              </ShadcnBreadcrumbPage>
            );
          }

          return (
            <Fragment key={item.key}>
              <ShadcnBreadcrumbItem key={item.key}>
                {item.Component}
              </ShadcnBreadcrumbItem>
              <ShadcnBreadcrumbSeparator />
            </Fragment>
          );
        })}
      </ShadcnBreadcrumbList>
    </ShadcnBreadcrumb>
  );
}

function formatBreadcrumbLabel(label: React.ReactNode) {
  if (typeof label !== "string") {
    return label;
  }

  const normalized = label.replace(/[_-]+/g, " ").trim().toLowerCase();
  const knownLabels: Record<string, string> = {
    atividades: "Atividades",
    configuracao: "Configuracao",
    create: "Criar",
    mensagens: "Mensagens",
    salas: "Salas",
    "sala configuracao": "Configuracao da sala",
  };

  return (
    knownLabels[normalized] ??
    normalized.replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

Breadcrumb.displayName = "Breadcrumb";
