#!/usr/bin/env node
// QuotaGuard — installer (macOS, Windows, Linux).
//   npx github:alexrocha161010/quotaguard            → install or update
//   npx github:alexrocha161010/quotaguard --remove   → uninstall (your data stays)
//   node install.mjs --link                          → dev: link this git clone instead of copying
//
// Copies the plugin into a real folder, ~/.gemini/config/plugins/quotaguard (the layout
// Antigravity documents: it discovers the folder by itself, no restart). Updates overwrite
// files in place, so the folder never disappears and the plugin keeps its on/off state.
// When run from an Antigravity terminal (an AI agent installing it), it also checks with
// Antigravity (read-only) that the plugin is loaded and enabled. It never forces a reload:
// Antigravity picks the folder up by itself, and forcing it dropped the sidebar icon.
import { randomUUID } from 'node:crypto';
import {
  existsSync, lstatSync, statSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONFIG = process.env.ANTIGRAVITY_CONFIG_DIR || join(homedir(), '.gemini', 'config');
const PLUGINS = join(CONFIG, 'plugins');
const TARGET = join(PLUGINS, 'quotaguard');
const QG_HOME = join(homedir(), '.quotaguard'); // install date marker (survives Antigravity wiping plugin data)
const OLD_APP = join(QG_HOME, 'app');          // 0.1.x–0.2.x kept a copy here
const FILES = ['plugin.json', 'package.json', 'README.md', 'README.pt-BR.md', 'AGENTS.md', 'install.mjs', 'assets', 'dist', 'server', 'shared', 'sidecars'];
const args = process.argv.slice(2);

// ---- language (same rules as the plugin) ----
let L = 'en';
try { L = (await import(new URL('./shared/lang.mjs', import.meta.url))).resolveLang(null); } catch {}
const M = {
  en: {
    node: (v) => `needs Node 22.13 or newer (you have ${v}). Get it at https://nodejs.org`,
    notInstalled: 'was not installed.',
    removed: 'removed. Your data stays in ~/.gemini/antigravity/plugin_data/quotaguard.',
    notOurs: (p) => `${p} exists and was not created by this installer; remove it manually.`,
    installed: (v, p) => `version ${v} installed in ${p}`,
    updated: (v) => `updated to version ${v}.`,
    linked: (v, p) => `version ${v} linked from ${p} (dev mode).`,
    checking: 'checking Antigravity…',
    ok: 'Antigravity loaded QuotaGuard and it is ENABLED. Open the QuotaGuard panel in the sidebar.',
    disabled: 'Antigravity loaded QuotaGuard but it is turned OFF: open Plugins → QuotaGuard and turn it on.',
    notSeen: 'Antigravity has not listed QuotaGuard yet. Open Plugins; if it is not there in a few seconds, quit Antigravity completely and open it again.',
    manual: 'Done. In Antigravity: open Plugins and check QuotaGuard is listed and on, then open the QuotaGuard panel in the sidebar.',
    remove: 'To uninstall: run the install command again with --remove (or the Remove button in Antigravity).',
  },
  pt: {
    node: (v) => `precisa do Node 22.13 ou mais novo (você tem ${v}). Baixe em https://nodejs.org`,
    notInstalled: 'não estava instalado.',
    removed: 'removido. Seus dados continuam em ~/.gemini/antigravity/plugin_data/quotaguard.',
    notOurs: (p) => `${p} existe e não foi criado por este instalador; remova manualmente.`,
    installed: (v, p) => `versão ${v} instalada em ${p}`,
    updated: (v) => `atualizado para a versão ${v}.`,
    linked: (v, p) => `versão ${v} ligada a partir de ${p} (modo dev).`,
    checking: 'conferindo no Antigravity…',
    ok: 'O Antigravity carregou o QuotaGuard e ele está ATIVO. Abra o painel QuotaGuard na barra lateral.',
    disabled: 'O Antigravity carregou o QuotaGuard, mas ele está DESLIGADO: abra Plugins → QuotaGuard e ligue.',
    notSeen: 'O Antigravity ainda não listou o QuotaGuard. Abra Plugins; se não aparecer em alguns segundos, feche o Antigravity por completo e abra de novo.',
    manual: 'Pronto. No Antigravity: abra Plugins, confira se o QuotaGuard está na lista e ligado, e abra o painel QuotaGuard na barra lateral.',
    remove: 'Para remover: rode o comando de instalação de novo com --remove (ou o botão Remove do Antigravity).',
  },
}[L] || {};
const say = (m) => console.log(`QuotaGuard · ${m}`);
const fail = (m) => { console.error(`QuotaGuard · ERROR: ${m}`); process.exit(1); };

const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) fail(M.node(process.versions.node));

const VERSION = (() => { try { return JSON.parse(readFileSync(join(ROOT, 'plugin.json'), 'utf-8')).version; } catch { return '?'; } })();
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const isOurs = (p) => { try { return JSON.parse(readFileSync(join(p, 'plugin.json'), 'utf-8')).name === 'quotaguard'; } catch { return false; } };

