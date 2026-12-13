/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* 游戏厅 · 统一账号与进度服务
 * ---------------------------------------------------------------------------
 * 一个 Worker + 一个 Durable Object 管全部东西：
 *   1. 账号      注册 / 登录 / 令牌 / 邀请码 —— 唯一真实来源是这里，不是浏览器
 *   2. 进度      按「账号 + 游戏」存一份存档，任何游戏共用同一个账号
 *   3. 门禁      防沉迷时间窗判定 —— 服务端说了算，浏览器改代码绕不过去
 *
 * 为什么是 Durable Object：所有账号写操作汇到同一个实例，天然串行，
 * 不会出现两台设备同时写同一个账号导致互相覆盖。存储用 DO SQLite，强一致。
 *
 * 密码只存 PBKDF2-SHA256 摘要，不存明文，也不存可复用的口令哈希。
 * 旧版浏览器端账号（sha256(salt|pw|arcade-v1)）通过 /api/migrate 导入，
 * 下一次登录成功时自动升级成 PBKDF2 —— 老用户不用重设密码。
 *
 * 接口一览（全部 JSON，CORS *）：
 *   GET  /api/health
 *   POST /api/register          {name, password, invite}
 *   POST /api/login             {name, password}
 *   GET  /api/me                ?token=
 *   GET  /api/gate              ?token=   服务端门禁判定（登录 / 邀请码 / 防沉迷时间窗）
 *   POST /api/invite            {token, invite}
 *   POST /api/logout            {token}
 *   POST /api/password          {token, oldPassword, newPassword}
 *   POST /api/migrate           {accounts:[{name, salt, hash, invited, created}]}
 *   GET  /api/progress          ?token=&game=
 *   POST /api/progress          {token, game, data}
 *   GET  /api/progress/list     ?token=
 *   GET  /api/progress/all      ?token=
 *   POST /api/progress/delete   {token, game}
 *   POST /api/progress/bulk     {token, items:{game:data}}
 * ------------------------------------------------------------------------- */

import { gate as gateCheck } from './calendar.js';

const VERSION = 'arcade-unified-v4';
const TOKEN_TTL = 30 * 24 * 3600 * 1000;   // 令牌 30 天
const MAX_ACCOUNTS = 300;
const MAX_GAMES = 80;
const MAX_BODY = 12 * 1024 * 1024;
const MAX_SAVE = 8 * 1024 * 1024;
const SAVE_CHUNK = 64 * 1024;              // 每块远低于 DO 单值 128 KiB 限额
const SAVE_FORMAT = 'json-chunks-v1';
const MAX_ALL_PAGE = 8 * 1024 * 1024;       // 防止一次导出所有大存档超出 Worker 内存
const MAX_SESSIONS = 10;                   // 换设备登录不踢掉其他设备，限制令牌数量
const PBKDF2_ITER = 12000;
const INVITE_DIGESTS = [
  '1248225cb05b01163d46216ba6eb7b739feb52de74859fbfaf2a80e8309042c8',
];
const GAME_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;

/* 站点来源白名单：只有这些域名能调用账号/门禁接口。
   别人把静态页面搬到自己域名后，前端代码可以随便改，但调不通这里的接口，
   拿不到账号、云存档，也过不了门禁 —— 得到的是一个没有后端的空壳。
   - xn--29s3l.xn--0iv.gay = 小宇.是.gay（punycode，浏览器发的就是这串）
   - ghbqu.github.io        = GitHub Pages 默认域名
   - localhost / 127.0.0.1  = 本地预览
   没有 Origin 头的请求（同源/板子发站/服务端调试）放行。
   要加域名就在这里追加，或设置 env.ALLOWED_ORIGINS（逗号分隔）。 */
const ALLOWED_ORIGINS = [
  'xn--29s3l.xn--0iv.gay',
  '小宇.是.gay',
  'ghbqu.github.io',
  'localhost',
  '127.0.0.1',
];

