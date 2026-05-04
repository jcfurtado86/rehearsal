import type { AuthProvider } from "@refinedev/core";
import { authClient } from "@/lib/better-auth-client";

export const authProvider: AuthProvider = {
	login: async ({ email, password }) => {
		if (!email || !password) {
			return {
				success: false,
				error: { name: "LoginError", message: "Email e senha são obrigatórios." },
			};
		}
		const result = (await authClient.signIn.email({
			email: String(email),
			password: String(password),
		})) as { error?: { message?: string } };
		if (result?.error) {
			return {
				success: false,
				error: {
					name: "LoginError",
					message: result.error.message ?? "Falha ao realizar login.",
				},
			};
		}
		return { success: true, redirectTo: "/" };
	},
	logout: async () => {
		await authClient.signOut();
		return { success: true, redirectTo: "/login" };
	},
	check: async () => {
		const { data } = await authClient.getSession();
		if (data?.user) {
			return { authenticated: true };
		}
		return { authenticated: false, redirectTo: "/login", logout: true };
	},
	getPermissions: async () => null,
	getIdentity: async () => {
		const { data } = await authClient.getSession();
		if (!data?.user) return null;
		return {
			id: data.user.id,
			name: data.user.name,
			avatar: data.user.image ?? undefined,
		};
	},
	onError: async (error) => ({ error }),
};
