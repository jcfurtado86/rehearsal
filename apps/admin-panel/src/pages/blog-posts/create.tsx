import { useForm } from "@refinedev/react-hook-form";
import { useState } from "react";
import { useNavigate } from "react-router";

import { CreateView } from "@/components/refine-ui/views/create-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { REST_API_URL } from "@/providers/constants";
import axios from "axios";
import {
  SalaConfiguracaoForm,
  toSalaConfiguracaoPayload,
} from "../sala-configuracao/form";

export const SalaCreate = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [createdSalaId, setCreatedSalaId] = useState<string | null>(null);

  const {
    ...salaForm
  } = useForm({
    refineCoreProps: {},
  });

  const {
    ...configForm
  } = useForm({
    refineCoreProps: {},
    defaultValues: {
      modo: "api",
      microfonePermitido: "true",
      pontuacaoHabilitada: "false",
      configExtra: "{}",
    },
  });

  async function onSubmitSala(values: Record<string, unknown>) {
    const response = await axios.post(`${REST_API_URL}/salas`, {
      nome: values.nome,
      donoId: values.donoId,
      duracaoMinutos:
        values.duracaoMinutos === "" || values.duracaoMinutos == null
          ? null
          : Number(values.duracaoMinutos),
      pausada: values.pausada === "true",
      ativo: values.ativo === "true",
    });
    const salaId = String(response?.data?.id ?? "");
    if (!salaId) return;
    setCreatedSalaId(salaId);
    setStep(2);
  }

  async function onSubmitConfiguracao(values: Record<string, unknown>) {
    if (!createdSalaId) return;
    await axios.post(
      `${REST_API_URL}/salas/${createdSalaId}/configuracao`,
      toSalaConfiguracaoPayload(values),
    );
    navigate(`/salas/show/${createdSalaId}`);
  }

  return (
    <CreateView>
      {step === 1 ? (
      <Form {...salaForm}>
        <form onSubmit={salaForm.handleSubmit(onSubmitSala)} className="space-y-8">
          <FormField
            control={salaForm.control}
            name="nome"
            rules={{ required: "Nome é obrigatório" }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nome</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={String(field.value ?? "")}
                    placeholder="Nome da sala"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={salaForm.control}
            name="donoId"
            rules={{ required: "Dono é obrigatório" }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Dono (user id)</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={String(field.value ?? "")}
                    placeholder="user-123"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={salaForm.control}
            name="duracaoMinutos"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Duração (min)</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    min={1}
                    value={String(field.value ?? "")}
                    placeholder="30"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={salaForm.control}
            name="pausada"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Pausada</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={String(field.value ?? "false")}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={salaForm.control}
            name="ativo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ativa</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={String(field.value ?? "true")}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-2">
            <Button
              type="submit"
              {...salaForm.saveButtonProps}
              disabled={salaForm.formState.isSubmitting}
            >
              {salaForm.formState.isSubmitting ? "Creating..." : "Continuar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(-1)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Form>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Passo 2: Configuração da Sala</CardTitle>
          </CardHeader>
          <CardContent>
            <SalaConfiguracaoForm
              form={configForm}
              onSubmit={onSubmitConfiguracao}
              submitLabel="Salvar Configuração"
              cancelLabel="Voltar"
              onCancel={() => setStep(1)}
            />
          </CardContent>
        </Card>
      )}
    </CreateView>
  );
};