function originAllowed(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  let host = '';
  try { host = new URL(origin).hostname.toLowerCase(); } catch (e) { return false; }
  const list = ALLOWED_ORIGINS.slice();
  if (env && env.ALLOWED_ORIGINS) {
    String(env.ALLOWED_ORIGINS).split(',').forEach(function (s) {
      const v = s.trim().toLowerCase();
      if (v) list.push(v);
    });
  }
  return list.indexOf(host) >= 0;
}

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: HEADERS });
}

const enc = new TextEncoder();

function hex(buf) {
  return Array.prototype.map
    .call(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return hex(a);
}

async function sha256Hex(str) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(str)));
}

async function pbkdf2Hex(password, saltHex, iter) {
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
    key,
    256,
  );
  return hex(bits);
}

function normalizeInvite(value) {
  return String(value == null ? '' : value).replace(/\s+/g, '');
}

async function inviteOk(value) {
  const digest = await sha256Hex('arcade-invite-v1|' + normalizeInvite(value));
  return INVITE_DIGESTS.indexOf(digest) >= 0;
}

function cleanName(raw) {
  const name = String(raw == null ? '' : raw).trim();
  if (!name || name.length > 20) return '';
  for (const ch of name) if (/[\s\u0000-\u001f\u007f]/.test(ch)) return '';
  return name;
}

function cleanGame(raw) {
  const g = String(raw == null ? '' : raw).trim();
  return GAME_RE.test(g) ? g.toLowerCase() : '';
}

function validSalt(s) {
  return typeof s === 'string' && /^[0-9a-f]{8,64}$/i.test(s);
}

function validHash(s) {
  return typeof s === 'string' && /^[0-9a-f]{16,128}$/i.test(s);
}

function fail(code, msg) {
  return { ok: false, code, msg };
}

function saveSize(data) {
  if (!data || typeof data !== 'object') return { error: fail('data', '存档格式不对') };
  // v1 是各游戏 localStorage 原始字符串快照；老版本的普通 JSON 存档仍然兼容。
  if (data.v === 1) {
    if (!data.keys || typeof data.keys !== 'object' || Array.isArray(data.keys) ||
        Object.values(data.keys).some(value => typeof value !== 'string')) {
      return { error: fail('data', 'v1 存档的 keys 必须是字符串映射') };
    }
  }
  let serialized;
  try { serialized = JSON.stringify(data); } catch (e) {
    return { error: fail('data', '存档无法序列化') };
  }
  const bytes = enc.encode(serialized);
  const size = bytes.byteLength;
  if (size > MAX_SAVE) return { error: fail('big', '存档超过 8 MiB 上限') };
  return { size, bytes };
}

function progressVersion(row) {
  return row && Number.isSafeInteger(row.updated) && row.updated > 0 ? row.updated : 0;
}

function nextProgressVersion(row) {
  return Math.max(Date.now(), progressVersion(row) + 1);
}

function progressConflict(game, row) {
  return {
    ok: false, code: 'conflict', game, updated: progressVersion(row),
    data: row && !row.deleted ? row.data : null,
    deleted: !!(row && row.deleted), msg: '云端存档已经变过了',
  };
}

function validBase(body) {
  return !Object.hasOwn(body, 'base') || (Number.isSafeInteger(body.base) && body.base >= 0);
}

/* ------------------------------------------------------------------ 入口 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || url.pathname === '/health') {
      /* 来源白名单：非官方域名搬站后调不通这里。
         /api/health 不设限，方便你随时检查服务是否活着。 */
      if (url.pathname !== '/api/health' && url.pathname !== '/health' && !originAllowed(request, env)) {
        return json({ ok: false, code: 'origin', msg: '来源不被允许' }, 403);
      }
      const id = env.ARCADE.idFromName('arcade-global');
      return env.ARCADE.get(id).fetch(request);
    }
    if (url.pathname === '/') {
      return new Response('arcade unified account server\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
      });
    }
    return json({ ok: false, msg: 'not found' }, 404);
  },
};

/* ---------------------------------------------------------- Durable Object */
export class ArcadeServer {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  /* ---------------- 底层 ---------------- */
  async get(key) {
    // 存储故障必须返回错误；把故障当空档会让客户端上传旧进度并覆盖云端。
    return this.state.storage.get(key);
  }

