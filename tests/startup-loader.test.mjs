import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const code = fs.readFileSync(path.join(root, 'arcade-game.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
function harness({ readyState = 'complete', templates = [], cloud = Promise.resolve(), blocked = false } = {}) {
  const events = new Map(), requests = [], messages = [];
  let ctx;
  function element(tag) {
    return {
      tagName: tag.toUpperCase(), style: {}, children: [],
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, fn) { this[name] = fn; },
      appendChild(child) { this.children.push(child); },
      remove() { this.removed = true; }
    };
  }
  const document = {
    readyState,
    addEventListener(name, fn) { events.set(name, fn); },
    createElement: element,
    querySelectorAll(selector) {
      assert.equal(selector, 'script[type="text/arcade-game"]');
      return templates.map(({ src, text }) => ({
        getAttribute(name) { return name === 'data-src' ? src || null : null; },
        textContent: text || ''
      }));
    },
    body: {
      appendChild(node) {
        if (node.tagName === 'SCRIPT') {
          if (node.src) requests.push(node);
          else vm.runInContext(node.textContent, ctx);
        } else messages.push(node);
      }
    }
  };
  ctx = vm.createContext({ document, Promise, __SITE_BLOCKED: blocked,
    ArcadeProgress: { ready: cloud }, CustomEvent: class { constructor(type) { this.type = type; } },
    dispatchEvent(event) { events.get(event.type)?.(event); }, console: { error() {} }, location: { reload() {} } });
  ctx.window = ctx;
  vm.runInContext(code, ctx);
  return { ctx, events, requests, messages, document };
}

test('waits for both cloud restoration and DOM before running game scripts', async () => {
  const cloud = deferred();
  const h = harness({ readyState: 'loading', cloud: cloud.promise,
    templates: [{ text: 'window.loadedSave = "restored";' }] });
  cloud.resolve();
  await tick();
  assert.equal(h.ctx.loadedSave, undefined);
  h.document.readyState = 'interactive';
  h.events.get('DOMContentLoaded')();
  await h.ctx.ArcadeGame.ready;
  assert.equal(h.ctx.loadedSave, 'restored');
  assert.equal(h.ctx.ArcadeGame.status, 'ready');
  assert.equal(h.messages[0].removed, true);
});

test('preserves external dependency order and shared global lexical bindings', async () => {
  const cloud = deferred();
  const h = harness({ cloud: cloud.promise, templates: [
    { src: 'dependency.js' }, { text: 'window.answer = restoredLevel + 1;' },
    { src: 'boot.js' }, { text: 'window.finished = true;' }
  ] });
  let readyEvents = 0;
  h.events.set('arcade:game-ready', () => { readyEvents++; assert.equal(h.ctx.finished, true); });
  await tick();
  assert.equal(h.requests.length, 0);
  cloud.resolve();
  await tick();
  assert.deepEqual(h.requests.map(node => node.src), ['dependency.js']);
  assert.equal(h.ctx.answer, undefined);
  vm.runInContext('const restoredLevel = 41;', h.ctx);
  h.requests[0].onload();
  await tick();
  assert.equal(h.ctx.answer, 42);
  assert.deepEqual(h.requests.map(node => node.src), ['dependency.js', 'boot.js']);
  assert.equal(h.requests[0].async, false);
  assert.equal(h.ctx.finished, undefined);
  h.requests[1].onload();
  await h.ctx.ArcadeGame.ready;
  assert.equal(h.ctx.finished, true);
  assert.equal(readyEvents, 1);
});

test('shows retry and stops following scripts on a missing asset', async () => {
  const h = harness({ templates: [{ src: 'missing.js' }, { text: 'window.started = true;' }] });
  await tick();
  h.requests[0].onerror();
  await h.ctx.ArcadeGame.ready;
  assert.equal(h.ctx.ArcadeGame.status, 'error');
  assert.equal(h.ctx.started, undefined);
  assert.match(h.messages[0].textContent, /missing.js/);
  assert.equal(h.messages[0].children[0].textContent, '重试');
});

test('preserves the site lock without executing gameplay', async () => {
  const h = harness({ blocked: true, templates: [{ text: 'window.started = true;' }] });
  await h.ctx.ArcadeGame.ready;
  assert.equal(h.ctx.ArcadeGame.status, 'blocked');
  assert.equal(h.ctx.started, undefined);
});

test('Cloudline restores the captain before boot even if the page has already loaded', async () => {
  const html = fs.readFileSync(path.join(root, 'games/cloudline/index.html'), 'utf8');
  const key = 'cloudline_save_v2';
  assert.match(html, /data-game="cloudline" data-keys="cloudline_save_v2"/);
  const templates = [...html.matchAll(/<script type="text\/arcade-game">([\s\S]*?)<\/script>/g)]
    .map(([, text]) => ({ text }));
  const cloud = deferred();
  const h = harness({ readyState: 'complete', cloud: cloud.promise, templates });
  const reads = [], timers = [];
  h.ctx.console.warn = () => {};
  h.ctx.addEventListener = (type, fn) => h.events.set(type, fn);
  h.ctx.performance = { now: () => 0 };
  h.ctx.setTimeout = fn => timers.push(fn);
  h.document.getElementById = () => ({});
  h.ctx.localStorage = { getItem(name) {
    reads.push(name);
    return JSON.stringify({ captain: '云港机长', voice: false, fleet: ['c172', 'atr72'] });
  } };
  await tick();
  assert.deepEqual(reads, []);
  assert.equal(timers.length, 0);
  cloud.resolve();
  await h.ctx.ArcadeGame.ready;
  assert.equal(h.ctx.ArcadeGame.status, 'ready', h.messages[0].textContent);
  assert.deepEqual(reads, [key]);
  assert.equal(vm.runInContext('profile.captain', h.ctx), '云港机长');
  assert.equal(vm.runInContext('PA.voice', h.ctx), false);
  assert.equal(vm.runInContext('profile.fleet.length', h.ctx), 2);
  assert.equal(timers.length, 1, 'boot scheduled without another window load event');
});

test('every playable source page gates all gameplay scripts', () => {
  const games = fs.readdirSync(path.join(root, 'games')).filter(name => name !== '60-seconds-reatomized');
  const pages = games.map(name => path.join(root, 'games', name, 'index.html'));
  pages.push(path.join(root, 'games/starfield-farm/classic.html'));
  assert.equal(pages.length, 14);
  for (const page of pages) {
    const html = fs.readFileSync(page, 'utf8');
    const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
    const tracker = tags.findIndex(match => /src="\.\.\/\.\.\/arcade-progress\.js"/.test(match[1]));
    assert.ok(tracker >= 0, page + ' has cloud tracker');
    assert.doesNotMatch(tags[tracker][1], /\bdefer\b/, page + ' tracker installs immediately');
    const following = tags.slice(tracker + 1);
    assert.ok(following.some(match => /type="text\/arcade-game"/.test(match[1])), page + ' has gated scripts');
    assert.equal(following.filter(match => /src="\.\.\/\.\.\/arcade-game\.js"/.test(match[1])).length, 1);
    for (const match of following) {
      if (/src="\.\.\/\.\.\/arcade-game\.js"/.test(match[1])) continue;
      assert.match(match[1], /type="text\/arcade-game"/, page + ' waits for restore');
      assert.doesNotMatch(match[1], /\ssrc=/, page + ' does not fetch inert external scripts');
    }
  }
});
