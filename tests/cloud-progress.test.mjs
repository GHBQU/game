import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('../arcade-progress.js', import.meta.url), 'utf8');
// Independent async request/commit events exercise the browser contract used by the client.
function indexedStore({ reject = () => false, onPut = () => {} } = {}) {
  const records = new Map();
  return { records, open() {
    const request = {};
    queueMicrotask(() => {
      request.result = { createObjectStore() {}, transaction(store, mode) {
        const tx = {}, changes = [];
        tx.objectStore = () => ({
          get(key) {
            const read = {};
            queueMicrotask(() => { read.result = structuredClone(records.get(key)); read.onsuccess?.(); });
            return read;
          },
          put(value, key) { changes.push([key, structuredClone(value)]); onPut(key, value); }
        });
        queueMicrotask(() => queueMicrotask(() => {
          if (mode === 'readwrite' && changes.some(([key]) => reject(key))) { tx.onabort?.(); return; }
          for (const [key, value] of changes) records.set(key, value);
          tx.oncomplete?.();
        }));
        return tx;
      } };
      request.onupgradeneeded?.(); request.onsuccess?.();
    });
    return request;
  } };
}
function harness({ initial = {}, fetcher, game = 'test-game', attrs = {}, rejectWrites = () => false, indexedDB } = {}) {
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
    Storage, localStorage: local, sessionStorage: new Storage(), TextEncoder, AbortController, indexedDB,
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
  const h = harness({ initial: Object.fromEntries(first.local.values), rejectWrites: k => k.includes('.cache'),
    fetcher: () => { throw new Error('offline'); } });
  await h.client.ready;
  h.local.setItem('save', 'large-offline-progress'); await h.client.push();
  const next = harness({ initial: Object.fromEntries(h.local.values), fetcher: (url, opt) =>
    opt.method ? { ok: true, updated: 2 } : row({ save: 'original' }, 1) });
  await next.client.ready;
  assert.equal(JSON.parse(next.requests[1].options.body).data.keys.save, 'large-offline-progress');
  assert.equal(next.local.getItem('save'), 'large-offline-progress');
});


test('IndexedDB keeps large offline snapshots across account switches without duplicate localStorage caches', async () => {
  const indexedDB = indexedStore();
  const first = harness({ indexedDB, fetcher: () => row({ save: 'original' }, 1) });
  await first.client.ready;
  const offline = harness({ indexedDB, initial: Object.fromEntries(first.local.values),
    rejectWrites: k => k.includes('.cache') || k.includes('arcadeprog.backup'), fetcher: () => { throw Error('offline'); } });
  await offline.client.ready;
  offline.local.setItem('save', 'large-offline-progress'); await offline.client.push();
  offline.local.setItem('arcade.session.v1', JSON.stringify({ name: 'Bob', token: 'bob-token' }));
  const bob = harness({ indexedDB, initial: Object.fromEntries(offline.local.values),
    fetcher: () => ({ ok: true, data: null, updated: 0 }) });
  await bob.client.ready;
  assert.equal(bob.local.getItem('save'), null);
  const back = harness({ indexedDB, initial: { ...Object.fromEntries(bob.local.values),
    'arcade.session.v1': JSON.stringify({ name: 'Alice', token: 'new-token' }) },
    fetcher: (url, opt) => opt.method ? { ok: true, updated: 2 } : row({ save: 'original' }, 1) });
  await back.client.ready;
  assert.equal(back.local.getItem('save'), 'large-offline-progress');
  assert.equal(JSON.parse(back.requests.at(-1).options.body).data.keys.save, 'large-offline-progress');
  assert.ok(![...back.local.values.keys()].some(k => k.includes('.cache') || k.startsWith('arcadeprog.backup')));
});

test('unsafe account switching rejects readiness and preserves native progress when both stores fail', async () => {
  const first = harness({ fetcher: () => row({ save: 'original' }, 1) }); await first.client.ready;
  const initial = Object.fromEntries(first.local.values);
  initial.save = 'unsynced-progress';
  initial['arcade.session.v1'] = JSON.stringify({ name: 'Bob', token: 'bob-token' });
  const blocked = harness({ initial, indexedDB: indexedStore({ reject: () => true }),
    rejectWrites: k => k.includes('.cache'), fetcher: () => { throw Error('must not fetch'); } });
  await assert.rejects(blocked.client.ready, /切回原账号/);
  assert.equal(blocked.local.getItem('save'), 'unsynced-progress');
  assert.equal(blocked.local.getItem('arcadeprog.v2.test-game.owner'), first.local.getItem('arcadeprog.v2.test-game.owner'));
  assert.equal(blocked.requests.length, 0);
});

