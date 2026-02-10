const axios = require("axios")
require("dotenv").config()

const PORT_MANAGER = process.env.PORT_MANAGER || "3001"
const PORT_WORKBENCH_BACK = process.env.PORT_WORKBENCH_BACK || "3002"

// Designer (Manager) API
const DESIGNER_BASE_URL =
  process.env.BASE_URL || `http://localhost:${PORT_MANAGER}/api/v1`

// Workbench API
const WORKBENCH_BASE_URL =
  process.env.WORKBENCH_URL ||
  `http://localhost:${PORT_WORKBENCH_BACK}/api/v1`

const ADMIN_EMAIL =
  process.env.DEFAULT_ADMIN_EMAIL ||
  process.env.ADMIN_EMAIL ||
  "admin@example.com"
const ADMIN_PASSWORD =
  process.env.DEFAULT_ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD ||
  "changeme"
const ADMIN_SECRET = process.env.ADMIN_SECRET || "your-admin-secret-here"

// Set to a Brazilian Portuguese male-sounding voice.
// Override with VOICE_PTBR in your .env if needed.
const VOICE_PTBR = "cedar"

const designerClient = axios.create({
  baseURL: DESIGNER_BASE_URL,
  headers: { "Content-Type": "application/json" },
})

const workbenchClient = axios.create({
  baseURL: WORKBENCH_BASE_URL,
  headers: { "Content-Type": "application/json" },
})

async function makeDesignerRequest(path, method = "get", data = null, token = null) {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : {}
    const config = { url: path, method, headers }
    if (data) config.data = data
    const res = await designerClient.request(config)
    return res.data
  } catch (err) {
    if (err.response) {
      console.error(
        `Designer Error ${err.response.status} on ${path}:`,
        JSON.stringify(err.response.data)
      )
    } else {
      console.error(`Designer Request failed (${path}):`, err.message)
    }
    return null
  }
}

async function makeWorkbenchRequest(path, method = "get", data = null) {
  try {
    // Workbench uses ADMIN_SECRET for admin access
    const headers = { Authorization: `Bearer ${ADMIN_SECRET}` }
    const config = { url: path, method, headers }
    if (data) config.data = data
    const res = await workbenchClient.request(config)
    return res.data
  } catch (err) {
    if (err.response) {
      console.error(
        `Workbench Error ${err.response.status} on ${path}:`,
        JSON.stringify(err.response.data)
      )
    } else {
      console.error(`Workbench Request failed (${path}):`, err.message)
    }
    return null
  }
}

async function getOrCreate(resourceName, apiPath, data, token) {
  console.log(`Creating ${resourceName}...`)
  const created = await makeDesignerRequest(apiPath, "post", data, token)
  if (created) {
    console.log(
      `${resourceName} created: ${created.metadata?.name || created.name || created._id
      }`
    )
    return created
  }

  console.log(`${resourceName} creation failed (likely exists). Fetching existing...`)
  let existing = null

  if (apiPath === "/experiments") {
    const all = await makeDesignerRequest(apiPath, "get", null, token)
    if (Array.isArray(all)) {
      existing = all.find((e) => e.name === data.name)
    }
  } else {
    const name = data?.metadata?.name
    if (!name) {
      console.error(`Missing metadata.name for ${resourceName}`)
      return null
    }

    const fetched = await makeDesignerRequest(
      `${apiPath}/name/${name}`,
      "get",
      null,
      token
    )

    if (Array.isArray(fetched) && fetched.length > 0) existing = fetched[0]
    else if (fetched && !Array.isArray(fetched)) existing = fetched
  }

  if (existing) {
    console.log(
      `Found existing ${resourceName}: ${existing.metadata?.name || existing.name || existing._id
      }`
    )
    return existing
  }

  console.error(`Could not create or find ${resourceName}.`)
  return null
}

