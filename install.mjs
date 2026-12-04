#!/usr/bin/env node
// QuotaGuard — instalador (macOS, Windows, Linux).
// Uso: node install.mjs            → instala/atualiza o plugin no Antigravity
//      node install.mjs --remove   → remove o atalho do plugin (seus dados ficam)
// Gera mcp_config.json e hooks.json apontando para o Node que rodou este script
// e cria um atalho desta pasta em ~/.gemini/config/plugins/quotaguard.
import { existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Prefere o caminho estável do PATH (ex.: /opt/homebrew/bin/node) ao da versão (Cellar/…),
// que some quando o Node é atualizado.
const NODE = (() => {
  const exe = process.execPath;
  for (const d of (process.env.PATH || '').split(delimiter)) {
    const c = join(d, process.platform === 'win32' ? 'node.exe' : 'node');
    try { if (realpathSync(c) === realpathSync(exe)) return c; } catch {}
  }
  return exe;
})();
const PLUGINS = join(process.env.ANTIGRAVITY_CONFIG_DIR || join(homedir(), '.gemini', 'config'), 'plugins');
const TARGET = join(PLUGINS, 'quotaguard');
const say = (m) => console.log(`QuotaGuard · ${m}`);
const fail = (m) => { console.error(`QuotaGuard · ERRO: ${m}`); process.exit(1); };

const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) fail(`precisa do Node 22.13 ou mais novo (você tem ${process.versions.node}). Baixe em https://nodejs.org`);

const pointsHere = () => {
  try { return realpathSync(TARGET) === realpathSync(ROOT); } catch { return false; }
};

if (process.argv.includes('--remove')) {
  if (!existsSync(TARGET) && !isLink(TARGET)) { say('não estava instalado.'); process.exit(0); }
  if (!isLink(TARGET)) fail(`${TARGET} não é um atalho criado pelo instalador; remova manualmente.`);
  rmSync(TARGET, { recursive: false, force: true });
  say('removido. Seus dados continuam em ~/.gemini/antigravity/plugin_data/quotaguard.');
  process.exit(0);
}

function isLink(p) { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } }

// 1) Configs com o caminho absoluto do Node (o Antigravity abre apps sem o PATH do terminal).
writeFileSync(join(ROOT, 'mcp_config.json'), JSON.stringify({
  mcpServers: {
    guard: {
      command: NODE,
      args: ['${PLUGIN_ROOT}/server/index.mjs', '--data=${PLUGIN_DATA}'],
      env: { NODE_NO_WARNINGS: '1' },
    },
  },
}, null, 2) + '\n');
writeFileSync(join(ROOT, 'hooks.json'), JSON.stringify({
  'quotaguard-alertas': {
    PreInvocation: [{ type: 'command', command: `"${NODE}" ./server/hook.mjs`, timeout: 5 }],
  },
}, null, 2) + '\n');

// 2) Atalho na pasta de plugins (junction no Windows: não exige admin).
mkdirSync(PLUGINS, { recursive: true });
if (pointsHere()) {
  say('já instalado; configs atualizadas.');
} else {
  if (existsSync(TARGET) || isLink(TARGET)) {
    if (!isLink(TARGET)) fail(`já existe uma pasta em ${TARGET}. Apague-a e rode de novo.`);
    say(`trocando instalação anterior (${readlinkSync(TARGET)})`);
    rmSync(TARGET, { force: true });
  }
  symlinkSync(resolve(ROOT), TARGET, process.platform === 'win32' ? 'junction' : 'dir');
  say(`instalado em ${TARGET}`);
}
say('Pronto. No Antigravity: Plugins → QuotaGuard (ative se estiver desligado). Não use "Remove" lá; use: node install.mjs --remove');
