import {execute} from './events.mjs';

// An Event can be shared by several decks. Its current state belongs to the
// event, not to a copy of the card inside one of the decks.
export function prepareScheduler(game) {
  const cfg=game.data['event-config'], s=game.s;
  s.deck=cfg.deckLists[cfg.startDecks].slice();
  s.eventStates={};
  s.achieved={};
  s.schedule=[];
  s.executed={};
}

function testConditions(game,name,scheduled) {
  const event=game.data.events[name];
  if (!event) return {ok:false};
  for (const key of event.conditions || []) {
    const r=execute(game,key,'ConditionEvaluation',null,{scheduled});
    if (!r.condition) return {ok:false,retry:r.retry};
  }
  return {ok:true};
}
export function eligible(game,name) {
  return testConditions(game,name,false).ok;
}

function byWeight(game, options) {
  const sum=options.reduce((acc,entry)=>Math.fround(acc+entry[1]),0);
  if (!sum) return game.pick(options)?.[0];
  const roll=Math.fround(game.random()*sum);
  let upto=0;
  for(const [name,weight] of options) {
    upto=Math.fround(upto+weight);
    if (roll<upto) return name;
  }
  return options.at(-1)?.[0];
}
export function pickFromDeck(game,only) {
  const {s,data}=game, decks=data['event-config'].decks;
  const active=[], discarded=[], pools={};
  for (const key of only?[only]:s.deck) {
    const deck=decks[key];
    if (!deck||(!only&&deck.probability<=0)) continue;
    const first=[], second=[];
    for (const entry of deck.entries) {
      const [name]=entry;
      const state=s.eventStates[name]??data.events[name].start;
      if (state===3||!eligible(game,name)) continue;
      (state===1?first:second).push(entry);
    }
    pools[key]=first.length?first:second;
    if (pools[key].length) (first.length?active:discarded).push([key,deck.probability]);
  }
  const candidates=active.length?active:discarded;
  if (!candidates.length) return null;
  const key=byWeight(game,game.shuffle(candidates));
  return byWeight(game,pools[key]);
}

// Scheduler.AddSurvivalEventToSpecificDay probes the roll through max,
// then probes earlier slots down to min before exceeding the range.
// Reports and system listeners can share a day with a survival choice.
export function schedule(game,name,days,{min=days,max=days,force=false,ignore=false}={}) {
  const {s,data}=game, event=data.events[name];
  if (!event) return;
  const base=s.day;
  let due=base+days;
  if (event.script==='SurvivalEvent') {
    const busy=day=>s.schedule.find(e=>e.due===day&&data.events[e.name].script==='SurvivalEvent');
    if (force&&busy(due)?.name!==name) {
      let occupant=busy(due);
      for(let n=due+1;occupant;n++) {
        const next=busy(n);
        occupant.due=n;
        occupant=next;
      }
    } else if (busy(due)) {
      let next=due+1;
      while (next<=base+max&&busy(next)) next++;
      if (next>base+max) {
        next=due-1;
        while(next>=base+min&&busy(next)) next--;
        if(next<base+min) {
          next=base+max+1;
          while (busy(next)) next++;
        }
      }
      due=next;
    }
  }
  const slot={name,due};
  if (force) slot.force=true;
  if (ignore) slot.ignore=true;
  s.schedule.push(slot);
  return slot;
}

export function drawEvent(game) {
  const {s,data}=game;
  const index=s.schedule.findIndex(e=>e.due<=s.day&&data.events[e.name].script==='SurvivalEvent');
  if(index!==-1) {
    const [slot]=s.schedule.splice(index,1);
    if(s.day===1) return slot.name;
    const {ok,retry}=testConditions(game,slot.name,true);
    if (ok||slot.ignore) return slot.name;
    if (retry) schedule(game,slot.name,Math.max(1,retry.days),retry);
  }
  return pickFromDeck(game);
}

export function runReports(game,phase) {
  const {s,data}=game, kind=phase==='System'?'SystemEvent':'ReportEvent';
  const response={terms:[],history:[],lines:[],sounds:[],calls:[]};
  // ActualDay is already incremented when the previous day's reports run.
  // Zero-delay registrations from inside a report belong to the next batch.
  const due=s.schedule.filter(e=>e.due<s.day&&data.events[e.name].script===kind);
  s.schedule=s.schedule.filter(e=>!due.includes(e));
  for (const {name} of due) {
    const r=execute(game,name,'OnReport');
    for(const key of ['terms','history','lines','sounds','calls']) response[key].push(...(r[key]||[]));
    if(r.ending&&!response.ending) {
      for(const key of ['ending','won','visual','jingle','title','path']) response[key]=r[key];
    }
  }
  return response;
}
