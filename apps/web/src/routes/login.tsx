import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type React from "react";
import { useEffect, useId, useState } from "react";
import { authClient } from "@/lib/auth-client";

const DEFAULT_LOGIN_EMAIL = "admin@talkora.local";
const DEFAULT_LOGIN_PASSWORD = "Admin123456!";

export const Route = createFileRoute("/login")({
	component: LoginPage,
});

function LoginPage() {
	const navigate = useNavigate();
	const emailInputId = useId();
	const passwordInputId = useId();
	const { data: authSession, isPending } = authClient.useSession();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isSigningIn, setIsSigningIn] = useState(false);
	const [authError, setAuthError] = useState<string | null>(null);

	useEffect(() => {
		if (!isPending && authSession?.user) {
			navigate({ to: "/" });
		}
	}, [authSession?.user, isPending, navigate]);

	const handleSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		setAuthError(null);
		setIsSigningIn(true);
		try {
			const result = (await authClient.signIn.email({
				email: email.trim(),
				password,
			})) as {
				error?: { message?: string };
			};

			if (result?.error) {
				setAuthError(result.error.message ?? "Falha ao realizar login.");
				return;
			}

			navigate({ to: "/" });
		} catch {
			setAuthError(
				"Não foi possível realizar o login. Tente novamente mais tarde.",
			);
		} finally {
			setIsSigningIn(false);
		}
	};

	return (
		<div className="flex items-center justify-center min-h-screen bg-background px-4 py-8">
			<div className="w-full max-w-sm p-6 space-y-5 bg-card rounded-2xl shadow-lg border border-border/40">
				<div className="text-center space-y-1">
					<h1 className="text-3xl font-bold tracking-tight text-foreground">
						Talkora
					</h1>
					<p className="text-sm text-muted-foreground">
						Entre para acessar as salas ativas
					</p>
				</div>

				<form onSubmit={handleSignIn} className="space-y-3">
					<div>
						<label
							htmlFor={emailInputId}
							className="block text-sm font-medium mb-1.5"
						>
							Email
						</label>
						<input
							id={emailInputId}
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder={DEFAULT_LOGIN_EMAIL}
							className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm"
							required
						/>
					</div>
					<div>
						<label
							htmlFor={passwordInputId}
							className="block text-sm font-medium mb-1.5"
						>
							Senha
						</label>
						<input
							id={passwordInputId}
							type="password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder={DEFAULT_LOGIN_PASSWORD}
							className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm"
							required
						/>
					</div>
					<button
						type="submit"
						disabled={isSigningIn}
						className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-sm transition-colors disabled:opacity-50"
					>
						{isSigningIn ? "Entrando..." : "Entrar"}
					</button>
					{authError ? (
						<div className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3">
							<p className="text-sm text-destructive">{authError}</p>
						</div>
					) : null}
				</form>
			</div>
		</div>
	);
}
