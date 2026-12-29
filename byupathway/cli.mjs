#!/usr/bin/env node
// Linha de comando que o agente usa: estado | guardar (a leitura do Navegador vem pela entrada) | plano <id>. Veja AGENTE.md.
import fs from 'node:fs'; import { escolherPlano, guardar, planos, proximasAcoes, resumo } from './dados.mjs';

try {
  const comando = process.argv[2];
  if (comando === 'estado') console.log(JSON.stringify({ ...resumo(), acoes: proximasAcoes() }, null, 2));
  else if (comando === 'guardar') console.log(`guardado: ${guardar(fs.readFileSync(0, 'utf8'))}`);
  else if (comando === 'plano') { escolherPlano(process.argv[3]); console.log('plano guardado'); }
  else throw new Error(`use: estado | guardar < leitura.json | plano <${[...planos(), 'nenhum'].join(' | ')}>`);
} catch (e) { console.error(e.message); process.exit(1); }
