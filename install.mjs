#!/usr/bin/env node
// QuotaGuard — instalador (macOS, Windows, Linux).
// Uso: npx github:alexrocha161010/quotaguard           → instala ou atualiza
//      npx github:alexrocha161010/quotaguard --remove  → remove (seus dados ficam)
//      node install.mjs                                 → instala a partir de um clone (dev)
// Vindo do npx (pasta temporária), copia o plugin para ~/.quotaguard/app; vindo de um
// clone git, usa a própria pasta. Gera mcp_config.json e hooks.json com o caminho do
// Node e cria o atalho em ~/.gemini/config/plugins/quotaguard.
import { cpSync, existsSync, lstatSync, readFileSync, mkdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

const VERSION = (() => { try { return JSON.parse(readFileSync(join(ROOT, 'plugin.json'), 'utf-8')).version; } catch { return '?'; } })();
const DEV = existsSync(join(ROOT, '.git'));
const APP = DEV ? ROOT : join(process.env.QUOTAGUARD_HOME || join(homedir(), '.quotaguard'), 'app');
const pointsHere = () => {
  try { return realpathSync(TARGET) === realpathSync(APP); } catch { return false; }
};

if (process.argv.includes('--remove')) {
  if (!existsSync(TARGET) && !isLink(TARGET)) { say('não estava instalado.'); process.exit(0); }
  if (!isLink(TARGET)) fail(`${TARGET} não é um atalho criado pelo instalador; remova manualmente.`);
  rmSync(TARGET, { recursive: false, force: true });
  if (!DEV && existsSync(APP)) rmSync(APP, { recursive: true, force: true });
  say('removido. Seus dados continuam em ~/.gemini/antigravity/plugin_data/quotaguard.');
  process.exit(0);
}

function isLink(p) { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } }

// 0) Cópia estável (o npx apaga a pasta temporária dele). Sobrescreve no lugar:
//    o plugin em execução recarrega o código novo sozinho.
if (!DEV) {
  mkdirSync(APP, { recursive: true });
  for (const item of ['plugin.json', 'package.json', 'README.md', 'README.pt-BR.md', 'AGENTS.md', 'install.mjs', 'assets', 'dist', 'server', 'shared', 'sidecars']) {
    const from = join(ROOT, item);
    if (existsSync(from)) cpSync(from, join(APP, item), { recursive: true, force: true, filter: (f) => !/node_modules|\.git([\\/]|$)/.test(f.slice(ROOT.length)) });
  }
}

// 1) Configs com o caminho absoluto do Node (o Antigravity abre apps sem o PATH do terminal).
writeFileSync(join(APP, 'mcp_config.json'), JSON.stringify({
  mcpServers: {
    guard: {
      command: NODE,
      args: ['${PLUGIN_ROOT}/server/index.mjs', '--data=${PLUGIN_DATA}'],
      env: { NODE_NO_WARNINGS: '1' },
    },
  },
}, null, 2) + '\n');
writeFileSync(join(APP, 'hooks.json'), JSON.stringify({
  'quotaguard-alertas': {
    PreInvocation: [{ type: 'command', command: `"${NODE}" ./server/hook.mjs`, timeout: 5 }],
  },
}, null, 2) + '\n');

// 2) Atalho na pasta de plugins (junction no Windows: não exige admin).
mkdirSync(PLUGINS, { recursive: true });
if (pointsHere()) {
  say(`já instalado; atualizado para a versão ${VERSION}.`);
} else {
  if (existsSync(TARGET) || isLink(TARGET)) {
    if (!isLink(TARGET)) fail(`já existe uma pasta em ${TARGET}. Apague-a e rode de novo.`);
    // Já ligado a um clone git (máquina de desenvolvimento): não troca pela cópia do npx.
    if (!DEV && !process.argv.includes('--force')) {
      let cur = ''; try { cur = realpathSync(TARGET); } catch {}
      if (cur && existsSync(join(cur, '.git'))) {
        say(`já instalado a partir do clone git ${cur} (modo desenvolvimento). Nada mudou. Para atualizar: cd ${cur} && git pull`);
        process.exit(0);
      }
    }
    say(`trocando instalação anterior (${readlinkSync(TARGET)})`);
    rmSync(TARGET, { force: true });
  }
  symlinkSync(resolve(APP), TARGET, process.platform === 'win32' ? 'junction' : 'dir');
  say(`versão ${VERSION} instalada em ${APP}`);
}
say('Pronto. No Antigravity: Plugins → QuotaGuard (ative se estiver desligado) e abra o painel QuotaGuard.');
say(`Para remover, não use "Remove" no Antigravity; rode: ${DEV ? 'node install.mjs --remove' : 'npx github:alexrocha161010/quotaguard --remove'}`);
