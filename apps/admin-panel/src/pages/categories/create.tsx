import { useForm } from "@refinedev/react-hook-form";
import { useNavigate } from "react-router";

import { CreateView } from "@/components/refine-ui/views/create-view";
import {
  AtividadeForm,
  buildConfigAtividade,
  reorderExistingAtividade,
} from "./form";

export const AtividadeCreate = () => {
  const navigate = useNavigate();

  const {
    refineCore: { onFinish },
    ...form
  } = useForm({
    refineCoreProps: {},
  });

  async function onSubmit(values: Record<string, unknown>) {
    const ordem =
      values.ordem === "" || values.ordem == null ? 0 : Number(values.ordem);
    const result = await onFinish({
      salaId: values.salaId,
      titulo: values.titulo,
      tipo: values.tipo || "texto_com_pergunta",
      ordem,
      configAtividade: buildConfigAtividade(values),
    });

    const createdId = String((result as { data?: { id?: unknown } })?.data?.id ?? "");
    const salaId = String(values.salaId ?? "");
    if (createdId && salaId) {
      await reorderExistingAtividade(salaId, createdId, ordem);
    }
  }

  return (
    <CreateView>
      <AtividadeForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Create"
        onCancel={() => navigate(-1)}
      />
    </CreateView>
  );
};
