# meu-bot-byupathway

Módulo do meu-bot que vai ajudar estudantes da BYU-Pathway a ficar em dia e engajados na faculdade, usando o Navegador do app. Não é um produto oficial da BYU-Pathway nem da Igreja.

A página mostra o caminho do início ao fim: créditos concluídos, cada etapa do programa, o próximo passo, a matéria em andamento e os prazos.

## Como incluir

No app, abra **Módulos › Meus módulos**, cole `meu-bot-modulos/meu-bot-byupathway`, importe e ligue.

## Como funciona

1. Com o Navegador do meu-bot aberto e o 🤖 (agente pode usar) ligado, a pessoa clica em **Ler o meu progresso**.
2. O módulo abre uma aba, lê a Auditoria de Progresso Acadêmico (portal) e as matérias (Canvas) com os scripts de `byupathway/coletar/`, só leitura, e fecha a aba. Se o site pedir login, a pessoa entra ali mesmo e a leitura continua. A senha nunca passa pelo módulo nem pelo chat.
3. O resultado fica em `~/.local/share/meu-bot-byupathway`, sem nome, e-mail nem ID do estudante.

As fases depois do PathwayConnect vêm do plano oficial do curso, em `byupathway/planos/` (por enquanto, Desenvolvimento de Software, catálogo 2026). A pessoa escolhe o curso na página.

Matrícula feita aparece antes de o bloco começar, com o que falta fazer. Se ela é de uma matéria já concluída, a página avisa a tempo de cancelar sem custo. O módulo não faz nem cancela matrícula: ele abre a página do portal.

Matéria refeita conta uma vez só: o portal soma as duas tentativas e mostra um progresso maior que o real. Quando isso acontece, a página avisa.

Testes: `npm test`.
