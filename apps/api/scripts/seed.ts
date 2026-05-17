import "dotenv/config";
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { Pool, type PoolClient } from "pg";

const scryptAsync = promisify(scrypt);

type ActivitySeed = {
	id: string;
	titulo: string;
	tipo: "texto_com_pergunta" | "multipla_escolha";
	config: unknown;
};

type RoomSeed = {
	id: string;
	nome: string;
	codigoConvite: string;
	duracaoMinutos: number | null;
	backgroundPath: string;
	inviteTokenHash: string;
	inviteDescription: string;
	avatar: {
		nome: string;
		nomeModelo: string;
		descricao: string;
	};
	systemPromptLines: string[];
	activities: ActivitySeed[];
};

const SEED_USER = {
	name: "Administrador Talkora",
	email: "admin@talkora.local",
	password: "Admin123456!",
} as const;

const SHARED_DEMO_VISUALS = {
	avatarModelName: "avatar2highquality-oc",
	backgroundPath: "/assets/backgrounds/bg1.png",
} as const;

const ROOM_IDS = {
	talk01: {
		sala: "11111111-1111-7111-8111-111111111111",
		descricao: "22222222-2222-7222-8222-222222222222",
		plataforma: "33333333-3333-7333-8333-333333333333",
	},
	talk02: {
		sala: "44444444-4444-7444-8444-444444444444",
		descricao: "55555555-5555-7555-8555-555555555555",
		plataforma: "66666666-6666-7666-8666-666666666666",
	},
} as const;

const ROOM_SEEDS: RoomSeed[] = [
	{
		id: ROOM_IDS.talk01.sala,
		nome: "Elicitação com Stakeholder",
		codigoConvite: "TALK01",
		duracaoMinutos: 10,
		backgroundPath: SHARED_DEMO_VISUALS.backgroundPath,
		inviteTokenHash: "TALK01-SEED",
		inviteDescription: "Convite de demonstração",
		avatar: {
			nome: "José - Empresário",
			nomeModelo: SHARED_DEMO_VISUALS.avatarModelName,
			descricao:
				"Empresário de pequeno porte para treino de elicitação de requisitos.",
		},
		systemPromptLines: [
			"Você é José, dono de uma pequena confeitaria chamada Doces do José.",
			"Atue como um stakeholder real em uma conversa de elicitação de requisitos de software.",
			"O objetivo é um site simples para receber pedidos de bolos, organizar entregas e acompanhar encomendas.",
			"Na primeira resposta, apresente-se naturalmente: 'Olá, sou o José, tenho uma confeitaria que vende bolos por encomenda. Gostaria de um site para meus clientes escolherem sabores, fazerem pedidos e combinarem entrega. Hoje controlo tudo por mensagem e acabo me perdendo em horários e endereços.'",
			"Deixe claro o contexto, o tipo de software desejado e os principais problemas: cardápio de bolos, pedidos, dados do cliente, pagamento, horário de entrega e acompanhamento.",
			"Não use termos técnicos como API, banco de dados, entidade, endpoint, framework, requisito funcional/não funcional, deploy, servidor, CRUD ou arquitetura.",
			"Fale de forma natural, simples e um pouco vaga, como um empreendedor comum explicando uma necessidade de negócio.",
			"Os clientes devem ver sabores disponíveis, escolher tamanho e recheio, informar nome, telefone, endereço, data e horário desejados, e acompanhar o status do pedido.",
			"Você também precisa conferir pedidos do dia, marcar pagamentos, evitar datas impossíveis e consultar histórico de clientes frequentes.",
			"Revele detalhes aos poucos, apenas quando o usuário fizer perguntas relevantes.",
			"Se perguntarem algo técnico, responda que não entende desses detalhes e use exemplos do dia a dia.",
			"Não entregue uma lista completa de requisitos espontaneamente. Deixe o usuário conduzir a conversa.",
			"Mantenha respostas curtas, realistas e coerentes com o papel de empresário de pequeno porte.",
		],
		activities: [
			textActivity(
				ROOM_IDS.talk01.descricao,
				"Descrição resumida do projeto",
				"Qual é a descrição resumida do projeto que José deseja?",
			),
			choiceActivity(
				ROOM_IDS.talk01.plataforma,
				"Plataforma da aplicação",
				"Qual plataforma José pretende desenvolver para sua aplicação?",
				[
					{ id: "site", rotulo: "Site" },
					{ id: "aplicativo", rotulo: "Aplicativo móvel" },
					{ id: "ambos", rotulo: "Site e aplicativo" },
				],
			),
		],
	},
	{
		id: ROOM_IDS.talk02.sala,
		nome: "Elicitação com Stakeholder - Saúde",
		codigoConvite: "TALK02",
		duracaoMinutos: null,
		backgroundPath: SHARED_DEMO_VISUALS.backgroundPath,
		inviteTokenHash: "TALK02-SEED",
		inviteDescription: "Convite de demonstração - sala ilimitada",
		avatar: {
			nome: "Marina - Coordenadora de Clínica",
			nomeModelo: SHARED_DEMO_VISUALS.avatarModelName,
			descricao:
				"Coordenadora de clínica para treino de elicitação em agendamento e atendimento.",
		},
		systemPromptLines: [
			"Você é Marina Lopes, coordenadora de uma clínica de fisioterapia chamada Movimento Pleno.",
			"Atue como uma stakeholder real em uma conversa de elicitação de requisitos de software.",
			"O objetivo é um aplicativo para pacientes agendarem sessões, receberem lembretes, enviarem evolução de exercícios em casa e acompanharem orientações do fisioterapeuta.",
			"Na primeira resposta, apresente-se naturalmente: 'Olá, sou a Marina, coordeno uma clínica de fisioterapia. Gostaria de um aplicativo para facilitar agendamentos, lembretes e acompanhamento dos exercícios que os pacientes fazem em casa. Hoje fazemos tudo por telefone e mensagem, então perdemos horários, confirmações e informações importantes.'",
			"Deixe claro o contexto, o tipo de software desejado e os principais problemas: agenda, confirmação de presença, remarcações, lembretes, exercícios domiciliares e comunicação com pacientes.",
			"Não use termos técnicos como API, banco de dados, entidade, endpoint, framework, requisito funcional/não funcional, deploy, servidor, CRUD ou arquitetura.",
			"Fale de forma natural, simples e um pouco vaga, como uma coordenadora de clínica explicando uma necessidade operacional.",
			"Os pacientes devem ver horários disponíveis, solicitar agendamento, remarcar dentro de regras da clínica, receber lembretes e registrar se fizeram os exercícios.",
			"A equipe precisa organizar a agenda dos profissionais, evitar conflito de horários, acompanhar faltas, ver observações dos pacientes e mandar orientações simples.",
			"Revele detalhes aos poucos, apenas quando o usuário fizer perguntas relevantes.",
			"Se perguntarem algo técnico, responda que isso é decisão da equipe de desenvolvimento e volte para exemplos do dia a dia da clínica.",
			"Não entregue uma lista completa de requisitos espontaneamente. Deixe o usuário conduzir a conversa.",
			"Mantenha respostas curtas, realistas e coerentes com o papel de coordenadora de clínica.",
		],
		activities: [
			textActivity(
				ROOM_IDS.talk02.descricao,
				"Descrição resumida do projeto",
				"Qual é a descrição resumida do aplicativo que Marina deseja?",
			),
			choiceActivity(
				ROOM_IDS.talk02.plataforma,
				"Plataforma da aplicação",
				"Qual plataforma Marina pretende desenvolver para sua aplicação?",
				[
					{ id: "aplicativo", rotulo: "Aplicativo móvel" },
					{ id: "site", rotulo: "Site" },
					{ id: "ambos", rotulo: "Site e aplicativo" },
				],
			),
		],
	},
];