test('a failed conflict backup keeps the original native save and base revision', async () => {
  let failBackup = false;
  const indexedDB = indexedStore({ reject: key => failBackup && key.startsWith('arcadeprog.backup') });
  const h = harness({ indexedDB, fetcher: (url, opt) => opt.method ?
    { ...row({ save: 'other-device' }, 3), ok: false, code: 'conflict' } : row({ save: 'original' }, 1) });
  await h.client.ready;
  h.local.setItem('save', 'offline-edits'); failBackup = true;
  await h.client.push();
  assert.equal(h.local.getItem('save'), 'offline-edits');
  assert.equal(h.client.status, 'error');
  assert.equal(JSON.parse(h.local.getItem('arcadeprog.v2.test-game.state3.' + encodeURIComponent('https://arcade.ghbqu.dpdns.org|user:alice'))).updated, 1);
});

test('IndexedDB conflict backups survive reload and the synchronous backup API remains available', async () => {
  const indexedDB = indexedStore();
  const h = harness({ indexedDB, rejectWrites: key => key.startsWith('arcadeprog.backup'),
    fetcher: (url, opt) => opt.method ? { ...row({ save: 'other-device' }, 3), ok: false, code: 'conflict' } : row({ save: 'original' }, 1) });
  await h.client.ready; h.local.setItem('save', 'offline-edits'); await h.client.push();
  const next = harness({ indexedDB, initial: Object.fromEntries(h.local.values), fetcher: () => row({ save: 'other-device' }, 3) });
  await next.client.ready;
  assert.equal(next.client.backup().keys.save, 'offline-edits');
});

test('Guest account has a separate identity from anonymous play and old ambiguous guest caches', async () => {
  const guest = harness({ initial: { 'arcade.session.v1': 'null' }, fetcher: () => { throw Error('no auth'); } });
  await guest.client.ready; guest.local.setItem('save', 'anonymous-progress');
  guest.local.setItem('arcade.session.v1', JSON.stringify({ name: 'Guest', token: 'guest-token' }));
  assert.equal(guest.reloads, 1);
  const account = harness({ initial: Object.fromEntries(guest.local.values), fetcher: () => ({ ok: true, data: null, updated: 0 }) });
  await account.client.ready;
  assert.equal(account.local.getItem('save'), null); assert.equal(account.requests.length, 1);
  const legacy = harness({ initial: { save: 'legacy-anonymous',
    'arcade.session.v1': JSON.stringify({ name: 'Guest', token: 'guest-token' }),
    'arcadeprog.v2.test-game.owner': JSON.stringify('https://arcade.ghbqu.dpdns.org|guest') },
    fetcher: () => ({ ok: true, data: null, updated: 0 }) });
  await legacy.client.ready;
  assert.equal(legacy.local.getItem('save'), null); assert.equal(legacy.requests.length, 1);
});

test('legacy named-account caches migrate into IndexedDB with their version and then free the duplicate', async () => {
  const oldOwner = 'https://arcade.ghbqu.dpdns.org|alice';
  const oldKey = 'arcadeprog.v2.test-game.cache.' + encodeURIComponent(oldOwner);
  const initial = { save: 'legacy-offline', 'arcadeprog.v2.test-game.owner': JSON.stringify(oldOwner),
    [oldKey]: JSON.stringify({ meta: { updated: 9, dirty: true }, keys: { save: 'legacy-offline' } }) };
  const h = harness({ initial, indexedDB: indexedStore(), fetcher: (url, opt) => opt.method ? { ok: true, updated: 10 } : row({ save: 'old-cloud' }, 9) });
  await h.client.ready;
  assert.equal(JSON.parse(h.requests.at(-1).options.body).base, 9);
  assert.equal(h.local.getItem(oldKey), null);
});

test('pending restoration resumes the full durable snapshot after an interrupted native write', async () => {
  const indexedDB = indexedStore();
  const owner = 'https://arcade.ghbqu.dpdns.org|user:alice';
  indexedDB.records.set('arcadeprog.v2.test-game.cache3.' + encodeURIComponent(owner), {
    meta: { updated: 4, dirty: false }, keys: { save: 'complete-cloud-save' }
  });
  const h = harness({ indexedDB, initial: { save: 'partial',
    'arcadeprog.v2.test-game.owner': JSON.stringify({ v: 3, id: owner, pending: true }) },
    fetcher: () => row({ save: 'complete-cloud-save' }, 4) });
  await h.client.ready;
  assert.equal(h.local.getItem('save'), 'complete-cloud-save');
  assert.equal(h.requests.length, 1);
});

test('legacy game imports require known matching owner or a genuinely first upgrade', async () => {
  const first = harness({ fetcher: () => ({ ok: true, data: null, updated: 0 }) }); await first.client.ready;
  assert.equal(first.client.canImportLegacy('classic'), true);
  const namespace = 'arcadeprog.v2.classic.owner';
  first.local.setItem(namespace, 'broken-json'); assert.equal(first.client.canImportLegacy('classic'), false);
  first.local.setItem(namespace, JSON.stringify('https://arcade.ghbqu.dpdns.org|bob')); assert.equal(first.client.canImportLegacy('classic'), false);
  first.local.setItem(namespace, JSON.stringify('https://arcade.ghbqu.dpdns.org|alice')); assert.equal(first.client.canImportLegacy('classic'), true);
  first.local.setItem(namespace, JSON.stringify({ v: 3, id: 'https://arcade.ghbqu.dpdns.org|user:alice' })); assert.equal(first.client.canImportLegacy('classic'), true);
  first.local.removeItem(namespace);
  const later = harness({ initial: Object.fromEntries(first.local.values), fetcher: () => ({ ok: true, data: null, updated: 0 }) }); await later.client.ready;
  assert.equal(later.client.canImportLegacy('classic'), false);
});


