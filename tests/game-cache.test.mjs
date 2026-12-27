import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { manifest } from '../tools/cache-manifest.js';

const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { shell, games } = manifest(root);
const scope = 'https://arcade.test/subdir/';
const absolute = file => new URL(file, scope).href;

test('only the eleven installable games and their public runtime files are bundled', () => {
  assert.deepEqual(Object.keys(games).sort(), [
    'emberwatch', 'ip-please', 'ipo-please', 'maze-echo', 'night-survivors',
    'night-survivors-classic', 'paper-hero', 'starfield-farm', 'starfield-story',
    'super-kart-8', 'void-survivors'
  ]);
  for (const file of Object.keys(shell.files)) assert.doesNotMatch(file, /^games\//);
  for (const [id, game] of Object.entries(games)) {
    const dir = 'games/' + id + '/';
    assert.ok(game.files[dir + 'index.html'], id);
    for (const file of Object.keys(game.files)) assert.ok(file.startsWith(dir), file);
  }
  for (const bundle of [shell, ...Object.values(games)]) {
    for (const file of Object.keys(bundle.files)) {
      assert.doesNotMatch(file, /(^|\/)(api|tools|media|server|60-seconds-reatomized|\.\.)(\/|$)|endpoint\.json|[:?#]/);
    }
  }
});

test('each entry can load all local scripts, deferred game scripts and styles from its bundle plus the shell', () => {
  for (const bundle of [shell, ...Object.values(games)]) {
    for (const page of Object.keys(bundle.files).filter(file => file.endsWith('.html'))) {
      const refs = read(page).matchAll(/<(?:script|link)\b[^>]*?\s(?:src|data-src|href)=["']([^"']+)["']/gi);
      for (const [, ref] of refs) {
        const url = new URL(ref, absolute(page));
        if (url.origin !== new URL(scope).origin) continue;
        assert.ok(url.href.startsWith(scope), page + ' → ' + ref);
        const file = url.pathname.slice(new URL(scope).pathname.length);
        assert.ok(bundle.files[file] || shell.files[file], page + ' → ' + file);
      }
    }
  }
  for (const file of ['forest.webp', 'ember-pixel.woff', 'forest-bold.woff', 'forest-sans.woff']) {
    assert.ok(games.emberwatch.files['games/emberwatch/assets/' + file], file);
  }
  const sprites = 'games/paper-hero/assets/sprites/';
  const names = fs.readdirSync(path.join(root, sprites)).filter(file => file.endsWith('.png'));
  assert.ok(names.includes('hero.png') && names.includes('player4.png'));
  for (const file of names) assert.ok(games['paper-hero'].files[sprites + file], file);
  assert.ok(games['starfield-farm'].files['games/starfield-farm/classic.html']);
  assert.ok(games['super-kart-8'].files['games/super-kart-8/lib/three.min.js']);
});

test('file sizes and SHA-256 integrity values cover the exact bytes on disk', () => {
  for (const bundle of [shell, ...Object.values(games)]) {
    let total = 0;
    for (const [file, metadata] of Object.entries(bundle.files)) {
      const bytes = fs.readFileSync(path.join(root, file));
      total += bytes.length;
      assert.deepEqual(metadata, [bytes.length, createHash('sha256').update(bytes).digest('base64')], file);
    }
    assert.equal(bundle.size, total);
    assert.match(bundle.version, /^[0-9a-f]{16}$/);
  }
});

test('checked-in source manifest is current', () => {
  const self = {};
  vm.runInNewContext(read('cache-manifest.js'), { self });
  assert.deepEqual(structuredClone(self.ARCADE_MANIFEST), { shell, games }, 'Run node tools/cache-manifest.js after editing static files');
});

// Exercise the actual fetch listener against in-memory cache keys. No network or persistent storage.
function worker(missing) {
  const listeners = new Map();
  const self = {
    registration: { scope }, location: new URL('sw.js', scope),
    addEventListener(type, fn) { listeners.set(type, fn); }
  };
  const urls = new Set(Object.keys({ ...shell.files, ...games.emberwatch.files })
    .filter(file => file !== missing).map(absolute));
  const caches = {
    async has() { return true; },
    async open() { return { async keys() { return Array.from(urls, url => ({ url })); } }; },
    async match(url) { return urls.has(url) ? url : undefined; }
  };
  vm.runInNewContext(read('sw.js'), {
    self, URL, caches, fetch: async () => 'network',
    importScripts(src) {
      assert.equal(absolute(src), absolute('cache-manifest.js'));
      self.ARCADE_MANIFEST = { shell, games };
    }
  });
  return (file, { headers, ...options } = {}) => {
    let result;
    const request = { url: absolute(file), method: 'GET', headers: new Headers(headers), ...options };
    listeners.get('fetch')({ request, respondWith(response) { result = response; } });
    return result;
  };
}

test('scoped directory navigation and versioned assets resolve to the local static files', async () => {
  const route = worker();
  assert.equal(await route('./', { mode: 'navigate' }), absolute('index.html'));
  assert.equal(await route('assets/steam.js?v=20261226'), absolute('assets/steam.js'));
  assert.equal(await route('games/emberwatch/', { mode: 'navigate' }), absolute('games/emberwatch/index.html'));
  assert.equal(await route('games/emberwatch/engine.js'), absolute('games/emberwatch/engine.js'));
  const partial = worker('games/emberwatch/engine.js');
  assert.equal(await partial('games/emberwatch/'), 'network');
});

test('no interception of external, dynamic, private, partial or non-GET requests', () => {
  const route = worker();
  for (const file of [
    'https://elsewhere.test/subdir/arcade.js', '/arcade.js', '/api/gate',
    'api/me', 'api/login', 'api/progress?game=emberwatch', 'api/progress/list',
    'games/paper-hero/endpoint.json', 'games/60-seconds-reatomized/web/',
    'games/ipo-please/tools/playtest.js', 'arcade.js?v=2&other=1', 'unknown.js'
  ]) assert.equal(route(file), undefined, file);
  for (const options of [
    { method: 'POST' }, { method: 'HEAD' }, { cache: 'no-store' },
    { headers: { authorization: 'Bearer test' } }, { headers: { Range: 'bytes=0-99' } }
  ]) assert.equal(route('arcade.js', options), undefined, JSON.stringify(options));
});
