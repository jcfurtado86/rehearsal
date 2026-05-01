export type Participante = {
	id: string;
	salaId: string;
	usuarioId: string;
	pontuacaoFinal: number | null;
	entrouEm: string;
	concluidoEm: string | null;
	atualizadoEm?: string;
};
