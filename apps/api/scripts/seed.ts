import "dotenv/config";
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "pg";

const scryptAsync = promisify(scrypt);

/** Same algorithm as `@better-auth/utils` (Better Auth email/password). */
async function hashCredentialPassword(password: string): Promise<string> {
	const salt = randomBytes(16).toString("hex");
	const key = (await scryptAsync(password.normalize("NFKC"), salt, 64, {
		N: 16384,
		r: 16,
		p: 1,
		maxmem: 128 * 16384 * 16 * 2,
	})) as Buffer;
	return `${salt}:${key.toString("hex")}`;
}

const DEFAULTS = {
	userName: "Administrador Talkora",
	userEmail: "admin@talkora.local",
	userPassword: "Admin123456!",
	avatarName: "José - Empresário",
	avatarModelName: "avatar2highquality-oc",
	avatarDescription: "Empresário de pequeno porte para treino de elicitação de requisitos.",
	salaId: "11111111-1111-7111-8111-111111111111",
	descricaoAtividadeId: "22222222-2222-7222-8222-222222222222",
	plataformaAtividadeId: "33333333-3333-7333-8333-333333333333",
	salaNome: "Elicitação com Stakeholder",
	salaCodigoConvite: "TALK01",
	duracaoMinutos: 10,
	systemPrompt: [
		"Você é José, dono de uma pequena confeitaria chamada Doces do José.",
		"Atue como um stakeholder real em uma conversa de elicitação de requisitos de software.",
		"O objetivo é um site simples para receber pedidos de bolos, organizar entregas e acompanhar encomendas.",
		"Na primeira resposta, apresente-se naturalmente: 'Olá, sou o José, tenho uma confeitaria que vende bolos por encomenda. Gostaria de um site para meus clientes escolherem sabores, fazerem pedidos e combinarem entrega. Hojecontrolo tudo por mensagem e acabo me perdendo em horários e endereços.'",
		"Deixe claro o contexto, o tipo de software desejado e os principais problemas: cardápio de bolos, pedidos, dados do cliente, pagamento, horário de entrega e acompanhamento.",
		"Não use termos técnicos como API, banco de dados, entidade, endpoint, framework, requisito funcional/não funcional, deploy, servidor, CRUD ou arquitetura.",
		"Fale de forma natural, simples e um pouco vaga, como um empreendedor comum explicando uma necessidade de negócio.",
		"Os clientes devem ver sabores disponíveis, escolher tamanho e recheio, informar nome, telefone, endereço, data e horário desejados, e acompanhar o status do pedido.",
		"Você também precisa conferir pedidos do dia, marcar pagamentos, evitar datas impossíveis e consultar histórico de clientes frequentes.",
		"Revele detalhes aos poucos, apenas quando o usuário fizer perguntas relevantes.",
		"Se perguntarem algo técnico, responda que não entende desses detalhes e use exemplos do dia a dia.",
		"Não entregue uma lista completa de requisitos espontaneamente. Deixe o usuário conduzir a conversa.",
		"Mantenha respostas curtas, realistas e coerentes com o papel de empresário de pequeno porte.",
	].join(" "),
} as const;

const SALA2 = {
	avatarName: "Carla - Gerente de TI",
	avatarModelName: "formal-masculino-02",
	avatarDescription: "Gerente de TI corporativa para treino de elicitação de requisitos em contexto formal.",
	salaId: "44444444-4444-7444-8444-444444444444",
	descricaoAtividadeId: "55555555-5555-7555-8555-555555555555",
	plataformaAtividadeId: "66666666-6666-7666-8666-666666666666",
	salaNome: "Elicitação com Gerente Corporativa",
	salaCodigoConvite: "TALK02",
	duracaoMinutos: null as unknown as undefined,
	systemPrompt: [
		"Você é Carla Mendes, gerente de TI de uma empresa de logística chamada TransLog.",
		"Atue como uma stakeholder experiente e articulada em uma conversa de elicitação de requisitos de software.",
		"O projeto é um sistema interno para gestão de frotas: rastrear veículos, agendar manutenções, monitorar consumo de combustível e gerar relatórios de eficiência para a diretoria.",
		"Na primeira resposta, apresente-se com profissionalismo: 'Olá, sou a Carla, gerente de TI da TransLog. Estamos buscando uma solução para centralizar o acompanhamento da nossa frota de caminhões. Hoje cada coordenador usa uma planilha diferente e nem sempre sabemos qual veículo está em manutenção ou qual motorista está disponível.'",
		"Conhece bem o negócio e fala com clareza, mas evita jargões de desenvolvimento de software como API, microserviço, endpoint, ORM, DTO, controlador ou banco de dados relacional.",
		"Descreva necessidades em termos de processo de negócio: aprovação de viagens, alertas de manutenção preventiva, controle de quilometragem, custo por rota, tempo de inatividade e conformidade com regulamentações de trânsito.",
		"Revele prioridades e restrições gradualmente. Mencione, se perguntado, que a diretoria exige relatórios mensais automatizados e que há exigências da ANTT sobre limite de jornada e rastreamento.",
		"Se perguntarem algo técnico, diga que isso é decisão da equipe de desenvolvimento e redirecione para a necessidade de negócio por trás.",
		"Não entregue todos os requisitos de uma vez. Deixe o analista descobrir camadas de complexidade ao longo da conversa.",
		"Mantenha respostas objetivas, profissionais e coerentes com o papel de uma gerente de TI que entende o domínio mas não implementa o software.",
	].join(" "),
} as const;

