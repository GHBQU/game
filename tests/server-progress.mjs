import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { serialize } from 'node:v8';
import test from 'node:test';

globalThis.crypto ??= webcrypto;
const moduleURL = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const calendar = moduleURL(await readFile(new URL('../server/src/calendar.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../server/src/index.js', import.meta.url), 'utf8'))
  .replace("'./calendar.js'", JSON.stringify(calendar));
const { ArcadeServer, default: worker } = await import(moduleURL(source));

// A transaction serializes all operations and commits an isolated snapshot, just like DO storage.
// Direct reads deliberately yield, so a read/compare/write without a transaction loses the CAS race.
class Storage {
  values = new Map();
  tail = Promise.resolve();
  async get(key) {
    await Promise.resolve();
    if (this.failGetPrefix && key.startsWith(this.failGetPrefix)) throw new Error('unavailable');
    return structuredClone(this.values.get(key));
  }
  async put(key, value) {
    if (key === this.failPutKey) throw new Error('write unavailable');
    this.values.set(key, structuredClone(value));
  }
  async delete(key) { return this.values.delete(key); }
  async list({ prefix = '' } = {}) {
    return new Map([...this.values].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key, structuredClone(value)]));
  }
  transaction(fn) {
    const run = this.tail.then(async () => {
      const tx = new Storage();
      tx.values = structuredClone(this.values);
      tx.failGetPrefix = this.failGetPrefix;
      tx.failPutKey = this.failPutKey;
      const result = await fn(tx);
      this.values = tx.values;
      return result;
    });
    this.tail = run.catch(() => {});
    return run;
  }
}

async function fixture() {
  const storage = new Storage();
  await storage.put('acc:alice', { name: 'Alice', invited: true });
  await storage.put('acc:bob', { name: 'Bob', invited: true });
  await storage.put('tok:alice-device-1', { key: 'alice', exp: Date.now() + 3600000, at: 1 });
  await storage.put('tok:alice-device-2', { key: 'alice', exp: Date.now() + 3600000, at: 2 });
  await storage.put('tok:bob-device', { key: 'bob', exp: Date.now() + 3600000, at: 3 });
  return { storage, server: new ArcadeServer({ storage }, {}) };
}

const snapshot = value => ({ v: 1, keys: { game_save: JSON.stringify(value) } });

test('concurrent devices using one base produce exactly one winner and one conflict', async () => {
  const { server } = await fixture();
  const results = await Promise.all([
    server.progressSave({ game: 'farm', data: snapshot({ coins: 10 }), base: 0 }, 'alice-device-1'),
    server.progressSave({ game: 'farm', data: snapshot({ coins: 20 }), base: 0 }, 'alice-device-2'),
  ]);
  assert.equal(results.filter(result => result.ok).length, 1);
  assert.equal(results.filter(result => result.code === 'conflict').length, 1);
  const winner = results.find(result => result.ok);
  const conflict = results.find(result => result.code === 'conflict');
  assert.equal(conflict.updated, winner.updated);
  assert.deepEqual(conflict.data, (await server.progressGet('alice-device-1', 'farm')).data);
});

test('versions advance even when writes happen in the same millisecond or time moves backwards', async () => {
  const { server } = await fixture();
  const originalNow = Date.now;
  const now = originalNow();
  try {
    Date.now = () => now;
    const first = await server.progressSave({ game: 'farm', data: snapshot(1), base: 0 }, 'alice-device-1');
    const second = await server.progressSave({ game: 'farm', data: snapshot(2), base: first.updated }, 'alice-device-1');
    Date.now = () => now - 1000;
    const third = await server.progressSave({ game: 'farm', data: snapshot(3), base: second.updated }, 'alice-device-1');
    assert.equal(second.updated, first.updated + 1);
    assert.equal(third.updated, second.updated + 1);
  } finally { Date.now = originalNow; }
});

test('accounts and games have independent saves and revisions', async () => {
  const { server } = await fixture();
  await server.progressSave({ game: 'farm', data: snapshot('alice'), base: 0 }, 'alice-device-1');
  assert.equal((await server.progressGet('bob-device', 'farm')).data, null);
  assert.equal((await server.progressGet('alice-device-1', 'racing')).data, null);
  assert.equal((await server.progressGet('invalid-token', 'farm')).code, 'auth');
  assert.equal((await server.progressSave({ game: 'farm', data: snapshot('bob'), base: 0 }, 'bob-device')).ok, true);
  assert.deepEqual((await server.progressGet('alice-device-2', 'farm')).data, snapshot('alice'));
});

