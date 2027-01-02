#!/usr/bin/env node
// Linha de comando que o agente usa: estado | guardar (a leitura do Navegador vem pela entrada) | plano <id> | reuniao (o cartão copiado do portal vem pela entrada). Veja AGENTE.md.
import fs from 'node:fs'; import { escolherPlano, guardar, guardarReuniao, planos, proximasAcoes, resumo } from './dados.mjs';

try {
  const comando = process.argv[2];
  if (comando === 'estado') console.log(JSON.stringify({ ...resumo(), acoes: proximasAcoes() }, (k, v) => (['com', 'conta', 'valor', 'moeda', 'avisos', 'titulo'].includes(k) ? undefined : v), 2)); // com quem é a reunião e os valores e os títulos dos avisos ficam na página
  else if (comando === 'guardar') console.log(`guardado: ${guardar(fs.readFileSync(0, 'utf8'))}`);
  else if (comando === 'plano') { escolherPlano(process.argv[3]); console.log('plano guardado'); }
  else if (comando === 'reuniao') { guardarReuniao(fs.readFileSync(0, 'utf8')); console.log('reunião guardada'); }
  else throw new Error(`use: estado | guardar < leitura.json | plano <${[...planos(), 'nenhum'].join(' | ')}> | reuniao < cartao.txt`);
} catch (e) { console.error(e.message); process.exit(1); }
