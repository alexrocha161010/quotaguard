import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HOME = mkdtempSync(join(tmpdir(), 'qg-cloud-'));
process.env.QUOTAGUARD_HOME = HOME;
const cloud = await import('../server/cloud.mjs');

const KEY = 'qg_' + 'a1'.repeat(24);
const now = Date.now();
const iso = (msAgo) => new Date(now - msAgo).toISOString();

const events = [
  { c: 'conv1', s: 1, t: iso(10 * 60e3), m: 'gemini-3-flash', i: 100, o: 20, k: 50, tl: { edit: 2 }, x: { '.ts': 2 } },
  { c: 'conv1', s: 2, t: iso(9 * 60e3), m: 'gemini-3-flash', i: 200, o: 30, k: 0, tl: {}, x: {} },
  { c: 'conv2', s: 1, t: iso(8 * 60e3), m: 'claude-sonnet-4-5', i: 10, o: 5, k: 0, tl: { read: 3 }, x: {} },
  { c: 'conv2', s: 2, t: iso(7 * 60e3), tl: { read: 1 }, x: {} },                       // sem modelo: ignora
  { c: 'old', s: 1, t: iso(40 * 864e5), m: 'gemini-3-flash', i: 999, o: 0, k: 0 },        // fora da janela
];

function fakeFetch(responder) {
  const calls = [];
  const f = async (url, opts) => {
    calls.push({ url, auth: opts.headers.Authorization, body: JSON.parse(opts.body) });
    const { status, data } = responder(calls.length);
    return { status, json: async () => data };
  };
  f.calls = calls;
  return f;
}

test('buildRollups: soma por hora UTC, modelo e categoria da conversa', () => {
  const rows = cloud.buildRollups(events, iso(35 * 864e5));
  const flash = rows.filter((r) => r.model === 'gemini-3-flash');
  const sonnet = rows.find((r) => r.model === 'claude-sonnet-4-5');
  assert.equal(flash.reduce((s, r) => s + r.input_tokens, 0), 300);
  assert.equal(flash.reduce((s, r) => s + r.calls, 0), 2);
  assert.ok(flash.every((r) => r.category === 'web'));
  assert.equal(sonnet.category, 'investigation');
  assert.ok(rows.every((r) => r.bucket_start.endsWith(':00:00.000Z')));
  // só números e rótulos genéricos: nada de conversa, arquivo ou projeto
  assert.deepEqual(Object.keys(rows[0]).sort(), ['bucket_start', 'cache_tokens', 'calls', 'category', 'input_tokens', 'model', 'output_tokens']);
});

test('buildQuota: usa o grupo de modelos mais usado na máquina', () => {
  const quota = { t: iso(60e3), groups: [
    { name: 'Gemini Models', models: ['Gemini 3 Flash'], buckets: [{ window: 'weekly', remaining: 0.9, reset: null }, { window: '5h', remaining: 0.5, reset: null }] },
    { name: 'Claude and GPT models', models: ['Claude Sonnet 4.5'], buckets: [{ window: 'weekly', remaining: 0, reset: null }] },
  ] };
  const q = cloud.buildQuota(quota, events);
  assert.deepEqual(q.map((x) => [x.window_kind, x.remaining_pct]), [['weekly', 90], ['5h', 50]]);
});

test('connect: valida formato, recusa chave inválida e guarda só com sucesso', async () => {
  assert.deepEqual(await cloud.connect('abc'), { ok: false, error: 'invalid_format' });
  const bad = fakeFetch(() => ({ status: 401, data: { ok: false, error: 'invalid_token' } }));
  assert.deepEqual(await cloud.connect(KEY, { fetchImpl: bad }), { ok: false, error: 'invalid_token' });
  assert.equal(cloud.status().connected, false);

  const ok = fakeFetch(() => ({ status: 200, data: { ok: true, rollups: 0, quota: 0 } }));
  assert.deepEqual(await cloud.connect(KEY, { fetchImpl: ok }), { ok: true });
  assert.equal(ok.calls[0].auth, `Bearer ${KEY}`);
  assert.deepEqual(ok.calls[0].body.rollups, []);
  const st = cloud.status();
  assert.equal(st.connected, true);
  assert.equal(st.prefix, KEY.slice(0, 10));
  assert.ok(!JSON.stringify(st).includes(KEY), 'status não expõe a chave');
  if (process.platform !== 'win32') assert.equal(statSync(join(HOME, 'cloud.json')).mode & 0o777, 0o600);
});

test('sync: envia lote + cota e marca revogada no 401', async () => {
  const data = mkdtempSync(join(tmpdir(), 'qg-data-'));
  writeFileSync(join(data, 'quota_latest.json'), JSON.stringify({ t: iso(60e3), groups: [
    { name: 'Gemini Models', models: ['Gemini 3 Flash'], buckets: [{ window: 'weekly', remaining: 0.72, reset: null }] }] }));
  const engine = { allEvents: () => events };

  const ok = fakeFetch(() => ({ status: 200, data: { ok: true } }));
  const r = await cloud.sync(engine, data, { force: true, fetchImpl: ok });
  assert.equal(r.ok, true);
  const body = ok.calls[0].body;
  assert.ok(body.machine_id && body.rollups.length >= 2);
  assert.equal(body.quota[0].remaining_pct, 72);
  assert.ok(!JSON.stringify(body).includes('conv1'), 'id de conversa nunca sai');
  assert.ok(cloud.status().lastOk);

  // cota já enviada não vai de novo
  const again = fakeFetch(() => ({ status: 200, data: { ok: true } }));
  await cloud.sync(engine, data, { force: true, fetchImpl: again });
  assert.deepEqual(again.calls[0].body.quota, []);

  const revoked = fakeFetch(() => ({ status: 401, data: { ok: false, error: 'invalid_token' } }));
  assert.equal((await cloud.sync(engine, data, { force: true, fetchImpl: revoked })).error, 'invalid_token');
  assert.equal(cloud.status().revoked, true);
  assert.equal((await cloud.sync(engine, data, { force: true, fetchImpl: revoked })).skipped, true);

  cloud.disconnect();
  assert.equal(cloud.status().connected, false);
});

