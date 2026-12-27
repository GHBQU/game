/* 小宇游戏厅 · 仅处理清单中的公开静态资源。账号、门禁、云存档和联机始终走网络。 */
'use strict';
importScripts('./cache-manifest.js');

const { shell, games } = self.ARCADE_MANIFEST;
const scope = self.registration.scope;
const prefix = 'xy-games-v1:' + new URL(scope).pathname + ':';
const jobs = new Map();
const webID = '60-seconds-web';
const urlFor = path => new URL(path, scope).href;
const nameFor = id => prefix + id + ':' + (id === 'shell' ? shell : games[id]).version;
const routes = new Map();
for (const [id, bundle] of Object.entries({ shell, ...games })) {
  for (const path of Object.keys(bundle.files)) routes.set(urlFor(path), id);
}

function resource(path, file, signal) {
  return new Request(urlFor(path), {
    credentials: 'omit', mode: 'same-origin', redirect: 'error', cache: 'no-cache',
    integrity: 'sha256-' + file[1], signal
  });
}

async function complete(id) {
  const name = nameFor(id);
  if (!await caches.has(name)) return false;
  const keys = await (await caches.open(name)).keys();
  const urls = new Set(keys.map(key => key.url));
  const bundle = id === 'shell' ? shell : games[id];
  return Object.keys(bundle.files).every(path => urls.has(urlFor(path)));
}

// addAll 整批提交。新版安装失败时，旧版及其资源仍由原来的 worker 提供。
async function precache(id, bundle) {
  const cache = await caches.open(nameFor(id));
  await cache.addAll(Object.entries(bundle.files).map(([path, file]) => resource(path, file)));
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const previous = await caches.keys();
  if (!await complete('shell')) await precache('shell', shell);
  for (const [id, bundle] of Object.entries(games)) {
    // 大包只接受用户主动缓存，站点更新不能自动下载数百 MB。
    if (id === webID) continue;
    // 只有已安装的游戏才随新版本更新。正常安装最后写入入口，未完成的目录没有入口。
    const oldName = previous.find(key => key.startsWith(prefix + id + ':') && key !== nameFor(id));
    if (oldName && await caches.match(urlFor('games/' + id + '/index.html'), { cacheName: oldName })) {
      await precache(id, bundle);
    }
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keep = new Set(['shell', ...Object.keys(games)].map(nameFor));
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && !keep.has(name)) await caches.delete(name);
  }
  await self.clients.claim();
})()));

// 游戏包只在全部资源校验、写入后才可读。重新启动 worker 时从实际缓存恢复状态。
const ready = new Set();
let webChecked = false;
async function webStatus() {
  const id = webID;
  const bundle = games[id];
  let bytes = 0, count = 0;
  if (await caches.has(nameFor(id))) {
    const keys = await (await caches.open(nameFor(id))).keys();
    for (const key of keys) {
      const path = key.url.slice(scope.length);
      if (key.url.startsWith(scope) && bundle.files[path]) {
        bytes += bundle.files[path][0];
        count++;
      }
    }
  }
  const full = count === Object.keys(bundle.files).length;
  if (full) ready.add(id);
  else ready.delete(id);
  webChecked = true;
  return { size: bundle.size, installed: full, bytes };
}

async function installed(id) {
  if (id === webID) return webChecked ? ready.has(id) : (await webStatus()).installed;
  const ok = !jobs.has(id) && await complete(id) && !jobs.has(id);
  if (ok) ready.add(id);
  else ready.delete(id);
  return ok;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.cache === 'no-store' ||
      request.headers.has('Authorization') || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  // 只匹配静态路径。目录导航与 index.html 使用同一份缓存，启动参数仍保留在地址栏。
  if (url.search && request.mode !== 'navigate' && !/^\?v=[\w.-]+$/.test(url.search)) return;
  url.search = ''; url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  const id = routes.get(url.href);
  if (!id) return;
  event.respondWith((async () => {
    try {
      if (id === 'shell' || ready.has(id) || await installed(id)) {
        const hit = await caches.match(url.href, { cacheName: nameFor(id), ignoreVary: true });
        if (hit) {
          if (id === webID && request.mode === 'navigate' && url.href === urlFor(games[id].entry)) return localWebPage(hit);
          return hit;
        }
        ready.delete(id);
      }
    } catch (_) { /* 浏览器限制了存储时仍允许在线访问 */ }
    return fetch(request);
  })());
});

