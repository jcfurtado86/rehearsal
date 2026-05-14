import { useForm } from "@refinedev/react-hook-form";
import { useNavigate } from "react-router";

import { CreateView } from "@/components/refine-ui/views/create-view";
import { REST_API_URL } from "@/providers/constants";
import axios from "axios";
import {
  getAtividadeIds,
  SalaForm,
  toSalaConfiguracaoPayload,
  toSalaPayload,
} from "./form";

export const SalaCreate = () => {
  const navigate = useNavigate();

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

  async function onSubmit(values: Record<string, unknown>) {
    const salaResponse = await axios.post(`${REST_API_URL}/salas`, toSalaPayload(values));
    const salaId = String(salaResponse.data?.id ?? "");
    if (!salaId) return;

    await axios.post(
      `${REST_API_URL}/salas/${salaId}/configuracao`,
      toSalaConfiguracaoPayload(values),
    );
    await axios.put(`${REST_API_URL}/salas/${salaId}/atividades`, {
      atividadeIds: getAtividadeIds(values),
    });

    navigate(`/salas/show/${salaId}`);
  }

  return (
    <CreateView>
      <SalaForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Criar sala"
        onCancel={() => navigate(-1)}
      />
    </CreateView>
  );
};
