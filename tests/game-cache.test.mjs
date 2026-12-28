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
const web = games['60-seconds-web'];
const webRoot = 'games/60-seconds-reatomized/web/';
const scope = 'https://arcade.test/subdir/';
const absolute = file => new URL(file, scope).href;

test('all fourteen games and their public runtime files are bundled', () => {
  assert.deepEqual(Object.keys(games).sort(), [
    '60-seconds-web', 'cloudline', 'emberwatch', 'ip-please', 'ipo-please', 'maze-echo', 'night-survivors',
    'night-survivors-classic', 'paper-hero', 'starfield-farm', 'starfield-story',
    'super-kart-8', 'void-survivors', 'yuanwang'
  ]);
  for (const file of Object.keys(shell.files)) assert.doesNotMatch(file, /^games\//);
  for (const [id, game] of Object.entries(games)) {
    const dir = game === web ? webRoot : 'games/' + id + '/';
    assert.ok(game.files[dir + 'index.html'], id);
    for (const file of Object.keys(game.files)) assert.ok(file.startsWith(dir), file);
  }
  for (const bundle of [shell, ...Object.values(games)]) {
    for (const file of Object.keys(bundle.files)) {
      assert.doesNotMatch(file, /(^|\/)(api|tools|media|server|Audio|\.\.)(\/|$)|endpoint\.json|[:?#]/);
    }
  }
});

test('each entry can load all local scripts, deferred game scripts and styles from its bundle plus the shell', () => {
  for (const bundle of [shell, ...Object.values(games)]) {
    for (const page of Object.keys(bundle.files).filter(file => file.endsWith('.html'))) {
      if (bundle === web && !fs.existsSync(path.join(root, page))) continue; // sparse checkout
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

test('optional web bundle covers the menu, both texture variants, all houses and no download package', () => {
  assert.equal(web.entry, webRoot + 'index.html');
  for (const key of ['css/main.css', 'css/house.css', 'css/shelter.css', 'src/tables.js',
    'vendor/rapier.min.js', 'vendor/three.min.js', 'assets/actors/actors.js', 'assets/world/world.js',
    'assets/MenuSprites/Icon_512x512.png']) assert.ok(web.files[webRoot + key], key);
  for (const [prefix, count] of [['house', 20], ['compact-', 5], ['textures-', 13]]) {
    for (let i = 1; i <= count; i++) assert.ok(web.files[webRoot + 'assets/world/' + prefix + i + '.js']);
  }
  assert.equal(Object.keys(web.files).filter(name => name.includes('/Fonts/')).length, 5);
  assert.ok(web.size > 500000000);
  for (const file of Object.keys(web.files)) {
    assert.doesNotMatch(file, /\/(data|scripts|docs|Audio)\/|\.wav$|\.mjs$|\.apk$|\.tar\.gz$/);
  }
});

test('file sizes and integrity values match the checked-out resources', () => {
  for (const bundle of [shell, ...Object.values(games)]) {
    let total = 0;
    for (const [file, metadata] of Object.entries(bundle.files)) {
      total += metadata[0];
      if (bundle === web) {
        assert.match(metadata[1], /^[0-9a-f]{40}$/);
        if (!fs.existsSync(path.join(root, web.entry))) continue;
      }
      const bytes = fs.readFileSync(path.join(root, file));
      const checksum = bundle === web
        ? createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
        : createHash('sha256').update(bytes).digest('base64');
      assert.deepEqual(metadata, [bytes.length, checksum], file);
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
function worker(missing, withWeb = false) {
  const listeners = new Map();
  const self = {
    registration: { scope }, location: new URL('sw.js', scope),
    addEventListener(type, fn) { listeners.set(type, fn); }
  };
  const urls = new Set(Object.keys({ ...shell.files, ...games.emberwatch.files, ...(withWeb ? web.files : {}) })
    .filter(file => file !== missing).map(absolute));
  const caches = {
    async has() { return true; },
    async open() { return { async keys() { return Array.from(urls, url => ({ url })); } }; },
    async match(url) {
      if (withWeb && url === absolute(web.entry)) return new Response('base.href="https://cdn.jsdelivr.net/gh/GHBQU/game@main/docs/games/60-seconds-reatomized/web/";');
      return urls.has(url) ? url : undefined;
    }
  };
  vm.runInNewContext(read('sw.js'), {
    self, URL, Response, caches, fetch: async () => 'network',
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

test('web cache only serves complete packages and uses relative resources for a cached navigation', async () => {
  const path = webRoot + 'src/tables.js';
  assert.equal(await worker()(webRoot), 'network');
  assert.equal(await worker(path, true)(webRoot), 'network');
  const route = worker(null, true);
  assert.equal(await route(path), absolute(path));
  const page = await route(webRoot, { mode: 'navigate' });
  assert.equal(await page.text(), 'base.href="./";');
});

test('no interception of external, dynamic, private, partial or non-GET requests', () => {
  const route = worker();
  for (const file of [
    'https://elsewhere.test/subdir/arcade.js', '/arcade.js', '/api/gate',
    'api/me', 'api/login', 'api/progress?game=emberwatch', 'api/progress/list',
    'games/paper-hero/endpoint.json', 'games/60-seconds-reatomized/', webRoot + 'assets/Audio/Menu/IntroTheme.wav',
    'games/ipo-please/tools/playtest.js', 'arcade.js?v=2&other=1', 'unknown.js'
  ]) assert.equal(route(file), undefined, file);
  for (const options of [
    { method: 'POST' }, { method: 'HEAD' }, { cache: 'no-store' },
    { headers: { authorization: 'Bearer test' } }, { headers: { Range: 'bytes=0-99' } }
  ]) assert.equal(route('arcade.js', options), undefined, JSON.stringify(options));
});

test('web download verifies files, resumes after failure and publishes the entry last', async () => {
  const entry = web.entry, first = webRoot + 'css/main.css', second = webRoot + 'src/tables.js';
  const files = Object.fromEntries([entry, first, second].map(name => [
    name, [name.length, createHash('sha1').update('blob ' + name.length + '\0' + name).digest('hex')]
  ]));
  const saved = new Map(), fetched = [];
  let corrupt = true;
  const self = {
    registration: { scope }, location: new URL('sw.js', scope), navigator: { onLine: false },
    addEventListener() {}
  };
  const caches = {
    has: async () => true,
    open: async () => ({
      keys: async () => Array.from(saved.keys(), url => ({url})),
      put: async (url, response) => { saved.set(url, response); }
    })
  };
  const context = vm.createContext({
    self, URL, Response, caches, crypto: globalThis.crypto, TextEncoder, AbortController, setTimeout,
    importScripts() { self.ARCADE_MANIFEST = { shell, games: { '60-seconds-web': { ...web, entry, files } } }; },
    fetch: async url => {
      fetched.push(url);
      const name = url.slice(scope.length);
      if (name === second && corrupt) {
        // Let the first concurrent write finish before this equal-length mismatch.
        await new Promise(resolve => setImmediate(resolve));
        return new Response('x'.repeat(name.length));
      }
      return new Response(name);
    }
  });
  vm.runInContext(read('sw.js'), context);
  const run = () => vm.runInContext('saveWebBatch(webID, new AbortController(), {postMessage() {}})', context);
  await assert.rejects(run(), /checksum/);
  assert.deepEqual([...saved.keys()], [absolute(first)]);
  corrupt = false;
  assert.equal((await run()).more, false);
  assert.deepEqual([...saved.keys()], [absolute(first), absolute(second), absolute(entry)]);
  assert.equal(fetched.filter(url => url === absolute(first)).length, 1);
});
