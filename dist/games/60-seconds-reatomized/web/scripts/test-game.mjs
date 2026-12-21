import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Game, FAMILY} from '../src/game.mjs';
import {execute} from '../src/events.mjs';

const json = file => JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'));
const translation = json('localization');
const data={...json('gameplay'),events:json('events'),
  defaults:Object.fromEntries(Object.entries(json('variables')).map(([k,v])=>[k,v.value])),
  zh:Object.fromEntries(Object.entries(translation.terms).map(([k,v])=>[k,v[translation.languages.indexOf('zh-CN')]]))};
const fresh=(seed=100)=>{
  const g=new Game(data);g.begin({level:2,seed});
  g.enter([...FAMILY,...g.items(),...Array(8).fill('Water'),...Array(8).fill('Food')]);
  return g;
};
const checkTerms=(keys,label)=>{for(const t of keys)assert.ok(data.zh[t],label+' missing '+t);};
const trace={};
for(let seed=1;seed<=15;seed++) {
  for(const name of [...data.regular,...data.story,...data.special]) {
    let game=fresh(seed*4093);
    const ev=game.event(name);
    assert.ok(ev.kind && ev.terms.length && ev.choices.length,name+' invalid action '+JSON.stringify(ev));
    checkTerms(ev.terms,name);
    for(const key of new Set([...ev.choices,'no'])) {
      game=fresh((seed+5)*8179);
      const result=execute(game,name,'OnReport',key);
      checkTerms(result.terms.concat(result.history),name);
      if(data.story.includes(name)) {
        const id=game.s.vars.CurrentEndingIndex;
        if(key==='yes' && name==='RescueTime')assert.equal(id,3);
        else if(key==='yes' && name==='RebuildEnd')assert.equal(id,4);
        else {
          const chain=game.s.schedule.filter(x=>x.name.startsWith(name.startsWith('Rebuild')?'Rebuild':'Rescue') && x.name!=='RebuildCall' && x.name!=='RescueRadio');
          if(!['RescueRadio','RebuildCall'].includes(name))assert.ok(chain.length, name+' '+key+' missing schedule '+result.path);
        }
      }
      (trace[name]??=new Set()).add(key);
    }
  }
  for(const name of Object.keys(data.destinations)) {
    const g=fresh(seed*104729);g.s.stock={Food:0,Water:0};
    const result=execute(g,name,'Start');
    checkTerms(result.terms,name);
    assert.ok(Object.values(g.s.stock).every(x=>Number.isFinite(x) && x>=0),name);
  }
}
console.log(Object.keys(trace).length,'decision graphs,',Object.values(trace).reduce((a,v)=>a+v.size,0),'choices including declines,',Object.keys(data.destinations).length,'destinations');
function advance(g) {if(g.s.event && !g.s.draft.answer)g.choose('no');assert.ok(g.next());}
// Compare actual initialization with both the menu and the graph's integer ranges.
for(const [level,d] of data.difficulty.entries()) {
  const seen={FamilyMembers:new Set(),FoodSupply:new Set(),WaterSupply:new Set(),kit:new Set()};
  for(let i=1;i<=130;i++) {
    const game=new Game(data), s=game.begin({mode:'survival',level,seed:i*104729});
    const values={FamilyMembers:game.crew().length,FoodSupply:s.stock.Food,WaterSupply:s.stock.Water,
      kit:game.items().filter(k=>game.owned(k)).length};
    assert.equal(values.kit,s.vars.ConfigMaxItemsToAdd);
    for(const [name,n] of Object.entries(values))seen[name].add(n);
    for(const story of ['RescueRadio','RebuildCall']) {
      const delay=s.schedule.find(e=>e.name===story).due-s.day;
      assert.ok(delay>=game.variable('StorylineStartMin') && delay<=game.variable('StorylineStartMax'));
    }
  }
  for(const [name,set] of Object.entries(seen)) {
    const [min,max]=name==='kit'?[[10,12],[6,8],[3,4]][level]:d.survival[name];
    assert.deepEqual([...set].sort((a,b)=>a-b),Array.from({length:max-min+1},(_,i)=>min+i),d.name+' '+name);
  }
}
// Exercise the real per-day director, including both outcomes of the last prompt.
for(const [name,idx,port,outcome,visual] of [
  ['RescueTime',3,29,'army','Bunker_Ending_Rescue'],['RebuildEnd',4,41,'twins','Bunker_Ending_Rebuild']]) {
  const game=fresh();const s=game.s;s.event=game.event(name);
  const atPrompt=JSON.stringify(s);
  assert.equal(game.next(),false);assert.equal(JSON.stringify(s),atPrompt);
  assert.ok(game.choose('no'));const declined=JSON.stringify(s);
  assert.ok(game.next());assert.equal(s.ending,null);assert.equal(game.variable('CurrentEndingIndex'),0);
  assert.deepEqual(s.schedule.find(e=>e.name===name),{name,due:10});
  const repeat=new Game(data,JSON.parse(declined));repeat.next();
  assert.equal(JSON.stringify(repeat.s),JSON.stringify(s),'loaded decision should have the same result');
  const accepted=new Game(data,JSON.parse(atPrompt));assert.ok(accepted.choose('yes'));assert.ok(accepted.next());
  const end=accepted.s.ending;
  assert.equal(accepted.variable('CurrentEndingIndex'),idx);assert.equal(end.type,outcome);
  assert.equal(end.visual,visual);assert.ok(end.success);
  assert.ok(end.path.includes(47)&&end.path.includes(port));
  assert.ok(end.calls.some(([fn,path])=>fn==='SetProperEndgame'&&path.includes(643)));
}
for(const reason of ['Dead','Gone']) {
  const g=fresh();g.status('Dad',reason,true);assert.equal(g.checkEnding(),false);
  g.status('Mom',reason,true);assert.equal(g.checkEnding(),true);
  assert.ok(!g.s.people.Son.dead && !g.s.people.Daughter.dead);
  assert.equal(g.s.ending.type,'dead');assert.ok(g.s.ending.path.includes(2266));
}
const thirsty=fresh();for(let i=0;i<4;i++)advance(thirsty);
assert.ok(thirsty.has('Dad','VeryThirsty'));assert.equal(thirsty.s.people.Dad.dry,4);
thirsty.rationEveryone('Water');advance(thirsty);
assert.ok(!thirsty.s.ending && !thirsty.has('Dad','VeryThirsty'));
assert.equal(thirsty.s.people.Dad.dry,0);assert.equal(thirsty.variable('ThirstDeathTimeout'),5);
assert.equal(thirsty.s.stock.Water,7);
const reservations=fresh();reservations.s.stock.Food=1;reservations.s.event=reservations.event('RebuildSharing');
assert.ok(reservations.choose('Food'));assert.equal(reservations.available('Food'),0);
assert.ok(!reservations.ration('Food','Mom'));assert.ok(reservations.choose('no'));
assert.ok(reservations.ration('Food','Dad'));assert.equal(reservations.available('Food'),.75);
assert.ok(!reservations.choose('Food'));assert.ok(reservations.ration('Food','Dad'));
assert.ok(reservations.choose('Food'));advance(reservations);assert.equal(reservations.s.stock.Food,0);
console.log('Starting ranges, schedule, ending ports, reload, adult condition, hydration and stock reservations passed');
const dry=fresh();
for(let i=0;i<5;i++)advance(dry);
assert.equal(dry.s.ending.type,'dead');assert.equal(dry.s.day,5);
const quarter=fresh();quarter.rationEveryone('Food');quarter.ration('Water','Mom');advance(quarter);
assert.equal(quarter.s.stock.Food,7);assert.equal(quarter.s.stock.Water,7.75);
const solo=new Game(data);solo.begin({level:2,seed:1});solo.enter(['Mom']);solo.prepare();advance(solo);solo.selectExplorer('Mom');advance(solo);
assert.equal(solo.s.ending?.type,'absence');
const locked=new Game(data);locked.begin({level:2,seed:1});locked.enter(['Mom','Padlock']);locked.prepare();advance(locked);locked.selectExplorer('Mom');advance(locked);
assert.equal(locked.s.stock.Padlock,0);assert.equal(locked.s.stats.returned,1);assert.ok(!locked.s.ending);
assert.ok(locked.s.history.some(([,term])=>term.includes('padlock_effect_absence_short')));
const taken=new Game(data);taken.begin({level:2,seed:1});taken.enter(['Mom','Padlock']);taken.prepare();advance(taken);
taken.selectExplorer('Mom');assert.ok(taken.pack('Padlock'));advance(taken);
assert.equal(taken.s.ending.type,'absence','a lock in the backpack cannot protect the hatch');
const locations=fresh();
const ordinary=Object.keys(data.destinations).filter(n=>n!==data.destinationList.special);
assert.equal(ordinary.length,34);
for(const who of FAMILY)for(let i=0;i<100;i++)assert.ok(ordinary.includes(locations.destinationFor(who)));
locations.status('Daughter','Special',true);
assert.equal(locations.destinationFor('Daughter'),'Destination_Mutant');
locations.s.visited=ordinary.slice(0,-3);
assert.ok(ordinary.slice(-3).includes(locations.destinationFor('Dad')));
locations.s.visited=ordinary.slice(0,-2);locations.destinationFor('Dad');assert.deepEqual(locations.s.visited,[]);
assert.deepEqual(data.destinations.Destination_Backyard.descriptions,['Expeditions/ExpeditionBackyard/srv_expedition_backyard_d1']);
locations.s.ready=true;assert.ok(locations.selectExplorer('Daughter'));assert.ok(!locations.pack('Suitcase'));
assert.ok(locations.selectExplorer('Mom'));assert.equal(locations.slots(),1);
assert.ok(locations.pack('Radio'));assert.ok(!locations.pack('GasMask'));
assert.ok(locations.pack('Suitcase'));assert.equal(locations.slots(),4);
assert.ok(locations.pack('GasMask'));assert.ok(locations.pack('Cards'));assert.ok(!locations.pack('Checkers'));
locations.depart();const trip=locations.s.trip;assert.ok(!locations.usable('Radio'));
assert.ok(trip.due-trip.depart>=4 && trip.due-trip.depart<=7);
const savedTrip=JSON.stringify(locations.s);
for(const chance of [0,1]) {
  const g=new Game(data,JSON.parse(savedTrip)),s=g.s;
  s.vars.ExpeditionInventoryDamageChance=chance;s.day=trip.due;
  g.returnHome();assert.equal(s.trip,null);assert.equal(s.lastTrip.dest,trip.dest);
  for(const k of ['Cards','Suitcase'])assert.equal(s.stock[k],1-chance);
  for(const k of ['GasMask','Radio']){
    assert.equal(s.stock[k],1);assert.equal(g.usable(k),!chance);
    assert.equal(!!s.broken[k],!!chance);
  }
  assert.deepEqual(s.vars.TemporaryExpeditionItems,[]);
  checkTerms(s.report,'return');
}
for(const [person,injury] of [['Dad',null],['Mom','ExpeditionInjury2'],['Daughter','ExpeditionInjury3'],['Son','ExpeditionInjury4']]) {
  for(const gear of [[],['FirstAid']]) {
    const g=fresh();g.s.trip={person,gear};g.random=()=>0;
    execute(g,'Function_ExpeditionTryToScheduleInjury','Start');
    const due=g.s.schedule.find(e=>e.name.startsWith('ExpeditionInjury'));
    if(gear.length||!injury)assert.equal(due,undefined);
    else assert.deepEqual(due,{name:injury,due:g.s.day+g.variable('ExpeditionInjuryTimeMin')});
  }
}
console.log('Expedition conditions, equipment limits, damage, lock and delayed injuries passed');
const goods={};
for(let seed=1;seed<=300;seed++) {
  const g=new Game(data);const s=g.begin({mode:'survival',seed:seed*104729,level:seed%3});
  for(let i=0;i<180 && !s.ending;i++) {
    if(s.event){
      const first=s.event.choices.find(k=>g.canChoose(k));
      const help=data.story.includes(s.event.name)||['GiftGood','SecretRoom','VisitorsBeggar','VisitorsWanderer','ARat','Rodents','InvasionAssault'].includes(s.event.name);
      g.choose(help && first ? first:'no');
    }
    for(const k of g.crew(true)) {
      const c=s.people[k];
      if(c.dry>=4)g.ration('Water',k);
      if(c.fast>=4 || c.Hunger<.3)g.ration('Food',k);
      if(c.hurt>=4||c.sick>=9)g.ration('FirstAid',k);
    }
    if(!s.trip && g.crew().length>1){
      if(!s.ready)g.prepare();
      else {
        const target=g.crew().filter(k=>g.canSend(k)).sort((a,b)=>g.tripChance(b,[])-g.tripChance(a,[]))[0];
        if(target){g.selectExplorer(target);g.pack('GasMask');}
      }
    }
    assert.ok(g.next(),JSON.stringify([s.day,s.event,s.draft]));
    assert.ok(Object.values(s.stock).every(x=>Number.isFinite(x)&&x>=0));
    checkTerms(s.report,'day '+s.day);
    if(s.ending)checkTerms([s.ending.term,s.ending.title],s.ending.type);
  }
  const key=s.ending?.type||'active';(goods[key]??=[]).push([seed*104729,s.day,seed%3]);
}
console.log('Survival runs',Object.fromEntries(Object.entries(goods).map(([k,v])=>[k,[v.length,...v[0]]])));
assert.ok(goods.army && goods.twins && goods.dead && goods.raiders && !goods.active);
console.log('Engine checks passed');
