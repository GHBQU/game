import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function runtime() {
  const ctx = vm.createContext({});
  for (const id of ['icons', 'pastimes', 'people', 'encounters', 'voyage', 'interface', 'life']) {
    const file = new URL('../games/yuanwang/' + id + '.js', import.meta.url);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file.pathname });
  }
  return ctx;
}

const { Voyage: V, People: P, Life, Pastimes } = runtime();
const reload = s => V.parse(V.exportable(s));

test('Yuanwang follows Lin and the pear tree only blooms when the goal is completed', () => {
  let s = V.create(42);
  assert.equal(s.people.crew.length, 24);
  assert.equal(V.date(s.people.now).full, '2186.01.01');
  assert.equal(V.keys.length, 9);
  const story = P.info(s.people, 1).story;
  V.capture(s, P.choose(s.people, 1, story.choices[0].id).events);
  for (const n of [49, 70, 91, 100]) {
    assert.ok(P.act(s.people, 1, 'project').ok);
    s = reload(s);
    V.advance(s, 90);
    assert.equal(P.info(s.people, 1).progress, n);
    assert.equal(s.blossom, n === 100);
    assert.equal(s.tallies.goals, n === 100 ? 1 : 0);
  }
  assert.equal(P.info(s.people, 1).keepsakes.length, 1);
});

test('Each of 36 object choices is playable, reloadable, recorded and limited to one use a day', () => {
  let n = 0;
  for (const items of Object.values(Pastimes)) {
    for (const item of items) {
      for (const [index, option] of item.choices.entries()) {
        let s = V.create();
        const initial = JSON.stringify(s.stocks);
        assert.ok(Life.begin(s, item.id, index, 1).ok);
        assert.ok(!Life.begin(s, item.id, index, 2).ok);
        assert.ok(Life.cancel(s, 1).ok);
        assert.equal(JSON.stringify(s.stocks), initial);
        assert.ok(Life.begin(s, item.id, index, 1).ok);
        s = reload(s);
        V.advance(s, item.minutes);
        assert.equal(s.objects[item.id].mask, 1 << index);
        assert.ok(P.get(s.people, 1).diary.some(x => x.text === option.note));
        assert.ok(!Life.begin(s, item.id, index, 2).ok);
        V.skip(s, 1);
        assert.ok(Life.begin(s, item.id, index, 2).ok);
        n++;
      }
    }
  }
  assert.equal(n, 36);
});

test('A household, child, letter and upgrade survive changes of timescale', () => {
  let s = V.create();
  for (const action of ['chat', 'share', 'partner', 'family']) {
    assert.ok(P.act(s.people, 1, action, 2).ok, action);
    s = reload(s);
    V.advance(s, P.get(s.people, 1).task.until - s.people.now);
  }
  assert.equal(P.get(s.people, 1).partner, 2);
  assert.ok(Life.write(s, 1, 'kin', 1, '希望你也见到梨花。').ok);
  assert.ok(V.job(s, 'farm', 'upgrade').ok);
  assert.ok(V.sow(s, 1, 'soy').ok);
  V.skip(s, 365);
  s = reload(s);
  assert.equal(s.rooms.farm.level, 2);
  assert.equal(s.farms[1].crop, 'soy');
  assert.ok(P.get(s.people, 1).children.includes(s.letters[0].deliveredTo));
  assert.equal(s.letters[0].received, s.letters[0].due);
});

test('Manual jumps stop at events and damaged imports never replace valid state', () => {
  const s = V.create();
  assert.equal(V.skip(s, 7, false), 1);
  assert.equal(V.skip(s, 7, false), 0);
  const id = s.urgent[0].id;
  assert.ok(V.settle(s, id, 0).ok);
  assert.ok(!V.settle(s, id, 0).ok);
  for (const damage of [
    x => x.farms[1].crop = 'unknown',
    x => x.people.crew[0].age = 'missing',
    x => x.rooms.bridge.hp = -9,
    x => x.people.crew[1].id = 1,
    x => x.people.crew[0].project.steps = null,
    x => x.letters = [{ due: -1 }],
    x => delete x.stocks.water
  ]) {
    const copy = reload(s);
    damage(copy);
    assert.throws(() => reload(copy));
  }
  assert.equal(reload(s).people.focus, 1);
});