test('deleting preserves a revision and blocks stale saves and bulk resurrection', async () => {
  const { server } = await fixture();
  const first = await server.progressSave({ game: 'farm', data: snapshot(1), base: 0 }, 'alice-device-1');
  const deleted = await server.progressDelete({ game: 'farm', base: first.updated }, 'alice-device-2');
  assert.equal(deleted.ok, true);
  assert.ok(deleted.updated > first.updated);
  const stale = await server.progressSave({ game: 'farm', data: snapshot(2), base: first.updated }, 'alice-device-1');
  assert.equal(stale.code, 'conflict');
  assert.equal(stale.data, null);
  assert.equal(stale.updated, deleted.updated);
  assert.equal((await server.progressGet('alice-device-1', 'farm')).deleted, true);
  const bulk = await server.progressBulk({ items: { farm: snapshot(3) } }, 'alice-device-1');
  assert.equal(bulk.imported.length, 0);
  assert.equal((await server.progressList('alice-device-1')).games.length, 0);
  assert.equal((await server.progressAll('alice-device-1')).items.farm.deleted, true);
  assert.equal((await server.progressSave({ game: 'farm', data: snapshot(4), base: deleted.updated }, 'alice-device-1')).ok, true);
});

test('legacy account names containing colons cannot leak saves through prefix queries or account deletion', async () => {
  const { server, storage } = await fixture();
  await storage.put('acc:alice:child', { name: 'Alice:Child', invited: true });
  await storage.put('tok:child-device', { key: 'alice:child', exp: Date.now() + 3600000, at: 4 });
  await server.progressSave({ game: 'farm', data: snapshot('private') }, 'child-device');
  await server.progressSave({ game: 'racing', data: snapshot('alice') }, 'alice-device-1');
  assert.deepEqual(Object.keys((await server.progressAll('alice-device-1')).items), ['racing']);
  assert.deepEqual((await server.progressList('alice-device-1')).games.map(item => item.game), ['racing']);
  await server.adminDelete({ name: 'alice' });
  assert.deepEqual((await server.progressGet('child-device', 'farm')).data, snapshot('private'));
});

test('validates v1 string snapshots, supports legacy JSON, and uses UTF-8 byte limits', async () => {
  const { server, storage } = await fixture();
  for (const data of [{ v: 1 }, { v: 1, keys: [] }, { v: 1, keys: { a: 1 } }, { v: 1, keys: { a: null } }]) {
    assert.equal((await server.progressSave({ game: 'farm', data, base: 0 }, 'alice-device-1')).code, 'data');
  }
  assert.equal((await server.progressSave({ game: 'legacy', data: { coins: 10 } }, 'alice-device-1')).ok, true);
  assert.equal((await server.progressSave({ game: 'legacy-array', data: [1, 2] }, 'alice-device-1')).ok, true);
  assert.equal((await server.progressSave({ game: 'farm', data: snapshot('汉'.repeat(2800000)), base: 0 }, 'alice-device-1')).code, 'big');
  assert.equal((await server.progressSave({ game: 'many-entries', data: Array(10000).fill({}), base: 0 }, 'alice-device-1')).ok, true);
  const nearLimit = { v: 1, keys: { save: 'x'.repeat(8 * 1024 * 1024 - 512) } };
  assert.equal((await server.progressSave({ game: 'farm', data: nearLimit, base: 0 }, 'alice-device-1')).ok, true);
  for (const value of (await storage.list({ prefix: 'savepart:alice:farm:' })).values()) {
    assert.ok(serialize(value).byteLength < 128 * 1024);
  }
  assert.equal((await server.progressSave({ game: 'farm', data: snapshot(2), base: '0' }, 'alice-device-1')).code, 'base');
});

test('storage read failures return an error rather than an empty save', async () => {
  const { server, storage } = await fixture();
  storage.failGetPrefix = 'save:';
  const response = await server.fetch(new Request('https://arcade.example/api/progress?game=farm&token=alice-device-1'));
  assert.equal(response.status, 500);
  assert.equal((await response.json()).code, 'server');
});

