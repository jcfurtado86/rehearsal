import { useForm } from "@refinedev/react-hook-form";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";

import { EditView } from "@/components/refine-ui/views/edit-view";
import { REST_API_URL } from "@/providers/constants";
import axios from "axios";
import {
  getAtividadeIds,
  SalaForm,
  toSalaConfiguracaoPayload,
  toSalaPayload,
} from "./form";

export const SalaEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [hydrated, setHydrated] = useState(false);

  const { ...form } = useForm({
    refineCoreProps: {},
    defaultValues: {
      duracaoMinutos: 0,
      pausada: false,
      ativo: true,
      modo: "api",
      microfonePermitido: true,
      pontuacaoHabilitada: false,
      configExtra: "{}",
      atividadeIds: [],
    },
  });

  useEffect(() => {
    if (!id || hydrated) return;

    void Promise.all([
      axios.get(`${REST_API_URL}/salas/${id}`),
      axios.get(`${REST_API_URL}/salas/${id}/configuracao`).catch(() => ({ data: null })),
      axios.get(`${REST_API_URL}/salas/${id}/atividades`),
    ]).then(([salaResponse, configResponse, atividadesResponse]) => {
      const sala = salaResponse.data ?? {};
      const config = configResponse.data ?? {};
      const atividades = Array.isArray(atividadesResponse.data)
        ? atividadesResponse.data
        : [];

      form.reset({
        nome: sala.nome ?? "",
        donoId: sala.donoId ?? "",
        codigoConvite: sala.codigoConvite ?? "",
        duracaoMinutos: sala.duracaoMinutos ?? 0,
        pausada: Boolean(sala.pausada),
        ativo: sala.ativo == null ? true : Boolean(sala.ativo),
        avatarId: config.avatarId ?? "",
        promptSistema: config.promptSistema ?? "",
        imagemFundo: config.imagemFundo ?? "",
        modo: config.modo ?? "api",
        microfonePermitido:
          config.microfonePermitido == null
            ? true
            : Boolean(config.microfonePermitido),
        pontuacaoHabilitada: Boolean(config.pontuacaoHabilitada),
        configExtra: JSON.stringify(config.configExtra ?? {}, null, 2),
        atividadeIds: atividades.map((atividade: { id: unknown }) =>
          String(atividade.id),
        ),
      } as any);
      setHydrated(true);
    });
  }, [form, hydrated, id]);

  async function onSubmit(values: Record<string, unknown>) {
    if (!id) return;

    await axios.patch(`${REST_API_URL}/salas/${id}`, toSalaPayload(values));
    await axios.post(
      `${REST_API_URL}/salas/${id}/configuracao`,
      toSalaConfiguracaoPayload(values),
    );
    await axios.put(`${REST_API_URL}/salas/${id}/atividades`, {
      atividadeIds: getAtividadeIds(values),
    });

    navigate(`/salas/show/${id}`);
  }

  return (
    <EditView>
      <SalaForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Atualizar sala"
        onCancel={() => navigate(-1)}
      />
    </EditView>
  );
};