test('previous IndexedDB use blocks a later unavailable database instead of treating it as an empty cache', async () => {
  const indexedDB = indexedStore();
  const first = harness({ indexedDB, fetcher: () => row({ save: 'original' }, 1) }); await first.client.ready;
  first.local.setItem('save', 'offline-progress'); await first.client.push();
  const blocked = harness({ initial: Object.fromEntries(first.local.values),
    fetcher: () => { throw Error('must not fetch'); } });
  await assert.rejects(blocked.client.ready, /存储空间/);
  assert.equal(blocked.local.getItem('save'), 'offline-progress');
  assert.equal(blocked.requests.length, 0);
});

test('legacy account names beginning user: cannot collide with typed current-user cache keys', async () => {
  const oldKey = 'arcadeprog.v2.test-game.cache.' + encodeURIComponent('https://arcade.ghbqu.dpdns.org|user:alice');
  const h = harness({ indexedDB: indexedStore(), initial: {
    save: 'other-account-data', 'arcadeprog.v2.test-game.owner': JSON.stringify('https://arcade.ghbqu.dpdns.org|user:alice'),
    [oldKey]: JSON.stringify({ meta: { updated: 2, dirty: true }, keys: { save: 'other-account-data' } }) },
    fetcher: () => ({ ok: true, data: null, updated: 0 }) });
  await h.client.ready;
  assert.equal(h.local.getItem('save'), null); assert.equal(h.requests.length, 1);
});


test('failed startup backup rejects readiness without overwriting the only native save', async () => {
  const h = harness({ initial: { save: 'only-native-progress' },
    rejectWrites: key => key.startsWith('arcadeprog.backup'),
    fetcher: () => row({ save: 'new-cloud' }, 7) });
  await assert.rejects(h.client.ready, /已保留原存档/);
  assert.equal(h.local.getItem('save'), 'only-native-progress');
});

test('legacy usernames containing pipe characters preserve their original namespace', async () => {
  const legacyOwner = 'https://arcade.ghbqu.dpdns.org|alice|child';
  const h = harness({ initial: { save: 'private',
    'arcade.session.v1': JSON.stringify({ name: 'Alice|Child', token: 'alice-child-token' }),
    'arcadeprog.v2.test-game.owner': JSON.stringify(legacyOwner),
    ['arcadeprog.v2.test-game.cache.' + encodeURIComponent(legacyOwner)]: JSON.stringify({ meta: { updated: 6, dirty: true }, keys: { save: 'private' } }) },
    fetcher: (url, opt) => opt.method ? { ok: true, updated: 7 } : row({ save: 'old-cloud' }, 6) });
  await h.client.ready;
  assert.equal(h.local.getItem('save'), 'private');
  assert.equal(JSON.parse(h.requests.at(-1).options.body).base, 6);
});

test('malformed owner metadata rejects ready instead of letting gameplay start or modifying native saves', async () => {
  const h = harness({ initial: { save: 'private', 'arcadeprog.v2.test-game.owner': 'broken-json' },
    fetcher: () => { throw Error('must not fetch'); } });
  await assert.rejects(h.client.ready, /已保留原存档/);
  assert.equal(h.local.getItem('save'), 'private'); assert.equal(h.requests.length, 0);
});


test('game autosaves during a conflict restore cannot overwrite the restored snapshot before reload', async () => {
  let h, armed = false, remotePuts = 0;
  const indexedDB = indexedStore({ onPut(key, value) {
    if (armed && key.includes('.cache3.') && value.keys.save === 'other-device' && ++remotePuts === 2) {
      queueMicrotask(() => {
        h.local.setItem('save', 'old-game-memory');
        h.local.removeItem('save');
        h.local.clear();
      });
    }
  } });
  h = harness({ indexedDB, fetcher: (url, opt) => opt.method ?
    { ...row({ save: 'other-device' }, 3), ok: false, code: 'conflict' } : row({ save: 'original' }, 1) });
  await h.client.ready;
  h.local.setItem('save', 'offline-edits'); armed = true;
  await h.client.push(); await h.settle();
  assert.equal(remotePuts, 2);
  assert.equal(h.local.getItem('save'), 'other-device');
  assert.equal(h.client.backup().keys.save, 'offline-edits');
  h.local.setItem('save', 'pagehide-old-memory');
  assert.equal(h.local.getItem('save'), 'other-device');
  const next = harness({ indexedDB, initial: Object.fromEntries(h.local.values),
    fetcher: () => row({ save: 'other-device' }, 3) });
  await next.client.ready;
  assert.equal(next.local.getItem('save'), 'other-device');
  assert.equal(next.requests.length, 1);
});