  async put(key, val) {
    await this.state.storage.put(key, val);
  }

  async del(key) {
    await this.state.storage.delete(key);
  }

  async savesFor(account, storage = this.state.storage) {
    const prefix = 'save:' + account + ':';
    const all = await storage.list({ prefix });
    // 旧账号名允许冒号，前缀查询可能包含其他账号。游戏名不允许冒号，可据此隔离。
    return new Map([...all].filter(([key]) => GAME_RE.test(key.slice(prefix.length))));
  }

  chunkCount(row) {
    if (!row || row.format !== SAVE_FORMAT) return 0;
    if (!Number.isSafeInteger(row.size) || row.size <= 0 || row.size > MAX_SAVE ||
        !Number.isSafeInteger(row.chunks) || row.chunks !== Math.ceil(row.size / SAVE_CHUNK)) {
      throw new Error('存档分块元数据损坏');
    }
    return row.chunks;
  }

  partKey(saveKey, index) {
    return 'savepart:' + saveKey.slice('save:'.length) + ':' + index;
  }

  async saveData(key, row, storage) {
    if (!row || row.deleted) return null;
    const count = this.chunkCount(row);
    if (!count) return row.data; // 旧版内嵌存档保持兼容，无需迁移
    const bytes = new Uint8Array(row.size);
    for (let index = 0; index < count; index++) {
      const part = await storage.get(this.partKey(key, index));
      const expected = Math.min(SAVE_CHUNK, row.size - index * SAVE_CHUNK);
      if (!(part instanceof Uint8Array) || part.byteLength !== expected) throw new Error('存档分块缺失或损坏');
      bytes.set(part, index * SAVE_CHUNK);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }

  async clearSaveParts(key, row, storage, keep = 0) {
    for (let index = keep; index < this.chunkCount(row); index++) {
      await storage.delete(this.partKey(key, index));
    }
  }

  async writeSave(key, existing, checked, updated, clientAt, storage) {
    const chunks = Math.ceil(checked.size / SAVE_CHUNK);
    for (let index = 0; index < chunks; index++) {
      await storage.put(this.partKey(key, index), checked.bytes.slice(index * SAVE_CHUNK, (index + 1) * SAVE_CHUNK));
    }
    await this.clearSaveParts(key, existing, storage, chunks);
    await storage.put(key, { format: SAVE_FORMAT, chunks, size: checked.size, updated, clientAt });
  }

  async saveConflict(game, key, row, storage) {
    return progressConflict(game, row ? { ...row, data: await this.saveData(key, row, storage) } : row);
  }

  async readJson(request) {
    let text;
    try {
      text = await request.text();
    } catch (e) {
      return null;
    }
    if (!text || enc.encode(text).byteLength > MAX_BODY) return null;
    try {
      const v = JSON.parse(text);
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    } catch (e) {
      return null;
    }
  }

  tokenOf(request, url) {
    const q = url.searchParams.get('token');
    if (q) return String(q);
    const auth = request.headers.get('Authorization') || '';
    const m = /^Bearer\s+(.+)$/i.exec(auth);
    return m ? m[1].trim() : '';
  }

  async accountByToken(token) {
    if (!token || token.length > 128) return null;
    const rec = await this.get('tok:' + token);
    if (!rec) return null;
    if (rec.exp < Date.now()) {
      await this.del('tok:' + token);
      return null;
    }
    const acc = await this.get('acc:' + rec.key);
    if (!acc) return null;
    return { key: rec.key, acc };
  }

  async issueToken(key, { revokeExisting = false, account } = {}) {
    const now = Date.now();
    const token = randomHex(24);
    await this.state.storage.transaction(async txn => {
      const all = await txn.list({ prefix: 'tok:' });
      const active = [];
      for (const [k, v] of all) {
        if (!v || v.exp < now || (revokeExisting && v.key === key)) await txn.delete(k);
        else if (v.key === key) active.push([k, v]);
      }
      active.sort((a, b) => (a[1].at || 0) - (b[1].at || 0) || a[0].localeCompare(b[0]));
      for (const [k] of active.slice(0, Math.max(0, active.length - MAX_SESSIONS + 1))) {
        await txn.delete(k);
      }
      if (account) await txn.put('acc:' + key, account);
      await txn.put('tok:' + token, { key, exp: now + TOKEN_TTL, at: now });
    });
    return token;
  }

  async countAccounts() {
    const all = await this.state.storage.list({ prefix: 'acc:' });
    return all.size;
  }

  /* ---------------- 账号 ---------------- */
  async register(body) {
    const name = cleanName(body.name);
    const password = String(body.password == null ? '' : body.password);
    if (!name) return fail('name', '账号名不能为空，且不能有空格');
    if (password.length < 4) return fail('pw', '密码至少 4 位');
    if (password.length > 64) return fail('pw', '密码最多 64 位');

    const key = name.toLowerCase();
    if (await this.get('acc:' + key)) return fail('dup', '这个账号名已经被注册了');
    if ((await this.countAccounts()) >= MAX_ACCOUNTS) return fail('full', '账号数量已达上限');

    const invited = await inviteOk(body.invite);
    const salt = randomHex(16);
    const hash = await pbkdf2Hex(password, salt, PBKDF2_ITER);
    const now = Date.now();
    await this.put('acc:' + key, {
      name,
      algo: 'pbkdf2',
      salt,
      hash,
      iter: PBKDF2_ITER,
      invited,
      created: now,
      updated: now,
    });
    const token = await this.issueToken(key);
    return {
      ok: true,
      code: invited ? 'ok' : 'need-invite',
      token,
      name,
      invited,
      msg: invited ? '注册成功' : '注册成功，但还需要邀请码才能开始游戏',
    };
  }

  async login(body) {
    const name = cleanName(body.name);
    const password = String(body.password == null ? '' : body.password);
    if (!name) return fail('name', '账号名不能为空');
    const key = name.toLowerCase();
    const acc = await this.get('acc:' + key);
    if (!acc) return fail('nouser', '没有这个账号');

    let good = false;
    if (acc.algo === 'pbkdf2') {
      const hash = await pbkdf2Hex(password, acc.salt, acc.iter || PBKDF2_ITER);
      good = hash === acc.hash;
    } else {
      // 旧版浏览器账号：sha256(salt|pw|arcade-v1)，登录成功后立刻升级
      const digest = await sha256Hex(acc.salt + '|' + password + '|arcade-v1');
      good = digest === acc.hash;
      if (good) {
        const salt = randomHex(16);
        acc.algo = 'pbkdf2';
        acc.salt = salt;
        acc.hash = await pbkdf2Hex(password, salt, PBKDF2_ITER);
        acc.iter = PBKDF2_ITER;
        acc.updated = Date.now();
        await this.put('acc:' + key, acc);
      }
    }
    if (!good) return fail('pw', '密码不对');

    const token = await this.issueToken(key);
    return {
      ok: true,
      code: acc.invited ? 'ok' : 'need-invite',
      token,
      name: acc.name || name,
      invited: !!acc.invited,
      msg: acc.invited ? '登录成功' : '登录成功，但还需要邀请码才能开始游戏',
    };
  }

  async me(token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    return { ok: true, name: hit.acc.name, invited: !!hit.acc.invited };
  }

  /* 服务端门禁：时间窗、账号、邀请码一次性判定。
     客户端传什么都不影响结果——只认令牌对应的账号和服务器的当前时间。 */
  async gate(token, clientZone) {
    const hit = await this.accountByToken(token);
    const account = hit ? { invited: !!hit.acc.invited, name: hit.acc.name } : null;
    /* 用调用方时区偏移把 UTC 时间换算成当地墙上时间，
       这样判定的是「用户当地几点」，而不是 UTC 几点。
       clientZone 为分钟偏移（东八区 = 480），只允许整数且范围合理。 */
    let zone = Number(clientZone);
    if (!Number.isFinite(zone) || zone < -720 || zone > 720) zone = 480;
    const nowMs = Date.now() + zone * 60000;
    const res = gateCheck(account, nowMs);
    res.user = account ? { name: account.name, invited: account.invited } : null;
    res.serverTs = Date.now();
    return res;
  }

  async activate(token, invite) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    if (hit.acc.invited) return { ok: true, code: 'ok', invited: true, msg: '已经激活过了' };
    if (!(await inviteOk(invite))) return fail('invite', '邀请码不对');
    hit.acc.invited = true;
    hit.acc.updated = Date.now();
    await this.put('acc:' + hit.key, hit.acc);
    return { ok: true, code: 'ok', invited: true, name: hit.acc.name, msg: '邀请码已激活' };
  }

