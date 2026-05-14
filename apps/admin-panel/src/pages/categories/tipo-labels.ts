export const TIPO_ATIVIDADE_LABELS: Record<string, string> = {
  texto_com_pergunta: "Texto com Pergunta",
  multipla_escolha: "Múltipla Escolha",
  custom: "Personalizado",
};

export function getTipoAtividadeLabel(tipo: unknown): string {
  const value = String(tipo ?? "");
  if (!value) return "-";
  return TIPO_ATIVIDADE_LABELS[value] ?? value;
}
