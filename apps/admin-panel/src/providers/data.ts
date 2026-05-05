import type { BaseRecord, DataProvider } from "@refinedev/core";
import simpleRestDataProvider from "@refinedev/simple-rest";
import axios, { isAxiosError } from "axios";
import { REST_API_URL } from "./constants";

const salaConfigResource = "sala_configuracao";
const apiConfigPath = "configuracao";

const httpClient = axios.create({
  withCredentials: true,
});

const base = simpleRestDataProvider(REST_API_URL, httpClient);

function isMissingConfig(e: unknown): boolean {
  return isAxiosError(e) && e.response?.status === 404;
}

function configStub(salaId: string): BaseRecord {
  return {
    id: salaId,
    salaId,
    avatarId: "",
    promptSistema: "",
    modo: "api",
    configExtra: {},
    microfonePermitido: true,
    pontuacaoHabilitada: false,
  };
}

export const dataProvider = {
  ...base,
  getList: async (params) => {
    const { resource } = params;

    if (resource === salaConfigResource) {
      const r = await base.getList({
        ...params,
        resource: apiConfigPath,
      });
      const rows = Array.isArray(r.data) ? r.data : [];
      return {
        ...r,
        data: rows.map((row: BaseRecord) => ({
          ...row,
          id: String(row.id ?? row.salaId ?? ""),
        })),
      };
    }

    return base.getList(params);
  },
  getOne: async (params) => {
    const { resource, id } = params;

    if (resource === salaConfigResource) {
      try {
        const r = await base.getOne({
          ...params,
          resource: apiConfigPath,
          id,
        });
        const d = r.data as BaseRecord;
        return {
          data: {
            ...d,
            id: String(d.id ?? d.salaId ?? id),
          },
        };
      } catch (e: unknown) {
        if (isMissingConfig(e)) {
          const salaId = String(id);
          return { data: configStub(salaId) };
        }
        throw e;
      }
    }

    return base.getOne(params);
  },
  getMany: async (params) => {
    if (params.resource === salaConfigResource) {
      const r = await base.getMany({
        ...params,
        resource: apiConfigPath,
      });
      const rows = Array.isArray(r.data) ? r.data : [];
      return {
        ...r,
        data: rows.map((row: BaseRecord) => ({
          ...row,
          id: String(row.id ?? row.salaId ?? ""),
        })),
      };
    }
    return base.getMany(params);
  },
  create: async (params) => {
    if (params.resource === salaConfigResource) {
      const r = await base.create({
        ...params,
        resource: apiConfigPath,
      });
      const d = r.data as BaseRecord;
      return {
        data: {
          ...d,
          id: String(d.id ?? d.salaId ?? ""),
        },
      };
    }
    return base.create(params);
  },
  update: async (params) => {
    const { resource, id, variables } = params;

    if (resource === salaConfigResource) {
      const payload = { ...(variables as Record<string, unknown>) };
      delete payload.id;
      delete payload.salaId;
      return base.update({
        ...params,
        resource: apiConfigPath,
        id,
        variables: payload,
      });
    }
    return base.update(params);
  },
  deleteOne: async (params) => {
    if (params.resource === salaConfigResource) {
      return base.deleteOne({
        ...params,
        resource: apiConfigPath,
      });
    }
    return base.deleteOne(params);
  },
} as DataProvider;
