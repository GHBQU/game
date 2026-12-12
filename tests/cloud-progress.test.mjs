import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('../arcade-progress.js', import.meta.url), 'utf8');
function harness({ initial = {}, fetcher, game = 'test-game', attrs = {}, rejectWrites = () => false } = {}) {
  class Storage {
    constructor(values = {}) { this.values = new Map(Object.entries(values)); }
    get length() { return this.values.size; }
    key(i) { return [...this.values.keys()][i] ?? null; }
    getItem(k) { return this.values.get(String(k)) ?? null; }
    setItem(k, v) { if (rejectWrites(k, v)) throw new Error('QuotaExceededError'); this.values.set(String(k), String(v)); }
    removeItem(k) { this.values.delete(String(k)); }
    clear() { this.values.clear(); }
  }
  const local = new Storage({ 'arcade.session.v1': JSON.stringify({ name: 'Alice', token: 'alice-token' }), ...initial });
  const events = {}, timers = [], requests = [];
  let reloads = 0;
  const context = {
    Storage, localStorage: local, sessionStorage: new Storage(), TextEncoder, AbortController,
    setTimeout(fn, ms) { const timer = { fn, ms }; timers.push(timer); return timer; },
    clearTimeout(timer) { if (timer) timer.cancelled = true; },
    location: { reload() { reloads++; } },
    document: {
      currentScript: { getAttribute(k) { return ({ 'data-game': game, 'data-keys': 'save', 'data-toast': '0', ...attrs })[k]; } },
      addEventListener(name, fn) { events['doc:' + name] = fn; }, removeEventListener() {}, visibilityState: 'visible'
    },
    addEventListener(name, fn) { events[name] = fn; }, removeEventListener() {},
    async fetch(url, options) {
      requests.push({ url, options });
      return { ok: true, json: () => fetcher(url, options, requests.length) };
    }
  };
  context.window = context; vm.createContext(context); vm.runInContext(source, context);
  return { context, local, events, timers, requests, get client() { return context.ArcadeProgress; }, get reloads() { return reloads; },
    async settle() { for (let i = 0; i < 15; i++) await Promise.resolve(); },
    async debounce() { const timer = timers.findLast(t => t.ms === 1500 && !t.cancelled); assert.ok(timer); timer.cancelled = true; timer.fn(); await this.settle(); }
  };
}
function row(keys, updated = 1) { return { ok: true, updated, data: { v: 1, keys } }; }
test('initial cloud restore completes before startup without a reload and scopes untrusted keys', async () => {
  const h = harness({ initial: { save: 'old' }, fetcher: () => row({ save: 'cloud', 'arcade.session.v1': 'poison', unrelated: 'poison' }) });
  await h.client.ready;
  assert.equal(h.local.getItem('save'), 'cloud'); assert.equal(h.reloads, 0);
  assert.equal(JSON.parse(h.local.getItem('arcade.session.v1')).name, 'Alice'); assert.equal(h.local.getItem('unrelated'), null);
});
test('legacy local saves migrate through Worker with bearer auth regardless of old board setting', async () => {
  const h = harness({ initial: { save: 'legacy', 'arcade.api-mode': 'same-origin' }, fetcher: (url, opt) => opt.method ? { ok: true, updated: 5 } : { ok: true, data: null, updated: 0 } });
  await h.client.ready;
  const post = h.requests[1]; assert.match(post.url, /^https:\/\/arcade\.ghbqu\.dpdns\.org\//);
  assert.equal(post.options.headers.Authorization, 'Bearer alice-token'); assert.equal(JSON.parse(post.options.body).data.keys.save, 'legacy');
  assert.ok(!h.requests[0].url.includes('alice-token'));
});
test('writes made during an upload remain pending and serialize a second revision', async () => {
  let resolveSave;
  const h = harness({ fetcher: (url, opt, n) => !opt.method ? row({}, 0) : n === 2 ? new Promise(r => { resolveSave = r; }) : { ok: true, updated: 8 } });
  await h.client.ready;
  h.local.setItem('save', 'first'); const first = h.client.push(); await h.settle();
  h.local.setItem('save', 'second'); const parallel = h.client.push(); await h.settle();
  assert.equal(h.requests.length, 2);
  resolveSave({ ok: true, updated: 7 }); await Promise.all([first, parallel]);
  await h.debounce();
  const last = JSON.parse(h.requests[2].options.body); assert.equal(last.base, 7); assert.equal(last.data.keys.save, 'second');
  assert.equal(h.client.status, 'synced');
});
test('deleting the final key uploads an empty snapshot', async () => {
  const h = harness({ fetcher: (url, opt) => opt.method ? { ok: true, updated: 2 } : row({ save: 'cloud' }) });
  await h.client.ready; h.local.removeItem('save'); await h.client.push();
  assert.deepEqual(JSON.parse(h.requests.at(-1).options.body).data.keys, {});
});
test('offline pending changes survive a fresh page instance and retry', async () => {
  const h = harness({ fetcher: () => { throw new Error('offline'); } });
  await h.client.ready; h.local.setItem('save', 'offline-progress'); await h.client.push();
  const next = harness({ initial: Object.fromEntries(h.local.values), fetcher: (url, opt) => opt.method ? { ok: true, updated: 9 } : { ok: true, data: null, updated: 0 } });
  await next.client.ready; assert.equal(JSON.parse(next.requests[1].options.body).data.keys.save, 'offline-progress');
});
test('switching accounts does not import the previous account cache into an empty cloud account', async () => {
  const h = harness({ fetcher: () => row({ save: 'Alice-private' }) }); await h.client.ready;
  h.local.setItem('arcade.session.v1', JSON.stringify({ name: 'Bob', token: 'bob-token' })); assert.equal(h.reloads, 1);
  const next = harness({ initial: Object.fromEntries(h.local.values), fetcher: () => ({ ok: true, data: null, updated: 0 }) }); await next.client.ready;
  assert.equal(next.local.getItem('save'), null); assert.equal(next.requests.length, 1);
  const back = harness({ initial: { ...Object.fromEntries(next.local.values), 'arcade.session.v1': JSON.stringify({ name: 'Alice', token: 'new-token' }) }, fetcher: () => row({ save: 'Alice-private' }) });
  await back.client.ready; assert.equal(back.local.getItem('save'), 'Alice-private');
});
test('conflicts retain a local backup and follow remote revision', async () => {
  const h = harness({ fetcher: (url, opt) => opt.method ? { ...row({ save: 'other-device' }, 3), ok: false, code: 'conflict' } : row({ save: 'original' }, 1) });
  await h.client.ready; h.local.setItem('save', 'offline-edits'); await h.client.push();
  assert.equal(h.local.getItem('save'), 'other-device'); assert.equal(h.client.backup().keys.save, 'offline-edits');
});
test('remote deletion tombstones clear cached keys and preserve the deletion version', async () => {
  const h = harness({ initial: { save: 'old' }, fetcher: (url, opt) => opt.method ? { ok: true, updated: 12 } : { ok: true, data: null, deleted: true, updated: 11 } });
  await h.client.ready; assert.equal(h.local.getItem('save'), null);
  h.local.setItem('save', 'new-game'); await h.client.push(); assert.equal(JSON.parse(h.requests.at(-1).options.body).base, 11);
});

test('large cache quota failures preserve dirty metadata and upload the native save after reload', async () => {
  const first = harness({ fetcher: () => row({ save: 'original' }, 1) });
  await first.client.ready;
  const h = harness({ initial: Object.fromEntries(first.local.values), rejectWrites: k => k.includes('.cache.'),
    fetcher: () => { throw new Error('offline'); } });
  await h.client.ready;
  h.local.setItem('save', 'large-offline-progress'); await h.client.push();
  const next = harness({ initial: Object.fromEntries(h.local.values), fetcher: (url, opt) =>
    opt.method ? { ok: true, updated: 2 } : row({ save: 'original' }, 1) });
  await next.client.ready;
  assert.equal(JSON.parse(next.requests[1].options.body).data.keys.save, 'large-offline-progress');
  assert.equal(next.local.getItem('save'), 'large-offline-progress');
});
