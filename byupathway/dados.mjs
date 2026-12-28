// O que o módulo guarda, fora da pasta dele. Nunca senha nem cookie: só se a conta entrou e quando isso foi conferido.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const PASTA = process.env.BYUPATHWAY_DIR || path.join(os.homedir(), '.local/share/meu-bot-byupathway');
const ARQ = path.join(PASTA, 'estado.json');

export function ler() {
  try { return JSON.parse(fs.readFileSync(ARQ, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return { acesso: null }; throw new Error('Não deu para ler os dados do módulo.'); }
}

export function anotarAcesso(situacao) {
  if (!['entrou', 'saiu'].includes(situacao)) throw new Error('use: acesso entrou | acesso saiu');
  const estado = { ...ler(), acesso: { situacao, em: new Date().toISOString() } };
  fs.mkdirSync(PASTA, { recursive: true, mode: 0o700 });
  fs.writeFileSync(`${ARQ}.novo`, JSON.stringify(estado, null, 2), { mode: 0o600 });
  fs.renameSync(`${ARQ}.novo`, ARQ);
  return estado;
}
