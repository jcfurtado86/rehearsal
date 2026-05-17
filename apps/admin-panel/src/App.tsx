import { Refine } from "@refinedev/core";
import { DevtoolsPanel, DevtoolsProvider } from "@refinedev/devtools";
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar";

import routerProvider, {
  DocumentTitleHandler,
  NavigateToResource,
  UnsavedChangesNotifier,
} from "@refinedev/react-router";
import { BrowserRouter, Route, Routes } from "react-router";
import { ClipboardList, DoorOpen, MessageSquare, MessageSquareText, Settings } from "lucide-react";
import "./App.css";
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
                    icon: <DoorOpen className="h-4 w-4" />,
                    label: "Salas",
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
                    icon: <ClipboardList className="h-4 w-4" />,
                    label: "Atividades",
                  },
                },
                {
                  name: "sala_configuracao",
                  edit: "/salas/:id/configuracao",
                  show: "/configuracao/show/:id",
                  meta: {
                    canDelete: true,
                    icon: <Settings className="h-4 w-4" />,
                    label: "Configuração da Sala",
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
                    icon: <MessageSquare className="h-4 w-4" />,
                    label: "Mensagens",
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
                <Route element={<Layout />}>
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
                </Route>
              </Routes>

              <Toaster />
              <RefineKbar />
              <UnsavedChangesNotifier />
              <DocumentTitleHandler
                handler={({ autoGeneratedTitle }) => {
                  const title = autoGeneratedTitle.replace(" | Refine", "").replace(/^Refine$/, "");
                  return title ? `${title} | Talkora Admin` : "Talkora Admin";
                }}
              />
            </Refine>
          </DevtoolsProvider>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  );
}

export default App;
