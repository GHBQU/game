var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/calendar.js
var CALENDAR = {
  years: {
    2026: {
      off: [
        ["01-01", "01-03", "\u5143\u65E6"],
        ["02-15", "02-23", "\u6625\u8282"],
        ["04-04", "04-06", "\u6E05\u660E\u8282"],
        ["05-01", "05-05", "\u52B3\u52A8\u8282"],
        ["06-19", "06-21", "\u7AEF\u5348\u8282"],
        ["09-25", "09-27", "\u4E2D\u79CB\u8282"],
        ["10-01", "10-07", "\u56FD\u5E86\u8282"]
      ],
      work: ["01-04", "02-14", "02-28", "05-09", "09-20", "10-10"]
    },
    2027: {
      off: [
        ["01-01", "01-03", "\u5143\u65E6"],
        ["02-05", "02-13", "\u6625\u8282"],
        ["04-03", "04-05", "\u6E05\u660E\u8282"],
        ["05-01", "05-05", "\u52B3\u52A8\u8282"],
        ["06-09", "06-09", "\u7AEF\u5348\u8282"],
        ["09-15", "09-15", "\u4E2D\u79CB\u8282"],
        ["10-01", "10-07", "\u56FD\u5E86\u8282"]
      ],
      work: ["01-31", "02-14", "05-08", "09-26", "10-09"]
    }
  },
  vacations: [
    { name: "\u5BD2\u5047", from: "01-20", to: "02-20" },
    { name: "\u6691\u5047", from: "07-01", to: "08-31" }
  ]
};
function pad2(n) {
  return (n < 10 ? "0" : "") + n;
}
__name(pad2, "pad2");
function mmdd(d) {
  return pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
__name(mmdd, "mmdd");
function inRange(mm, from, to) {
  if (from <= to) return mm >= from && mm <= to;
  return mm >= from || mm <= to;
}
__name(inRange, "inRange");
function classify(date) {
  const mm = mmdd(date);
  const year = date.getUTCFullYear();
  const yr = CALENDAR.years[year];
  if (yr && yr.work.indexOf(mm) >= 0) return { school: true, reason: "\u8C03\u4F11\u4E0A\u8BFE", kind: "makeup" };
  if (yr) {
    for (const row of yr.off || []) {
      if (inRange(mm, row[0], row[1])) return { school: false, reason: row[2], kind: "holiday" };
    }
  }
  for (const v of CALENDAR.vacations || []) {
    if (inRange(mm, v.from, v.to)) return { school: false, reason: v.name, kind: "vacation" };
  }
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return { school: false, reason: "\u5468\u672B", kind: "weekend" };
  return { school: true, reason: "\u4E0A\u5B66\u65E5", kind: "weekday" };
}
__name(classify, "classify");
function merge(list) {
  list.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const w of list) {
    const last = out[out.length - 1];
    if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
    else out.push([w[0], w[1]]);
  }
  return out;
}
__name(merge, "merge");
function windows(date) {
  const cls = classify(date);
  if (!cls.school) return [[0, 1440]];
  const w = [[0, 7 * 60], [16 * 60 + 30, 1440]];
  const dow = date.getUTCDay();
  if (dow === 1 || dow === 5) w.push([15 * 60 + 15, 16 * 60 + 30]);
  if (dow === 2) w.push([15 * 60 + 15, 17 * 60 + 30]);
  return merge(w);
}
__name(windows, "windows");
function isOpen(date) {
  const m = date.getUTCHours() * 60 + date.getUTCMinutes();
  for (const w of windows(date)) if (m >= w[0] && m < w[1]) return true;
  return false;
}
__name(isOpen, "isOpen");
function nextOpen(now) {
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    for (const w of windows(d)) {
      if (w[0] * 6e4 + d.getTime() > now.getTime()) return w[0] * 6e4 + d.getTime();
    }
  }
  return null;
}
__name(nextOpen, "nextOpen");
function gate(account, nowMs) {
  const now = new Date(nowMs || Date.now());
  const cls = classify(now);
  const open = isOpen(now);
  const res = {
    ok: false,
    code: "login",
    open,
    cls: cls.reason,
    kind: cls.kind,
    windows: windows(now),
    next: null,
    now: now.getTime()
  };
  if (!account) {
    res.code = "login";
    return res;
  }
  if (!account.invited) {
    res.code = "invite";
    return res;
  }
  if (!open) {
    res.code = "time";
    res.next = nextOpen(now);
    return res;
  }
  res.ok = true;
  res.code = "ok";
  return res;
}
__name(gate, "gate");

