import "dotenv/config";
import { Pool } from "pg";
import { auth } from "../src/shared/auth";

const DEFAULTS = {
	userId: "default-user-admin",
	userName: "Talkora Admin",
	userEmail: "admin@talkora.local",
	userPassword: "Admin123456!",
	avatarName: "Leia Seed Avatar",
	avatarModelName: "avatar2highquality-oc",
	avatarDescription: "Avatar seeded for local development and web bootstrap.",
	salaId: "11111111-1111-7111-8111-111111111111",
	salaNome: "Sala Seed - Pronuncia Basica",
	duracaoMinutos: 30,
	systemPrompt:
		"Voce e Leia, uma tutora de pronunciacao objetiva e amigavel. Corrija com exemplos curtos e claros.",
} as const;

async function ensureSeedCredentials() {
	const host = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3001").host;
	const headers = new Headers({ host });

	try {
		await auth.api.signUpEmail({
			body: {
				name: DEFAULTS.userName,
				email: DEFAULTS.userEmail,
				password: DEFAULTS.userPassword,
			},
			headers,
		});
		console.log("Seed auth credentials created.");
	} catch (error) {
		// If user already exists, proceed and reuse credentials.
		console.log("Seed auth credentials already exist or could not be recreated.");
	}
}

async function main() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required to run seed.");
	}

	await ensureSeedCredentials();

	const pool = new Pool({ connectionString: databaseUrl });

	try {
		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const userLookup = await client.query<{ id: string }>(
				`SELECT id FROM "user" WHERE email = $1 LIMIT 1`,
				[DEFAULTS.userEmail],
			);
			const ownerUserId = userLookup.rows[0]?.id ?? DEFAULTS.userId;

			await client.query(
				`UPDATE "user"
         SET "name" = $2, "role" = $3, "updatedAt" = NOW()
         WHERE id = $1`,
				[ownerUserId, DEFAULTS.userName, "admin"],
			);

			await client.query(
				`INSERT INTO avatares (nome, nome_modelo, descricao)
         VALUES ($1, $2, $3)
         ON CONFLICT (nome) DO UPDATE
         SET nome_modelo = EXCLUDED.nome_modelo,
             descricao = EXCLUDED.descricao`,
				["Avatar 1 (alternativo)", "avatar1", "Modelo compacto para testes."],
			);

			const avatarResult = await client.query<{ id: string }>(
				`INSERT INTO avatares (nome, nome_modelo, descricao)
         VALUES ($1, $2, $3)
         ON CONFLICT (nome) DO UPDATE
         SET nome_modelo = EXCLUDED.nome_modelo,
             descricao = EXCLUDED.descricao
         RETURNING id`,
				[
					DEFAULTS.avatarName,
					DEFAULTS.avatarModelName,
					DEFAULTS.avatarDescription,
				],
			);
			const avatarId = avatarResult.rows[0]?.id;
			if (!avatarId) {
				throw new Error("Failed to resolve avatarId during seed.");
			}

			await client.query(
				`INSERT INTO salas (id, dono_id, nome, duracao_minutos, pausada, ativo)
         VALUES ($1, $2, $3, $4, FALSE, TRUE)
         ON CONFLICT (id) DO UPDATE
         SET dono_id = EXCLUDED.dono_id,
             nome = EXCLUDED.nome,
             duracao_minutos = EXCLUDED.duracao_minutos,
             pausada = EXCLUDED.pausada,
             ativo = EXCLUDED.ativo`,
				[
					DEFAULTS.salaId,
					ownerUserId,
					DEFAULTS.salaNome,
					DEFAULTS.duracaoMinutos,
				],
			);

			await client.query(
				`INSERT INTO salas_configuracoes
            (sala_id, avatar_id, prompt_sistema, imagem_fundo, modo, config_extra, microfone_permitido, pontuacao_habilitada)
         VALUES ($1, $2, $3, '/bg2.png', 'api', '{}'::jsonb, TRUE, FALSE)
         ON CONFLICT (sala_id) DO UPDATE
         SET avatar_id = EXCLUDED.avatar_id,
             prompt_sistema = EXCLUDED.prompt_sistema,
             imagem_fundo = EXCLUDED.imagem_fundo,
             modo = EXCLUDED.modo,
             config_extra = EXCLUDED.config_extra,
             microfone_permitido = EXCLUDED.microfone_permitido,
             pontuacao_habilitada = EXCLUDED.pontuacao_habilitada`,
				[DEFAULTS.salaId, avatarId, DEFAULTS.systemPrompt],
			);

			await client.query(
				`INSERT INTO atividades (sala_id, titulo, tipo, ordem, config_atividade)
         VALUES
           ($1, 'Apresentacao pessoal', 'texto_com_pergunta', 0, '{"pergunta":"Como voce se apresenta em ingles?"}'::jsonb),
           ($1, 'Vogais principais', 'texto_com_pergunta', 1, '{"pergunta":"Repita as vogais e descreva a diferenca sonora."}'::jsonb)
         ON CONFLICT (sala_id, ordem) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade`,
				[DEFAULTS.salaId],
			);

			await client.query("COMMIT");
			console.log("Seed completed successfully.");
			console.log(`Seed salaId: ${DEFAULTS.salaId}`);
			console.log(`Seed owner email: ${DEFAULTS.userEmail}`);
			console.log(`Seed owner password: ${DEFAULTS.userPassword}`);
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}
	} finally {
		await pool.end();
	}
}

void main().catch((error) => {
	console.error("Seed failed:", error);
	process.exit(1);
});