test('large Unicode saves round-trip across chunks and concurrent CAS returns a complete winning snapshot', async () => {
  const { server, storage } = await fixture();
  const data = { v: 1, keys: { farm: '汉🌍'.repeat(450000) } }; // >3 MiB, multibyte characters cross chunk boundaries
  assert.ok(new TextEncoder().encode(JSON.stringify(data)).byteLength > 3 * 1024 * 1024);
  const first = await server.progressSave({ game: 'farm', data, base: 0 }, 'alice-device-1');
  assert.equal(first.ok, true);
  assert.deepEqual((await server.progressGet('alice-device-2', 'farm')).data, data);
  const candidates = [data, { v: 1, keys: { farm: data.keys.farm + 'another-device' } }];
  const race = await Promise.all(candidates.map((data, index) => server.progressSave(
    { game: 'farm', data, base: first.updated }, index ? 'alice-device-2' : 'alice-device-1')));
  assert.equal(race.filter(row => row.ok).length, 1);
  const conflict = race.find(row => row.code === 'conflict');
  const winner = candidates[race.findIndex(row => row.ok)];
  assert.deepEqual(conflict.data, winner);
  assert.deepEqual((await server.progressGet('alice-device-1', 'farm')).data, winner);
  const metadata = await storage.get('save:alice:farm');
  assert.ok(metadata.chunks > 1);
  assert.equal(metadata.data, undefined);
});

test('small overwrites, deletion, and account deletion remove obsolete chunks', async () => {
  const { server, storage } = await fixture();
  const large = snapshot('汉'.repeat(100000));
  let saved = await server.progressSave({ game: 'farm', data: large, base: 0 }, 'alice-device-1');
  assert.ok((await storage.list({ prefix: 'savepart:alice:farm:' })).size > 1);
  saved = await server.progressSave({ game: 'farm', data: snapshot('small'), base: saved.updated }, 'alice-device-1');
  assert.equal((await storage.list({ prefix: 'savepart:alice:farm:' })).size, 1);
  await server.progressDelete({ game: 'farm', base: saved.updated }, 'alice-device-1');
  assert.equal((await storage.list({ prefix: 'savepart:alice:farm:' })).size, 0);
  await server.progressSave({ game: 'other', data: large, base: 0 }, 'alice-device-1');
  await server.adminDelete({ name: 'alice' });
  assert.equal((await storage.list({ prefix: 'savepart:alice:' })).size, 0);
});

test('missing chunks produce HTTP 500 on read and CAS conflict, never an empty save', async () => {
  const { server, storage } = await fixture();
  await server.progressSave({ game: 'farm', data: snapshot('large'.repeat(20000)), base: 0 }, 'alice-device-1');
  await storage.delete('savepart:alice:farm:1');
  const read = await server.fetch(new Request('https://arcade.example/api/progress?game=farm&token=alice-device-1'));
  assert.equal(read.status, 500);
  assert.equal((await read.json()).code, 'server');
  const conflict = await server.fetch(new Request('https://arcade.example/api/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer alice-device-1' },
    body: JSON.stringify({ game: 'farm', data: snapshot('stale'), base: 0 }),
  }));
  assert.equal(conflict.status, 500);
  assert.equal((await conflict.json()).code, 'server');
});

test('a failed chunk write rolls back metadata and all earlier chunks in the transaction', async () => {
  const { server, storage } = await fixture();
  const original = snapshot('original');
  const first = await server.progressSave({ game: 'farm', data: original, base: 0 }, 'alice-device-1');
  storage.failPutKey = 'savepart:alice:farm:1';
  await assert.rejects(server.progressSave({
    game: 'farm', data: snapshot('changed'.repeat(40000)), base: first.updated,
  }, 'alice-device-1'), /write unavailable/);
  storage.failPutKey = null;
  const read = await server.progressGet('alice-device-1', 'farm');
  assert.equal(read.updated, first.updated);
  assert.deepEqual(read.data, original);
  assert.equal((await storage.list({ prefix: 'savepart:alice:farm:' })).size, 1);
});

test('JSON request bodies use the 12 MiB UTF-8 bound', async () => {
  const { server } = await fixture();
  const inside = { value: '汉'.repeat(3 * 1024 * 1024) }; // 9 MiB
  const makeRequest = body => new Request('https://arcade.example/api/progress', {
    method: 'POST', body: JSON.stringify(body),
  });
  assert.equal((await server.readJson(makeRequest(inside))).value.length, inside.value.length);
  const outside = { value: '汉'.repeat(4 * 1024 * 1024) }; // JSON envelope pushes beyond 12 MiB
  assert.equal(await server.readJson(makeRequest(outside)), null);
});