// src/index.js
var VERSION = "arcade-unified-v3";
var TOKEN_TTL = 30 * 24 * 3600 * 1e3;
var MAX_ACCOUNTS = 300;
var MAX_GAMES = 80;
var MAX_BODY = 512 * 1024;
var MAX_SAVE = 120 * 1024;
var MAX_SESSIONS = 10;
var PBKDF2_ITER = 12e3;
var INVITE_DIGESTS = [
  "1248225cb05b01163d46216ba6eb7b739feb52de74859fbfaf2a80e8309042c8"
];
var GAME_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
var ALLOWED_ORIGINS = [
  "xn--29s3l.xn--0iv.gay",
  "\u5C0F\u5B87.\u662F.gay",
  "ghbqu.github.io",
  "localhost",
  "127.0.0.1"
];
function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  let host = "";
  try {
    host = new URL(origin).hostname.toLowerCase();
  } catch (e) {
    return false;
  }
  const list = ALLOWED_ORIGINS.slice();
  if (env && env.ALLOWED_ORIGINS) {
    String(env.ALLOWED_ORIGINS).split(",").forEach(function(s) {
      const v = s.trim().toLowerCase();
      if (v) list.push(v);
    });
  }
  return list.indexOf(host) >= 0;
}
__name(originAllowed, "originAllowed");
var HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: HEADERS });
}
__name(json, "json");
var enc = new TextEncoder();
function hex(buf) {
  return Array.prototype.map.call(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hex, "hex");
function randomHex(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return hex(a);
}
__name(randomHex, "randomHex");
async function sha256Hex(str) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(str)));
}
__name(sha256Hex, "sha256Hex");
async function pbkdf2Hex(password, saltHex, iter) {
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" },
    key,
    256
  );
  return hex(bits);
}
__name(pbkdf2Hex, "pbkdf2Hex");
function normalizeInvite(value) {
  return String(value == null ? "" : value).replace(/\s+/g, "");
}
__name(normalizeInvite, "normalizeInvite");
async function inviteOk(value) {
  const digest = await sha256Hex("arcade-invite-v1|" + normalizeInvite(value));
  return INVITE_DIGESTS.indexOf(digest) >= 0;
}
__name(inviteOk, "inviteOk");
function cleanName(raw) {
  const name = String(raw == null ? "" : raw).trim();
  if (!name || name.length > 20) return "";
  for (const ch of name) if (/[\s\u0000-\u001f\u007f]/.test(ch)) return "";
  return name;
}
__name(cleanName, "cleanName");
function cleanGame(raw) {
  const g = String(raw == null ? "" : raw).trim();
  return GAME_RE.test(g) ? g.toLowerCase() : "";
}
__name(cleanGame, "cleanGame");
function validSalt(s) {
  return typeof s === "string" && /^[0-9a-f]{8,64}$/i.test(s);
}
__name(validSalt, "validSalt");
function validHash(s) {
  return typeof s === "string" && /^[0-9a-f]{16,128}$/i.test(s);
}
__name(validHash, "validHash");
function fail(code, msg) {
  return { ok: false, code, msg };
}
__name(fail, "fail");
function saveSize(data) {
  if (!data || typeof data !== "object") return { error: fail("data", "\u5B58\u6863\u683C\u5F0F\u4E0D\u5BF9") };
  if (data.v === 1) {
    if (!data.keys || typeof data.keys !== "object" || Array.isArray(data.keys) || Object.values(data.keys).some((value) => typeof value !== "string")) {
      return { error: fail("data", "v1 \u5B58\u6863\u7684 keys \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6620\u5C04") };
    }
  }
  let serialized;
  try {
    serialized = JSON.stringify(data);
  } catch (e) {
    return { error: fail("data", "\u5B58\u6863\u65E0\u6CD5\u5E8F\u5217\u5316") };
  }
  const size = enc.encode(serialized).byteLength;
  if (size > MAX_SAVE) return { error: fail("big", "\u5B58\u6863\u8D85\u8FC7 120 KiB \u4E0A\u9650") };
  const pending = [data];
  let overhead = 0;
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== "object") continue;
    const values = Object.values(value);
    overhead += 32 + values.length * 16;
    if (size + overhead > MAX_SAVE) return { error: fail("big", "\u5B58\u6863\u7ED3\u6784\u8D85\u8FC7\u5B58\u50A8\u4E0A\u9650") };
    pending.push(...values.filter((value2) => value2 && typeof value2 === "object"));
  }
  return { size };
}
__name(saveSize, "saveSize");
function progressVersion(row) {
  return row && Number.isSafeInteger(row.updated) && row.updated > 0 ? row.updated : 0;
}
__name(progressVersion, "progressVersion");
function nextProgressVersion(row) {
  return Math.max(Date.now(), progressVersion(row) + 1);
}
__name(nextProgressVersion, "nextProgressVersion");
function progressConflict(game, row) {
  return {
    ok: false,
    code: "conflict",
    game,
    updated: progressVersion(row),
    data: row && !row.deleted ? row.data : null,
    deleted: !!(row && row.deleted),
    msg: "\u4E91\u7AEF\u5B58\u6863\u5DF2\u7ECF\u53D8\u8FC7\u4E86"
  };
}
__name(progressConflict, "progressConflict");
function validBase(body) {
  return !Object.hasOwn(body, "base") || Number.isSafeInteger(body.base) && body.base >= 0;
}
__name(validBase, "validBase");
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      if (url.pathname !== "/api/health" && url.pathname !== "/health" && !originAllowed(request, env)) {
        return json({ ok: false, code: "origin", msg: "\u6765\u6E90\u4E0D\u88AB\u5141\u8BB8" }, 403);
      }
      const id = env.ARCADE.idFromName("arcade-global");
      return env.ARCADE.get(id).fetch(request);
    }
    if (url.pathname === "/") {
      return new Response("arcade unified account server\n", {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" }
      });
    }
    return json({ ok: false, msg: "not found" }, 404);
  }
};
var ArcadeServer = class {
  static {
    __name(this, "ArcadeServer");
  }
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }
  /* ---------------- 底层 ---------------- */
  async get(key) {
    return this.state.storage.get(key);
  }
  async put(key, val) {
    await this.state.storage.put(key, val);
  }
  async del(key) {
    await this.state.storage.delete(key);
  }
  async savesFor(account, storage = this.state.storage) {
    const prefix = "save:" + account + ":";
    const all = await storage.list({ prefix });
    return new Map([...all].filter(([key]) => GAME_RE.test(key.slice(prefix.length))));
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
      return v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch (e) {
      return null;
    }
  }
  tokenOf(request, url) {
    const q = url.searchParams.get("token");
    if (q) return String(q);
    const auth = request.headers.get("Authorization") || "";
    const m = /^Bearer\s+(.+)$/i.exec(auth);
    return m ? m[1].trim() : "";
  }
  async accountByToken(token) {
    if (!token || token.length > 128) return null;
    const rec = await this.get("tok:" + token);
    if (!rec) return null;
    if (rec.exp < Date.now()) {
      await this.del("tok:" + token);
      return null;
    }
    const acc = await this.get("acc:" + rec.key);
    if (!acc) return null;
    return { key: rec.key, acc };
  }
  async issueToken(key, { revokeExisting = false, account } = {}) {
    const now = Date.now();
    const token = randomHex(24);
    await this.state.storage.transaction(async (txn) => {
      const all = await txn.list({ prefix: "tok:" });
      const active = [];
      for (const [k, v] of all) {
        if (!v || v.exp < now || revokeExisting && v.key === key) await txn.delete(k);
        else if (v.key === key) active.push([k, v]);
      }
      active.sort((a, b) => (a[1].at || 0) - (b[1].at || 0) || a[0].localeCompare(b[0]));
      for (const [k] of active.slice(0, Math.max(0, active.length - MAX_SESSIONS + 1))) {
        await txn.delete(k);
      }
      if (account) await txn.put("acc:" + key, account);
      await txn.put("tok:" + token, { key, exp: now + TOKEN_TTL, at: now });
    });
    return token;
  }
  async countAccounts() {
    const all = await this.state.storage.list({ prefix: "acc:" });
    return all.size;
  }
  /* ---------------- 账号 ---------------- */
  async register(body) {
    const name = cleanName(body.name);
    const password = String(body.password == null ? "" : body.password);
    if (!name) return fail("name", "\u8D26\u53F7\u540D\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u4E0D\u80FD\u6709\u7A7A\u683C");
    if (password.length < 4) return fail("pw", "\u5BC6\u7801\u81F3\u5C11 4 \u4F4D");
    if (password.length > 64) return fail("pw", "\u5BC6\u7801\u6700\u591A 64 \u4F4D");
    const key = name.toLowerCase();
    if (await this.get("acc:" + key)) return fail("dup", "\u8FD9\u4E2A\u8D26\u53F7\u540D\u5DF2\u7ECF\u88AB\u6CE8\u518C\u4E86");
    if (await this.countAccounts() >= MAX_ACCOUNTS) return fail("full", "\u8D26\u53F7\u6570\u91CF\u5DF2\u8FBE\u4E0A\u9650");
    const invited = await inviteOk(body.invite);
    const salt = randomHex(16);
    const hash = await pbkdf2Hex(password, salt, PBKDF2_ITER);
    const now = Date.now();
    await this.put("acc:" + key, {
      name,
      algo: "pbkdf2",
      salt,
      hash,
      iter: PBKDF2_ITER,
      invited,
      created: now,
      updated: now
    });
    const token = await this.issueToken(key);
    return {
      ok: true,
      code: invited ? "ok" : "need-invite",
      token,
      name,
      invited,
      msg: invited ? "\u6CE8\u518C\u6210\u529F" : "\u6CE8\u518C\u6210\u529F\uFF0C\u4F46\u8FD8\u9700\u8981\u9080\u8BF7\u7801\u624D\u80FD\u5F00\u59CB\u6E38\u620F"
    };
  }
  async login(body) {
    const name = cleanName(body.name);
    const password = String(body.password == null ? "" : body.password);
    if (!name) return fail("name", "\u8D26\u53F7\u540D\u4E0D\u80FD\u4E3A\u7A7A");
    const key = name.toLowerCase();
    const acc = await this.get("acc:" + key);
    if (!acc) return fail("nouser", "\u6CA1\u6709\u8FD9\u4E2A\u8D26\u53F7");
    let good = false;
    if (acc.algo === "pbkdf2") {
      const hash = await pbkdf2Hex(password, acc.salt, acc.iter || PBKDF2_ITER);
      good = hash === acc.hash;
    } else {
      const digest = await sha256Hex(acc.salt + "|" + password + "|arcade-v1");
      good = digest === acc.hash;
      if (good) {
        const salt = randomHex(16);
        acc.algo = "pbkdf2";
        acc.salt = salt;
        acc.hash = await pbkdf2Hex(password, salt, PBKDF2_ITER);
        acc.iter = PBKDF2_ITER;
        acc.updated = Date.now();
        await this.put("acc:" + key, acc);
      }
    }
    if (!good) return fail("pw", "\u5BC6\u7801\u4E0D\u5BF9");
    const token = await this.issueToken(key);
    return {
      ok: true,
      code: acc.invited ? "ok" : "need-invite",
      token,
      name: acc.name || name,
      invited: !!acc.invited,
      msg: acc.invited ? "\u767B\u5F55\u6210\u529F" : "\u767B\u5F55\u6210\u529F\uFF0C\u4F46\u8FD8\u9700\u8981\u9080\u8BF7\u7801\u624D\u80FD\u5F00\u59CB\u6E38\u620F"
    };
  }
  async me(token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    return { ok: true, name: hit.acc.name, invited: !!hit.acc.invited };
  }
  /* 服务端门禁：时间窗、账号、邀请码一次性判定。
     客户端传什么都不影响结果——只认令牌对应的账号和服务器的当前时间。 */
  async gate(token, clientZone) {
    const hit = await this.accountByToken(token);
    const account = hit ? { invited: !!hit.acc.invited, name: hit.acc.name } : null;
    let zone = Number(clientZone);
    if (!Number.isFinite(zone) || zone < -720 || zone > 720) zone = 480;
    const nowMs = Date.now() + zone * 6e4;
    const res = gate(account, nowMs);
    res.user = account ? { name: account.name, invited: account.invited } : null;
    res.serverTs = Date.now();
    return res;
  }
  async activate(token, invite) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    if (hit.acc.invited) return { ok: true, code: "ok", invited: true, msg: "\u5DF2\u7ECF\u6FC0\u6D3B\u8FC7\u4E86" };
    if (!await inviteOk(invite)) return fail("invite", "\u9080\u8BF7\u7801\u4E0D\u5BF9");
    hit.acc.invited = true;
    hit.acc.updated = Date.now();
    await this.put("acc:" + hit.key, hit.acc);
    return { ok: true, code: "ok", invited: true, name: hit.acc.name, msg: "\u9080\u8BF7\u7801\u5DF2\u6FC0\u6D3B" };
  }
  async logout(token) {
    if (token) await this.del("tok:" + token);
    return { ok: true };
  }
  async changePassword(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const oldPw = String(body.oldPassword == null ? "" : body.oldPassword);
    const newPw = String(body.newPassword == null ? "" : body.newPassword);
    if (newPw.length < 4) return fail("pw", "\u65B0\u5BC6\u7801\u81F3\u5C11 4 \u4F4D");
    if (newPw.length > 64) return fail("pw", "\u65B0\u5BC6\u7801\u6700\u591A 64 \u4F4D");
    const acc = hit.acc;
    let good;
    if (acc.algo === "pbkdf2") {
      good = await pbkdf2Hex(oldPw, acc.salt, acc.iter || PBKDF2_ITER) === acc.hash;
    } else {
      good = await sha256Hex(acc.salt + "|" + oldPw + "|arcade-v1") === acc.hash;
    }
    if (!good) return fail("pw", "\u539F\u5BC6\u7801\u4E0D\u5BF9");
    const salt = randomHex(16);
    acc.algo = "pbkdf2";
    acc.salt = salt;
    acc.hash = await pbkdf2Hex(newPw, salt, PBKDF2_ITER);
    acc.iter = PBKDF2_ITER;
    acc.updated = Date.now();
    const newToken = await this.issueToken(hit.key, { revokeExisting: true, account: acc });
    return { ok: true, token: newToken, msg: "\u5BC6\u7801\u5DF2\u66F4\u65B0" };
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
        skipped.push({ name: String(row && row.name || ""), why: "bad" });
        continue;
      }
      const key = name.toLowerCase();
      if (await this.get("acc:" + key)) {
        skipped.push({ name, why: "exists" });
        continue;
      }
      if (count >= MAX_ACCOUNTS) {
        skipped.push({ name, why: "full" });
        continue;
      }
      await this.put("acc:" + key, {
        name,
        algo: "arcade-v1",
        salt,
        hash,
        iter: 0,
        invited: !!row.invited,
        created: Number(row.created) || Date.now(),
        updated: Date.now()
      });
      count++;
      imported.push(name);
    }
    return { ok: true, imported, skipped };
  }
  /* ---------------- 进度 ---------------- */
  async progressGet(token, gameRaw) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const game = cleanGame(gameRaw);
    if (!game) return fail("game", "\u7F3A\u5C11\u6E38\u620F\u540D");
    const row = await this.get("save:" + hit.key + ":" + game);
    if (!row) return { ok: true, game, data: null, updated: 0 };
    return {
      ok: true,
      game,
      data: row.deleted ? null : row.data,
      updated: progressVersion(row),
      clientAt: row.clientAt || 0,
      deleted: !!row.deleted
    };
  }
  async progressSave(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const game = cleanGame(body.game);
    if (!game) return fail("game", "\u7F3A\u5C11\u6E38\u620F\u540D");
    const data = body.data;
    const checked = saveSize(data);
    if (checked.error) return checked.error;
    if (!validBase(body)) return fail("base", "\u5B58\u6863\u7248\u672C\u53F7\u683C\u5F0F\u4E0D\u5BF9");
    const key = "save:" + hit.key + ":" + game;
    return this.state.storage.transaction(async (txn) => {
      const existing = await txn.get(key);
      if (Object.hasOwn(body, "base") && progressVersion(existing) !== body.base) {
        return progressConflict(game, existing);
      }
      if (!existing) {
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return fail("full", "\u8FD9\u4E2A\u8D26\u53F7\u7684\u5B58\u6863\u6570\u91CF\u5DF2\u8FBE\u4E0A\u9650");
      }
      const updated = nextProgressVersion(existing);
      const clientAt = Number.isFinite(body.clientAt) ? body.clientAt : 0;
      await txn.put(key, { data, updated, clientAt });
      return { ok: true, game, updated, size: checked.size };
    });
  }
  async progressList(token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const all = await this.savesFor(hit.key);
    const games = [];
    for (const [k, v] of all) {
      if (!v || v.deleted) continue;
      games.push({ game: k.slice(("save:" + hit.key + ":").length), updated: v.updated || 0 });
    }
    games.sort((a, b) => a.game.localeCompare(b.game));
    return { ok: true, games };
  }
  async progressAll(token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const all = await this.savesFor(hit.key);
    const items = {};
    for (const [k, v] of all) {
      if (!v) continue;
      items[k.slice(("save:" + hit.key + ":").length)] = {
        data: v.deleted ? null : v.data,
        updated: progressVersion(v),
        deleted: !!v.deleted
      };
    }
    return { ok: true, items };
  }
  async progressDelete(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const game = cleanGame(body.game);
    if (!game) return fail("game", "\u7F3A\u5C11\u6E38\u620F\u540D");
    if (!validBase(body)) return fail("base", "\u5B58\u6863\u7248\u672C\u53F7\u683C\u5F0F\u4E0D\u5BF9");
    const key = "save:" + hit.key + ":" + game;
    return this.state.storage.transaction(async (txn) => {
      const existing = await txn.get(key);
      if (Object.hasOwn(body, "base") && progressVersion(existing) !== body.base) {
        return progressConflict(game, existing);
      }
      if (!existing) {
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return fail("full", "\u8FD9\u4E2A\u8D26\u53F7\u7684\u5B58\u6863\u6570\u91CF\u5DF2\u8FBE\u4E0A\u9650");
      }
      const updated = nextProgressVersion(existing);
      await txn.put(key, { data: null, updated, deleted: true, clientAt: 0 });
      return { ok: true, game, updated, data: null, deleted: true };
    });
  }
  async progressBulk(body, token) {
    const hit = await this.accountByToken(token);
    if (!hit) return fail("auth", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55");
    const items = body.items && typeof body.items === "object" && !Array.isArray(body.items) ? body.items : {};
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
      const key = "save:" + hit.key + ":" + game;
      const result = await this.state.storage.transaction(async (txn) => {
        if (await txn.get(key)) return "exists";
        const all = await this.savesFor(hit.key, txn);
        if (all.size >= MAX_GAMES) return "full";
        const updated = nextProgressVersion(null);
        const clientAt = Number.isFinite(body.clientAt) ? body.clientAt : 0;
        await txn.put(key, { data, updated, clientAt });
        return "imported";
      });
      if (result !== "imported") {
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
    return String(key || "") === String(secret);
  }
  async adminList() {
    const all = await this.state.storage.list({ prefix: "acc:" });
    const rows = [];
    for (const [k, v] of all) {
      if (!v) continue;
      rows.push({
        name: v.name,
        invited: !!v.invited,
        created: v.created || 0,
        updated: v.updated || 0,
        algo: v.algo || "arcade-v1"
      });
    }
    rows.sort((a, b) => a.created - b.created);
    return { ok: true, count: rows.length, accounts: rows };
  }
  async adminDelete(body) {
    const name = cleanName(body.name);
    if (!name) return fail("name", "\u7F3A\u5C11 name");
    const key = name.toLowerCase();
    const acc = await this.get("acc:" + key);
    if (!acc) return fail("nouser", "\u6CA1\u6709\u8FD9\u4E2A\u8D26\u53F7");
    await this.del("acc:" + key);
    const tokens = await this.state.storage.list({ prefix: "tok:" });
    for (const [k, v] of tokens) if (v && v.key === key) await this.del(k);
    const saves = await this.savesFor(key);
    for (const [k] of saves) await this.del(k);
    return { ok: true, name: acc.name || name };
  }
  /* ---------------- 路由 ---------------- */
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: HEADERS });
    }
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/api/health" || path === "/health") {
      return json({
        ok: true,
        service: VERSION,
        users: await this.countAccounts(),
        ts: Date.now()
      });
    }
    const token = this.tokenOf(request, url);
    const body = request.method === "POST" || request.method === "DELETE" ? await this.readJson(request) : null;
    try {
      if (request.method === "POST" && path === "/api/register") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.register(body));
      }
      if (request.method === "POST" && path === "/api/login") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.login(body));
      }
      if (request.method === "GET" && path === "/api/me") {
        return json(await this.me(token));
      }
      if (request.method === "GET" && path === "/api/gate") {
        return json(await this.gate(token, url.searchParams.get("tz")));
      }
      if (request.method === "POST" && path === "/api/invite") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.activate(body.token || token, body.invite));
      }
      if (request.method === "POST" && path === "/api/logout") {
        return json(await this.logout(body && body.token ? body.token : token));
      }
      if (request.method === "POST" && path === "/api/password") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.changePassword(body, body.token || token));
      }
      if (request.method === "POST" && path === "/api/migrate") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.migrate(body));
      }
      if (request.method === "GET" && path === "/api/progress") {
        return json(await this.progressGet(token, url.searchParams.get("game")));
      }
      if (request.method === "POST" && path === "/api/progress") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.progressSave(body, body.token || token));
      }
      if (request.method === "GET" && path === "/api/progress/list") {
        return json(await this.progressList(token));
      }
      if (request.method === "GET" && path === "/api/progress/all") {
        return json(await this.progressAll(token));
      }
      if ((request.method === "POST" || request.method === "DELETE") && path === "/api/progress/delete") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.progressDelete(body, body.token || token));
      }
      if (request.method === "POST" && path === "/api/progress/bulk") {
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.progressBulk(body, body.token || token));
      }
      if (path === "/api/admin/list" || path === "/api/admin/delete") {
        if (!this.adminOk(body ? body.key : url.searchParams.get("key"))) {
          return json({ ok: false, msg: "not found" }, 404);
        }
        if (path === "/api/admin/list") return json(await this.adminList());
        if (!body) return json(fail("bad", "\u53C2\u6570\u4E0D\u5168"), 400);
        return json(await this.adminDelete(body));
      }
    } catch (e) {
      return json(fail("server", "\u670D\u52A1\u7AEF\u51FA\u9519\uFF1A" + (e && e.message ? e.message : "unknown")), 500);
    }
    return json({ ok: false, msg: "not found" }, 404);
  }
};
export {
  ArcadeServer,
  index_default as default
};
//# sourceMappingURL=index.js.map
