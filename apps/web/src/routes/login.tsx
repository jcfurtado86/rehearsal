import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type React from "react";
import { useEffect, useId, useState } from "react";
import { authClient } from "@/lib/better-auth-client";

const SEED_EMAIL = "seed-admin@example.com";
const SEED_PASSWORD = "Seed123456!";

export const Route = createFileRoute("/login")({
	component: LoginPage,
});

function LoginPage() {
	const navigate = useNavigate();
	const emailInputId = useId();
	const passwordInputId = useId();
	const { data: authSession, isPending } = authClient.useSession();

	const [email, setEmail] = useState(SEED_EMAIL);
	const [password, setPassword] = useState(SEED_PASSWORD);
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
		} catch (error) {
			setAuthError(
				error instanceof Error ? error.message : "Falha ao realizar login.",
			);
		} finally {
			setIsSigningIn(false);
		}
	};

	return (
		<div className="flex items-center justify-center min-h-screen bg-background">
			<div className="w-full max-w-md p-8 space-y-6 bg-card rounded-2xl shadow-lg">
				<div className="text-center space-y-2">
					<img
						src="/logo/talkora.png"
						alt="Talkora"
						className="h-16 w-auto mx-auto mb-4"
					/>
					<h1 className="text-2xl font-bold">Login</h1>
					<p className="text-sm text-muted-foreground">
						Entre para acessar as salas ativas
					</p>
				</div>

				<form onSubmit={handleSignIn} className="space-y-4">
					<div>
						<label
							htmlFor={emailInputId}
							className="block text-sm font-medium mb-2"
						>
							Email
						</label>
						<input
							id={emailInputId}
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder={SEED_EMAIL}
							className="w-full px-4 py-3 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring"
							required
						/>
					</div>
					<div>
						<label
							htmlFor={passwordInputId}
							className="block text-sm font-medium mb-2"
						>
							Senha
						</label>
						<input
							id={passwordInputId}
							type="password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder={SEED_PASSWORD}
							className="w-full px-4 py-3 rounded-lg bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring"
							required
						/>
					</div>
					<div className="flex gap-2">
						<button
							type="submit"
							disabled={isSigningIn}
							className="w-full py-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium transition-colors disabled:opacity-50"
						>
							{isSigningIn ? "Entrando..." : "Entrar"}
						</button>
						<button
							type="button"
							onClick={() => {
								setEmail(SEED_EMAIL);
								setPassword(SEED_PASSWORD);
							}}
							className="py-3 px-4 rounded-lg border border-border font-medium"
						>
							Seed
						</button>
					</div>
					{authError ? (
						<div className="text-xs text-red-500">{authError}</div>
					) : null}
				</form>
			</div>
		</div>
	);
}
