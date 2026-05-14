create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "role" text not null, "banned" boolean, "banReason" text, "banExpires" timestamptz);

create table "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade, "impersonatedBy" text);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");


-- ============================================================
-- schema_v3_domain.sql — Aplicação de Avatar de Voz
-- Compatível com Better Auth
-- PostgreSQL 18+ | pt_BR | snake_case | plural para tabelas
--
-- IMPORTANTE:
-- - NÃO inclui as tabelas do Better Auth:
--   "user", "session", "account", "verification"
-- - Assume que a tabela "user" já existe com PK TEXT
-- - Todas as referências de usuário apontam para "user"(id)
-- ============================================================

-- ------------------------------------------------------------
-- LOOKUP TABLES
-- ------------------------------------------------------------

CREATE TABLE tipos_atividade (
  tipo      TEXT PRIMARY KEY,
  descricao TEXT,
  condicoes JSONB
);

INSERT INTO tipos_atividade (tipo, descricao, condicoes) VALUES
  ('texto_com_pergunta', 'Campo de texto livre com pergunta associada', NULL),
  ('multipla_escolha', 'Selecao de uma opcao entre alternativas configuradas', NULL)
ON CONFLICT (tipo) DO NOTHING;

CREATE TABLE papeis_mensagem (
  papel     TEXT PRIMARY KEY,
  descricao TEXT
);

INSERT INTO papeis_mensagem (papel, descricao) VALUES
  ('usuario',    'Mensagem enviada pelo usuário humano'),
  ('assistente', 'Mensagem gerada pelo avatar de voz'),
  ('sistema',    'Mensagem interna de controle/contexto')
ON CONFLICT (papel) DO NOTHING;

-- ------------------------------------------------------------
-- AVATARES
-- ------------------------------------------------------------

CREATE TABLE avatares (
  id            UUID         PRIMARY KEY DEFAULT uuidv7(),
  nome          VARCHAR(255) NOT NULL UNIQUE,
  nome_modelo   VARCHAR(255) NOT NULL,
  descricao     TEXT,
  criado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_avatares_nome_nao_vazio
    CHECK (btrim(nome) <> ''),
  CONSTRAINT chk_avatares_nome_modelo_nao_vazio
    CHECK (btrim(nome_modelo) <> '')
);

-- ------------------------------------------------------------
-- SALAS
-- - dono_id referencia Better Auth: "user"(id)
-- ------------------------------------------------------------

CREATE TABLE salas (
  id                UUID         PRIMARY KEY DEFAULT uuidv7(),
  dono_id           TEXT         NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  nome              VARCHAR(255) NOT NULL,
  codigo_convite    VARCHAR(20)  UNIQUE,
  duracao_minutos   INTEGER,
  pausada           BOOLEAN      NOT NULL DEFAULT FALSE,
  ativo             BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  atualizado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_salas_nome_nao_vazio
    CHECK (btrim(nome) <> ''),
  CONSTRAINT chk_salas_duracao_positiva
    CHECK (duracao_minutos IS NULL OR duracao_minutos > 0)
);

-- ------------------------------------------------------------
-- SALAS_CONFIGURACOES
-- ------------------------------------------------------------

CREATE TABLE salas_configuracoes (
  sala_id              UUID        PRIMARY KEY REFERENCES salas(id) ON DELETE CASCADE,
  avatar_id            UUID        NOT NULL REFERENCES avatares(id) ON DELETE RESTRICT,
  prompt_sistema       TEXT        NOT NULL,
  imagem_fundo         TEXT,
  config_extra         JSONB,
  microfone_permitido  BOOLEAN     NOT NULL DEFAULT TRUE,
  pontuacao_habilitada BOOLEAN     NOT NULL DEFAULT FALSE,
  criado_em            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_salas_config_prompt_nao_vazio
    CHECK (btrim(prompt_sistema) <> ''),
  CONSTRAINT chk_salas_config_extra_objeto
    CHECK (config_extra IS NULL OR jsonb_typeof(config_extra) = 'object')
);

-- ------------------------------------------------------------
-- SALAS_CONVITES
-- - criado_por_id referencia Better Auth: "user"(id)
-- ------------------------------------------------------------

