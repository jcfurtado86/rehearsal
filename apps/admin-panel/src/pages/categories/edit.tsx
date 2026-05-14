import { useForm } from "@refinedev/react-hook-form";
import { useNavigate, useParams } from "react-router";

import { EditView } from "@/components/refine-ui/views/edit-view";
import {
  AtividadeForm,
  buildConfigAtividade,
  reorderExistingAtividade,
} from "./form";

export const AtividadeEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const {
    refineCore: { onFinish },
    ...form
  } = useForm({
    refineCoreProps: {},
  });

  async function onSubmit(values: Record<string, unknown>) {
    const ordem =
      values.ordem === "" || values.ordem == null ? 0 : Number(values.ordem);
    await onFinish({
      salaId: values.salaId,
      titulo: values.titulo,
      tipo: values.tipo || "texto_com_pergunta",
      ordem,
      configAtividade: buildConfigAtividade(values),
    });

    const salaId = String(values.salaId ?? "");
    if (id && salaId) {
      await reorderExistingAtividade(salaId, id, ordem);
    }
  }

  return (
    <EditView>
      <AtividadeForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Update"
        onCancel={() => navigate(-1)}
        currentAtividadeId={id}
      />
    </EditView>
  );
};
