# meu-bot-byupathway

Módulo do meu-bot que vai ajudar estudantes da BYU-Pathway a ficar em dia e engajados na faculdade, usando o Navegador do app. Não é um produto oficial da BYU-Pathway nem da Igreja.

**0.0.0:** só o começo. A página mostra se a conta já entrou no Navegador. Ela não lê a BYU-Pathway sozinha: quem confere é o agente, no Navegador, e anota o resultado aqui.

## Como incluir

No app, abra **Módulos › Meus módulos**, cole `diegofornalha/meu-bot-byupathway`, importe e ligue. O repositório é privado: o git do computador precisa ter acesso a ele.

## Acesso

1. No Navegador do meu-bot, abra https://help.byupathway.edu/pt-BR/ e clique em **Entrar**.
2. A pessoa entra com a conta dela. A senha nunca vai para o módulo nem para o chat.
3. O agente confere e anota, na máquina do módulo: `node byupathway/cli.mjs acesso entrou` (ou `saiu`). `estado` mostra o que está anotado.

Os dados ficam em `~/.local/share/meu-bot-byupathway`. Testes: `npm test`.