async function seed() {
  console.log("--- LEIA Seed Script (Node) ---")
  console.log(`Designer URL: ${DESIGNER_BASE_URL}`)
  console.log(`Workbench URL: ${WORKBENCH_BASE_URL}`)

  // 1) Login to Designer
  console.log(`Logging in as ${ADMIN_EMAIL}...`)
  const loginRes = await makeDesignerRequest("/users/login", "post", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  })

  if (!loginRes || !loginRes.token) {
    console.error("Login failed. Check if server is running and credentials are correct.")
    return
  }

  const token = loginRes.token
  console.log("Login successful.")

  // 2) Persona (pt-BR): male small-business owner (matches male voice)
  const personaData = {
    apiVersion: "v1",
    metadata: { name: "cliente-ptbr-pequeno-negocio-homem" },
    spec: {
      fullName: "Paulo Souza",
      firstName: "Paulo",
      description:
        "Proprietário de um pequeno negócio no Brasil. Conhece muito bem o dia a dia da operação e os fluxos de trabalho, mas não domina termos técnicos de software. Precisa de um sistema para organizar processos e reduzir trabalho manual.",
      personality:
        "Colaborativo e prático. Responde com exemplos do cotidiano, mas pode ser vago no início e às vezes se contradiz (como um cliente real). Quando percebe linguagem muito técnica, pede explicação simples.",
      subjectPronoum: "ele",
      objectPronoum: "ele",
      possesivePronoum: "dele",
      possesiveAdjective: "seu",
    },
  }

  const persona = await getOrCreate("Persona", "/personas", personaData, token)

  // 3) Behaviour: stakeholder realism; avoids giving technical cues
  const behaviourData = {
    apiVersion: "v1",
    metadata: { name: "cliente-nao-tecnico-homem-entrevista-requisitos" },
    spec: {
      description:
        "Atua como cliente não técnico em uma entrevista de elicitação. Responde perguntas relevantes sobre processos do negócio, regras e exceções, mas evita sugerir classes, tabelas, APIs ou arquitetura. Revela detalhes gradualmente quando bem perguntado.",
      role:
        "Cliente (stakeholder) do sistema. Foque em explicar o que acontece no negócio (quem faz o quê, quando, por quê, com quais informações). Valide requisitos em linguagem do cliente e destaque prioridades e restrições.",
    },
  }

  const behaviour = await getOrCreate("Behaviour", "/behaviours", behaviourData, token)

  // 4) Problem (pt-BR): requirements elicitation training per paper framing
  const problemData = {
    apiVersion: "v1",
    metadata: { name: "treino-elicitation-cliente-pequeno-negocio-homem-ptbr" },
    spec: {
      description:
        "Treinar habilidades de elicitação de requisitos por entrevista em tempo real (chat/voz) com um cliente não técnico, para entender processos de um pequeno negócio e produzir um design de alto nível (ex.: diagrama de classes UML).",
      personaBackground:
        "Você é a pessoa desenvolvedora/analista. Sua meta é conduzir uma entrevista livre (sem roteiro fixo) para entender fluxos, regras de negócio, dados envolvidos, exceções e prioridades. Depois, você deve conseguir modelar o domínio (entidades e relacionamentos) sem receber dicas técnicas do cliente.",
      details:
        "O cliente é dono de um pequeno negócio e quer um sistema para apoiar processos essenciais. As informações aparecem ao longo da conversa: atores, objetos do domínio (cadastros, itens, registros), regras e variações. Você deve esclarecer ambiguidades, confirmar suposições e identificar casos de exceção. O cliente pode ser impreciso ou até contraditório em alguns momentos, exigindo confirmação.",
      solution:
        "Conduzir a entrevista e produzir: (1) lista de requisitos (funcionais e regras de negócio), (2) glossário de termos do domínio, e (3) um modelo de domínio de alto nível (por exemplo, diagrama de classes UML com entidades, atributos-chave e relacionamentos).",
      solutionFormat: "text",
    },
  }

  const problem = await getOrCreate("Problem", "/problems", problemData, token)

  // 5) Create LEIA
  let leia = null
  if (persona && behaviour && problem) {
    const leiaData = {
      apiVersion: "v1",
      metadata: { name: "leia-ptbr-elicitation-cliente-homem" },
      spec: {
        persona: { name: persona.metadata.name, version: "1.0.0" },
        problem: { name: problem.metadata.name, version: "1.0.0" },
        behaviour: { name: behaviour.metadata.name, version: "1.0.0" },
      },
    }

    leia = await getOrCreate("LEIA", "/leias", leiaData, token)
  }

  // 6) Create Experiment
  let experiment = null
  if (leia) {
    const experimentData = {
      name: "Treinamento Elicitacao (C-LEIA Cliente Homem) - PT-BR",
    }

    experiment = await getOrCreate("Experiment", "/experiments", experimentData, token)

    if (!experiment) {
      console.error("Failed to create or find Experiment.")
      return
    }

    const experimentId = experiment._id || experiment.id
    const leiaId = leia._id || leia.id
    console.log(`Using Experiment ID: ${experimentId}`)

    // 7) Add LEIA to Experiment
    const expDetails = await makeDesignerRequest(
      `/experiments/${experimentId}`,
      "get",
      null,
      token
    )

    const alreadyLinked =
      expDetails &&
      expDetails.leias &&
      expDetails.leias.some(
        (l) =>
          l.leia === leiaId ||
          (l.leia && (l.leia._id === leiaId || l.leia.id === leiaId))
      )

    if (!alreadyLinked) {
      console.log("Adding LEIA to Experiment...")
      await makeDesignerRequest(
        `/experiments/${experimentId}/leias`,
        "post",
        { leia: leiaId },
        token
      )
    } else {
      console.log("LEIA already linked to Experiment.")
    }

    // 8) Publish Experiment
    if (!experiment.status || experiment.status !== "published") {
      console.log("Publishing Experiment...")
      await makeDesignerRequest(`/experiments/${experimentId}/publish`, "patch", {}, token)
      console.log("Experiment published (or request sent).")
    }

    // 9) Create Replication (Workbench)
    const replicationData = {
      name: "Sessao PT-BR - Elicitacao com Cliente (Homem)",
      experiment: experimentId,
      duration: 30,
      isActive: true,
      isRepeatable: true,
    }

    console.log("Creating Replication on Workbench...")
    let replication = await makeWorkbenchRequest("/replications", "post", replicationData)

    if (!replication) {
      console.log("Replication creation failed. Checking existing...")
      const allReps = await makeWorkbenchRequest("/replications", "get")
      if (Array.isArray(allReps)) {
        replication = allReps.find((r) => r.name === replicationData.name)
      }
    }

    if (!replication) {
      console.error("Failed to ensure Replication exists.")
      return
    }

    const replicationId = replication._id || replication.id
    console.log(`Replication ready: ${replicationId}`)
    console.log(`Access Code: ${replication.code}`)

    // 10) Enable Realtime Audio Mode for the LEIA
    const repDetails = await makeWorkbenchRequest(`/replications/${replicationId}`, "get")

    if (
      repDetails &&
      repDetails.experiment &&
      repDetails.experiment.leias &&
      repDetails.experiment.leias.length > 0
    ) {
      const leiaInReplication = repDetails.experiment.leias[0]
      const leiaIdInReplication = leiaInReplication._id || leiaInReplication.id

      console.log(`Enabling Realtime Audio Mode for LEIA ${leiaIdInReplication}...`)

      const runnerConfiguration = {
        provider: "default",
        audioMode: "realtime",
        realtimeConfig: {
          model: "gpt-realtime",
          voice: VOICE_PTBR,
          instructions: [
            "Idioma: pt-BR (Brasil).",
            "Papel: você é Paulo Souza, proprietário de um pequeno negócio.",
            "Você é um cliente NÃO TÉCNICO: não fale de classes, banco de dados, endpoints, APIs, microserviços, UML ou arquitetura.",
            "Você conhece MUITO BEM os processos do seu negócio e explica usando exemplos do dia a dia.",
            "A entrevista é de ELICITAÇÃO de requisitos: dê informação suficiente para a pessoa modelar o domínio, mas revele detalhes aos poucos.",
            "Se o entrevistador fizer perguntas vagas, peça clarificação. Se usar jargão técnico, peça para explicar de forma simples.",
            "Inclua regras, exceções, variações de fluxo, informações necessárias (dados) e prioridades.",
            "Pode haver pequenas imprecisões/contradições como em conversas reais; quando perceber contradição, peça para confirmar o que vale.",
            "Quando o entrevistador resumir requisitos, valide e corrija ambiguidades.",
          ].join("\n"),
          turnDetection: {
            type: "server_vad",
            threshold: 0.5,
            prefix_padding_ms: 300,
            silence_duration_ms: 500,
          },
        },
      }

      const audioModeResult = await makeWorkbenchRequest(
        `/replications/${replicationId}/leia/${leiaIdInReplication}/runner-configuration`,
        "patch",
        runnerConfiguration
      )

      if (audioModeResult) {
        console.log("Realtime Audio Mode ENABLED.")
      } else {
        console.warn(
          "Failed to enable Realtime Audio Mode. Enable it manually in the admin panel."
        )
      }
    } else {
      console.warn("Could not find LEIAs inside replication experiment details.")
    }

    console.log("\nAccess Workbench at: http://localhost:3005")
    console.log(`Use Access Code: ${replication.code}`)
  }

  console.log("\nSeed process finished.")
}

seed().catch((err) => {
  console.error("Seed script failed:", err)
  process.exit(1)
})