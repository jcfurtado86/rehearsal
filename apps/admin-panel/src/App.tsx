import { Authenticated, Refine } from "@refinedev/core";
import type { AuthProvider } from "@refinedev/core";
import { DevtoolsPanel, DevtoolsProvider } from "@refinedev/devtools";
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar";

import routerProvider, {
  DocumentTitleHandler,
  NavigateToResource,
  UnsavedChangesNotifier,
} from "@refinedev/react-router";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import { MessageSquareText } from "lucide-react";
import "./App.css";
import { ErrorComponent } from "./components/refine-ui/layout/error-component";
import { Layout } from "./components/refine-ui/layout/layout";
import { Toaster } from "./components/refine-ui/notification/toaster";
import { useNotificationProvider } from "./components/refine-ui/notification/use-notification-provider";
import { ThemeProvider } from "./components/refine-ui/theme/theme-provider";
import {
  SalaCreate,
  SalaEdit,
  SalaList,
  SalaShow,
} from "./pages/blog-posts";
import {
  AtividadeCreate,
  AtividadeEdit,
  AtividadeList,
  AtividadeShow,
} from "./pages/categories";
import {
  SalaConfiguracaoEdit,
  SalaConfiguracaoList,
  SalaConfiguracaoShow,
} from "./pages/sala-configuracao";
import {
  MensagemCreate,
  MensagemEdit,
  MensagemList,
  MensagemShow,
} from "./pages/mensagens";
import {
  UsuarioCreate,
  UsuarioEdit,
  UsuarioList,
  UsuarioShow,
} from "./pages/usuarios";
import { ForgotPassword } from "./pages/forgot-password";
import { Login } from "./pages/login";
import { Register } from "./pages/register";
import { authProvider } from "./providers/auth-provider";
import { dataProvider } from "./providers/data";

function App() {
  return (
    <BrowserRouter>
      <RefineKbarProvider>
        <ThemeProvider>
          <DevtoolsProvider>
            <Refine
              notificationProvider={useNotificationProvider()}
              routerProvider={routerProvider}
              authProvider={authProvider as AuthProvider}
              dataProvider={dataProvider as any}
              resources={[
                {
                  name: "salas",
                  list: "/salas",
                  create: "/salas/create",
                  edit: "/salas/edit/:id",
                  show: "/salas/show/:id",
                  meta: {
                    canDelete: true,
                  },
                },
                {
                  name: "atividades",
                  list: "/atividades",
                  create: "/atividades/create",
                  edit: "/atividades/edit/:id",
                  show: "/atividades/show/:id",
                  meta: {
                    canDelete: true,
                  },
                },
                {
                  name: "sala_configuracao",
                  list: "/configuracao",
                  edit: "/salas/:id/configuracao",
                  show: "/configuracao/show/:id",
                  meta: {
                    canDelete: true,
                  },
                },
                {
                  name: "mensagens",
                  list: "/mensagens",
                  create: "/mensagens/create",
                  edit: "/mensagens/edit/:id",
                  show: "/mensagens/show/:id",
                  meta: {
                    canDelete: true,
                  },
                },
                {
                  name: "usuarios",
                  list: "/usuarios",
                  create: "/usuarios/create",
                  edit: "/usuarios/edit/:id",
                  show: "/usuarios/show/:id",
                  meta: {
                    canDelete: true,
                  },
                },
              ]}
              options={{
                syncWithLocation: true,
                warnWhenUnsavedChanges: true,
                projectId: "fzOyJs-mBJ88K-isctFa",
                title: {
                  text: "Talkora Admin",
                  icon: <MessageSquareText className="h-5 w-5 text-primary" />,
                },
              }}
            >
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route
                  element={
                    <Authenticated
                      key="authenticated"
                      fallback={<Navigate to="/login" replace />}
                    >
                      <Layout>
                        <Outlet />
                      </Layout>
                    </Authenticated>
                  }
                >
                  <Route
                    index
                    element={<NavigateToResource resource="salas" />}
                  />
                  <Route path="/salas">
                    <Route index element={<SalaList />} />
                    <Route path="create" element={<SalaCreate />} />
                    <Route path="edit/:id" element={<SalaEdit />} />
                    <Route path="show/:id" element={<SalaShow />} />
                  </Route>
                  <Route path="/atividades">
                    <Route index element={<AtividadeList />} />
                    <Route path="create" element={<AtividadeCreate />} />
                    <Route path="edit/:id" element={<AtividadeEdit />} />
                    <Route path="show/:id" element={<AtividadeShow />} />
                  </Route>
                  <Route path="/configuracao">
                    <Route index element={<SalaConfiguracaoList />} />
                    <Route path="show/:id" element={<SalaConfiguracaoShow />} />
                  </Route>
                  <Route
                    path="/salas/:id/configuracao"
                    element={<SalaConfiguracaoEdit />}
                  />
                  <Route path="/mensagens">
                    <Route index element={<MensagemList />} />
                    <Route path="create" element={<MensagemCreate />} />
                    <Route path="edit/:id" element={<MensagemEdit />} />
                    <Route path="show/:id" element={<MensagemShow />} />
                  </Route>
                  <Route path="/usuarios">
                    <Route index element={<UsuarioList />} />
                    <Route path="create" element={<UsuarioCreate />} />
                    <Route path="edit/:id" element={<UsuarioEdit />} />
                    <Route path="show/:id" element={<UsuarioShow />} />
                  </Route>
                  <Route path="*" element={<ErrorComponent />} />
                </Route>
              </Routes>

              <Toaster />
              <RefineKbar />
              <UnsavedChangesNotifier />
              <DocumentTitleHandler
                handler={({ autoGeneratedTitle }) =>
                  autoGeneratedTitle
                    ? `${autoGeneratedTitle} | Talkora Admin`
                    : "Talkora Admin"
                }
              />
            </Refine>
            <DevtoolsPanel />
          </DevtoolsProvider>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