test('legacy inline rows read unchanged and upgrade on overwrite; bulk also creates readable chunks', async () => {
  const { server, storage } = await fixture();
  const legacy = { coins: 23, level: 4 };
  await storage.put('save:alice:legacy', { data: legacy, updated: 100, clientAt: 50 });
  assert.deepEqual((await server.progressGet('alice-device-1', 'legacy')).data, legacy);
  assert.deepEqual((await server.progressAll('alice-device-1')).items.legacy.data, legacy);
  assert.equal((await server.progressSave({ game: 'legacy', data: snapshot('new'), base: 100 }, 'alice-device-1')).ok, true);
  assert.equal((await storage.get('save:alice:legacy')).format, 'json-chunks-v1');
  const large = snapshot('汉'.repeat(100000));
  const bulk = await server.progressBulk({ items: { imported: large } }, 'alice-device-1');
  assert.deepEqual(bulk.imported, ['imported']);
  assert.deepEqual((await server.progressGet('alice-device-1', 'imported')).data, large);
});

test('all-save export paginates at 8 MiB without dropping or repeating games', async () => {
  const { server } = await fixture();
  const large = { v: 1, keys: { save: 'x'.repeat(3 * 1024 * 1024) } };
  for (const game of ['a', 'b', 'c']) {
    assert.equal((await server.progressSave({ game, data: large, base: 0 }, 'alice-device-1')).ok, true);
  }
  const first = await server.progressAll('alice-device-1');
  assert.deepEqual(Object.keys(first.items), ['a', 'b']);
  assert.equal(first.hasMore, true);
  assert.equal(first.nextCursor, 'b');
  assert.ok(new TextEncoder().encode(JSON.stringify(first)).byteLength <= 8 * 1024 * 1024);
  const last = await server.progressAll('alice-device-1', first.nextCursor);
  assert.deepEqual(Object.keys(last.items), ['c']);
  assert.equal(last.hasMore, false);
  assert.equal(last.nextCursor, null);
  assert.deepEqual(last.items.c.data, large);
});

test('multiple devices retain sessions, with a strict bound of ten per account', async () => {
  const { server, storage } = await fixture();
  const fresh = await server.issueToken('alice');
  assert.equal((await server.me('alice-device-1')).ok, true);
  assert.equal((await server.me('alice-device-2')).ok, true);
  assert.equal((await server.me(fresh)).ok, true);
  await Promise.all(Array.from({ length: 15 }, () => server.issueToken('alice')));
  const sessions = [...(await storage.list({ prefix: 'tok:' })).values()];
  assert.equal(sessions.filter(value => value.key === 'alice').length, 10);
  assert.equal((await server.me('bob-device')).ok, true);
});

test('password changes revoke every old session while preserving other accounts', async () => {
  const { server, storage } = await fixture();
  const salt = '0123456789abcdef0123456789abcdef';
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|oldpw|arcade-v1'))).toString('hex');
  await storage.put('acc:alice', { name: 'Alice', algo: 'arcade-v1', salt, hash, invited: true });
  const changed = await server.changePassword({ oldPassword: 'oldpw', newPassword: 'newpw' }, 'alice-device-1');
  assert.equal(changed.ok, true);
  assert.equal((await server.me('alice-device-1')).code, 'auth');
  assert.equal((await server.me('alice-device-2')).code, 'auth');
  assert.equal((await server.me(changed.token)).ok, true);
  assert.equal((await server.me('bob-device')).ok, true);
  assert.equal((await server.login({ name: 'Alice', password: 'oldpw' })).code, 'pw');
  assert.equal((await server.login({ name: 'Alice', password: 'newpw' })).ok, true);
});

test('site origin restrictions and gate route remain active', async () => {
  const response = await worker.fetch(new Request('https://arcade.example/api/progress', { headers: { Origin: 'https://unknown.example' } }), {});
  assert.equal(response.status, 403);
  const { server } = await fixture();
  const gate = await server.fetch(new Request('https://arcade.example/api/gate?token=alice-device-1&tz=480'));
  const body = await gate.json();
  assert.equal(body.user.name, 'Alice');
  assert.equal(body.user.invited, true);
});
