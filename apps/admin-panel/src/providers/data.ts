import type { DataProvider } from "@refinedev/core";
import simpleRestDataProvider from "@refinedev/simple-rest";
import { API_URL } from "./constants";

const base = simpleRestDataProvider(API_URL);
const salaConfigResource = "sala_configuracao";

async function requestJson(
  path: string,
  init?: RequestInit,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${API_URL}/${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

export const dataProvider: DataProvider = {
  ...base,
  getOne: async ({ resource, id, meta }) => {
    if (resource !== salaConfigResource) {
      return base.getOne({ resource, id, meta });
    }

    const salaId = String(id);
    try {
      const data = await requestJson(`salas/${salaId}/configuracao`);
      return { data: { ...data, id: salaId } as any };
    } catch {
      return {
        data: {
          id: salaId,
          salaId,
          avatarId: "",
          promptSistema: "",
          modo: "api",
          configExtra: {},
          microfonePermitido: true,
          pontuacaoHabilitada: false,
        } as any,
      };
    }
  },
  update: async ({ resource, id, variables, meta }) => {
    if (resource !== salaConfigResource) {
      return base.update({ resource, id, variables, meta });
    }

    const salaId = String(id);
    const payload = { ...(variables as Record<string, unknown>) };
    delete payload.id;
    delete payload.salaId;

    const data = await requestJson(`salas/${salaId}/configuracao`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data: { ...data, id: salaId } as any };
  },
  create: async ({ resource, variables, meta }) => {
    if (resource !== salaConfigResource) {
      return base.create({ resource, variables, meta });
    }

    const payload = { ...(variables as Record<string, unknown>) };
    const salaId = String(payload.salaId ?? payload.id ?? "");
    delete payload.id;
    delete payload.salaId;

    const data = await requestJson(`salas/${salaId}/configuracao`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data: { ...data, id: salaId } as any };
  },
  deleteOne: async ({ resource, id, variables, meta }) => {
    if (resource !== salaConfigResource) {
      return base.deleteOne({ resource, id, variables, meta });
    }

    const salaId = String(id);
    const data = await requestJson(`salas/${salaId}/configuracao`, {
      method: "DELETE",
    });
    return { data: { ...data, id: salaId } as any };
  },
};
