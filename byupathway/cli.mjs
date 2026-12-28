#!/usr/bin/env node
// Linha de comando que o agente usa: estado | acesso entrou | acesso saiu
import { anotarAcesso, ler } from './dados.mjs';

const [comando, valor] = process.argv.slice(2);
try {
  if (comando === 'estado') console.log(JSON.stringify(ler(), null, 2));
  else if (comando === 'acesso') console.log(JSON.stringify(anotarAcesso(valor), null, 2));
  else throw new Error('use: estado | acesso entrou | acesso saiu');
} catch (e) { console.error(e.message); process.exit(1); }
