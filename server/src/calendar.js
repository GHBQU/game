/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* 游戏厅 · 服务端日历数据（防沉迷时间窗的唯一真实来源）
 * ---------------------------------------------------------------------------
 * 与仓库根目录的 holidays.js 内容保持一致。改节假日时两处都要改：
 *   holidays.js              前端展示用
 *   server/src/calendar.js   服务端判定用（这份才是真正生效的）
 *
 * 数据来源：国务院办公厅 2026 / 2027 年节假日安排通知。
 * 日期一律 'MM-DD'；off = 放假，work = 调休上课/上班。
 */

export const CALENDAR = {
  years: {
    2026: {
      off: [
        ['01-01', '01-03', '元旦'],
        ['02-15', '02-23', '春节'],
        ['04-04', '04-06', '清明节'],
        ['05-01', '05-05', '劳动节'],
        ['06-19', '06-21', '端午节'],
        ['09-25', '09-27', '中秋节'],
        ['10-01', '10-07', '国庆节']
      ],
      work: ['01-04', '02-14', '02-28', '05-09', '09-20', '10-10']
    },
    2027: {
      off: [
        ['01-01', '01-03', '元旦'],
        ['02-05', '02-13', '春节'],
        ['04-03', '04-05', '清明节'],
        ['05-01', '05-05', '劳动节'],
        ['06-09', '06-09', '端午节'],
        ['09-15', '09-15', '中秋节'],
        ['10-01', '10-07', '国庆节']
      ],
      work: ['01-31', '02-14', '05-08', '09-26', '10-09']
    }
  },
  vacations: [
    { name: '寒假', from: '01-20', to: '02-20' },
    { name: '暑假', from: '07-01', to: '08-31' }
  ]
};

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function mmdd(d) { return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

function inRange(mm, from, to) {
  if (from <= to) return mm >= from && mm <= to;
  return mm >= from || mm <= to;
}

function classify(date) {
  const mm = mmdd(date);
  const year = date.getUTCFullYear();
  const yr = CALENDAR.years[year];
  if (yr && yr.work.indexOf(mm) >= 0) return { school: true, reason: '调休上课', kind: 'makeup' };
  if (yr) {
    for (const row of yr.off || []) {
      if (inRange(mm, row[0], row[1])) return { school: false, reason: row[2], kind: 'holiday' };
    }
  }
  for (const v of CALENDAR.vacations || []) {
    if (inRange(mm, v.from, v.to)) return { school: false, reason: v.name, kind: 'vacation' };
  }
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return { school: false, reason: '周末', kind: 'weekend' };
  return { school: true, reason: '上学日', kind: 'weekday' };
}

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

/* 当天可玩时间窗，单位：分钟。与前端 arcade.js 的 windows() 规则一致。 */
export function windows(date) {
  const cls = classify(date);
  if (!cls.school) return [[0, 1440]];
  const w = [[0, 7 * 60], [16 * 60 + 30, 1440]];
  const dow = date.getUTCDay();
  if (dow === 1 || dow === 5) w.push([15 * 60 + 15, 16 * 60 + 30]);
  if (dow === 2) w.push([15 * 60 + 15, 17 * 60 + 30]);
  return merge(w);
}

function isOpen(date) {
  const m = date.getUTCHours() * 60 + date.getUTCMinutes();
  for (const w of windows(date)) if (m >= w[0] && m < w[1]) return true;
  return false;
}

function nextOpen(now) {
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    for (const w of windows(d)) {
      if (w[0] * 60000 + d.getTime() > now.getTime()) return w[0] * 60000 + d.getTime();
    }
  }
  return null;
}

/* 服务端口径：返回 { ok, code, open, cls, windows, next, now }
   code: login / invite / time / ok —— 与前端 status() 一致，方便前端直接显示。 */
export function gate(account, nowMs) {
  const now = new Date(nowMs || Date.now());
  const cls = classify(now);
  const open = isOpen(now);
  const res = {
    ok: false, code: 'login', open, cls: cls.reason, kind: cls.kind,
    windows: windows(now), next: null, now: now.getTime(),
  };
  if (!account) { res.code = 'login'; return res; }
  if (!account.invited) { res.code = 'invite'; return res; }
  if (!open) { res.code = 'time'; res.next = nextOpen(now); return res; }
  res.ok = true;
  res.code = 'ok';
  return res;
}
