import type { JsonValue, ModoSala } from "./common";

export type Sala = {
	id: string;
	nome: string;
	donoId: string;
	duracaoMinutos: number | null;
	ativo: boolean;
	criadoEm: string;
	atualizadoEm: string;
};

export type SalaConfiguracao = {
	salaId: string;
	avatarId: string;
	promptSistema: string;
	modo: ModoSala;
	configExtra: JsonValue | null;
	microfonePermitido: boolean;
	pontuacaoHabilitada: boolean;
	criadoEm?: string;
	atualizadoEm?: string;
};