CREATE TABLE salas_convites (
  id              UUID         PRIMARY KEY DEFAULT uuidv7(),
  sala_id         UUID         NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
  criado_por_id   TEXT         NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  token_hash      TEXT         NOT NULL UNIQUE,
  descricao       VARCHAR(255),
  max_usos        INTEGER,
  usos_realizados INTEGER      NOT NULL DEFAULT 0,
  expira_em       TIMESTAMPTZ,
  revogado_em     TIMESTAMPTZ,
  ativo           BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  atualizado_em   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_salas_convites_token_hash_nao_vazio
    CHECK (btrim(token_hash) <> ''),
  CONSTRAINT chk_salas_convites_max_usos_positivo
    CHECK (max_usos IS NULL OR max_usos > 0),
  CONSTRAINT chk_salas_convites_usos_nao_negativo
    CHECK (usos_realizados >= 0),
  CONSTRAINT chk_salas_convites_usos_limite
    CHECK (max_usos IS NULL OR usos_realizados <= max_usos),
  CONSTRAINT chk_salas_convites_revogacao_valida
    CHECK (revogado_em IS NULL OR revogado_em >= criado_em),
  CONSTRAINT chk_salas_convites_expiracao_valida
    CHECK (expira_em IS NULL OR expira_em > criado_em)
);

-- ------------------------------------------------------------
-- SALAS_PARTICIPANTES
-- - usuario_id referencia Better Auth: "user"(id)
-- ------------------------------------------------------------

CREATE TABLE salas_participantes (
  id              UUID         PRIMARY KEY DEFAULT uuidv7(),
  sala_id         UUID         NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
  usuario_id      TEXT         NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  pontuacao_final NUMERIC(5,2),
  entrou_em       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  concluido_em    TIMESTAMPTZ,
  atualizado_em   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (sala_id, usuario_id),
  CONSTRAINT chk_salas_participantes_pontuacao_final_nao_negativa
    CHECK (pontuacao_final IS NULL OR pontuacao_final >= 0),
  CONSTRAINT chk_salas_participantes_datas_validas
    CHECK (concluido_em IS NULL OR concluido_em >= entrou_em)
);

-- ------------------------------------------------------------
-- ATIVIDADES
-- ------------------------------------------------------------

CREATE TABLE atividades (
  id               UUID         PRIMARY KEY DEFAULT uuidv7(),
  titulo           VARCHAR(255) NOT NULL,
  tipo             TEXT         NOT NULL DEFAULT 'texto_com_pergunta' REFERENCES tipos_atividade(tipo),
  config_atividade JSONB        NOT NULL DEFAULT '{}'::JSONB,
  criado_em        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  atualizado_em    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_atividades_titulo_nao_vazio
    CHECK (btrim(titulo) <> ''),
  CONSTRAINT chk_atividades_config_objeto
    CHECK (jsonb_typeof(config_atividade) = 'object')
);

-- ------------------------------------------------------------
-- SALAS_ATIVIDADES
-- - vincula atividades reutilizaveis a uma sala com ordem propria
-- ------------------------------------------------------------

CREATE TABLE salas_atividades (
  id            UUID        PRIMARY KEY DEFAULT uuidv7(),
  sala_id       UUID        NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
  atividade_id  UUID        NOT NULL REFERENCES atividades(id) ON DELETE CASCADE,
  ordem         INTEGER     NOT NULL DEFAULT 0,
  ativo         BOOLEAN     NOT NULL DEFAULT TRUE,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sala_id, ordem),
  UNIQUE (sala_id, atividade_id),
  CONSTRAINT chk_salas_atividades_ordem_nao_negativa
    CHECK (ordem >= 0)
);

-- ------------------------------------------------------------
-- ATIVIDADES_SUBMISSOES
-- ------------------------------------------------------------

