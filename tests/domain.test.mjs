import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, calendarICS, createProject, csv, editItem, safeCell, stageReady, updateStage, validateBackup, SAMPLE } from '../lib/domain.mjs';

const item = (id, extra = {}) => ({ id, title: id, body: 'x', source: 'brief', evidence: [], ...extra });

test('locked items survive regeneration and editItem saves edits before locking', () => {
  let p = createProject(SAMPLE, 'a');
  p = updateStage(p, 'strategy', { summary: '', assumptions: [], questions: [], items: [item('f1', { body: 'mine' })] });
  p = editItem(p, 'strategy', 'f1', { body: 'edited' });
  assert.equal(p.data.strategy.items.find(i => i.id === 'f1').body, 'edited');
  assert.equal(p.locks['strategy:f1'], true);
  p = updateStage(p, 'strategy', { summary: '', assumptions: [], questions: [], items: [item('f1', { body: 'new' }), item('f2')] });
  assert.equal(p.data.strategy.items.find(i => i.id === 'f1').body, 'edited');
  assert.equal(p.data.strategy.items.length, 2);
});

test('editing an earlier stage marks later stages stale and unapproves them', () => {
  let p = createProject(SAMPLE, 'a');
  const d = { summary: '', assumptions: [], questions: [], items: [item('a')] };
  p = updateStage(p, 'strategy', d); p = updateStage(p, 'platforms', d);
  p.approvals.platforms = true;
  p = updateStage(p, 'strategy', d);
  assert.equal(p.stale.platforms, true);
  assert.equal(p.approvals.platforms, false);
});

test('a stage is only ready when earlier stages are approved and fresh', () => {
  const p = createProject(SAMPLE, 'a');
  assert.equal(stageReady(p, 'strategy'), true);
  assert.equal(stageReady(p, 'platforms'), false);
  p.approvals.strategy = true;
  assert.equal(stageReady(p, 'platforms'), true);
});

test('audit rejects overlong posts, missing CTA, guarantees and unknown evidence', () => {
  const posts = { items: [item('p', { platform: 'X', body: 'y'.repeat(300), hook: '', cta: '' })] };
  assert.equal(audit('posts', posts, []).length, 2);
  assert.ok(audit('strategy', { items: [item('s', { body: 'We guarantee sales' })] }, []).length);
  assert.ok(audit('strategy', { items: [item('s', { evidence: ['nope'] })] }, [{ id: 'f1' }]).length);
});

test('csv escapes quotes and safeCell neutralises formulas', () => {
  assert.equal(csv([['a"b']]), '"a""b"');
  assert.equal(safeCell('=SUM(A1)'), "'=SUM(A1)");
});

test('ICS escapes text and skips undated items', () => {
  const out = calendarICS([item('a', { date: '2026-01-05', title: 'a,b;c' }), item('b', { date: '' })]);
  assert.match(out, /SUMMARY:a\\,b\\;c/);
  assert.equal((out.match(/BEGIN:VEVENT/g) || []).length, 1);
});

test('backup validation rejects bad versions and ids', () => {
  assert.throws(() => validateBackup({ version: 2 }));
  assert.throws(() => validateBackup({ version: 1, id: '../x', brief: { name: 'n' }, data: {} }));
  assert.ok(validateBackup(createProject(SAMPLE, 'ok-1')));
});

test('platforms ranks at most three networks, each with a source link', () => {
  const ok = { items: [item('p1', { source: 'https://business.x.com/en' })] };
  assert.equal(audit('platforms', ok, []).length, 0);
  assert.ok(audit('platforms', { items: [item('p1', { source: 'brief' })] }, []).length);
  const four = { items: ['a', 'b', 'c', 'd'].map(id => item(id, { source: 'https://x.test/' + id })) };
  assert.ok(audit('platforms', four, []).some(m => m.includes('at most three')));
});
