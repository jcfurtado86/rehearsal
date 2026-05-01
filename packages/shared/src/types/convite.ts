export type Convite = {
	id: string;
	salaId: string;
	criadoPorId: string;
	tokenHash: string;
	descricao: string | null;
	maxUsos: number | null;
	usosRealizados: number;
	expiraEm: string | null;
	revogadoEm: string | null;
	ativo: boolean;
	criadoEm?: string;
	atualizadoEm?: string;
};
