import { useForm } from "@refinedev/react-hook-form";
import { useNavigate } from "react-router";

import { EditView } from "@/components/refine-ui/views/edit-view";
import { AtividadeForm, buildConfigAtividade } from "./form";

export const AtividadeEdit = () => {
  const navigate = useNavigate();

  const {
    refineCore: { onFinish },
    ...form
  } = useForm({
    refineCoreProps: {},
  });

  async function onSubmit(values: Record<string, unknown>) {
    await onFinish({
      titulo: values.titulo,
      tipo: values.tipo || "texto_com_pergunta",
      configAtividade: buildConfigAtividade(values),
    });
  }

  return (
    <EditView>
      <AtividadeForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Atualizar"
        onCancel={() => navigate(-1)}
      />
    </EditView>
  );
};
