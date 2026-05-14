import { useForm } from "@refinedev/react-hook-form";
import { useNavigate } from "react-router";

import { CreateView } from "@/components/refine-ui/views/create-view";
import { AtividadeForm, buildConfigAtividade } from "./form";

export const AtividadeCreate = () => {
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
    <CreateView>
      <AtividadeForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Criar"
        onCancel={() => navigate(-1)}
      />
    </CreateView>
  );
};