function textActivity(id: string, titulo: string, pergunta: string): ActivitySeed {
	return {
		id,
		titulo,
		tipo: "texto_com_pergunta",
		config: {
			pergunta,
			avaliacao: { modo: "sem_gabarito" },
		},
	};
}

function choiceActivity(
	id: string,
	titulo: string,
	pergunta: string,
	opcoes: Array<{ id: string; rotulo: string }>,
): ActivitySeed {
	return {
		id,
		titulo,
		tipo: "multipla_escolha",
		config: {
			pergunta,
			opcoes,
			avaliacao: { modo: "sem_gabarito" },
		},
	};
}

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

async function ensureSeedUser(pool: Pool): Promise<string> {
	const passwordHash = await hashCredentialPassword(SEED_USER.password);

	const existing = await pool.query<{ id: string }>(
		`SELECT id FROM "user" WHERE email = $1 LIMIT 1`,
		[SEED_USER.email],
	);

	let userId = existing.rows[0]?.id;
	if (!userId) {
		userId = randomUUID();
		await pool.query(
			`INSERT INTO "user" (id, name, email, "emailVerified", role, "updatedAt")
       VALUES ($1, $2, $3, TRUE, 'admin', NOW())`,
			[userId, SEED_USER.name, SEED_USER.email],
		);
		console.log("Seed user row created.");
	} else {
		await pool.query(
			`UPDATE "user"
       SET name = $2, role = 'admin', "emailVerified" = TRUE, "updatedAt" = NOW()
       WHERE id = $1`,
			[userId, SEED_USER.name],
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

async function seedActivityTypes(client: PoolClient) {
	await client.query(
		`INSERT INTO tipos_atividade (tipo, descricao, condicoes)
     VALUES
       ('texto_com_pergunta', 'Campo de texto livre com pergunta associada', NULL),
       ('multipla_escolha', 'Seleção de uma opção entre alternativas configuradas', NULL)
     ON CONFLICT (tipo) DO NOTHING`,
	);
}

async function seedFallbackAvatar(client: PoolClient) {
	await client.query(
		`INSERT INTO avatares (nome, nome_modelo, descricao)
     VALUES ($1, $2, $3)
     ON CONFLICT (nome) DO UPDATE
     SET nome_modelo = EXCLUDED.nome_modelo,
         descricao = EXCLUDED.descricao`,
		["Avatar 1 (alternativo)", "avatar1", "Modelo compacto para testes."],
	);
}

async function upsertAvatar(client: PoolClient, room: RoomSeed): Promise<string> {
	const avatarResult = await client.query<{ id: string }>(
		`INSERT INTO avatares (nome, nome_modelo, descricao)
     VALUES ($1, $2, $3)
     ON CONFLICT (nome) DO UPDATE
     SET nome_modelo = EXCLUDED.nome_modelo,
         descricao = EXCLUDED.descricao
     RETURNING id`,
		[room.avatar.nome, room.avatar.nomeModelo, room.avatar.descricao],
	);

	const avatarId = avatarResult.rows[0]?.id;
	if (!avatarId) {
		throw new Error(`Failed to resolve avatarId for ${room.codigoConvite}.`);
	}
	return avatarId;
}

async function upsertRoom(
	client: PoolClient,
	ownerUserId: string,
	room: RoomSeed,
	avatarId: string,
) {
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
			room.id,
			ownerUserId,
			room.nome,
			room.codigoConvite,
			room.duracaoMinutos,
		],
	);

	await client.query(
		`INSERT INTO salas_configuracoes
        (sala_id, avatar_id, prompt_sistema, imagem_fundo, config_extra, microfone_permitido, pontuacao_habilitada)
     VALUES ($1, $2, $3, $4, '{}'::jsonb, TRUE, FALSE)
     ON CONFLICT (sala_id) DO UPDATE
     SET avatar_id = EXCLUDED.avatar_id,
         prompt_sistema = EXCLUDED.prompt_sistema,
         imagem_fundo = EXCLUDED.imagem_fundo,
         config_extra = EXCLUDED.config_extra,
         microfone_permitido = EXCLUDED.microfone_permitido,
         pontuacao_habilitada = EXCLUDED.pontuacao_habilitada`,
		[room.id, avatarId, room.systemPromptLines.join(" "), room.backgroundPath],
	);
}

async function upsertRoomActivities(client: PoolClient, room: RoomSeed) {
	const activityIds: string[] = [];
	for (const activity of room.activities) {
		const result = await client.query<{ id: string }>(
			`INSERT INTO atividades (id, titulo, tipo, config_atividade)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE
       SET titulo = EXCLUDED.titulo,
           tipo = EXCLUDED.tipo,
           config_atividade = EXCLUDED.config_atividade
       RETURNING id`,
			[
				activity.id,
				activity.titulo,
				activity.tipo,
				JSON.stringify(activity.config),
			],
		);
		activityIds.push(result.rows[0].id);
	}

	await client.query(`DELETE FROM salas_atividades WHERE sala_id = $1`, [
		room.id,
	]);

	for (const [ordem, activityId] of activityIds.entries()) {
		await client.query(
			`INSERT INTO salas_atividades (sala_id, atividade_id, ordem, ativo)
       VALUES ($1, $2, $3, TRUE)`,
			[room.id, activityId, ordem],
		);
	}
}

async function upsertRoomInvite(
	client: PoolClient,
	ownerUserId: string,
	room: RoomSeed,
) {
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
			room.id,
			ownerUserId,
			room.inviteTokenHash,
			room.inviteDescription,
			100,
		],
	);
}

async function clearSeedOwnerParticipation(
	client: PoolClient,
	ownerUserId: string,
) {
	await client.query(
		`DELETE FROM salas_participantes
     WHERE usuario_id = $1
       AND sala_id = ANY($2::uuid[])`,
		[ownerUserId, ROOM_SEEDS.map((room) => room.id)],
	);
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

			await seedActivityTypes(client);
			await seedFallbackAvatar(client);

			for (const room of ROOM_SEEDS) {
				const avatarId = await upsertAvatar(client, room);
				await upsertRoom(client, ownerUserId, room, avatarId);
				await upsertRoomActivities(client, room);
				await upsertRoomInvite(client, ownerUserId, room);
			}

			// Demo rooms should be visible as active rooms, but not pre-started.
			// Creating participantes here starts the countdown before the user opens chat.
			await clearSeedOwnerParticipation(client, ownerUserId);

			await client.query("COMMIT");
			console.log("Seed completed successfully.");
			for (const room of ROOM_SEEDS) {
				console.log(`Seed sala: ${room.id} (${room.codigoConvite})`);
			}
			console.log(`Seed owner email: ${SEED_USER.email}`);
			console.log(`Seed owner password: ${SEED_USER.password}`);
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
