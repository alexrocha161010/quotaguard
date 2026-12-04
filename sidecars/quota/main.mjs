// QuotaGuard — sidecar de cota (carregador estável; a lógica fica em tick.mjs).
// O Antigravity inicia este processo e passa ANTIGRAVITY_LS_ADDRESS + ANTIGRAVITY_CSRF_TOKEN.
// A chamada vai só para o próprio Antigravity local; nada sai da máquina.
import { appendFileSync, mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LS = process.env.ANTIGRAVITY_LS_ADDRESS;
const CSRF = process.env.ANTIGRAVITY_CSRF_TOKEN;
const APP = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
const DATA = process.env.PLUGIN_DATA || join(APP, 'plugin_data', 'quotaguard');
mkdirSync(DATA, { recursive: true });
const log = (m) => appendFileSync(join(DATA, 'sidecar.log'), `${new Date().toISOString()} ${m}\n`);

async function rpc(method, body = {}) {
  const r = await fetch(`http://${LS}/exa.language_server_pb.LanguageServerService/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': CSRF },
    body: JSON.stringify(body),
  });
  return { status: r.status, text: await r.text() };
}

async function run() {
  try {
    const f = join(HERE, 'tick.mjs');
    const { tick } = await import(pathToFileURL(f).href + `?v=${statSync(f).mtimeMs}`);
    await tick({ rpc, DATA, log });
  } catch (e) { log(`erro: ${e?.message || e}`); }
}

log(`iniciado (acesso ao Antigravity: ${LS && CSRF ? 'ok' : 'ausente'})`);
if (LS && CSRF) { run(); setInterval(run, 2 * 60_000); }
else setInterval(() => {}, 1 << 30);
