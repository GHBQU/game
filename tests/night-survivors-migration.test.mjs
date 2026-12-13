import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../games/night-survivors/index.html', import.meta.url), 'utf8');
const start = html.indexOf('const SAVE_KEY = "ns.meta.v2";');
const end = html.indexOf('/* ============================ 4.', start);
assert.ok(start >= 0 && end > start);
const source = html.slice(start, end);
const oldBest = { time: 180, kills: 240, level: 12 };

function load({ allowed = false, modern = null, client = true } = {}) {
  const storage = new Map([['ns.best.v1', JSON.stringify(oldBest)]]);
  if (modern) storage.set('ns.meta.v2', JSON.stringify(modern));
  const ctx = {
    localStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, value); }
    },
    clamp: (value, min, max) => Math.max(min, Math.min(max, value))
  };
  ctx.window = client ? { ArcadeProgress: { canImportLegacy(game) {
    assert.equal(game, 'night-survivors-classic');
    return allowed;
  } } } : {};
  const best = vm.runInNewContext(source + '\nJSON.stringify(Meta.load().best);', ctx);
  return { best: JSON.parse(best), storage };
}

test('imports genuine legacy and current-account classic records when permitted by the cloud owner', () => {
  const h = load({ allowed: true });
  assert.deepEqual(h.best, oldBest);
  assert.deepEqual(JSON.parse(h.storage.get('ns.meta.v2')).best, oldBest);
});

test('does not copy classic records belonging to another account', () => {
  const h = load({ allowed: false });
  assert.deepEqual(h.best, { time: 0, kills: 0, level: 0 });
  assert.deepEqual(JSON.parse(h.storage.get('ns.best.v1')), oldBest);
});

test('existing modern records remain independent of classic records', () => {
  const best = { time: 20, kills: 30, level: 2 };
  assert.deepEqual(load({ allowed: true, modern: { best } }).best, best);
});

test('missing cloud owner check cannot import unverified classic records', () => {
  assert.deepEqual(load({ client: false }).best, { time: 0, kills: 0, level: 0 });
});
