const $ = id => document.getElementById(id);

async function carregar() {
  try {
    const r = await fetch('/api/estado'), e = await r.json();
    if (!r.ok) throw new Error(e.erro);
    const a = e.acesso;
    $('situacao').textContent = !a ? 'Ainda não conferido' : a.situacao === 'entrou' ? 'Conta conectada' : 'É preciso entrar de novo';
    $('situacao').className = !a ? '' : a.situacao === 'entrou' ? 'ok' : 'erro';
    const quando = a && `Conferido em ${new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
    $('detalhe').textContent = [e.email, quando].filter(Boolean).join(' · ');
  } catch (e) { $('situacao').textContent = `Não deu para ler o estado: ${e.message}`; $('situacao').className = 'erro'; }
}

// O app só preenche a caixa do chat; quem envia é a pessoa.
$('conferir').addEventListener('click', () => window.open(`/__meu-bot/acao?acao=chat&texto=${encodeURIComponent('Abra a BYU-Pathway no Navegador (https://help.byupathway.edu/pt-BR/), confira se a minha conta está conectada e anote no módulo byupathway.')}`));
document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
setInterval(() => { if (!document.hidden) carregar(); }, 5000);
carregar();
