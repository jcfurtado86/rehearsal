import type { BaseRecord, DataProvider } from "@refinedev/core";
import simpleRestDataProvider from "@refinedev/simple-rest";
import axios, { isAxiosError } from "axios";
import { AUTH_API_ROOT, REST_API_URL } from "./constants";

const salaConfigResource = "sala_configuracao";
const apiConfigPath = "configuracao";
const usuariosResource = "usuarios";

const httpClient = axios.create({
  withCredentials: true,
});

const base = simpleRestDataProvider(REST_API_URL, httpClient);

function mapUsuarioSort(field: string | undefined): string | undefined {
  if (!field) return undefined;
  const m: Record<string, string> = {
    criadoEm: "createdAt",
    email: "email",
    name: "name",
    id: "id",
  };
  return m[field] ?? field;
}

function normalizeUsuario(record: unknown): BaseRecord {
  if (!record || typeof record !== "object") return { id: "" };
  const u = record as Record<string, unknown>;
  const id = u.id != null ? String(u.id) : "";
  return {
    ...u,
    id,
  } as BaseRecord;
}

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
    const { resource, pagination, sorters } = params;

    if (resource !== usuariosResource) {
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
    }

    const currentPage = pagination?.currentPage ?? 1;
    const pageSize = pagination?.pageSize ?? 10;
    const offset = (currentPage - 1) * pageSize;
    const qp = new URLSearchParams({
      limit: String(pageSize),
      offset: String(offset),
    });
    const sf = mapUsuarioSort(sorters?.[0]?.field);
    const order = sorters?.[0]?.order;
    if (sf) {
      qp.set("sortBy", sf);
      qp.set(
        "sortDirection",
        order === "desc" ? "desc" : "asc",
      );
    }

    try {
      const res = await httpClient.get(
        `${AUTH_API_ROOT}/admin/list-users?${qp.toString()}`,
      );
      const payload = res.data as {
        users?: unknown[];
        total?: number;
      };
      const list = payload.users ?? [];
      const total = Number(payload.total ?? list.length);

      return {
        data: list.map((u) => normalizeUsuario(u)),
        total,
      };
    } catch (e: unknown) {
      if (isAxiosError(e)) {
        const msg =
          typeof e.response?.data === "object" &&
          e.response.data &&
          "message" in e.response.data
            ? String((e.response.data as { message?: string }).message)
            : e.message;
        throw new Error(msg || `Request failed: ${e.response?.status}`);
      }
      throw e;
    }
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

    if (resource !== usuariosResource) return base.getOne(params);

    try {
      const res = await httpClient.get(
        `${AUTH_API_ROOT}/admin/get-user?id=${encodeURIComponent(String(id))}`,
      );
      return { data: normalizeUsuario(res.data) };
    } catch (e: unknown) {
      if (isAxiosError(e)) {
        const msg =
          typeof e.response?.data === "object" &&
          e.response.data &&
          "message" in e.response.data
            ? String((e.response.data as { message?: string }).message)
            : e.message;
        throw new Error(msg || `Request failed: ${e.response?.status}`);
      }
      throw e;
    }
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
    if (params.resource !== usuariosResource) {
      return base.getMany(params);
    }

    const results = await Promise.all(
      params.ids.map(async (rawId) => {
        const res = await httpClient.get(
          `${AUTH_API_ROOT}/admin/get-user?id=${encodeURIComponent(String(rawId))}`,
        );
        return normalizeUsuario(res.data);
      }),
    );

    return { data: results };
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

    if (params.resource !== usuariosResource) {
      return base.create(params);
    }

    const v = params.variables as Record<string, unknown>;
    const payload = {
      email: String(v.email ?? ""),
      name: String(v.name ?? ""),
      password: v.password ? String(v.password) : undefined,
      role: (v.role === "admin" ? "admin" : "user") as "admin" | "user",
    };
    const res = await httpClient.post(
      `${AUTH_API_ROOT}/admin/create-user`,
      payload,
    );
    const user = (
      typeof res.data === "object" && res.data != null && "user" in res.data
        ? (res.data as { user?: unknown }).user
        : res.data
    ) as unknown;

    return { data: normalizeUsuario(user) };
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

    if (resource !== usuariosResource) return base.update(params);

    const v = { ...(variables as Record<string, unknown>) };
    delete v.id;
    delete v.email;
    const data: Record<string, unknown> = {};
    if (v.name !== undefined) data.name = v.name;
    if (v.role !== undefined) data.role = v.role === "admin" ? "admin" : "user";
    if (v.banned !== undefined) data.banned = Boolean(v.banned);

    const res = await httpClient.post(`${AUTH_API_ROOT}/admin/update-user`, {
      userId: String(id),
      data,
    });

    return { data: normalizeUsuario(res.data) };
  },
  deleteOne: async (params) => {
    if (params.resource === salaConfigResource) {
      return base.deleteOne({
        ...params,
        resource: apiConfigPath,
      });
    }

    if (params.resource !== usuariosResource) {
      return base.deleteOne(params);
    }

    await httpClient.post(`${AUTH_API_ROOT}/admin/remove-user`, {
      userId: String(params.id),
    });

    return { data: { id: String(params.id) } as unknown as BaseRecord };
  },
} as DataProvider;
