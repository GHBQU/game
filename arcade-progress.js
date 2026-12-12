/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* 游戏厅云存档：Cloudflare Worker 为远端，localStorage 为按账号隔离的离线缓存。
 * 游戏脚本由 arcade-game.js 在 ready 完成后按顺序启动。
 */
(function () {
  'use strict';
  if (window.__SITE_BLOCKED) return;
  var SELF = document.currentScript;
  function attr(name) { return SELF ? String(SELF.getAttribute(name) || '').trim() : ''; }
  function list(name) { return attr(name).split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  var GAME = attr('data-game');
  var KEYS = list('data-keys'), PREFIXES = list('data-prefix'), EXCLUDES = list('data-exclude');
  var API = attr('data-api') || 'https://arcade.ghbqu.dpdns.org';
  API = API.replace(/\/+$/, '');
  var K_SESSION = 'arcade.session.v1', ROOT = 'arcadeprog.v2.' + GAME;
  var K_OWNER = ROOT + '.owner', K_BACKUP = 'arcadeprog.backup.' + GAME;
  var rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem, rawClear = Storage.prototype.clear;
  var storage = window.localStorage;
  function read(key, fallback) {
    try { var value = storage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { rawSet.call(storage, key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function session() { var s = read(K_SESSION, null); return s && s.token ? s : null; }
  function identity(s) { return API + '|' + (s ? String(s.name || s.token).toLowerCase() : 'guest'); }
  function inScope(key) {
    key = String(key);
    if (EXCLUDES.some(function (p) { return key.indexOf(p) === 0; })) return false;
    return KEYS.indexOf(key) >= 0 || PREFIXES.some(function (p) { return key.indexOf(p) === 0; });
  }
  function snapshot() {
    var out = Object.create(null);
    for (var i = 0; i < storage.length; i++) {
      var key = storage.key(i);
      if (inScope(key)) out[key] = storage.getItem(key);
    }
    return out;
  }
  function scoped(keys) {
    var out = Object.create(null);
    Object.keys(keys || {}).forEach(function (key) {
      if (inScope(key) && typeof keys[key] === 'string') out[key] = keys[key];
    });
    return out;
  }
  function same(a, b) {
    var keys = Object.keys(a || {});
    return keys.length === Object.keys(b || {}).length && keys.every(function (k) { return a[k] === b[k]; });
  }
  function replace(keys) {
    var want = scoped(keys), current = snapshot();
    Object.keys(current).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(want, k)) rawRemove.call(storage, k); });
    Object.keys(want).forEach(function (k) { rawSet.call(storage, k, want[k]); });
  }
  var owner = identity(session()), cacheKey = ROOT + '.cache.' + encodeURIComponent(owner);
  var stateKey = ROOT + '.state.' + encodeURIComponent(owner);
  var previousOwner = read(K_OWNER, null), cached = read(cacheKey, null);
  var meta = read(stateKey, null) || cached && cached.meta || { updated: 0, dirty: false };
  // 第一次升级沿用旧缓存；此后换账号仅装载该账号自己的缓存。
  if (previousOwner && previousOwner !== owner) {
    replace(cached && cached.keys || {});
  } else if (!cached && !previousOwner) {
    var legacy = read('arcadeprog.meta.' + GAME, {});
    meta.updated = Number(legacy.updated) || 0;
    meta.dirty = Object.keys(snapshot()).length > 0;
  }
  if (previousOwner === owner && (!cached || !same(snapshot(), cached.keys))) meta.dirty = true;
  write(K_OWNER, owner);
  var status = 'idle', listeners = [], timer = null, retryTimer = null, retries = 0;
  var flight = null, dirty = !!meta.dirty, generation = 0, initialized = false, switched = false;
  function persist() {
    meta.dirty = dirty;
    // 大型地图可能占满缓存额度；小版本记录必须独立保留，避免离线新档被旧云档覆盖。
    write(stateKey, meta);
    write(cacheKey, { meta: meta, keys: snapshot() });
  }
  persist();
  function emit(next) {
    status = next; client.status = next;
    listeners.forEach(function (fn) { try { fn(next, client); } catch (e) {} });
  }
  function toast(message) {
    if (attr('data-toast') === '0' || !document.body) return;
    var el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:10px 14px;border-radius:10px;background:#202229;color:white;font:13px/1.5 sans-serif;max-width:75vw';
    el.textContent = message; document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }
  function backup(keys, why) {
    if (Object.keys(keys).length) write(K_BACKUP + '.' + encodeURIComponent(owner), { at: Date.now(), why: why, keys: keys });
  }
  function backupRecord() { return read(K_BACKUP + '.' + encodeURIComponent(owner), null); }
  function accountChanged() {
    if (identity(session()) === owner || switched) return false;
    switched = true; clearTimeout(timer); clearTimeout(retryTimer);
    // 当前游戏仍持有旧账号的内存状态，刷新后才能切换到新账号。
    location.reload(); return true;
  }
  function active() { return !switched && identity(session()) === owner; }
  function retry() {
    clearTimeout(retryTimer);
    if (!session() || !active()) return;
    retryTimer = setTimeout(function () { sync(); }, Math.min(30000, 1500 * Math.pow(2, retries++)));
  }
  function request(path, body, keepalive) {
    var s = session(), controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
    var options = { cache: 'no-store', credentials: 'omit', headers: { Authorization: 'Bearer ' + s.token } };
    if (controller) options.signal = controller.signal;
    if (body !== undefined) {
      options.method = 'POST'; options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
      // fetch keepalive 的浏览器预算约 64 KiB，大存档依靠持久缓存下次补传。
      if (keepalive && new TextEncoder().encode(options.body).byteLength < 60000) options.keepalive = true;
    }
    return fetch(API + '/api' + path, options).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).finally(function () { clearTimeout(timeout); });
  }
  function failed(result) {
    if (!active()) return;
    if (result && result.code === 'auth') { emit('auth'); toast('云存档登录已失效，请回游戏厅重新登录；本机进度已保留'); return; }
    emit(result && (result.code === 'big' || result.code === 'data') ? 'error' : 'offline');
    if (status === 'offline') retry();
    else toast(result.msg || '云存档保存失败，本机进度已保留');
  }
  function applyRemote(row, conflict) {
    var remote = scoped(row.data && row.data.keys || {}), current = snapshot();
    var changed = !same(current, remote);
    if (changed) { backup(current, conflict ? 'conflict' : 'remote'); replace(remote); }
    meta.updated = Number(row.updated) || 0; dirty = false; persist();
    emit(conflict ? 'conflict' : changed ? 'restored' : 'synced');
    if (changed && initialized) {
      toast(conflict ? '其他设备更新了存档，正在恢复云端进度' : '已恢复云端进度');
      switched = true; setTimeout(function () { location.reload(); }, 100);
    }
  }
  function upload(keepalive) {
    if (!dirty || !session() || !active()) return Promise.resolve(null);
    var sent = snapshot(), sentGeneration = generation;
    return request('/progress', { game: GAME, data: { v: 1, keys: sent }, base: meta.updated || 0 }, keepalive).then(function (row) {
      if (!active()) return null;
      if (!row || !row.ok) {
        if (row && row.code === 'conflict') applyRemote(row, true);
        else failed(row);
        return row;
      }
      meta.updated = row.updated; dirty = generation !== sentGeneration;
      persist(); retries = 0; emit(dirty ? 'pending' : 'synced');
      return row;
    });
  }
  function exclusive(operation) {
    if (flight) return flight;
    flight = Promise.resolve().then(operation).catch(function () { failed(); return null; }).finally(function () {
      flight = null;
      if (dirty && active() && session() && status !== 'offline' && status !== 'auth' && status !== 'error') schedule();
    });
    return flight;
  }
  function sync() {
    if (!session() || !active()) { if (!session()) emit('anon'); return Promise.resolve(null); }
    return exclusive(function () {
      emit('loading');
      return request('/progress?game=' + encodeURIComponent(GAME)).then(function (row) {
        if (!active()) return null;
        if (!row || !row.ok) { failed(row); return null; }
        if (row.data !== null && (!row.data || !row.data.keys ||
            typeof row.data.keys !== 'object' || Array.isArray(row.data.keys) ||
            Object.keys(row.data.keys).some(function (k) { return typeof row.data.keys[k] !== 'string'; }))) {
          failed({ code: 'data', msg: '云存档格式无法识别，本机进度已保留' }); return null;
        }
        var remote = scoped(row.data && row.data.keys || {}), local = snapshot();
        var version = Number(row.updated) || 0;
        if (version !== (meta.updated || 0)) {
          // 新设备或其他设备更新：云端优先，本机覆盖前保留可恢复备份。
          applyRemote(row, dirty && !!meta.updated);
          return row;
        }
        if (same(local, remote)) {
          dirty = false; persist(); retries = 0; emit('synced'); return row;
        }
        if (dirty || !version) { dirty = true; persist(); return upload(false); }
        applyRemote(row, false); return row;
      });
    });
  }
  function push(keepalive) {
    if (!initialized) return client.ready.then(function () { return push(keepalive); });
    if (!session() || !active()) return Promise.resolve(null);
    return exclusive(function () { return upload(keepalive); });
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(function () { push(false); }, 1500); }
  function changed(key) {
    if (key === K_SESSION) { accountChanged(); return; }
    if (!inScope(key) || !active()) return;
    generation++; dirty = true; persist(); emit('pending');
    if (initialized && session()) schedule();
  }
  Storage.prototype.setItem = function (key, value) {
    rawSet.call(this, key, value); if (this === storage) changed(String(key));
  };
  Storage.prototype.removeItem = function (key) {
    rawRemove.call(this, key); if (this === storage) changed(String(key));
  };
  Storage.prototype.clear = function () {
    var before = this === storage ? snapshot() : null;
    rawClear.call(this);
    if (before) {
      // clear 也会清会话，保留原账号的空快照待下次登录同步。
      generation++; dirty = true; persist(); accountChanged();
    }
  };
  var client = window.ArcadeProgress = {
    game: GAME, keys: KEYS, prefixes: PREFIXES, status: status, ready: null,
    snapshot: snapshot, pull: sync, push: function () { return push(false); }, saveNow: function () { return push(false); },
    backup: backupRecord,
    restoreBackup: function () {
      var record = backupRecord(); if (!record || !active()) return false;
      replace(record.keys); generation++; dirty = true; persist();
      push(false).then(function (row) { if (row && row.ok) location.reload(); }); return true;
    },
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); return client; }
  };
  client.ready = sync().then(function (row) {
    initialized = true;
    if (status === 'offline') toast('云存档暂不可用，进度保存在本机，联网后自动补传');
    if (dirty && status !== 'offline') schedule(); return row;
  });
  window.addEventListener('online', function () { retries = 0; sync(); });
  window.addEventListener('storage', function (event) {
    if (event.key === K_SESSION || event.key === null) { accountChanged(); return; }
    if (event.key && inScope(event.key)) changed(event.key);
  });
  function flush() { clearTimeout(timer); if (initialized && dirty && !flight && active()) push(true); }
  function visibilityChanged() {
    if (document.visibilityState === 'hidden') flush();
    else if (initialized && active() && session()) sync();
  }
  function installLifecycle() {
    window.removeEventListener('pagehide', flush);
    document.removeEventListener('visibilitychange', visibilityChanged);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', visibilityChanged);
  }
  installLifecycle();
  // 游戏自己的临走存档先执行，再发最后一份云端快照。
  window.addEventListener('arcade:game-ready', installLifecycle);
}());
