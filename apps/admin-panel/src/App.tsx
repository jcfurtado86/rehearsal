import { GitHubBanner, Refine } from "@refinedev/core";
import { DevtoolsPanel, DevtoolsProvider } from "@refinedev/devtools";
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar";

import routerProvider, {
  DocumentTitleHandler,
  NavigateToResource,
  UnsavedChangesNotifier,
} from "@refinedev/react-router";
import { BrowserRouter, Outlet, Route, Routes } from "react-router";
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
import { SalaConfiguracaoEdit } from "./pages/sala-configuracao";
import { dataProvider } from "./providers/data";

function App() {
  return (
    <BrowserRouter>
      <GitHubBanner />
      <RefineKbarProvider>
        <ThemeProvider>
          <DevtoolsProvider>
            <Refine
              notificationProvider={useNotificationProvider()}
              routerProvider={routerProvider}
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
                  edit: "/salas/:id/configuracao",
                  meta: {
                    canDelete: true,
                  },
                },
              ]}
              options={{
                syncWithLocation: true,
                warnWhenUnsavedChanges: true,
                projectId: "fzOyJs-mBJ88K-isctFa",
              }}
            >
              <Routes>
                <Route
                  element={
                    <Layout>
                      <Outlet />
                    </Layout>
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
                  <Route
                    path="/salas/:id/configuracao"
                    element={<SalaConfiguracaoEdit />}
                  />
                  <Route path="*" element={<ErrorComponent />} />
                </Route>
              </Routes>

              <Toaster />
              <RefineKbar />
              <UnsavedChangesNotifier />
              <DocumentTitleHandler />
            </Refine>
            <DevtoolsPanel />
          </DevtoolsProvider>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
