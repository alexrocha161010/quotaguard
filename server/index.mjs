#!/usr/bin/env node
// QuotaGuard — servidor MCP (stdio, sem dependências).
// Ferramentas:
//   resumo      → visível ao agente e abre o painel (inline / painel lateral / página)
//   dados       → só o painel chama (troca de período)
//   conversas   → só o painel chama (lista paginada)
//   configurar  → só o painel chama (histórico anterior, idioma)
//   atualizar   → só o painel chama (checar/aplicar versão nova)
process.removeAllListeners('warning'); // silencia o aviso experimental do node:sqlite
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const argData = process.argv.find((a) => a.startsWith('--data='))?.slice(7);
const DATA = argData && !argData.includes('${') ? argData : join(homedir(), '.quotaguard');
const VERSION = () => { try { return JSON.parse(readFileSync(join(HERE, '..', 'plugin.json'), 'utf-8')).version || '0'; } catch { return '0'; } };

// Hot reload: se algum desses arquivos mudar, recarrega na próxima requisição.
const WATCHED = ['tools.mjs', 'engine.mjs', 'update.mjs', 'cloud.mjs', '../shared/i18n.mjs', '../shared/lang.mjs'].map((f) => join(HERE, f));
const stamp = () => WATCHED.map((f) => { try { return statSync(f).mtimeMs; } catch { return 0; } }).join(':');
let current = null, currentStamp = '';
async function getHandler() {
  const st = stamp();
  if (!current || st !== currentStamp) {
    const v = encodeURIComponent(st);
    try {
      const { createHandler } = await import(pathToFileURL(join(HERE, 'tools.mjs')).href + `?v=${v}`);
      current = await createHandler({ DATA, engineUrl: pathToFileURL(join(HERE, 'engine.mjs')).href + `?v=${v}`, version: VERSION() });
    } catch (err) {
      // versão nova com erro: segue com a anterior (se houver) e avisa no log
      process.stderr.write(`[quotaguard] falha ao recarregar: ${err?.message || err}\n`);
      if (!current) throw err;
    }
    currentStamp = st;
  }
  return current;
}
// Sinal de vida: o sidecar religa este servidor se ele parar de responder (ver sidecars/quota/tick.mjs).
const beat = () => { try { mkdirSync(DATA, { recursive: true }); writeFileSync(join(DATA, 'mcp_heartbeat'), String(Date.now())); } catch {} };
beat();
setInterval(() => { beat(); getHandler().then((h) => { h.engine.scan(); return h.cloudTick?.(); }).catch(() => {}); }, 60_000).unref();
getHandler().then((h) => { h.engine.scan(); return h.cloudTick?.(); }).catch(() => {});

const send = (o) => process.stdout.write(JSON.stringify(o) + '\n');
let buf = '';
let queue = Promise.resolve(); // uma requisição por vez, na ordem
process.stdin.setEncoding('utf-8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }); continue; }
    if (msg.id === undefined || msg.id === null) continue; // notificação
    queue = queue.then(() => getHandler()).then((h) => h.handle(msg)).then(
      (result) => send({ jsonrpc: '2.0', id: msg.id, result }),
      (err) => send({ jsonrpc: '2.0', id: msg.id, error: { code: err.code || -32603, message: String(err.message || err) } }),
    );
  }
});
process.stdin.on('end', () => process.exit(0));
