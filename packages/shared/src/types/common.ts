export type JsonValue =
	| string
	| number
	| boolean
	| null
	| { [key: string]: JsonValue }
	| JsonValue[];

export type JsonObject = { [key: string]: JsonValue };

export type ChatRole = "user" | "assistant" | "system";

export type ChatPapel = "usuario" | "assistente" | "sistema";

export type ModoSala = "api" | "servidor_local";

export type TipoAtividade = "texto_com_pergunta";

export type UserRole = "user" | "admin";
