import { useForm } from "@refinedev/react-hook-form";
import { useNavigate, useParams } from "react-router";

import { EditView } from "@/components/refine-ui/views/edit-view";
import {
  SalaConfiguracaoForm,
  toSalaConfiguracaoPayload,
} from "./form";

export const SalaConfiguracaoEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const {
    refineCore: { onFinish },
    ...form
  } = useForm({
    refineCoreProps: {},
  });

  function onSubmit(values: Record<string, unknown>) {
    onFinish({
      salaId: id,
      ...toSalaConfiguracaoPayload(values),
    });
  }

  return (
    <EditView>
      <SalaConfiguracaoForm
        form={form}
        onSubmit={onSubmit}
        submitLabel="Salvar"
        onCancel={() => navigate(-1)}
      />
    </EditView>
  );
};
