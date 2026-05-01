import type { ChatRole } from "./common";

export type Mensagem = {
	id: string;
	salaId: string;
	role: ChatRole;
	content: string;
	createdAt: string;
	userId?: string | null;
	avatarId?: string | null;
};

export type MensagemInput = {
	role?: ChatRole;
	content?: string;
	userId?: string;
	avatarId?: string;
	salaId?: string;
};