CREATE TABLE atividades_submissoes (
  id              UUID         PRIMARY KEY DEFAULT uuidv7(),
  sala_atividade_id UUID      NOT NULL REFERENCES salas_atividades(id) ON DELETE CASCADE,
  participante_id UUID         NOT NULL REFERENCES salas_participantes(id) ON DELETE CASCADE,
  resposta        JSONB        NOT NULL,
  pontuacao       NUMERIC(5,2),
  feedback        JSONB,
  submetido_em    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (sala_atividade_id, participante_id),
  CONSTRAINT chk_atividades_submissoes_resposta_objeto
    CHECK (jsonb_typeof(resposta) = 'object'),
  CONSTRAINT chk_atividades_submissoes_feedback_objeto
    CHECK (feedback IS NULL OR jsonb_typeof(feedback) = 'object'),
  CONSTRAINT chk_atividades_submissoes_pontuacao_nao_negativa
    CHECK (pontuacao IS NULL OR pontuacao >= 0)
);

-- ------------------------------------------------------------
-- MENSAGENS_CHAT
-- - usuario_id referencia Better Auth: "user"(id)
-- ------------------------------------------------------------

CREATE TABLE mensagens_chat (
  id         UUID         PRIMARY KEY DEFAULT uuidv7(),
  sala_id    UUID         NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
  usuario_id TEXT         REFERENCES "user"(id) ON DELETE RESTRICT,
  avatar_id  UUID         REFERENCES avatares(id) ON DELETE RESTRICT,
  papel      TEXT         NOT NULL REFERENCES papeis_mensagem(papel),
  conteudo   TEXT         NOT NULL,
  criado_em  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mensagens_chat_conteudo_nao_vazio
    CHECK (btrim(conteudo) <> ''),
  CONSTRAINT chk_mensagem_autor CHECK (
    (papel = 'usuario'    AND usuario_id IS NOT NULL AND avatar_id IS NULL) OR
    (papel = 'assistente' AND avatar_id  IS NOT NULL AND usuario_id IS NULL) OR
    (papel = 'sistema'    AND usuario_id IS NULL     AND avatar_id IS NULL)
  )
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_salas_dono_id
  ON salas(dono_id);

CREATE INDEX idx_salas_ativo
  ON salas(ativo);

CREATE INDEX idx_salas_configuracoes_avatar_id
  ON salas_configuracoes(avatar_id);

CREATE INDEX idx_salas_convites_sala_id
  ON salas_convites(sala_id);

CREATE INDEX idx_salas_convites_criado_por_id
  ON salas_convites(criado_por_id);

CREATE INDEX idx_salas_convites_ativo
  ON salas_convites(ativo);

CREATE INDEX idx_salas_convites_expira_em
  ON salas_convites(expira_em);

CREATE INDEX idx_salas_participantes_sala_id
  ON salas_participantes(sala_id);

CREATE INDEX idx_salas_participantes_usuario_id
  ON salas_participantes(usuario_id);

CREATE INDEX idx_salas_atividades_sala_id
  ON salas_atividades(sala_id);

CREATE INDEX idx_salas_atividades_atividade_id
  ON salas_atividades(atividade_id);

CREATE INDEX idx_atividades_submissoes_sala_atividade_id
  ON atividades_submissoes(sala_atividade_id);

CREATE INDEX idx_atividades_submissoes_participante_id
  ON atividades_submissoes(participante_id);

CREATE INDEX idx_mensagens_chat_sala_id
  ON mensagens_chat(sala_id);

CREATE INDEX idx_mensagens_chat_usuario_id
  ON mensagens_chat(usuario_id);

CREATE INDEX idx_mensagens_chat_avatar_id
  ON mensagens_chat(avatar_id);

CREATE INDEX idx_mensagens_chat_sala_criado_id
  ON mensagens_chat(sala_id, criado_em, id);

-- ============================================================
-- TRIGGER: atualização automática de atualizado_em
-- ============================================================

CREATE OR REPLACE FUNCTION fn_atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_avatares_atualizado_em
  BEFORE UPDATE ON avatares
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_salas_atualizado_em
  BEFORE UPDATE ON salas
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_salas_configuracoes_atualizado_em
  BEFORE UPDATE ON salas_configuracoes
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_salas_convites_atualizado_em
  BEFORE UPDATE ON salas_convites
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_salas_participantes_atualizado_em
  BEFORE UPDATE ON salas_participantes
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_atividades_atualizado_em
  BEFORE UPDATE ON atividades
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_salas_atividades_atualizado_em
  BEFORE UPDATE ON salas_atividades
  FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();
