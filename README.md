# meu-bot-byupathway

[![MBP 1](https://img.shields.io/badge/MBP-1-2f6feb)](https://github.com/meu-bot-modulos/meu-bot-protocol)

Módulo do meu-bot que vai ajudar estudantes da BYU-Pathway a ficar em dia e engajados na faculdade, usando o Navegador do app. Não é um produto oficial da BYU-Pathway nem da Igreja.

A página mostra o caminho do início ao fim: créditos concluídos, cada etapa do programa, o próximo passo, a matéria em andamento e os prazos.

## Como incluir

No app, abra **Módulos › Meus módulos**, cole `meu-bot-modulos/meu-bot-byupathway`, importe e ligue.

## Como funciona

1. Com o Navegador do meu-bot aberto e o 🤖 (agente pode usar) ligado, a pessoa clica em **Ler o meu progresso**.
2. O módulo abre uma aba, lê a Auditoria de Progresso Acadêmico (portal) e as matérias (Canvas) com os scripts de `byupathway/coletar/`, só leitura, e fecha a aba. Se o site pedir login, a pessoa entra ali mesmo e a leitura continua. A senha nunca passa pelo módulo nem pelo chat.
3. O resultado fica em `~/.local/share/meu-bot-byupathway`, sem nome, e-mail nem ID do estudante.

**E-mail da faculdade (opcional).** O cartão abre o Outlook no Navegador, na conta que o próprio estudante usa. Se ele ligar **Ver e-mails novos e respostas ao atualizar**, a leitura também vê quantos e-mails novos há, com assunto, remetente e data de até cinco, e para quem ele escreveu nos últimos 14 dias. Nomes e assuntos ficam só na memória da página: não vão para o disco nem para o chat. No disco fica, por conversa, um código embaralhado, a data e se a resposta chegou; desligar a opção apaga isso. O módulo não abre, não marca como lida, não responde e não apaga mensagens. Se o e-mail falhar, os créditos e os prazos continuam valendo.

As fases depois do PathwayConnect vêm do plano oficial do curso, em `byupathway/planos/` (por enquanto, Desenvolvimento de Software, catálogo 2026). A pessoa escolhe o curso na página.

**Previsão**: com o curso escolhido, cada matéria que falta e cada fase mostram os meses prováveis, e o topo do caminho, quando o curso termina. A pessoa escolhe de 3 a 6 créditos por bloco e se quer adiantar matérias da fase seguinte no espaço que sobra (desligado por padrão; quem diz se pode é o portal). É estimativa: seis blocos por ano, na ordem do plano, sem duas matérias da mesma área juntas; pré-requisitos e limites do portal não são conferidos.

**O que fazer agora** é o primeiro cartão e nunca fica vazio: matrícula repetida, reunião nas próximas 24 horas, atividade atrasada ou perto de vencer, saldo a pagar, resposta que chegou, escolha da reunião acadêmica, próxima matrícula e de quem falta resposta, nessa ordem. Sem nada pendente, mostra a próxima data.

**Atualizar sozinho (opcional, desligado no começo)**: com o Navegador aberto e o 🤖 ligado, o módulo lê o portal e o Canvas a cada 6 horas, e logo depois da hora em que o Canvas costuma abrir, numa aba em segundo plano que não muda a tela da pessoa. Se um site pede a senha, a leitura segue sem ele, a página mostra **Entre na sua conta para atualizar**, e esse site só volta a ser lido depois que a pessoa clicar em Atualizar e entrar. Antes de fechar a aba, o módulo sai do site: senão o app recarregaria as abas da pessoa no mesmo endereço, e um texto pela metade se perderia.

**Avisar neste computador (opcional, desligado no começo)**: na ficha do módulo, no meu-bot. Com a página fechada, o app mostra um ponto na linha do módulo e uma notificação sem som em três casos: a matéria abriu no Canvas, um prazo vence nas próximas 24 horas ou há aviso novo da matéria. Sem notas, valores nem nomes de pessoas. Precisa de um meu-bot que já tenha os avisos de módulo; nos mais antigos, nada muda.

**O Canvas abriu**: o bloco abre no Canvas no sábado antes das aulas, às 00:00 UTC (sexta à noite no Brasil). A tarefa entra em O que fazer agora pela data, sem clique nem leitura, e sai com **Já vi** ou quando os avisos estiverem lidos. Enquanto a matéria está fechada, a página diz isso.

**Avisos, Programa e Tarefas**: a matéria em andamento tem os três botões, com os nomes do Canvas, e os prazos vêm pelas semanas dele. Dos avisos ficam o título, a data e se já foi lido; o texto só se lê no Canvas, e nada é marcado como lido.

**Pagamento**: a leitura também vê, em Informações da Conta, o saldo e as cobranças pendentes, já com o desconto. Antes de o bloco começar, mostra o valor previsto; quando a cobrança é lançada, o lembrete sobe para O que fazer agora, com **Abrir o pagamento** e **Já paguei**, que o esconde até a próxima leitura. **Pedir ou renovar o desconto** abre a página certa do portal. O módulo nunca paga, não lê cartão nem o histórico, e os valores não aparecem no que o chat consulta.

**Sua reunião**: a pessoa copia o cartão da reunião no portal (dia, horário e fuso) e o link do Zoom e cola na página. O módulo mostra a próxima, no fuso de quem lê, com **Entrar na reunião**; a partir de 24 horas antes, ela sobe para O que fazer agora. Vale até o fim do bloco. O link fica só em `~/.local/share/meu-bot-byupathway` e não aparece no que o chat consulta. O lembrete é só na página: não há notificação.

Matrícula feita aparece antes de o bloco começar; em **Seu caminho**, ela abre e mostra quando começa e termina, a turma, quem ensina e até quando dá para mudar. Se ela é de uma matéria já concluída, a página avisa a tempo de cancelar sem custo. O módulo não faz nem cancela matrícula: ele abre a página do portal.

Matéria refeita conta uma vez só: o portal soma as duas tentativas e mostra um progresso maior que o real. Quando isso acontece, a página avisa.

Projeto independente, feito para estudantes: não é um produto oficial da BYU-Pathway Worldwide nem de A Igreja de Jesus Cristo dos Santos dos Últimos Dias.

Testes: `npm test`.
