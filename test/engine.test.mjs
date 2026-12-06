import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Engine, tierOf, baseModel, groupOf } from '../server/engine.mjs';
import { formatModelBase, formatModelName, normLang, dayLabel, t } from '../shared/i18n.mjs';

test('model naming & tier helpers', () => {
  assert.equal(tierOf('gemini-4-hydrogen-tiered-high'), 'heavy');
  assert.equal(tierOf('claude-opus-4-5-xhigh'), 'heavy');
  assert.equal(tierOf('gemini-3-flash'), 'light');
  assert.equal(tierOf('gemini-4-hydrogen-medium'), 'medium');

  assert.equal(baseModel('gemini-4-hydrogen-tiered-high'), 'gemini 4 hydrogen');
  assert.equal(formatModelBase('gemini-4-hydrogen-tiered-high'), 'Gemini 4 Hydrogen');
  assert.equal(formatModelName('gemini-4-hydrogen-tiered-high'), 'Gemini 4 Hydrogen (High)');
  assert.equal(formatModelName('gpt-5-codex-low'), 'GPT 5 Codex (Low)');
  assert.equal(formatModelName('claude-sonnet-4-5'), 'Claude Sonnet 4.5');
});

test('i18n helpers', () => {
  assert.equal(normLang('pt-BR'), 'pt');
  assert.equal(normLang('en_US.UTF-8'), 'en');
  assert.equal(normLang('fr-FR'), 'en');
  assert.equal(dayLabel('pt', '2026-12-06'), '06/12');
  assert.equal(dayLabel('en', '2026-12-06'), '12/06');
  assert.match(t('pt', 'alert_pesado_leve_group', { model: 'Gemini 4 Hydrogen (High)', n: 4, calls: 16, edits: 0 }), /4 subagentes/);
});

test('groupOf matches quota group by normalized model name', () => {
  const quota = {
    groups: [
      { name: 'Gemini Models', models: ['Gemini 4 Hydrogen', 'Gemini 3 Flash'], buckets: [] },
      { name: 'Claude and GPT models', models: ['Claude Opus 4.5'], buckets: [] },
    ],
  };
  assert.equal(groupOf(quota, 'gemini-4-hydrogen-tiered-high')?.name, 'Gemini Models');
  assert.equal(groupOf(quota, 'claude-opus-4-5-high')?.name, 'Claude and GPT models');
  assert.equal(groupOf(quota, 'unknown-model'), null);
});

test('Engine groups untitled subagent alerts and detects bloated/rework conversations', async () => {
  const root = mkdtempSync(join(tmpdir(), 'qg-test-'));
  const agyDir = join(root, 'agy');
  const dataDir = join(root, 'data');
  const prevEnv = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = agyDir;

  try {
    const now = new Date().toISOString();
    const writeTranscript = (convId, steps) => {
      const dir = join(agyDir, 'brain', convId, '.system_generated', 'logs');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'transcript.jsonl'), steps.map((s) => JSON.stringify(s)).join('\n') + '\n');
    };

    // 3 untitled subagents on heavy model with light tasks
    for (const sid of ['sub-1', 'sub-2', 'sub-3']) {
      writeTranscript(sid, [
        { step_index: 1, created_at: now, model: 'gemini-4-hydrogen-tiered-high', input_tokens: 1000, output_tokens: 200, cache_read_tokens: 4000, tool_calls: [{ name: 'read_file', args: { Path: '/tmp/a.ts' } }] },
        { step_index: 2, created_at: now, model: 'gemini-4-hydrogen-tiered-high', input_tokens: 1000, output_tokens: 200, cache_read_tokens: 4000 },
      ]);
    }

    // 1 bloated + rework main conversation
    const mainSteps = [];
    for (let i = 1; i <= 7; i++) {
      mainSteps.push({
        step_index: i,
        created_at: now,
        model: 'gemini-4-hydrogen-medium',
        input_tokens: i === 7 ? 160_000 : 10_000,
        output_tokens: 500,
        cache_read_tokens: 50_000,
        tool_calls: [{ name: 'edit_file', args: { Path: '/tmp/app.ts' } }],
      });
    }
    writeTranscript('main-1', mainSteps);

    const engine = new Engine(dataDir);
    engine.setImportHistory(true);
    engine.metaLoadedAt = Date.now();
    engine.meta.set('main-1', { title: 'Main Feature', proj: 'Wcode', sub: false, parent: '' });
    engine.meta.set('sub-1', { title: '', proj: '', sub: true, parent: 'main-1' });
    engine.meta.set('sub-2', { title: '', proj: '', sub: true, parent: 'main-1' });
    engine.meta.set('sub-3', { title: '', proj: '', sub: true, parent: 'main-1' });

    const rep = await engine.report('semana');
    assert.equal(rep.totals.convs, 4);
    assert.equal(rep.waste.heavyOnLight.convs, 3);
    assert.equal(rep.waste.bloated.convs, 1);
    assert.equal(rep.waste.rework.convs, 1);

    // 3 subagents should collapse into 1 grouped alert
    const groupAlerts = rep.alerts.filter((a) => a.kind === 'pesado_leve_group');
    assert.equal(groupAlerts.length, 1);
    assert.equal(groupAlerts[0].count, 3);
    assert.equal(groupAlerts[0].parentTitle, 'Main Feature');
    assert.equal(groupAlerts[0].vars.model, 'Gemini 4 Hydrogen (High)');
    assert.equal(groupAlerts[0].vars.calls, 6);

    const list = await engine.conversations({ periodo: 'semana', projeto: 'Wcode' });
    assert.equal(list.total, 4); // subagents inherited parent project 'Wcode'
  } finally {
    if (prevEnv === undefined) delete process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
    else process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = prevEnv;
    rmSync(root, { recursive: true, force: true });
  }
});
