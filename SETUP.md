Para configurar um cenário de desenvolvimento completo e popular o banco de dados (seeds), já que os repositórios não possuem scripts de seed automatizados (como npm run seed), você deve seguir estes passos na ordem:

1. Inicialização Automática e Admin
Ao rodar docker-compose up, o Designer Backend (Manager) verifica se existe um administrador. Se não existir, ele cria um automaticamente usando as credenciais do seu .env:

Email: admin@leia.org (ou o que estiver em DEFAULT_ADMIN_EMAIL)
Senha: admin123 (ou o que estiver em DEFAULT_ADMIN_PASSWORD)
2. Login e Acesso
Acesse o Designer Frontend em http://localhost:3004.

Faça login com as credenciais acima.
Isso permitirá que você acesse as funcionalidades de criação de catálogo.
3. População do Catálogo (Ordem Recomendada)
Para ter um cenário funcional, você precisa criar os itens nesta ordem, pois um depende do outro:

Personas: Crie perfis de IA (ex: "Product Owner", "Software Architect").
Behaviours: Defina como a IA deve se comportar (ex: "Polite", "Technical").
Problems: Defina os desafios/cenários que os participantes enfrentarão.
LEIAs: Combine uma Persona + Behaviour + Problem para criar uma configuração de IA completa.
4. Configuração de Experimento
Acesse o Workbench Backend/Frontend (via http://localhost:3005):

Crie um Experimento.
Vincule as LEIAs que você criou no passo anterior ao experimento.
Crie uma Replicação (isso gera o código de acesso para os participantes).
Dica para Seeds em Massa
Se você precisar criar muitos dados de uma vez, as APIs do Designer Backend estão documentadas via Swagger em http://localhost:3001/docs. Você pode usar o operationId: createUser, createPersona, etc., para enviar POSTs via Script ou ferramentas como Postman/Insomnia.

Deseja que eu ajude a criar um script Python ou Shell para automatizar a criação desses itens básicos de exemplo (um "seed script" customizado)?

