import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import {inflateSync} from 'node:zlib';
import {Game} from '../src/game.mjs';
import {Scavenge} from '../src/house.mjs';
import '../src/tables.js';
import '../assets/actors/actors.js';
import '../assets/world/world.js';

const data=globalThis.localPackage, catalog=globalThis.residenceData;
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
for(const lib of ['three','rapier'])runInThisContext(read('vendor/'+lib+'.min.js'));
function meshCheck(mesh){
  const raw=inflateSync(Buffer.from(mesh.bytes,'base64'));
  assert.equal(raw.length,mesh.size);
  let offset=0;
  for(const [,mat,n,m] of mesh.groups){
    assert(catalog.materials[mat]);
    offset+=32*n;
    const idx=new Uint32Array(raw.buffer,raw.byteOffset+offset,m);
    assert(idx.every(i=>i<n));
    offset+=4*m;
  }
  assert.equal(offset,raw.length);
}
async function make({index=1,player='Dad',level=2,mode='full',state=null}={}){
  const game=new Game(data,state);
  if(!state)game.begin({mode,level,player,seed:104729*index});
  const sc=new Scavenge(game,()=>{},()=>{});
  if(!state)sc.h.index=index;
  await sc.initialize();sc.ready=true;
  sc.sounds=[];sc.sound=key=>sc.sounds.push(key);
  return sc;
}
function at(sc,x,z,yaw){
  Object.assign(sc.h,{x,z,yaw});
  sc.player.setTranslation({x,y:sc.h.y,z},true);
  sc.player.setRotation(sc.rotation(),true);
  sc.stop();sc.refresh();
}
function gate(sc,forward=true){
  const {zone:{pose:[x,,z]},exit}=sc.level.gate;
  at(sc,x,z,Math.atan2(exit[0]-x,exit[2]-z)+(forward?0:Math.PI));
  assert(sc.atGate);
}
meshCheck(catalog.mesh);
assert.equal(catalog.count,20);
let rounds=0,total=0;
for(let index=1;index<=catalog.count;index++){
  await import('../assets/world/house'+index+'.js');
  const house=globalThis.residences[index];
  meshCheck(house.mesh);
  assert.equal(house.spawns.Player.length,1);
  assert(house.colliders.length&&house.gate.jump);
  for(const player of ['Dad','Mom'])for(const level of [0,1,2]){
    const sc=await make({index,player,level});
    const {h}=sc;
    assert.equal(h.preview,[20,10,0][level]);assert.equal(h.remaining,60);
    assert.equal(h.items.length,new Set(h.items.map(x=>x.go)).size);
    assert(!h.items.some(t=>t.key===player));
    for(const [k,spawns] of Object.entries(house.spawns)){
      const wanted=k===player?0:data.spawns.filter(t=>t===k).length;
      assert.equal(h.items.filter(t=>t.key===k).length,Math.min(wanted,spawns.length));
    }
    assert.equal(h.items.filter(t=>data.items[t.key].character).length,3);
    for(const t of h.items)assert(t.pose.every(Number.isFinite));
    const before=[h.x,h.z];
    sc.keys.add('w');sc.tick(.15);sc.resetInput();
    assert(Math.hypot(h.x-before[0],h.z-before[1])>.01,'immobile in '+index);
    if(level!==2)assert.equal(h.remaining,60);
    gate(sc);
    assert(sc.facing(house.gate.exit));sc.tick(.05);assert(sc.nearGate());
    assert(sc.bodies.size>0);sc.snapshot();
    assert(Object.values(h.movable).every(p=>p.slice(0,13).every(Number.isFinite)));
    sc.dispose();rounds++;total+=h.items.length;
  }
}
console.log(rounds,'rounds across all 20 residences,',total,'placements, movement and hatch overlap OK');

// Isolate a wall and four pickups in an empty space, using the retail colliders.
const testHouse=globalThis.residences[1];
function fixture(wall=true){
  const spawns={Player:[[1,0,0,0,0,0,0,1]],Water:[[2,0,.9,1.4,0,0,0,1]],
    Daughter:[[3,1.35,0,0,0,0,0,1]],Food:[[4,0,.9,-1.4,0,0,0,1]]};
  globalThis.residences[21]={spawns,bodies:{},gate:testHouse.gate,
    colliders:wall?[{layer:14,pose:[0,1,.7,0,0,0,1],shape:'box',size:[1.5,1,.07]}]:[]};
}
fixture();
const blocked=await make({index:21});
const water=blocked.h.items.find(t=>t.key==='Water');
assert(blocked.facing(water.pose));assert(!blocked.visible(water));
assert.equal(blocked.target,null);blocked.interact();assert.equal(blocked.load(),0);
blocked.keys.add('w');blocked.tick(.9);
assert(blocked.h.z<.35);blocked.dispose();
fixture(false);
for(const player of ['Dad','Mom']){
  let sc=await make({index:21,player,level:1});
  sc.interact();assert.equal(sc.load(),0);sc.tick(10);
  assert.equal(sc.h.remaining,60);assert.equal(sc.h.preview,0);
  at(sc,0,0,56*Math.PI/180);assert(!sc.facing([0,0,1.4]));
  at(sc,0,0,54*Math.PI/180);assert(sc.facing([0,0,1.4]));
  at(sc,0,-.7,0);assert.equal(sc.target,null);
  at(sc,0,0,0);assert.equal(sc.target.key,'Water');sc.interact();
  assert.equal(sc.load(),1);assert.equal(sc.itemBodies.has(2),false);
  at(sc,0,0,Math.PI/2);sc.interact();assert.equal(sc.load(),1);
  sc.tick(1.05);sc.interact();assert.equal(sc.load(),4);
  sc.tick(1.05);at(sc,0,0,Math.PI);sc.interact();assert.equal(sc.load(),4);
  assert(sc.hintUntil>sc.h.age);assert.equal(sc.h.items[0].key,'Food');
  sc.snapshot();const state=JSON.parse(JSON.stringify(sc.game.s));
  sc.dispose();sc=await make({state});assert.equal(sc.load(),4);
  gate(sc,false);sc.interact();assert.equal(sc.load(),4);
  gate(sc);assert(sc.unload);sc.interact();assert.equal(sc.load(),0);
  assert.deepEqual(sc.h.delivered,['Water','Daughter']);
  sc.tick(1.1);at(sc,0,0,Math.PI);sc.interact();assert.equal(sc.load(),1);
  gate(sc,false);sc.h.remaining=.01;sc.tick(.01);assert(sc.h.ending.safe);
  sc.tick(2.5);assert.equal(sc.game.s.phase,'shelter');
  assert.deepEqual(sc.h.delivered,['Water','Daughter','Food',player]);
  // InitialEvent adds a serving of each resource on medium difficulty.
  assert.equal(sc.game.s.stock.Water,2);assert.equal(sc.game.s.stock.Food,2);
  assert(sc.game.s.people.Daughter&&sc.game.s.people[player]);
  sc.dispose();
  for (const mode of ['full','scavenge'])for(const safe of [true,false]){
    const round=await make({index:21,mode,player});
    round.h.delivered=[player==='Dad'?'Mom':'Dad'];
    if(safe)gate(round,false);
    round.h.remaining=.02;round.tick(3);
    const s=round.game.s;
    assert.equal(s.vars.WasScavengeFailed,!safe);
    assert.equal(s.ending?.type,!safe?'late':mode==='scavenge'?'safe':undefined);
    assert.equal(s.phase,safe&&mode==='full'?'shelter':'end');
    round.dispose();
  }
}
console.log('Wall, direction, range, preview, cooldown, hands, save/load, unload, timeout OK');