  async logout(token) {
    if (token) await this.del('tok:' + token);
    return { ok: true };
  }

  async changePassword(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const oldPw = String(body.oldPassword == null ? '' : body.oldPassword);
    const newPw = String(body.newPassword == null ? '' : body.newPassword);
    if (newPw.length < 4) return fail('pw', '新密码至少 4 位');
    if (newPw.length > 64) return fail('pw', '新密码最多 64 位');
    const acc = hit.acc;
    let good;
    if (acc.algo === 'pbkdf2') {
      good = (await pbkdf2Hex(oldPw, acc.salt, acc.iter || PBKDF2_ITER)) === acc.hash;
    } else {
      good = (await sha256Hex(acc.salt + '|' + oldPw + '|arcade-v1')) === acc.hash;
    }
    if (!good) return fail('pw', '原密码不对');
    const salt = randomHex(16);
    acc.algo = 'pbkdf2';
    acc.salt = salt;
    acc.hash = await pbkdf2Hex(newPw, salt, PBKDF2_ITER);
    acc.iter = PBKDF2_ITER;
    acc.updated = Date.now();
    const newToken = await this.issueToken(hit.key, { revokeExisting: true, account: acc });
    return { ok: true, token: newToken, msg: '密码已更新' };
  }

  /* 旧版 localStorage 账号导入：只收摘要，不收明文密码。
     下一次用正确密码登录时会自动升级成 PBKDF2。 */
  async migrate(body) {
    const rows = Array.isArray(body.accounts) ? body.accounts : [];
    const total = await this.countAccounts();
    let count = total;
    const imported = [];
    const skipped = [];
    for (const row of rows.slice(0, 50)) {
      const name = cleanName(row && row.name);
      const salt = row && row.salt;
      const hash = row && row.hash;
      if (!name || !validSalt(salt) || !validHash(hash)) {
        skipped.push({ name: String((row && row.name) || ''), why: 'bad' });
        continue;
      }
      const key = name.toLowerCase();
      if (await this.get('acc:' + key)) {
        skipped.push({ name, why: 'exists' });
        continue;
      }
      if (count >= MAX_ACCOUNTS) {
        skipped.push({ name, why: 'full' });
        continue;
      }
      await this.put('acc:' + key, {
        name,
        algo: 'arcade-v1',
        salt,
        hash,
        iter: 0,
        invited: !!row.invited,
        created: Number(row.created) || Date.now(),
        updated: Date.now(),
      });
      count++;
      imported.push(name);
    }
    return { ok: true, imported, skipped };
  }

