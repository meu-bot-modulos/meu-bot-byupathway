// Fala com o Navegador do meu-bot pelo programa que o próprio app instala na máquina (navegador-mcp.mjs). Só funciona com
// o 🤖 "agente pode usar" ligado pela pessoa. O módulo usa só quatro ações (abas, abrir, js, fechar), sempre na aba que ele abriu.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import readline from 'node:readline';

const BASE = path.join(os.homedir(), '.local/share/meu-bot');
const PROGRAMA = process.env.BYUPATHWAY_NAVEGADOR || path.join(BASE, 'navegador-mcp.mjs');
export const FECHADO = 'O Navegador do meu-bot está fechado para o módulo. Abra o Navegador, ligue o 🤖 (agente pode usar) e tente de novo.';

export function conectar() {
  if (!fs.existsSync(PROGRAMA)) throw new Error(FECHADO);
  const p = spawn(process.execPath, [PROGRAMA, '--port-file', path.join(BASE, 'navegador-porta'), '--dono', 'modulo-byupathway', '--rotulo', 'BYU-Pathway'], { stdio: ['pipe', 'pipe', 'ignore'] });
  const espera = new Map(); let id = 0;
  const caiu = () => { for (const { nao } of espera.values()) nao(new Error('A ligação com o Navegador caiu. Tente de novo.')); espera.clear(); };
  p.on('error', caiu); p.on('exit', caiu); p.stdin.on('error', () => {});
  readline.createInterface({ input: p.stdout }).on('line', linha => {
    let m; try { m = JSON.parse(linha); } catch { return; }
    const e = espera.get(m.id); if (!e) return; espera.delete(m.id);
    const texto = m.result?.content?.[0]?.text ?? m.error?.message ?? '';
    if (m.error || m.result?.isError) return e.nao(new Error(/est[áa] fechado|não está ligado|não está aberta/.test(texto) ? FECHADO : texto.replace(/^Erro: /, '').slice(0, 300)));
    try { e.sim(JSON.parse(texto)); } catch { e.nao(new Error('O Navegador respondeu algo que o módulo não entendeu.')); }
  });
  const chamar = (name, args = {}) => new Promise((sim, nao) => {
    if (p.exitCode !== null || p.killed) return nao(new Error('A ligação com o Navegador caiu. Tente de novo.'));
    espera.set(++id, { sim, nao });
    p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } })}\n`);
  });
  return { chamar, fim: () => p.kill() };
}