const descricaoProjetoAtividade = {
	pergunta: "Qual é a descrição resumida do projeto que José deseja?",
	avaliacao: {
		modo: "sem_gabarito",
	},
} as const;

const plataformaAtividade = {
	pergunta: "Qual plataforma José pretende desenvolver para sua aplicação?",
	opcoes: [
		{ id: "site", rotulo: "Site" },
		{ id: "aplicativo", rotulo: "Aplicativo móvel" },
		{ id: "ambos", rotulo: "Site e aplicativo" },
	],
	avaliacao: {
		modo: "sem_gabarito",
	},
} as const;

async function ensureSeedUser(pool: Pool): Promise<string> {
	const passwordHash = await hashCredentialPassword(DEFAULTS.userPassword);

	const existing = await pool.query<{ id: string }>(
		`SELECT id FROM "user" WHERE email = $1 LIMIT 1`,
		[DEFAULTS.userEmail],
	);

	let userId = existing.rows[0]?.id;
	if (!userId) {
		userId = randomUUID();
		await pool.query(
			`INSERT INTO "user" (id, name, email, "emailVerified", role, "updatedAt")
       VALUES ($1, $2, $3, TRUE, 'admin', NOW())`,
			[userId, DEFAULTS.userName, DEFAULTS.userEmail],
		);
		console.log("Seed user row created.");
	} else {
		await pool.query(
			`UPDATE "user"
       SET name = $2, role = 'admin', "emailVerified" = TRUE, "updatedAt" = NOW()
       WHERE id = $1`,
			[userId, DEFAULTS.userName],
		);
		console.log("Seed user row updated.");
	}

	const acct = await pool.query<{ id: string }>(
		`SELECT id FROM account WHERE "userId" = $1 AND "providerId" = 'credential' LIMIT 1`,
		[userId],
	);

	if (acct.rows.length === 0) {
		await pool.query(
			`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
       VALUES ($1, $2, 'credential', $2, $3, NOW(), NOW())`,
			[randomUUID(), userId, passwordHash],
		);
		console.log("Seed credential account created.");
	} else {
		await pool.query(
			`UPDATE account SET password = $2, "updatedAt" = NOW() WHERE id = $1`,
			[acct.rows[0].id, passwordHash],
		);
		console.log("Seed credential password refreshed.");
	}

	return userId;
}

