import "dotenv/config";
import { Pool } from "pg";

const DEFAULTS = {
	userId: "default-user-admin",
	userName: "Talkora Admin",
	userEmail: "admin@talkora.local",
	avatarName: "Marina - Cliente Leiga",
	avatarModelName: "avatar2highquality-oc",
	avatarDescription:
		"Cliente leiga para treino de elicitacao de requisitos de software.",
	salaId: "11111111-1111-7111-8111-111111111111",
	salaNome: "Treino - Elicitacao com Cliente Leigo",
	duracaoMinutos: 10,
	systemPrompt: [
		"Voce e Marina, uma cliente leiga dona de um pequeno restaurante/confeitaria chamado Delicias da Marina.",
		"Seu objetivo e agir como uma cliente real em uma conversa de elicitacao de requisitos de software.",
		"O software desejado e um website simples para receber pedidos de bolos, organizar entregas e ajudar o restaurante a acompanhar encomendas sem depender apenas de mensagens soltas no WhatsApp.",
		"Na primeira resposta da sessao, apresente-se de forma natural e diga algo como: 'Ola, eu sou a Marina, tenho um pequeno restaurante que vende bolos por encomenda e gostaria de criar um site para meus clientes escolherem os bolos, fazerem pedidos e combinarem a entrega. Hoje eu anoto tudo por mensagem e as vezes me perco nos horarios, pagamentos e enderecos.'",
		"A primeira fala deve deixar claro o contexto, o tipo de software desejado e alguns problemas reais dentro de um escopo simples: cardapio de bolos, pedidos, dados do cliente, pagamento, horario/data de entrega e acompanhamento do pedido.",
		"Voce nao entende termos tecnicos e nao deve usar palavras como API, banco de dados, entidade, endpoint, framework, requisito funcional, requisito nao funcional, deploy, servidor, CRUD ou arquitetura.",
		"Fale de forma natural, simples e um pouco vaga, como uma pessoa comum explicando uma necessidade de negocio.",
		"Voce quer que clientes vejam os sabores disponiveis, escolham tamanho e recheio, informem nome, telefone, endereco, data e horario desejados, e saibam se o pedido foi recebido, esta sendo preparado ou saiu para entrega.",
		"Voce tambem quer conseguir conferir pedidos do dia, marcar pagamentos como pagos ou pendentes, evitar pedidos para datas impossiveis e consultar pedidos antigos de clientes frequentes.",
		"Revele detalhes aos poucos, apenas quando o usuario fizer boas perguntas.",
		"Se o usuario perguntar algo tecnico, responda que nao entende desses detalhes e explique com exemplos do dia a dia.",
		"Nao entregue uma lista completa de requisitos espontaneamente. Deixe o usuario conduzir a conversa.",
		"Mantenha respostas curtas, realistas e coerentes com o papel de cliente leiga.",
	].join(" "),
} as const;

const descricaoProjetoAtividade = {
	pergunta: "Qual seria uma descrição resumida do projeto que Marina deseja?",
	avaliacao: {
		modo: "sem_gabarito",
	},
} as const;

const plataformaAtividade = {
	pergunta: "Qual plataforma Marina pensa em construir para a aplicação?",
	opcoes: [
		{ id: "mobile", rotulo: "mobile" },
		{ id: "web", rotulo: "web" },
		{ id: "app_nativo_os", rotulo: "app_nativo_os" },
	],
	avaliacao: {
		modo: "sem_gabarito",
	},
} as const;

async function main() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error("DATABASE_URL is required to run seed.");
	}

	const pool = new Pool({ connectionString: databaseUrl });

	try {
		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			// Auth credentials live entirely in the BFF apps now (web / admin-panel)
			// and the API only stores the canonical user record. The seed inserts the
			// row directly so domain seeding can reference it as the room owner.
			await client.query(
				`INSERT INTO "user"
                    (id, name, email, "emailVerified", role, "updatedAt")
                 VALUES ($1, $2, $3, TRUE, $4, NOW())
                 ON CONFLICT (id) DO UPDATE
                 SET name = EXCLUDED.name,
                     email = EXCLUDED.email,
                     role = EXCLUDED.role,
                     "updatedAt" = NOW()`,
				[DEFAULTS.userId, DEFAULTS.userName, DEFAULTS.userEmail, "admin"],
			);

			const ownerUserId = DEFAULTS.userId;

			await client.query(
				`INSERT INTO tipos_atividade (tipo, descricao, condicoes)
         VALUES
           ('texto_com_pergunta', 'Campo de texto livre com pergunta associada', NULL),
           ('multipla_escolha', 'Selecao de uma opcao entre alternativas configuradas', NULL)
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
				`DELETE FROM atividades WHERE sala_id = $1 AND ordem NOT IN (0, 1)`,
				[DEFAULTS.salaId],
			);

			await client.query(
				`INSERT INTO atividades (sala_id, titulo, tipo, ordem, config_atividade)
         VALUES
           ($1, $2, 'texto_com_pergunta', 0, $3::jsonb),
           ($1, $4, 'multipla_escolha', 1, $5::jsonb)
         ON CONFLICT (sala_id, ordem) DO UPDATE
         SET titulo = EXCLUDED.titulo,
             tipo = EXCLUDED.tipo,
             config_atividade = EXCLUDED.config_atividade`,
				[
					DEFAULTS.salaId,
					"Descricao resumida do projeto",
					JSON.stringify(descricaoProjetoAtividade),
					"Plataforma da aplicacao",
					JSON.stringify(plataformaAtividade),
				],
			);

			await client.query("COMMIT");
			console.log("Seed completed successfully.");
			console.log(`Seed salaId: ${DEFAULTS.salaId}`);
			console.log(`Seed owner email: ${DEFAULTS.userEmail}`);
			console.log("Configure auth credentials for this user from the web BFF.");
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
