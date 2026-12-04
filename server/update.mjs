// QuotaGuard — atualização pelo painel.
// Checa: lê só a lista pública de versões (tags) do GitHub (no máximo a cada 6 h; nada da máquina é enviado).
// Aplica (só quando o usuário clica): baixa o pacote da versão, roda o install.mjs dele e
// o código novo é recarregado sozinho. Clone git (modo dev) → git pull --ff-only.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export const REPO = 'alexrocha161010/quotaguard';
const RAW = `https://raw.githubusercontent.com/${REPO}/main/plugin.json`;
const TAGS = `https://api.github.com/repos/${REPO}/tags?per_page=100`;
const TARBALL = (v) => `https://codeload.github.com/${REPO}/tar.gz/refs/tags/v${v}`;
const EVERY = 6 * 36e5;

const run = (cmd, args, opts = {}) => new Promise((res, rej) =>
  execFile(cmd, args, { timeout: 120_000, windowsHide: true, ...opts }, (e, out, err) => (e ? rej(new Error((err || e.message).toString().trim().slice(0, 300))) : res(out))));

export function semverGt(a, b) {
  const p = (v) => String(v || '0').replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const [x, y] = [p(a), p(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

export function localVersion(root) {
  try { return JSON.parse(readFileSync(join(root, 'plugin.json'), 'utf-8')).version || '0'; } catch { return '0'; }
}

const cacheFile = (dataDir) => join(dataDir, 'update.json');
function readCache(dataDir) { try { return JSON.parse(readFileSync(cacheFile(dataDir), 'utf-8')); } catch { return {}; } }

// Maior tag vX.Y.Z do repositório (API pública, sem cache de CDN). Plano B: plugin.json do main.
async function latestTag() {
  const r = await fetch(TAGS, { signal: AbortSignal.timeout(6000), headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'quotaguard-update-check' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const tags = (await r.json()).map((x) => String(x.name || '')).filter((n) => /^v\d+\.\d+\.\d+$/.test(n));
  if (!tags.length) throw new Error('no tags');
  return tags.reduce((a, b) => (semverGt(b, a) ? b : a)).slice(1);
}
async function latestRaw() {
  const r = await fetch(RAW, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()).version;
}

let inflight = null;
export async function checkNow(dataDir) {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const latest = await latestTag().catch(() => latestRaw());
      const c = { t: Date.now(), latest, ok: true };
      writeFileSync(cacheFile(dataDir), JSON.stringify(c));
      return c;
    } catch (e) {
      const c = { ...readCache(dataDir), t: Date.now(), ok: false, error: String(e.message || e) };
      writeFileSync(cacheFile(dataDir), JSON.stringify(c));
      return c;
    } finally { inflight = null; }
  })();
  return inflight;
}

// Estado para o painel. Não espera a rede: usa o cache e, se velho, checa em segundo plano.
export function status(dataDir, root) {
  const c = readCache(dataDir);
  if (!c.t || Date.now() - c.t > EVERY) checkNow(dataDir).catch(() => {});
  const current = localVersion(root);
  return {
    current, latest: c.latest || null, checkedAt: c.t ? new Date(c.t).toISOString() : null, offline: c.ok === false,
    available: !!(c.latest && semverGt(c.latest, current)),
    dev: existsSync(join(root, '.git')),
  };
}

export async function apply(dataDir, root) {
  const before = localVersion(root);
  const loaderBefore = mtime(join(root, 'server', 'index.mjs'));
  if (existsSync(join(root, '.git'))) {
    await run('git', ['-C', root, 'pull', '--ff-only']);
    await run(process.execPath, [join(root, 'install.mjs')]);
  } else {
    const c = await checkNow(dataDir);
    if (!c.latest) throw new Error(c.error || 'no version found');
    if (!semverGt(c.latest, before)) return { before, after: before, restart: false, upToDate: true };
    const work = join(dataDir, 'update');
    rmSync(work, { recursive: true, force: true });
    mkdirSync(work, { recursive: true });
    try {
      const r = await fetch(TARBALL(c.latest), { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`download HTTP ${r.status}`);
      const tgz = join(work, 'qg.tgz');
      writeFileSync(tgz, Buffer.from(await r.arrayBuffer()));
      await run('tar', ['-xzf', tgz, '-C', work]);
      const dir = readdirSync(work).map((d) => join(work, d)).find((d) => existsSync(join(d, 'install.mjs')));
      if (!dir) throw new Error('package without install.mjs');
      // instala no mesmo lugar onde este plugin está (…/.quotaguard/app)
      const env = { ...process.env };
      if (basename(root) === 'app') env.QUOTAGUARD_HOME = dirname(root);
      await run(process.execPath, [join(dir, 'install.mjs')], { env });
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  const after = localVersion(root);
  // O carregador (index.mjs) não se recarrega sozinho: se ele mudou, reinicia o servidor
  // depois de responder; o Antigravity sobe de novo na próxima chamada.
  const restart = mtime(join(root, 'server', 'index.mjs')) !== loaderBefore;
  return { before, after, restart };
}

function mtime(f) { try { return statSync(f).mtimeMs; } catch { return 0; } }
