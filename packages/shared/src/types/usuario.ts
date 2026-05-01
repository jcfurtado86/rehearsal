import type { UserRole } from "./common";

export type Usuario = {
	id: string;
	email?: string;
	name?: string;
	role?: UserRole;
	banned?: boolean | null;
};