async function download(id, job, port) {
  const bundle = games[id];
  const name = nameFor(id);
  const entry = 'games/' + id + '/index.html';
  const files = Object.keys(bundle.files).filter(path => path !== entry);
  const { signal } = job;
  let bytes = 0;
  const cache = await caches.open(name);
  async function save(path) {
    const file = bundle.files[path];
    const response = await fetch(resource(path, file, signal));
    if (!response.ok || response.status !== 200) throw new Error('http');
    await cache.put(urlFor(path), response);
    bytes += file[0];
    port.postMessage({ bytes, total: bundle.size });
  }
  try {
    // 限制并发；失败或取消先停止其余请求，再统一清理半成品。
    async function next() {
      while (files.length && !signal.aborted) await save(files.shift());
    }
    const workers = Array.from({ length: Math.min(files.length, 4) }, next);
    try { await Promise.all(workers); }
    catch (error) { job.abort(); await Promise.allSettled(workers); throw error; }
    await save(entry);
    if (!await complete(id) || signal.aborted) throw new Error('incomplete');
    ready.add(id);
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
}

// 《60 秒》有数千个文件。每次消息只处理一批，避免浏览器终止超长的后台任务。
// 每个文件写入前对照仓库的 blob 标识，重试时只需补缺失文件。
async function verifiedFile(path, [size, oid], signal) {
  const response = await fetch(urlFor(path), {
    mode: 'same-origin', redirect: 'error', credentials: 'omit', cache: 'no-cache', signal
  });
  if (response.status !== 200) throw new Error('http');
  const data = await response.arrayBuffer();
  if (data.byteLength !== size) throw new Error('size');
  const header = new TextEncoder().encode('blob ' + size + '\0');
  const blob = new Uint8Array(header.length + size);
  blob.set(header);
  blob.set(new Uint8Array(data), header.length);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', blob));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== oid) throw new Error('checksum');
  return new Response(data, { headers: { 'Content-Type': response.headers.get('Content-Type') || 'application/octet-stream' } });
}

async function saveWebBatch(id, job, port) {
  const bundle = games[id];
  const { entry, files } = bundle;
  const cache = await caches.open(nameFor(id));
  const present = new Set((await cache.keys()).map(key => key.url));
  const missing = [];
  let bytes = 0;
  for (const name of Object.keys(files)) {
    if (present.has(urlFor(name))) bytes += files[name][0];
    else if (name !== entry) missing.push(name);
  }
  const report = () => port.postMessage({ bytes, total: bundle.size });
  report();
  const storage = await self.navigator.storage?.estimate?.().catch(() => null);
  if (storage?.quota && storage.quota - storage.usage < bundle.size - bytes) throw new Error('quota');

  const until = Date.now() + 45000;
  const batch = missing.slice(0, 96);
  const { signal } = job;
  async function save(path) {
    for (let attempt = 0; ; attempt++) {
      let response;
      try { response = await verifiedFile(path, files[path], signal); }
      catch (error) {
        if (attempt >= 2 || signal.aborted || !self.navigator.onLine) throw error;
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
        continue;
      }
      if (signal.aborted) throw new Error('aborted');
      await cache.put(urlFor(path), response);
      bytes += files[path][0];
      report();
      return;
    }
  }
  async function next() {
    while (!signal.aborted && batch.length && Date.now() < until) await save(batch.shift());
  }
  const workers = Array.from({ length: Math.min(6, batch.length) }, next);
  try { await Promise.all(workers); }
  catch (error) { job.abort(); await Promise.allSettled(workers); throw error; }
  if (signal.aborted) throw new Error('aborted');
  if (batch.length || missing.length > 96) return { more: true };
  // 入口最后写入。未完成的包只支持续传，不作为离线资源使用。
  if (!present.has(urlFor(entry))) await save(entry);
  if (signal.aborted || !await complete(id)) throw new Error('incomplete');
  ready.add(id);
  return { more: false };
}

// 安装后的游戏页面用站内相对路径引用缓存，避免其 <base> 仍把请求指向 CDN。
// 仅修改本次导航的响应，保留已校验的原始文件以及未安装时的在线加载策略。
async function localWebPage(hit) {
  const html = (await hit.text()).replace('https://cdn.jsdelivr.net/gh/GHBQU/game@main/docs/games/60-seconds-reatomized/web/', './');
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function command(type, id, port) {
  if (type === 'status') {
    const catalog = {};
    await Promise.all(Object.keys(games).map(async key => {
      catalog[key] = key === webID ? await webStatus() : { size: games[key].size, installed: await installed(key) };
    }));
    return catalog;
  }
  if (!Object.hasOwn(games, id)) throw new Error('unknown');
  if (type === 'cancel' || type === 'pause') {
    const job = jobs.get(id);
    if (job) { job.interrupted = type; job.abort(); }
    return;
  }
  if (jobs.has(id)) throw new Error('busy');
  if (type === 'remove') {
    ready.delete(id);
    await caches.delete(nameFor(id));
    return;
  }
  if (type !== 'install') throw new Error('unknown');
  const job = new AbortController();
  jobs.set(id, job);
  const timeout = setTimeout(() => job.abort(), 120000);
  try {
    if (!await complete('shell')) await precache('shell', shell);
    if (id === webID) return await saveWebBatch(id, job, port);
    if (await complete(id)) { ready.add(id); return; }
    ready.delete(id);
    await caches.delete(nameFor(id));
    await download(id, job, port);
  } catch (error) {
    if (job.interrupted === 'pause') throw new Error('paused');
    if (job.interrupted === 'cancel') {
      if (id === webID) await caches.delete(nameFor(id));
      throw new Error('cancelled');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    jobs.delete(id);
  }
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || !event.data || !event.source || !event.source.url.startsWith(scope)) return;
  const { type, id } = event.data;
  event.waitUntil((async () => {
    try {
      const result = await command(type, id, port);
      port.postMessage({ done: true, result });
      if ((type === 'install' && !result?.more) || type === 'remove') {
        for (const client of await self.clients.matchAll({ type: 'window' })) {
          if (client.id !== event.source.id) client.postMessage({ type: 'xy-cache-changed' });
        }
      }
    } catch (error) {
      port.postMessage({ done: true, error: error.name === 'QuotaExceededError' ? 'quota' : error.message });
    } finally { port.close(); }
  })());
});
