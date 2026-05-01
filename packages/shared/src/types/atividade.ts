import type { JsonValue, TipoAtividade } from "./common";

export type Atividade = {
	id: string;
	salaId: string;
	titulo: string;
	tipo: TipoAtividade | string;
	ordem: number;
	configAtividade: JsonValue;
	criadoEm?: string;
	atualizadoEm?: string;
};

export type Submissao = {
	id: string;
	atividadeId: string;
	participanteId: string;
	resposta: string;
	pontuacao: number | null;
	submetidoEm: string;
};
