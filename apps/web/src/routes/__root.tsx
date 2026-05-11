/// <reference types="vite/client" />

import { TanStackDevtools } from "@tanstack/react-devtools";
import { QueryClient } from "@tanstack/react-query";
import {
	Link,
	createRootRoute,
	isNotFound,
	HeadContent,
	Outlet,
	Scripts,
	type ErrorComponentProps,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";
import * as TanStackQueryProvider from "../integrations/tanstack-query/root-provider.tsx";

// Import CSS as URL for SSR injection via <link> tag
import appCss from "../styles.css?url";

// Create a single QueryClient instance
const queryClient = new QueryClient();

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Talkora" },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", href: "/favicon.ico" },
		],
	}),
	shellComponent: RootDocument,
	component: RootComponent,
	errorComponent: RootErrorComponent,
	notFoundComponent: RootNotFoundComponent,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="pt-BR">
			<head>
				<script src="https://unpkg.com/react-scan/dist/auto.global.js" />

				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function RootComponent() {
	return (
		<TanStackQueryProvider.Provider queryClient={queryClient}>
			<TooltipProvider>
				<Outlet />
			</TooltipProvider>
			<TanStackDevtools
				config={{
					position: "bottom-right",
				}}
				plugins={[
					{
						name: "Tanstack Router",
						render: <TanStackRouterDevtoolsPanel />,
					},
					TanStackQueryDevtools,
				]}
			/>
		</TanStackQueryProvider.Provider>
	);
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
	if (isNotFound(error)) {
		return (
			<ErrorScreen
				title="Página não encontrada"
				description="A página que você tentou acessar não existe."
				detail={error.message}
				actions={
					<Button asChild>
						<Link to="/">Ir para início</Link>
					</Button>
				}
			/>
		);
	}

	const detail =
		error instanceof Error
			? error.message || "Ocorreu um erro inesperado."
			: "Ocorreu um erro inesperado.";

	return (
		<ErrorScreen
			title="Algo deu errado"
			description="Não foi possível concluir esta ação."
			detail={detail}
			actions={
				<div className="flex flex-wrap items-center justify-center gap-2">
					<Button type="button" onClick={reset}>
						Tentar novamente
					</Button>
					<Button asChild variant="outline">
						<Link to="/">Ir para início</Link>
					</Button>
				</div>
			}
		/>
	);
}

function RootNotFoundComponent() {
	return (
		<ErrorScreen
			title="Página não encontrada"
			description="A rota solicitada não foi encontrada."
			actions={
				<Button asChild>
					<Link to="/">Ir para início</Link>
				</Button>
			}
		/>
	);
}

function ErrorScreen({
	title,
	description,
	detail,
	actions,
}: {
	title: string;
	description: string;
	detail?: string;
	actions: React.ReactNode;
}) {
	return (
		<div className="flex min-h-dvh items-center justify-center bg-background px-6 py-10">
			<div className="w-full max-w-xl rounded-2xl border border-border bg-card p-8 shadow-sm">
				<h1 className="font-slab text-2xl font-bold tracking-tight text-foreground">
					{title}
				</h1>
				<p className="mt-3 font-sans text-sm text-muted-foreground">
					{description}
				</p>
				{detail ? (
					<p className="mt-4 rounded-md border border-border/60 bg-secondary/40 px-3 py-2 font-mono text-xs text-foreground/80">
						{detail}
					</p>
				) : null}
				<div className="mt-6">{actions}</div>
			</div>
		</div>
	);
}
