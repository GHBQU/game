/* Super Kart 8 — gameplay saves; ArcadeProgress uploads this key to the Worker. */
(function () {
  'use strict';
  const SK = window.SK = window.SK || {};
  const KEY = 'sk-progress.v1';
  const copy = value => JSON.parse(JSON.stringify(value));
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const positive = value => Number.isFinite(value) && value > 0;
  const position = value => Number.isInteger(value) && value >= 1 && value <= 8;
  const character = id => SK.Character.ROSTER.some(c => c.id === id);

  function selection(raw) {
    const out = {};
    if (!object(raw)) return out;
    if (character(raw.charId)) out.charId = raw.charId;
    if ([50, 100, 150, 200].includes(raw.cc)) out.cc = raw.cc;
    if ([1, 2, 3, 5].includes(raw.laps)) out.laps = raw.laps;
    if ([0.8, 1, 1.12, 1.25].includes(raw.diff)) out.diff = raw.diff;
    if (typeof raw.cup === 'boolean') out.cup = raw.cup;
    if (Number.isInteger(raw.cupIndex) && SK.CUPS[raw.cupIndex]) out.cupIndex = raw.cupIndex;
    if (Number.isInteger(raw.cupTrackIndex) && raw.cupTrackIndex >= 0 && raw.cupTrackIndex < 5) out.cupTrackIndex = raw.cupTrackIndex;
    return out;
  }

  function activeCup(raw) {
    if (!object(raw) || !Number.isInteger(raw.cupIndex) || !SK.CUPS[raw.cupIndex] ||
        !Number.isInteger(raw.nextRound) || raw.nextRound < 0 || raw.nextRound >= 5 ||
        !Array.isArray(raw.roster) || raw.roster.length !== 8 ||
        new Set(raw.roster.map(r => r && r.charId)).size !== 8 ||
        raw.roster.some(r => !r || !character(r.charId) || typeof r.isPlayer !== 'boolean') ||
        raw.roster.filter(r => r.isPlayer).length !== 1 || !object(raw.points) ||
        !Array.isArray(raw.results) || raw.results.length !== raw.nextRound) return null;
    const prefs = selection(raw.settings);
    if (!prefs.charId || !prefs.cc || !prefs.laps || !prefs.diff ||
        !raw.roster.some(r => r.isPlayer && r.charId === prefs.charId)) return null;
    const points = {};
    for (const r of raw.roster) {
      const pts = raw.points[r.charId] || 0;
      if (!Number.isFinite(pts) || pts < 0 || pts > 75) return null;
      points[r.charId] = pts;
    }
    const results = [];
    for (let i = 0; i < raw.results.length; i++) {
      const row = raw.results[i];
      if (!object(row) || row.trackId !== SK.tracksOfCup(raw.cupIndex)[i].id ||
          !Array.isArray(row.order) || row.order.length !== 8 || !object(row.pts) ||
          new Set(row.order.map(r => r && r.charId)).size !== 8 ||
          new Set(row.order.map(r => r && r.pos)).size !== 8) return null;
      const order = [];
      const pts = {};
      for (const racer of row.order) {
        const entrant = raw.roster.find(r => r.charId === racer.charId);
        if (!entrant || racer.isPlayer !== entrant.isPlayer || !position(racer.pos) ||
            !Number.isFinite(row.pts[racer.charId]) || row.pts[racer.charId] < 0 || row.pts[racer.charId] > 15) return null;
        order.push({ charId: racer.charId, isPlayer: racer.isPlayer, pos: racer.pos,
          name: SK.Character.get(racer.charId).name });
        pts[racer.charId] = row.pts[racer.charId];
      }
      results.push({ trackId: row.trackId, order, pts });
    }
    return { cupIndex: raw.cupIndex, nextRound: raw.nextRound, settings: prefs,
      roster: raw.roster.map(r => ({ charId: r.charId, isPlayer: r.isPlayer })), points, results };
  }

  function load() {
    const out = { v: 1, selection: {}, records: {}, cups: {}, activeCup: null };
    let raw;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (_) { return out; }
    if (!object(raw) || raw.v !== 1) return out;
    out.selection = selection(raw.selection);
    for (const key of Object.keys(object(raw.records) ? raw.records : {}).slice(0, SK.TRACKS.length * 128)) {
      const r = raw.records[key];
      if (!/^[a-z0-9-]+:(50|100|150|200):(1|2|3|5):(0\.8|1|1\.12|1\.25):(solo|online)$/.test(key) ||
          !object(r) || !positive(r.bestTime) || !position(r.bestPosition)) continue;
      out.records[key] = { bestTime: r.bestTime, bestLap: positive(r.bestLap) ? r.bestLap : 0,
        bestPosition: r.bestPosition, races: Math.max(1, Math.min(1e9, Math.floor(r.races) || 1)) };
    }
    for (const cup of SK.CUPS) for (const cc of [50, 100, 150, 200]) for (const diff of [0.8, 1, 1.12, 1.25]) {
      const key = cup.id + ':' + cc + ':' + diff;
      const r = object(raw.cups) && raw.cups[key];
      if (r && position(r.bestPosition) && Number.isFinite(r.bestPoints) && r.bestPoints >= 0 && r.bestPoints <= 75) {
        out.cups[key] = { bestPosition: r.bestPosition, bestPoints: r.bestPoints,
          completed: Math.max(1, Math.min(1e9, Math.floor(r.completed) || 1)) };
      }
    }
    out.activeCup = activeCup(raw.activeCup);
    return out;
  }

  const data = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (_) { return false; }
  }
  const raceKey = (track, settings, online) =>
    [track.id, settings.cc, settings.laps, settings.diff, online ? 'online' : 'solo'].join(':');
  const cupKey = (cupIndex, settings) => [SK.CUPS[cupIndex].id, settings.cc, settings.diff].join(':');

  SK.Progress = {
    selection: () => copy(data.selection),
    setSelection(value) { data.selection = selection(value); return save(); },
    raceRecord(track, settings, online) { return data.records[raceKey(track, settings, online)] || null; },
    recordRace(track, settings, player, online) {
      if (!track || !positive(player.finishTime) || !position(player.position)) return false;
      const key = raceKey(track, settings, online), old = data.records[key];
      const laps = (player.lapTimes || []).filter(positive);
      const lap = laps.length ? Math.min(...laps) : 0;
      data.records[key] = { bestTime: Math.min(old ? old.bestTime : Infinity, player.finishTime),
        bestLap: lap ? Math.min(old && old.bestLap || Infinity, lap) : old && old.bestLap || 0,
        bestPosition: Math.min(old ? old.bestPosition : 8, player.position), races: (old ? old.races : 0) + 1 };
      return save();
    },
    cupRecord(cupIndex, settings) { return data.cups[cupKey(cupIndex, settings)] || null; },
    recordCup(cupIndex, settings, rank, points) {
      if (!position(rank) || !Number.isFinite(points) || points < 0 || points > 75) return false;
      const key = cupKey(cupIndex, settings), old = data.cups[key];
      data.cups[key] = { bestPosition: Math.min(old ? old.bestPosition : 8, rank),
        bestPoints: Math.max(old ? old.bestPoints : 0, points), completed: (old ? old.completed : 0) + 1 };
      data.activeCup = null;
      return save();
    },
    activeCup: () => data.activeCup ? copy(data.activeCup) : null,
    saveActiveCup(value) { data.activeCup = activeCup(value); return save(); }
  };
})();
