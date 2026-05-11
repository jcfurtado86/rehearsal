Descritivo Técnico da Ferramenta

Resumo Técnico
Esta ferramenta consiste em uma plataforma web projetada para o apoio ao treinamento prático em elicitação de requisitos de software. O sistema viabiliza a execução de sessões virtuais nas quais os usuários interagem de forma síncrona com clientes simulados. Estes clientes são representados visualmente por avatares 3D (utilizando o padrão Ready Player Me) e integrados a Large Language Models (LLMs) para emular o comportamento e as respostas de stakeholders. A interação é multimodal, suportando comunicação por voz e texto, e inclui elementos de comunicação não-verbal, como animações contextuais e sincronia labial.

Contexto e Motivação
A elicitação de requisitos apresenta o desafio inerente de comunicação entre engenheiros de software e clientes, que frequentemente não possuem formação técnica. No contexto educacional e de capacitação, simular essas interações requer recursos logísticos, como a disponibilidade de instrutores ou atores para a execução de técnicas de encenação (role-playing). Essa dependência impõe restrições à frequência, escalabilidade e à variabilidade dos cenários de treinamento que podem ser oferecidos aos estudantes.

Abordagem Proposta
Para mitigar as limitações logísticas do role-playing tradicional, a plataforma automatiza o papel do stakeholder mediante a utilização de agentes conversacionais. Suas características arquiteturais e funcionais incluem:

    Interação Multimodal Síncrona: Suporte à comunicação contínua por voz e texto, permitindo a prática sistemática de questionamento investigativo e a interpretação de respostas não estruturadas em linguagem natural.

    Representação Visual Interativa: Utilização de avatares 3D de corpo inteiro com enquadramento focado na parte superior (upper-body), renderizados diretamente no navegador. A integração inclui sincronismo labial (lip-sync) acoplado à geração de áudio e a execução de animações pré-definidas (e.g., gestos de cumprimento), estabelecendo um ponto de contato visual responsivo com baixo custo computacional.

    Parametrização de Cenários: Um módulo de autoria que permite aos instrutores criar e configurar as salas de simulação. É possível definir as diretrizes das atividades e o prompt estrutural do agente, delimitando as restrições de conhecimento e a personalidade do cliente simulado.

Arquitetura e Stack Tecnológico
A ferramenta adota uma arquitetura cliente-servidor focada em viabilizar a comunicação e o processamento dos modelos de IA:

    Frontend: Implementado em React, encarregado da interface de usuário, do gerenciamento de estado durante a sessão de elicitação, da captura de áudio/texto e da manipulação/renderização do avatar 3D (Ready Player Me) no lado do cliente.

    Backend: Desenvolvido em Node.js, atuando como orquestrador das regras de negócio, persistência das configurações de sala e intermediação segura das chamadas externas.

    Integração de IA e Multimídia: Utilização da API da OpenAI para a geração das respostas textuais contextualizadas, bem como para o processamento dos fluxos de conversão de fala para texto (STT) e texto para fala (TTS).

Posicionamento (Trilha de Ferramentas)
O trabalho caracteriza-se como a apresentação de uma prova de conceito funcional. A contribuição da pesquisa reside na arquitetura de integração entre modelos generativos de prateleira e avatares 3D responsivos em uma aplicação web, provendo um ambiente contínuo, visualmente engajador e parametrizável para o suporte ao ensino de Engenharia de Software.