// Stable path of node (e.g. /opt/homebrew/bin/node instead of Cellar/<version>/…).
const NODE = (() => {
  const exe = process.execPath;
  for (const d of (process.env.PATH || '').split(delimiter)) {
    const c = join(d, process.platform === 'win32' ? 'node.exe' : 'node');
    try { if (realpathSync(c) === realpathSync(exe)) return c; } catch {}
  }
  return exe;
})();

const writeIfChanged = (f, txt) => { try { if (readFileSync(f, 'utf-8') === txt) return; } catch {} writeFileSync(`${f}.qg-tmp`, txt); renameSync(`${f}.qg-tmp`, f); };
function writeConfigs(dir) {
  writeIfChanged(join(dir, 'mcp_config.json'), JSON.stringify({
    mcpServers: { guard: { command: NODE, args: ['${PLUGIN_ROOT}/server/index.mjs', '--data=${PLUGIN_DATA}'], env: { NODE_NO_WARNINGS: '1' } } },
  }, null, 2) + '\n');
  writeIfChanged(join(dir, 'hooks.json'), JSON.stringify({
    'quotaguard-alertas': { PreInvocation: [{ type: 'command', command: `"${NODE}" ./server/hook.mjs`, timeout: 5 }] },
  }, null, 2) + '\n');
}

// Copies only files that changed: untouched files keep their timestamps, so Antigravity
// and the running plugin don't reload things for nothing.
function copyFiles(dest) {
  const walk = (rel) => {
    const from = join(ROOT, rel);
    if (/node_modules|(^|[\\/])\.git([\\/]|$)/.test(rel) || !existsSync(from)) return;
    if (statSync(from).isDirectory()) { mkdirSync(join(dest, rel), { recursive: true }); for (const f of readdirSync(from)) walk(join(rel, f)); return; }
    const to = join(dest, rel);
    const data = readFileSync(from);
    try { if (readFileSync(to).equals(data)) return; } catch {}
    // write whole files at once (tmp + rename): Antigravity never sees a half-written file
    // plugin.json: rewritten in place (same file, one write). Replacing it with another file
    // (rename/copy) makes Antigravity drop the plugin from its list until it restarts.
    if (rel === 'plugin.json') { writeFileSync(to, data); return; }
    const tmp = `${to}.qg-tmp`;
    writeFileSync(tmp, data);
    renameSync(tmp, to);
  };
  // plugin.json last: it is what makes Antigravity reload the plugin
  for (const item of FILES.filter((f) => f !== 'plugin.json')) walk(item);
  walk('plugin.json');
}