test('troca de conta: cada conta manda só o seu uso/cota; conta sem chave pausa', async () => {
  const data = mkdtempSync(join(tmpdir(), 'qg-acct-'));
  const A = 'a@x.com', B = 'b@y.com';
  const GKEY = 'qvg_' + 'b2'.repeat(24);
  // formato antigo (≤ 0.5.2): chave de grupo presa ao e-mail A
  writeFileSync(join(HOME, 'cloud.json'), JSON.stringify({ machine_id: 'm1', token: GKEY, email: A, full_sent: true, connected_at: iso(864e5) }));
  writeFileSync(join(data, 'account.json'), JSON.stringify({ t: iso(0), email: B }));
  // a cota lida agora é da conta B
  writeFileSync(join(data, 'quota_latest.json'), JSON.stringify({ t: iso(30e3), acct: B, groups: [
    { name: 'Gemini Models', models: ['Gemini 3 Flash'], buckets: [{ window: 'weekly', remaining: 0.36, reset: null }] }] }));
  const ev = [
    { c: 'c1', s: 1, t: iso(5 * 36e5), m: 'gemini-3-flash', i: 100, o: 0, k: 0 },   // antes da troca → A
    { c: 'c2', s: 1, t: new Date(Date.now() + 1000).toISOString(), m: 'gemini-3-flash', i: 7, o: 0, k: 0 }, // depois → B
  ];
  const engine = { allEvents: () => ev };
  const f = fakeFetch(() => ({ status: 200, data: { ok: true } }));
  const r = await cloud.sync(engine, data, { force: true, fetchImpl: f });
  assert.equal(r.ok, true);
  assert.equal(f.calls.length, 1, 'só a conta com chave envia');
  const body = f.calls[0].body;
  assert.equal(body.email, A);
  assert.deepEqual(body.quota, [], 'cota da conta B não vai para o grupo de A');
  assert.equal(body.rollups.reduce((s, x) => s + x.input_tokens, 0), 100, 'só o uso feito com A');
  const st = cloud.status(data);
  assert.equal(st.connected, false);
  assert.equal(st.paused, true);
  assert.equal(st.account, B);

  // volta para A: cota de A vai, status ligado
  writeFileSync(join(data, 'account.json'), JSON.stringify({ t: iso(0), email: A }));
  writeFileSync(join(data, 'quota_latest.json'), JSON.stringify({ t: iso(10e3), acct: A, groups: [
    { name: 'Gemini Models', models: ['Gemini 3 Flash'], buckets: [{ window: 'weekly', remaining: 0.02, reset: null }] }] }));
  const g = fakeFetch(() => ({ status: 200, data: { ok: true } }));
  await cloud.sync(engine, data, { force: true, fetchImpl: g });
  assert.equal(g.calls[0].body.quota[0].remaining_pct, 2);
  assert.equal(cloud.status(data).connected, true);
  cloud.disconnect(data);
});

test('groupSummary: envia período correto e mantém cache separado por período', async () => {
  const data = mkdtempSync(join(tmpdir(), 'qg-grp-'));
  const okConn = fakeFetch(() => ({ status: 200, data: { ok: true } }));
  await cloud.connect(KEY, { dataDir: data, fetchImpl: okConn });

  const f = fakeFetch((n) => ({ status: 200, data: { ok: true, group: 'TESTE', members: [{ name: 'A', tokens: n * 100 }] } }));
  const sinceHoje = new Date().toISOString();

  const sem = await cloud.groupSummary(data, { fetchImpl: f, periodo: 'semana' });
  assert.equal(sem.periodo, 'semana');
  assert.equal(f.calls[0].body.days, undefined);
  assert.equal(f.calls[0].body.since, undefined);

  const hoje = await cloud.groupSummary(data, { fetchImpl: f, periodo: 'hoje', since: sinceHoje });
  assert.equal(hoje.periodo, 'hoje');
  assert.equal(f.calls[1].body.days, 1);
  assert.equal(f.calls[1].body.since, sinceHoje);

  const d30 = await cloud.groupSummary(data, { fetchImpl: f, periodo: '30d', since: iso(29 * 864e5) });
  assert.equal(f.calls[2].body.days, 30);

  // voltar para 'semana' dentro de 2 min usa cache sem novo fetch
  const semCached = await cloud.groupSummary(data, { fetchImpl: f, periodo: 'semana' });
  assert.equal(semCached.members[0].tokens, 100);
  assert.equal(f.calls.length, 3);

  cloud.disconnect(data);
});
