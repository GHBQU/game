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
  var K_OWNER = ROOT + '.owner', K_BACKUP = 'arcadeprog.backup3.' + GAME;
  var OLD_BACKUP = 'arcadeprog.backup.' + GAME, K_DATABASE = ROOT + '.indexeddb';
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
  function identity(s) { return API + '|' + (s ? 'user:' + String(s.name || s.token).toLowerCase() : 'guest'); }
  function legacyIdentity(id) {
    // 旧版 guest 同时代表游客和名为 Guest 的账号；不能把这份缓存并入登录账号。
    var split = id.indexOf('|'), kind = id.slice(split + 1);
    if (kind === 'guest') return id;
    if (kind.indexOf('user:') === 0 && kind !== 'user:guest') return id.slice(0, split + 1) + kind.slice(5);
    return null;
  }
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
  var owner = identity(session()), cacheKey = ROOT + '.cache3.' + encodeURIComponent(owner);
  var stateKey = ROOT + '.state3.' + encodeURIComponent(owner);
  var originalOwnerValue = storage.getItem(K_OWNER), previousOwner = null, pendingRestore = false;
  var meta = { updated: 0, dirty: false }, cached = null, backupValue = null;
  var status = 'idle', listeners = [], timer = null, retryTimer = null, retries = 0;
  var flight = null, dirty = false, generation = 0, initialized = false, switched = false, applying = false, writesFrozen = false;
  var database = null, persistence = Promise.resolve(), warnedStorage = false;
  function storageFailure() {
    var error = new Error('本机存储空间不足或不可用，已保留原存档。请释放浏览器存储空间，或切回原账号联网同步后重试；不要清除此站点数据。');
    error.code = 'storage'; return error;
  }
  function parseOwner(raw) {
    if (raw === null) return null;
    var value;
    try { value = JSON.parse(raw); } catch (e) { throw storageFailure(); }
    if (value && value.v === 3 && typeof value.id === 'string') return value;
    if (typeof value !== 'string' || value.indexOf('|') < 0) throw storageFailure();
    var split = value.indexOf('|'), name = value.slice(split + 1);
    return { id: value.slice(0, split + 1) + (name === 'guest' ? 'guest' : 'user:' + name), legacy: value };
  }
  function openDatabase() {
    if (!window.indexedDB) return read(K_DATABASE, false) ? Promise.reject(storageFailure()) : Promise.resolve(null);
    return new Promise(function (resolve) {
      var request;
      try { request = window.indexedDB.open('arcade-progress-v3', 1); } catch (e) { resolve(null); return; }
      request.onupgradeneeded = function () { request.result.createObjectStore('records'); };
      request.onerror = function () { resolve(null); };
      request.onblocked = function () { resolve(null); };
      request.onsuccess = function () { resolve(request.result); };
    }).then(function (db) {
      if (!db && read(K_DATABASE, false)) throw storageFailure();
      if (db && !write(K_DATABASE, true)) throw storageFailure();
      return db;
    });
  }
  function recordRead(key) {
    if (!database) return Promise.resolve(read(key, null));
    return new Promise(function (resolve, reject) {
      var tx, result;
      try {
        tx = database.transaction('records', 'readonly');
        var request = tx.objectStore('records').get(key);
        request.onsuccess = function () { result = request.result; };
        tx.oncomplete = function () { resolve(result === undefined ? read(key, null) : result); };
        tx.onabort = tx.onerror = function () { reject(storageFailure()); };
      } catch (e) { reject(storageFailure()); }
    });
  }
  function recordWrite(key, value) {
    if (!database) return write(key, value) ? Promise.resolve() : Promise.reject(storageFailure());
    return new Promise(function (resolve, reject) {
      try {
        var tx = database.transaction('records', 'readwrite');
        tx.objectStore('records').put(value, key);
        tx.oncomplete = function () {
          // 大型存档只保留一份 IndexedDB 缓存，释放 localStorage 给游戏自己的原始存档。
          rawRemove.call(storage, key);
          var prefix = key.indexOf(ROOT + '.cache3.') === 0 ? ROOT + '.cache3.' :
            key.indexOf(K_BACKUP + '.') === 0 ? K_BACKUP + '.' : '';
          if (prefix) {
            var id = decodeURIComponent(key.slice(prefix.length)), old = legacyIdentity(id);
            if (old) rawRemove.call(storage, (prefix === ROOT + '.cache3.' ? ROOT + '.cache.' : OLD_BACKUP + '.') + encodeURIComponent(old));
          }
          resolve();
        };
        tx.onabort = tx.onerror = function () { reject(storageFailure()); };
      } catch (e) { reject(storageFailure()); }
    });
  }
  function cacheName(id) { return ROOT + '.cache3.' + encodeURIComponent(id); }
  function backupName(id) { return K_BACKUP + '.' + encodeURIComponent(id); }
  function loadRecord(id, backupOnly) {
    var key = backupOnly ? backupName(id) : cacheName(id), legacy = legacyIdentity(id);
    return recordRead(key).then(function (value) {
      if (!value && legacy) return recordRead((backupOnly ? OLD_BACKUP + '.' : ROOT + '.cache.') + encodeURIComponent(legacy));
      return value;
    });
  }
  function savedMeta(id, record) {
    var legacy = legacyIdentity(id);
    return read(ROOT + '.state3.' + encodeURIComponent(id), null) ||
      legacy && read(ROOT + '.state.' + encodeURIComponent(legacy), null) || record && record.meta || { updated: 0, dirty: false };
  }
  function enqueueWrite(key, value) {
    persistence = persistence.catch(function () {}).then(function () { return recordWrite(key, value); });
    // 读写钩子不能等待 IndexedDB，但危险的覆盖和切号必须等待事务提交。
    persistence.catch(function () {
      if (!warnedStorage) { warnedStorage = true; toast(storageFailure().message); }
    });
    return persistence;
  }
  function persist() {
    meta.dirty = dirty;
    write(stateKey, meta);
    if (applying) return persistence;
    return enqueueWrite(cacheKey, { meta: { updated: meta.updated, dirty: dirty }, keys: snapshot() });
  }
  function setOwner(pending) {
    if (!write(K_OWNER, pending ? { v: 3, id: owner, pending: true } : { v: 3, id: owner })) throw storageFailure();
  }
  function replaceDurably(keys, record) {
    return enqueueWrite(cacheKey, record).then(function () {
      // pending 标记使中途关闭或写入失败后的下次启动从完整缓存恢复，不能收集半份原始存档。
      setOwner(true);
      try { replace(keys); } catch (e) { switched = true; throw storageFailure(); }
      setOwner(false);
    });
  }
  function prepare() {
    previousOwner = parseOwner(originalOwnerValue);
    pendingRestore = !!(previousOwner && previousOwner.pending);
    return openDatabase().then(function (db) {
      database = db;
      return Promise.all([loadRecord(owner, false), loadRecord(owner, true)]);
    }).then(function (values) {
      cached = values[0]; backupValue = values[1]; meta = savedMeta(owner, cached);
      var previousId = previousOwner && previousOwner.id;
      if (previousId && previousId !== owner) {
        return loadRecord(previousId, false).then(function (old) {
          // 即使旧版大缓存写失败，也必须先保存原账号仍在原始键中的最新进度。
          if (pendingRestore && !old) throw storageFailure();
          var oldMeta = savedMeta(previousId, old);
          var preserve = pendingRestore && old ? old : { meta: oldMeta, keys: snapshot() };
          if (!old || !same(preserve.keys, old.keys)) preserve.meta = { updated: Number(oldMeta.updated) || 0, dirty: true };
          return enqueueWrite(cacheName(previousId), preserve);
        }).then(function () {
          dirty = !!meta.dirty;
          return replaceDurably(cached && cached.keys || {}, { meta: meta, keys: cached && cached.keys || {} });
        });
      }
      if (pendingRestore) {
        if (!cached) throw storageFailure();
        meta = cached.meta || meta; dirty = !!meta.dirty;
        return replaceDurably(cached.keys, cached);
      }
      if (!previousOwner) {
        var legacy = read('arcadeprog.meta.' + GAME, {});
        if (!cached) meta.updated = Number(legacy.updated) || 0;
        meta.dirty = Object.keys(snapshot()).length > 0;
      } else if (!cached || !same(snapshot(), cached.keys)) meta.dirty = true;
      dirty = !!meta.dirty;
      return persist().catch(function () {
        // 同一账号的原始键仍然完整；有待上传状态时可以继续离线游玩。
      }).then(function () { setOwner(false); });
    });
  }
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
    if (!Object.keys(keys).length) return Promise.resolve();
    var record = { at: Date.now(), why: why, keys: keys };
    return enqueueWrite(backupName(owner), record).then(function () { backupValue = record; });
  }
  function backupRecord() { return backupValue; }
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
    var nextMeta = { updated: Number(row.updated) || 0, dirty: false };
    applying = true;
    function preserveLatest() {
      var before = snapshot();
      return backup(before, conflict ? 'conflict' : 'remote').then(function () {
        if (!same(before, snapshot())) return preserveLatest();
        // 比较与冻结同在一个同步步骤，避免游戏 Promise 在两者之间写入旧进度。
        if (initialized) writesFrozen = true;
      });
    }
    var work = changed ? enqueueWrite(cacheKey, { meta: nextMeta, keys: remote }).then(preserveLatest).then(function () {
      if (!active()) return;
      // 游戏内存仍是旧进度；恢复完成到刷新之间继续冻结游戏写入。
      setOwner(true);
      try { replace(remote); } catch (e) { switched = true; throw storageFailure(); }
      setOwner(false);
    }) : Promise.resolve();
    return work.then(function () {
      if (!active()) return;
      meta = nextMeta; dirty = false; applying = false;
      return persist().then(function () {
        emit(conflict ? 'conflict' : changed ? 'restored' : 'synced');
        if (changed && initialized) {
          toast(conflict ? '其他设备更新了存档，正在恢复云端进度' : '已恢复云端进度');
          switched = true; setTimeout(function () { location.reload(); }, 100);
        }
      });
    }).finally(function () { applying = false; });
  }
  function upload(keepalive) {
    if (!dirty || !session() || !active()) return Promise.resolve(null);
    var sent = snapshot(), sentGeneration = generation;
    return request('/progress', { game: GAME, data: { v: 1, keys: sent }, base: meta.updated || 0 }, keepalive).then(function (row) {
      if (!active()) return null;
      if (!row || !row.ok) {
        if (row && row.code === 'conflict') return applyRemote(row, true).then(function () { return row; });
        failed(row); return row;
      }
      meta.updated = row.updated; dirty = generation !== sentGeneration;
      return persist().then(function () { retries = 0; emit(dirty ? 'pending' : 'synced'); return row; });
    });
  }
  function exclusive(operation) {
    if (flight) return flight;
    flight = Promise.resolve().then(operation).catch(function (error) {
      if (error && error.code === 'storage') {
        emit('error'); toast(error.message);
        if (!initialized) throw error;
        return null;
      }
      failed(); return null;
    }).finally(function () {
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
          return applyRemote(row, dirty && !!meta.updated).then(function () { return row; });
        }
        if (same(local, remote)) {
          dirty = false; return persist().then(function () { retries = 0; emit('synced'); return row; });
        }
        if (dirty || !version) { dirty = true; persist(); return upload(false); }
        return applyRemote(row, false).then(function () { return row; });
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
    if (!inScope(key) || writesFrozen || !active()) return;
    generation++; dirty = true; persist(); emit('pending');
    if (initialized && session()) schedule();
  }
  Storage.prototype.setItem = function (key, value) {
    if (this === storage && inScope(key) && (writesFrozen || !active())) return;
    rawSet.call(this, key, value); if (this === storage) changed(String(key));
  };
  Storage.prototype.removeItem = function (key) {
    if (this === storage && inScope(key) && (writesFrozen || !active())) return;
    rawRemove.call(this, key); if (this === storage) changed(String(key));
  };
  Storage.prototype.clear = function () {
    if (this === storage && (writesFrozen || !active())) return;
    var before = this === storage ? snapshot() : null;
    rawClear.call(this);
    if (before) {
      // clear 也会清会话，保留原账号的空快照待下次登录同步。
      generation++; dirty = true; persist(); accountChanged();
    }
  };
  var client = window.ArcadeProgress = {
    game: GAME, keys: KEYS, prefixes: PREFIXES, status: status, ready: null,
    snapshot: snapshot, pull: function () { return client.ready.then(sync); }, push: function () { return push(false); }, saveNow: function () { return push(false); },
    backup: backupRecord,
    canImportLegacy: function (game) {
      try {
        var other = parseOwner(storage.getItem('arcadeprog.v2.' + game + '.owner'));
        return other ? other.id === owner : originalOwnerValue === null;
      } catch (e) { return false; }
    },
    restoreBackup: function () {
      var record = backupRecord(); if (!record || !active()) return false;
      var keys = record.keys; applying = true;
      replaceDurably(keys, { meta: { updated: meta.updated, dirty: true }, keys: keys }).then(function () {
        generation++; dirty = true; applying = false; return persist();
      }).then(function () { return push(false); }).then(function (row) {
        if (row && row.ok) location.reload();
      }).catch(function () { emit('error'); toast(storageFailure().message); }).finally(function () { applying = false; }); return true;
    },
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); return client; }
  };
  client.ready = Promise.resolve().then(prepare).then(sync).then(function (row) {
    initialized = true;
    if (status === 'offline') toast('云存档暂不可用，进度保存在本机，联网后自动补传');
    if (dirty && status !== 'offline') schedule(); return row;
  }).catch(function (error) { emit('error'); throw error; });
  client.ready.catch(function () {});
  window.addEventListener('online', function () { if (initialized) { retries = 0; sync(); } });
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
