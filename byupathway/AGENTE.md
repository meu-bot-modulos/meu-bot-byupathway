# Atualizar o progresso do estudante (para o agente)

O caminho normal é o botão da página (**Ler o meu progresso** ou **Atualizar**), que faz tudo sozinho: indique-o primeiro. Os
passos abaixo são a alternativa à mão, para um agente que roda comandos nesta máquina.

Tudo é só leitura: não envie tarefa, não faça matrícula, não pague e não mude nada na conta.

1. No Navegador do meu-bot, abra
   `https://portal.byupathway.edu/CMCPortal/secure/student/loginstu.aspx`. Se pedir login, **pare e peça à pessoa para
   entrar**; não peça a senha no chat.
2. Abra `https://portal.byupathway.edu/CMCPortal/secure/Student/Acad/DegreeAudit.aspx?sm=3`, rode nessa aba o conteúdo de
   `coletar/portal.js` e guarde o resultado:
   `node cli.mjs guardar < portal.json`
3. Abra `https://byupw.instructure.com/`, rode `coletar/canvas.js` nessa aba e guarde do mesmo jeito:
   `node cli.mjs guardar < canvas.json`
4. A página ainda não mostra o curso depois do PathwayConnect (`comPlano: false`)? Pergunte qual é. Se houver o plano em
   `planos/`, guarde: `node cli.mjs plano desenvolvimento-de-software`. Sem plano, a página mostra as fases sem as matérias.
5. `node cli.mjs estado` mostra o que a página vai mostrar. Diga à pessoa, em uma ou duas frases, quanto falta e qual é o
   próximo passo, e apague os dois arquivos.

`quando` e `previsao` em `progresso` são estimativas do módulo, não datas do portal: diga isso ao citá-las.

`estado` traz em `acoes` o que a pessoa deve fazer agora, em ordem: comece por ela. Espera de resposta vem sem o nome de quem.

O pagamento é da pessoa: `estado` pode trazer a ação `pagar`, sem o valor. Indique o botão **Abrir o pagamento** e não pague nem
preencha cartão por ela.

As ações `abriu`, `aviso` e `entrar` dizem que o Canvas da matéria abriu, que há aviso novo e que um site pediu a senha de novo. Os títulos
dos avisos não vêm em `estado`: indique os botões **Avisos** e **Programa**. **Atualizar sozinho** é escolha da pessoa, na página: não ligue por ela.

**Nunca escreva a resposta de uma atividade pela pessoa.** O programa da matéria proíbe usar IA generativa para isso. Você pode explicar a
matéria, organizar os prazos, fazer perguntas e dar ideias; o texto entregue é dela. Na dúvida, indique a política de IA no **Programa**.

A reunião acadêmica a pessoa cola na página, em **Sua reunião**. Se ela pedir a você, passe o cartão copiado (com o link do Zoom)
pela entrada de `node cli.mjs reuniao`, nunca como argumento. `estado` mostra quando é a próxima, sem o link e sem com quem.

O e-mail da faculdade aparece só na página, se a pessoa ligar a opção. `estado` não traz os e-mails, de propósito: não rode
`coletar/email.js` nem tente ler a caixa dela; indique o botão **Abrir o e-mail**.

Os caminhos são relativos a esta pasta. Se uma coleta responder `{"erro": …}`, conte à pessoa o que houve: o que já estava
guardado continua valendo.
