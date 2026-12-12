import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = fs.readFileSync(new URL('../games/super-kart-8/js/progress.js', import.meta.url), 'utf8');
const gameSource = fs.readFileSync(new URL('../games/super-kart-8/js/game.js', import.meta.url), 'utf8');
const roster = Array.from({ length: 8 }, (_, i) => ({ id: 'driver' + i, name: '车手' + i }));
const tracks = Array.from({ length: 5 }, (_, i) => ({ id: 'track-' + i }));
const prefs = { charId: 'driver0', cc: 100, laps: 3, diff: 1, cup: true };

function browser(storage = new Map()) {
  const SK = { U: {}, CUPS: [{ id: 'mushroom', name: '蘑菇杯' }], TRACKS: tracks,
    tracksOfCup: () => tracks, Character: { ROSTER: roster, get: id => roster.find(r => r.id === id) } };
  const context = vm.createContext({ window: { SK, addEventListener() {} },
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
    document: { readyState: 'loading' }, THREE: { Vector3: class {} }, console });
  vm.runInContext(source, context);
  // Access actual game methods without constructing a WebGL renderer or starting a race.
  vm.runInContext(gameSource.replace('class Game {', 'const Game = SK.TestGame = class Game {'), context);
  return { SK, storage };
}

test('race and selection saves survive reload and keep race formats separate', () => {
  const { SK, storage } = browser();
  SK.Progress.setSelection({ ...prefs, cupIndex: 0, cupTrackIndex: 2, quality: 'high', music: false });
  SK.Progress.recordRace(tracks[0], prefs, { finishTime: 110, position: 3, lapTimes: [36, 35, 39] });
  SK.Progress.recordRace(tracks[0], prefs, { finishTime: 115, position: 1, lapTimes: [34, 39, 42] });
  SK.Progress.recordRace(tracks[0], { ...prefs, laps: 1 }, { finishTime: 40, position: 1, lapTimes: [40] });
  SK.Progress.recordRace(tracks[0], prefs, { finishTime: 90, position: 2, lapTimes: [30] }, true);
  const restored = browser(storage).SK.Progress;
  assert.equal(restored.selection().cupTrackIndex, 2);
  assert.equal(restored.selection().quality, undefined);
  assert.equal(restored.selection().music, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(restored.raceRecord(tracks[0], prefs))),
    { bestTime: 110, bestLap: 34, bestPosition: 1, races: 2 });
  assert.equal(restored.raceRecord(tracks[0], { ...prefs, laps: 1 }).bestTime, 40);
  assert.equal(restored.raceRecord(tracks[0], prefs, true).bestTime, 90);
});

test('a cup resumes after the completed round with the same roster and points', () => {
  const { SK, storage } = browser();
  const game = Object.create(SK.TestGame.prototype);
  const order = roster.map((r, i) => ({ charId: r.id, name: r.name, isPlayer: i === 0, position: i + 1 }));
  Object.assign(game, { progress: SK.Progress, settings: { ...prefs }, cupMode: true, cupIndex: 0,
    cupRound: 0, cupRoster: order.map(r => ({ charId: r.charId, isPlayer: r.isPlayer })),
    cupResults: [], cupPoints: {}, trackDef: tracks[0], karts: order, player: order[0] });
  game._cupAddPoints(order);
  const restoredSK = browser(storage).SK;
  const resumed = Object.create(restoredSK.TestGame.prototype);
  let started = false;
  Object.assign(resumed, { progress: restoredSK.Progress, settings: {},
    _buildTrack: (track, done) => { assert.equal(track.id, 'track-1'); done(); },
    startRace: () => { started = true; } });
  resumed._resumeCup();
  assert.equal(started, true);
  assert.equal(resumed.cupRound, 1);
  assert.equal(resumed.cupPoints.driver0, 15);
  assert.equal(resumed.cupResults[0].def.id, 'track-0');
  assert.equal(resumed.cupRoster.length, 8);

  // Restarting the same round snapshots the points before that round, avoiding double scoring.
  game._saveCupProgress(0);
  assert.equal(SK.Progress.activeCup().nextRound, 0);
  assert.equal(SK.Progress.activeCup().points.driver0, 0);
});

test('finishing the last cup round saves the result and clears the resume slot', () => {
  const { SK, storage } = browser();
  const game = Object.create(SK.TestGame.prototype);
  const order = roster.map((r, i) => ({ charId: r.id, name: r.name, isPlayer: i === 0, position: i + 1 }));
  Object.assign(game, { progress: SK.Progress, settings: { ...prefs }, cupMode: true, cupIndex: 0,
    cupRound: 0, cupRoster: order.map(r => ({ charId: r.charId, isPlayer: r.isPlayer })),
    cupResults: [], cupPoints: {}, karts: order, player: order[0] });
  for (let i = 0; i < 5; i++) {
    game.cupRound = i;
    game.trackDef = tracks[i];
    game._cupAddPoints(order);
  }
  const restored = browser(storage).SK.Progress;
  assert.equal(restored.activeCup(), null);
  assert.equal(restored.cupRecord(0, prefs).bestPoints, 75);
  assert.equal(restored.cupRecord(0, prefs).bestPosition, 1);
});

test('malformed saves cannot create invalid selections or resume cups', () => {
  const storage = new Map([['sk-progress.v1', JSON.stringify({ v: 1,
    selection: { charId: 'unknown', cc: 999, quality: 'high' },
    records: { 'track-0:100:3:1:solo': { bestTime: -10, bestPosition: 0 } },
    activeCup: { cupIndex: 99, nextRound: -1 } })]]);
  const progress = browser(storage).SK.Progress;
  assert.equal(Object.keys(progress.selection()).length, 0);
  assert.equal(progress.activeCup(), null);
  assert.equal(progress.raceRecord(tracks[0], prefs), null);
});