  /* ---------------- 进度 ---------------- */
  async progressGet(token, gameRaw) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const game = cleanGame(gameRaw);
    if (!game) return fail('game', '缺少游戏名');
    const key = 'save:' + hit.key + ':' + game;
    return this.state.storage.transaction(async txn => {
      const row = await txn.get(key);
      if (!row) return { ok: true, game, data: null, updated: 0 };
      return { ok: true, game, data: await this.saveData(key, row, txn), updated: progressVersion(row),
        clientAt: row.clientAt || 0, deleted: !!row.deleted };
    });
  }

  async progressSave(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const game = cleanGame(body.game);
    if (!game) return fail('game', '缺少游戏名');
    const data = body.data;
    const checked = saveSize(data);
    if (checked.error) return checked.error;
    if (!validBase(body)) return fail('base', '存档版本号格式不对');
    const key = 'save:' + hit.key + ':' + game;
    return this.state.storage.transaction(async txn => {
      const existing = await txn.get(key);
      /* 读取版本、比较和写入放进同一个事务，两个设备不能同时通过旧版本检查。 */
      if (Object.hasOwn(body, 'base') && progressVersion(existing) !== body.base) {
        return this.saveConflict(game, key, existing, txn);
      }
      if (!existing) {
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return fail('full', '这个账号的存档数量已达上限');
      }
      const updated = nextProgressVersion(existing);
      const clientAt = Number.isFinite(body.clientAt) ? body.clientAt : 0;
      await this.writeSave(key, existing, checked, updated, clientAt, txn);
      return { ok: true, game, updated, size: checked.size };
    });
  }

  async progressList(token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const all = await this.savesFor(hit.key);
    const games = [];
    for (const [k, v] of all) {
      if (!v || v.deleted) continue;
      games.push({ game: k.slice(('save:' + hit.key + ':').length), updated: v.updated || 0 });
    }
    games.sort((a, b) => a.game.localeCompare(b.game));
    return { ok: true, games };
  }

  async progressAll(token, cursorRaw = '') {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const cursor = cursorRaw ? cleanGame(cursorRaw) : '';
    if (cursorRaw && !cursor) return fail('cursor', '分页游标格式不对');
    return this.state.storage.transaction(async txn => {
      const all = await this.savesFor(hit.key, txn);
      const prefix = 'save:' + hit.key + ':';
      const rows = [...all].filter(([key, row]) => row && key.slice(prefix.length) > cursor)
        .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
      const items = {};
      let budget = 128;
      let last = '';
      let hasMore = false;
      for (const [key, row] of rows) {
        const game = key.slice(prefix.length);
        const item = { data: await this.saveData(key, row, txn), updated: progressVersion(row), deleted: !!row.deleted };
        const size = enc.encode(JSON.stringify(item)).byteLength + enc.encode(JSON.stringify(game)).byteLength + 2;
        if (last && budget + size > MAX_ALL_PAGE) { hasMore = true; break; }
        items[game] = item;
        budget += size;
        last = game;
      }
      return { ok: true, items, hasMore, nextCursor: hasMore ? last : null };
    });
  }

  async progressDelete(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const game = cleanGame(body.game);
    if (!game) return fail('game', '缺少游戏名');
    if (!validBase(body)) return fail('base', '存档版本号格式不对');
    const key = 'save:' + hit.key + ':' + game;
    return this.state.storage.transaction(async txn => {
      const existing = await txn.get(key);
      if (Object.hasOwn(body, 'base') && progressVersion(existing) !== body.base) {
        return this.saveConflict(game, key, existing, txn);
      }
      if (!existing) {
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return fail('full', '这个账号的存档数量已达上限');
      }
      // 删除也保留版本，防止另一台设备凭旧版本把刚删除的存档重新上传。
      const updated = nextProgressVersion(existing);
      await this.clearSaveParts(key, existing, txn);
      await txn.put(key, { data: null, updated, deleted: true, clientAt: 0 });
      return { ok: true, game, updated, data: null, deleted: true };
    });
  }

  async progressBulk(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail('auth', '登录已失效，请重新登录');
    const items = body.items && typeof body.items === 'object' && !Array.isArray(body.items) ? body.items : {};
    const done = [];
    const skipped = [];
    for (const raw of Object.keys(items).slice(0, 40)) {
      const game = cleanGame(raw);
      const data = items[raw];
      const checked = saveSize(data);
      if (!game || checked.error) {
        skipped.push(raw);
        continue;
      }
      const key = 'save:' + hit.key + ':' + game;
      const result = await this.state.storage.transaction(async txn => {
        // 墓碑同样算已存在，旧设备的批量导入不能复活删除的存档。
        if (await txn.get(key)) return 'exists';
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return 'full';
        const updated = nextProgressVersion(null);
        const clientAt = Number.isFinite(body.clientAt) ? body.clientAt : 0;
        await this.writeSave(key, null, checked, updated, clientAt, txn);
        return 'imported';
      });
      if (result !== 'imported') {
        skipped.push({ game, why: result });
        continue;
      }
      done.push(game);
    }
    return { ok: true, imported: done, skipped };
  }

  /* ---------------- 管理（需要 env.ADMIN_KEY，未设置时接口关闭） ---------------- */
  adminOk(key) {
    const secret = this.env && this.env.ADMIN_KEY;
    if (!secret) return false;
    return String(key || '') === String(secret);
  }

  async adminList() {
    const all = await this.state.storage.list({ prefix: 'acc:' });
    const rows = [];
    for (const [k, v] of all) {
      if (!v) continue;
      rows.push({
        name: v.name,
        invited: !!v.invited,
        created: v.created || 0,
        updated: v.updated || 0,
        algo: v.algo || 'arcade-v1',
      });
    }
    rows.sort((a, b) => a.created - b.created);
    return { ok: true, count: rows.length, accounts: rows };
  }

  async adminDelete(body) {
    const name = cleanName(body.name);
    if (!name) return fail('name', '缺少 name');
    const key = name.toLowerCase();
    return this.state.storage.transaction(async txn => {
      const acc = await txn.get('acc:' + key);
      if (!acc) return fail('nouser', '没有这个账号');
      await txn.delete('acc:' + key);
      const tokens = await txn.list({ prefix: 'tok:' });
      for (const [k, v] of tokens) if (v && v.key === key) await txn.delete(k);
      const saves = await this.savesFor(key, txn);
      for (const [saveKey, row] of saves) {
        await this.clearSaveParts(saveKey, row, txn);
        await txn.delete(saveKey);
      }
      return { ok: true, name: acc.name || name };
    });
  }

  /* ---------------- 路由 ---------------- */
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: HEADERS });
    }
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/api/health' || path === '/health') {
      return json({
        ok: true,
        service: VERSION,
        users: await this.countAccounts(),
        ts: Date.now(),
      });
    }

    const token = this.tokenOf(request, url);
    const body = request.method === 'POST' || request.method === 'DELETE' ? await this.readJson(request) : null;

    try {
      if (request.method === 'POST' && path === '/api/register') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.register(body));
      }
      if (request.method === 'POST' && path === '/api/login') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.login(body));
      }
      if (request.method === 'GET' && path === '/api/me') {
        return json(await this.me(token));
      }
      if (request.method === 'GET' && path === '/api/gate') {
        return json(await this.gate(token, url.searchParams.get('tz')));
      }
      if (request.method === 'POST' && path === '/api/invite') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.activate(body.token || token, body.invite));
      }
      if (request.method === 'POST' && path === '/api/logout') {
        return json(await this.logout(body && body.token ? body.token : token));
      }
      if (request.method === 'POST' && path === '/api/password') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.changePassword(body, body.token || token));
      }
      if (request.method === 'POST' && path === '/api/migrate') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.migrate(body));
      }
      if (request.method === 'GET' && path === '/api/progress') {
        return json(await this.progressGet(token, url.searchParams.get('game')));
      }
      if (request.method === 'POST' && path === '/api/progress') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.progressSave(body, body.token || token));
      }
      if (request.method === 'GET' && path === '/api/progress/list') {
        return json(await this.progressList(token));
      }
      if (request.method === 'GET' && path === '/api/progress/all') {
        return json(await this.progressAll(token, url.searchParams.get('cursor')));
      }
      if ((request.method === 'POST' || request.method === 'DELETE') && path === '/api/progress/delete') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.progressDelete(body, body.token || token));
      }
      if (request.method === 'POST' && path === '/api/progress/bulk') {
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.progressBulk(body, body.token || token));
      }
      if (path === '/api/admin/list' || path === '/api/admin/delete') {
        if (!this.adminOk(body ? body.key : url.searchParams.get('key'))) {
          return json({ ok: false, msg: 'not found' }, 404);
        }
        if (path === '/api/admin/list') return json(await this.adminList());
        if (!body) return json(fail('bad', '参数不全'), 400);
        return json(await this.adminDelete(body));
      }
    } catch (e) {
      return json(fail('server', '服务端出错：' + (e && e.message ? e.message : 'unknown')), 500);
    }

    return json({ ok: false, msg: 'not found' }, 404);
  }
}