// ---- Antigravity (only when run from one of its terminals; nothing is scraped) ----
const LS = process.env.ANTIGRAVITY_LS_ADDRESS;
const CSRF = process.env.ANTIGRAVITY_CSRF_TOKEN;
async function ls(method, body = {}) {
  const r = await fetch(`http://${LS}/exa.language_server_pb.LanguageServerService/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': CSRF },
    body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`${method} HTTP ${r.status}`);
  return r.json();
}
async function pluginState() {
  const j = await ls('GetAllPlugins', {});
  const p = (j.plugins || []).find((x) => /(^|[\\/"])quotaguard([\\/"]|$)/.test(JSON.stringify(x).slice(0, 4000)) || x.name === 'quotaguard');
  return p ? (p.disabled ? 'disabled' : 'ok') : 'missing';
}
async function confirmInAntigravity() {
  if (!LS || !CSRF) { say(M.manual); return; }
  say(M.checking);
  let st = 'missing';
  for (let i = 0; i < 10; i++) {
    try { st = await pluginState(); } catch { st = 'unknown'; break; }
    if (st !== 'missing') break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  say(st === 'ok' ? M.ok : st === 'disabled' ? M.disabled : st === 'missing' ? M.notSeen : M.manual);
}

// ---- remove ----
if (args.includes('--remove')) {
  if (!existsSync(TARGET) && !isLink(TARGET)) { say(M.notInstalled); process.exit(0); }
  if (isLink(TARGET)) rmSync(TARGET, { force: true });
  else if (isOurs(TARGET)) rmSync(TARGET, { recursive: true, force: true });
  else fail(M.notOurs(TARGET));
  rmSync(QG_HOME, { recursive: true, force: true });
  say(M.removed);
  process.exit(0);
}

mkdirSync(PLUGINS, { recursive: true });

// ---- dev: link a git clone ----
if (args.includes('--link')) {
  writeConfigs(ROOT);
  const same = (() => { try { return realpathSync(TARGET) === realpathSync(ROOT); } catch { return false; } })();
  if (!same) {
    if (isLink(TARGET)) rmSync(TARGET, { force: true });
    else if (existsSync(TARGET)) { if (!isOurs(TARGET)) fail(M.notOurs(TARGET)); rmSync(TARGET, { recursive: true, force: true }); }
    symlinkSync(resolve(ROOT), TARGET, process.platform === 'win32' ? 'junction' : 'dir');
  }
  say(M.linked(VERSION, ROOT));
  await confirmInAntigravity();
  process.exit(0);
}

// ---- install / update: real folder ----
if (existsSync(TARGET) && !isLink(TARGET)) {
  if (!isOurs(TARGET)) fail(M.notOurs(TARGET));
  // update in place: the folder never disappears, so Antigravity keeps it loaded
  writeConfigs(TARGET);
  copyFiles(TARGET);
  say(M.updated(VERSION));
} else {
  // new install (or migrating from an old link): build next to it, then swap in one step
  const tmp = join(CONFIG, `.quotaguard-install-${process.pid}`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  copyFiles(tmp);
  writeConfigs(tmp);
  if (isLink(TARGET)) rmSync(TARGET, { force: true });
  renameSync(tmp, TARGET);
  say(M.installed(VERSION, TARGET));
}
// leftovers from 0.1.x–0.2.x
rmSync(OLD_APP, { recursive: true, force: true });
for (const d of readdirSync(CONFIG)) if (d.startsWith('.quotaguard-install-')) rmSync(join(CONFIG, d), { recursive: true, force: true });

// ---- optional group/collector key (--key qvg_... or QUOTAGUARD_KEY) ----
async function saveKeyIfPassed() {
  const idx = args.indexOf('--key');
  const eq = args.find((a) => a.startsWith('--key='));
  const raw = (idx >= 0 ? args[idx + 1] : eq ? eq.slice(6) : process.env.QUOTAGUARD_KEY || '').trim();
  if (!raw) return;
  if (!/^(?:qg|qvg)_[0-9a-f]{48}$/.test(raw)) {
    say(L === 'pt' ? `Chave ignorada (formato inválido: ${raw.slice(0, 12)}…)` : `Key ignored (invalid format: ${raw.slice(0, 12)}…)`);
    return;
  }
  // A chave fica ligada à conta do Antigravity ativa agora (cloud.json → links[e-mail]);
  // chaves de outras contas desta máquina são mantidas.
  const cloudFile = join(QG_HOME, 'cloud.json');
  const dataDir = join(process.env.ANTIGRAVITY_DATA_DIR || join(homedir(), '.gemini', 'antigravity'), 'plugin_data', 'quotaguard');
  let email = null, name = null;
  try {
    mkdirSync(dataDir, { recursive: true });
    if (LS && CSRF) {
      const u = await ls('GetUserStatus', {});
      email = u?.userStatus?.email ? String(u.userStatus.email).trim().toLowerCase() : null;
      name = u?.userStatus?.name ? String(u.userStatus.name).trim() : null;
      if (email) writeFileSync(join(dataDir, 'account.json'), JSON.stringify({ t: new Date().toISOString(), email, name }, null, 1), { mode: 0o600 });
    }
  } catch {}
  if (!email) { try { email = JSON.parse(readFileSync(join(dataDir, 'account.json'), 'utf-8')).email || null; } catch {} }
  let prev = {};
  try { prev = JSON.parse(readFileSync(cloudFile, 'utf-8')); } catch {}
  const links = { ...(prev.links || {}) };
  if (prev.token) links[prev.email || ''] = { token: prev.token, connected_at: prev.connected_at || null, full_sent: !!prev.full_sent, revoked: !!prev.revoked, last_error: null, last_ok: prev.last_ok || null, quota_sent: prev.quota_sent || null };
  if (email) delete links[''];
  links[email || ''] = { token: raw, connected_at: new Date().toISOString(), full_sent: false, revoked: false, last_error: null, last_ok: null, quota_sent: null };
  mkdirSync(QG_HOME, { recursive: true });
  writeFileSync(cloudFile, JSON.stringify({ machine_id: prev.machine_id || randomUUID(), links, ...(prev.token && prev.email ? { legacy_email: prev.email } : {}) }, null, 1), { mode: 0o600 });

  // Tenta enviar o histórico local (até 35 dias, incluindo os últimos 7 dias) já na instalação.
  try {
    const { Engine } = await import(pathToFileURL(join(ROOT, 'server', 'engine.mjs')).href);
    const { sync } = await import(pathToFileURL(join(ROOT, 'server', 'cloud.mjs')).href);
    const engine = new Engine(dataDir);
    engine.scan();
    const res = await sync(engine, dataDir, { force: true });
    if (res?.ok) {
      say(L === 'pt'
        ? `Conectado ao grupo QuotaVisor (${raw.slice(0, 11)}…) e histórico enviado (${res.rows} registros).`
        : `Connected to QuotaVisor group (${raw.slice(0, 11)}…) and synced initial history (${res.rows} rows).`);
      return;
    }
  } catch {}

  say(L === 'pt'
    ? `Conectado ao grupo QuotaVisor (${raw.slice(0, 11)}…). Os dados começam a subir em ~2 min.`
    : `Connected to QuotaVisor group (${raw.slice(0, 11)}…). Usage will start syncing in ~2 min.`);
}

await saveKeyIfPassed();
await confirmInAntigravity();
say(M.remove);