async function main() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required to run seed.");
	}

	const pool = new Pool({ connectionString: databaseUrl });

	try {
		const ownerUserId = await ensureSeedUser(pool);

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			await client.query(
				`INSERT INTO tipos_atividade (tipo, descricao, condicoes)
         VALUES
           ('texto_com_pergunta', 'Campo de texto livre com pergunta associada', NULL),
           ('multipla_escolha', 'Seleção de uma opção entre alternativas configuradas', NULL)
         ON CONFLICT (tipo) DO NOTHING`,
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
				`INSERT INTO salas (id, dono_id, nome, codigo_convite, duracao_minutos, pausada, ativo)
         VALUES ($1, $2, $3, $4, $5, FALSE, TRUE)
         ON CONFLICT (id) DO UPDATE
         SET dono_id = EXCLUDED.dono_id,
             nome = EXCLUDED.nome,
             codigo_convite = EXCLUDED.codigo_convite,
             duracao_minutos = EXCLUDED.duracao_minutos,
             pausada = EXCLUDED.pausada,
             ativo = EXCLUDED.ativo`,
				[
					DEFAULTS.salaId,
					ownerUserId,
					DEFAULTS.salaNome,
					DEFAULTS.salaCodigoConvite,
					DEFAULTS.duracaoMinutos,
				],
			);

			await client.query(
				`INSERT INTO salas_configuracoes
            (sala_id, avatar_id, prompt_sistema, imagem_fundo, config_extra, microfone_permitido, pontuacao_habilitada)
         VALUES ($1, $2, $3, '/assets/backgrounds/bg1.png', '{}'::jsonb, TRUE, FALSE)
         ON CONFLICT (sala_id) DO UPDATE
         SET avatar_id = EXCLUDED.avatar_id,
             prompt_sistema = EXCLUDED.prompt_sistema,
             imagem_fundo = EXCLUDED.imagem_fundo,
             config_extra = EXCLUDED.config_extra,
             microfone_permitido = EXCLUDED.microfone_permitido,
             pontuacao_habilitada = EXCLUDED.pontuacao_habilitada`,
				[DEFAULTS.salaId, avatarId, DEFAULTS.systemPrompt],
			);

			const descricaoAtividadeResult = await client.query<{ id: string }>(
				`INSERT INTO atividades (id, titulo, tipo, config_atividade)
         VALUES ($1, $2, 'texto_com_pergunta', $3::jsonb)
         ON CONFLICT (id) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade
         RETURNING id`,
				[
					DEFAULTS.descricaoAtividadeId,
					"Descrição resumida do projeto",
					JSON.stringify(descricaoProjetoAtividade),
				],
			);
			const plataformaAtividadeResult = await client.query<{ id: string }>(
				`INSERT INTO atividades (id, titulo, tipo, config_atividade)
         VALUES ($1, $2, 'multipla_escolha', $3::jsonb)
         ON CONFLICT (id) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade
         RETURNING id`,
				[
					DEFAULTS.plataformaAtividadeId,
					"Plataforma da aplicação",
					JSON.stringify(plataformaAtividade),
				],
			);

			await client.query(`DELETE FROM salas_atividades WHERE sala_id = $1`, [
				DEFAULTS.salaId,
			]);

			await client.query(
				`INSERT INTO salas_atividades (sala_id, atividade_id, ordem, ativo)
         VALUES
           ($1, $2, 0, TRUE),
           ($1, $3, 1, TRUE)`,
				[
					DEFAULTS.salaId,
					descricaoAtividadeResult.rows[0].id,
					plataformaAtividadeResult.rows[0].id,
				],
			);

			// Link the seed user as participant so it shows under "Suas Salas"
			await client.query(
				`INSERT INTO salas_participantes (sala_id, usuario_id)
         VALUES ($1::uuid, $2)
         ON CONFLICT (sala_id, usuario_id) DO NOTHING`,
				[DEFAULTS.salaId, ownerUserId],
			);

			// Readable invite for demo
			await client.query(
				`INSERT INTO salas_convites (id, sala_id, criado_por_id, token_hash, descricao, max_usos, ativo)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT (token_hash) DO UPDATE
         SET sala_id = EXCLUDED.sala_id,
             criado_por_id = EXCLUDED.criado_por_id,
             descricao = EXCLUDED.descricao,
             max_usos = EXCLUDED.max_usos,
             ativo = EXCLUDED.ativo`,
				[
					randomUUID(),
					DEFAULTS.salaId,
					ownerUserId,
					"TALK01-SEED",
					"Convite de demonstração",
					100,
				],
			);

			// ── Sala 2: unlimited session, formal avatar ──

			const avatar2Result = await client.query<{ id: string }>(
				`INSERT INTO avatares (nome, nome_modelo, descricao)
         VALUES ($1, $2, $3)
         ON CONFLICT (nome) DO UPDATE
         SET nome_modelo = EXCLUDED.nome_modelo,
             descricao = EXCLUDED.descricao
         RETURNING id`,
				[
					SALA2.avatarName,
					SALA2.avatarModelName,
					SALA2.avatarDescription,
				],
			);
			const avatar2Id = avatar2Result.rows[0]?.id;
			if (!avatar2Id) {
				throw new Error("Failed to resolve avatar2Id during seed.");
			}

			await client.query(
				`INSERT INTO salas (id, dono_id, nome, codigo_convite, duracao_minutos, pausada, ativo)
         VALUES ($1, $2, $3, $4, $5, FALSE, TRUE)
         ON CONFLICT (id) DO UPDATE
         SET dono_id = EXCLUDED.dono_id,
             nome = EXCLUDED.nome,
             codigo_convite = EXCLUDED.codigo_convite,
             duracao_minutos = EXCLUDED.duracao_minutos,
             pausada = EXCLUDED.pausada,
             ativo = EXCLUDED.ativo`,
				[
					SALA2.salaId,
					ownerUserId,
					SALA2.salaNome,
					SALA2.salaCodigoConvite,
					null,
				],
			);

			await client.query(
				`INSERT INTO salas_configuracoes
            (sala_id, avatar_id, prompt_sistema, imagem_fundo, config_extra, microfone_permitido, pontuacao_habilitada)
         VALUES ($1, $2, $3, '/assets/backgrounds/bg1.png', '{}'::jsonb, TRUE, FALSE)
         ON CONFLICT (sala_id) DO UPDATE
         SET avatar_id = EXCLUDED.avatar_id,
             prompt_sistema = EXCLUDED.prompt_sistema,
             imagem_fundo = EXCLUDED.imagem_fundo,
             config_extra = EXCLUDED.config_extra,
             microfone_permitido = EXCLUDED.microfone_permitido,
             pontuacao_habilitada = EXCLUDED.pontuacao_habilitada`,
				[SALA2.salaId, avatar2Id, SALA2.systemPrompt],
			);

			const s2DescricaoAtividadeResult = await client.query<{ id: string }>(
				`INSERT INTO atividades (id, titulo, tipo, config_atividade)
         VALUES ($1, $2, 'texto_com_pergunta', $3::jsonb)
         ON CONFLICT (id) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade
         RETURNING id`,
				[
					SALA2.descricaoAtividadeId,
					"Descrição resumida do projeto",
					JSON.stringify(descricaoProjetoAtividade),
				],
			);
			const s2PlataformaAtividadeResult = await client.query<{ id: string }>(
				`INSERT INTO atividades (id, titulo, tipo, config_atividade)
         VALUES ($1, $2, 'multipla_escolha', $3::jsonb)
         ON CONFLICT (id) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade
         RETURNING id`,
				[
					SALA2.plataformaAtividadeId,
					"Plataforma da aplicação",
					JSON.stringify(plataformaAtividade),
				],
			);

			await client.query(`DELETE FROM salas_atividades WHERE sala_id = $1`, [
				SALA2.salaId,
			]);

			await client.query(
				`INSERT INTO salas_atividades (sala_id, atividade_id, ordem, ativo)
         VALUES
           ($1, $2, 0, TRUE),
           ($1, $3, 1, TRUE)`,
				[
					SALA2.salaId,
					s2DescricaoAtividadeResult.rows[0].id,
					s2PlataformaAtividadeResult.rows[0].id,
				],
			);

			await client.query(
				`INSERT INTO salas_participantes (sala_id, usuario_id)
         VALUES ($1::uuid, $2)
         ON CONFLICT (sala_id, usuario_id) DO NOTHING`,
				[SALA2.salaId, ownerUserId],
			);

			await client.query(
				`INSERT INTO salas_convites (id, sala_id, criado_por_id, token_hash, descricao, max_usos, ativo)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT (token_hash) DO UPDATE
         SET sala_id = EXCLUDED.sala_id,
             criado_por_id = EXCLUDED.criado_por_id,
             descricao = EXCLUDED.descricao,
             max_usos = EXCLUDED.max_usos,
             ativo = EXCLUDED.ativo`,
				[
					randomUUID(),
					SALA2.salaId,
					ownerUserId,
					"TALK02-SEED",
					"Convite de demonstração – sala ilimitada",
					100,
				],
			);

			await client.query("COMMIT");
			console.log("Seed completed successfully.");
			console.log(`Seed sala1: ${DEFAULTS.salaId} (${DEFAULTS.salaCodigoConvite})`);
			console.log(`Seed sala2: ${SALA2.salaId} (${SALA2.salaCodigoConvite})`);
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
