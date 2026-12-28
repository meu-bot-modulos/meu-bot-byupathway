# meu-bot-byupathway

Módulo do meu-bot que vai ajudar estudantes da BYU-Pathway a ficar em dia e engajados na faculdade, usando o Navegador do app. Não é um produto oficial da BYU-Pathway nem da Igreja.

A página mostra o caminho do início ao fim: créditos concluídos, cada etapa do programa, o próximo passo, a matéria em andamento e os prazos.

## Como incluir

No app, abra **Módulos › Meus módulos**, cole `meu-bot-modulos/meu-bot-byupathway`, importe e ligue. O repositório é privado: o git do computador precisa ter acesso a ele.

## Como funciona

1. A pessoa entra na conta dela no Navegador do meu-bot. A senha nunca vai para o módulo nem para o chat.
2. **Atualizar**, na página, leva o pedido ao chat. O agente segue o `byupathway/AGENTE.md`: lê a Auditoria de Progresso Acadêmico (portal) e as matérias (Canvas) com os scripts de `byupathway/coletar/`, só leitura.
3. O resultado fica em `~/.local/share/meu-bot-byupathway`, sem nome, e-mail nem ID do estudante.

As fases depois do PathwayConnect vêm do plano oficial do curso, em `byupathway/planos/` (por enquanto, Desenvolvimento de Software, catálogo 2026). `node byupathway/cli.mjs plano <id>` escolhe o curso.

Matéria refeita conta uma vez só: o portal soma as duas tentativas e mostra um progresso maior que o real. Quando isso acontece, a página avisa.

Testes: `npm test`.
