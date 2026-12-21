import {execute} from './events.mjs';
import {drawEvent,eligible,schedule,prepareScheduler,runReports} from './event-scheduler.mjs';

export const FAMILY = ['Dad','Mom','Daughter','Son'];
const rationKeys = ['Food','Water','FirstAid'];
const dayDraft = () => ({Food:[], Water:[], FirstAid:[], answer:null, plan:false, person:null, gear:[], destination:null});
const timedNeeds = {Food:'fast',Water:'dry'};

// Sets are useful in the interpreter. Keep the backing array on the save as well.
class DisabledItems extends Set {
  constructor(s) {
    super();
    this.state=s;
    for(const k of s?.disabled||[])super.add(k);
  }
  add(k){super.add(k);this.record();return this;}
  delete(k){const existed=super.delete(k);this.record();return existed;}
  clear(){super.clear();this.record();}
  record(){if(this.state)this.state.disabled=[...this];}
}

export class Game {
  constructor(data,state=null,profile={}) {
    this.data=data;
    this.rules=data.survival;
    this.family=FAMILY;
    this.persistent=data['event-config'].persistent;
    this.profile=Object.fromEntries(this.persistent.filter(k=>Object.hasOwn(profile||{},k)).map(k=>[k,profile[k]]));
    this.s=state;
    this.disabled=new DisabledItems(state);
  }
  profileState(){
    const vars=this.s?.vars||{};
    return {...this.profile,...Object.fromEntries(this.persistent.filter(k=>Object.hasOwn(vars,k)).map(k=>[k,vars[k]]))};
  }
  random() {
    let x=this.s.rng;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s.rng=x>>>0;
    return this.s.rng/4294967296;
  }
  integer(lo,hi){return lo+Math.floor(this.random()*(hi-lo+1));}
  between(prefix){return this.variable(prefix+'Min')+this.random()*(this.variable(prefix+'Max')-this.variable(prefix+'Min'));}
  pick(list){return list.length?list[this.integer(0,list.length-1)]:null;}
  shuffle(list){
    const copy=list.slice();
    for(let i=copy.length-1;i>0;i--){const j=this.integer(0,i); [copy[i],copy[j]]=[copy[j],copy[i]];}
    return copy;
  }
  variable(k) {
    const vars=this.s.vars;
    if(k in vars)return vars[k];
    const v=this.data['event-config']?.defaults?.[k]??this.data.defaults?.[k];
    if(Array.isArray(v))return vars[k]=v.slice();
    return v===undefined?0:v;
  }
  text(key){return this.data.zh[key]||'';}
  label(k){return this.text(this.data.items[k]?.term);}

  // Stock and equipment are separate in ItemList. A broken item still occupies
  // its slot. Bringing home a replacement restores its base durability.
  spec(k){return this.rules.inventory.items[k];}
  items(){return this.rules.inventory.order.filter(k=>!this.spec(k).serving);}
  carried(k){return this.s.trip?.gear.includes(k)||false;}
  owned(k){return !!this.s.stock[k] && (!!this.spec(k)?.serving || !this.carried(k));}
  usable(k){return this.owned(k)&&!this.s.broken[k]&&!this.disabled.has(k);}
  filterItems({available=true,items=true,remedies=true,consumables=true}={},enabledOnly=false) {
    return this.rules.inventory.order.filter(k=>{
      const type=this.spec(k).type;
      if(!(type==='SecondsItem'?items:type==='SecondsRemedium'?remedies:consumables))return false;
      if(enabledOnly&&this.disabled.has(k))return false;
      return this.owned(k)===available;
    });
  }
  change(k,amount) {
    const item=this.spec(k);if(!item)return false;
    const s=this.s, before=s.stock[k]||0, damaged=!!s.broken[k];
    s.stock[k]=Math.max(0,Math.min(item.serving?item.maxAmount??Infinity:1,Math.fround(before+amount)));
    if(!s.stock[k] || (amount>0&&(!before||damaged))){
      delete s.broken[k];delete s.durability[k];
    }
    return before!==s.stock[k] || damaged!==!!s.broken[k];
  }
  durability(k) {
    if(!this.s.stock[k]||this.s.broken[k])return 0;
    return this.s.durability[k]??this.spec(k)?.durability??100;
  }
  setDurability(k,amount) {
    const item=this.spec(k), s=this.s;
    if(!item||!s.stock[k])return false;
    if(amount<=0){
      if(!item.damageable||s.broken[k])return this.change(k,-1);
      s.broken[k]=true;delete s.durability[k];
    } else {
      delete s.broken[k];
      s.durability[k]=Math.min(amount,item.durability??100);
    }
    return true;
  }
  fix(k){return this.setDurability(k,this.spec(k)?.durability??100);}
  damage(k){return this.setDurability(k,0);}
  useItem(k,amount=this.rules.inventory.usage) {
    const item=this.spec(k);
    if(!item)return false;
    // The SecondsItem override invokes SetDamage even for a partial use.
    if(item.serving)return this.change(k,-1);
    if(item.type==='SecondsItem'||item.type==='SecondsRemedium')return this.damage(k);
    return this.setDurability(k,this.durability(k)-amount);
  }

  addMember(k) {
    const def=this.rules.characters[k];
    if(!def||this.s.people[k])return;
    const c=this.s.people[k]={key:k,dry:0,fast:0,flags:{},previous:[],
      sick:false,hurt:false,crazy:false,dead:false,gone:false,special:false};
    for(const [name,need] of Object.entries(def.needs))c[name]=need.value;
    for(const status of def.initial)this.status(k,status,true);
  }
  setNeed(c,need,amount) {
    if(!c||!this.rules.characters[c.key]?.needs[need])return;
    const f=Math.fround(amount);
    c[need]=f>=1-1e-6?1:Math.max(0,f);
  }
  has(k,what){return !!this.s.people[k]?.flags[what];}
  statuses(k){return Object.keys(this.s.people[k]?.flags||{});}
  statusRules(k){return this.statuses(k).map(st=>this.rules.status[st]).filter(Boolean);}
  status(k,what,on=true) {
    const c=this.s.people[k];
    if(!c||!what||!!c.flags[what]===!!on)return false;
    if(on)c.flags[what]=true;else delete c.flags[what];
    const f=c.flags;
    c.sick=!!(f.Sick||f.VerySick);c.hurt=!!(f.Hurt||f.VeryHurt);
    c.crazy=!!(f.Crazy||f.VeryCrazy);c.special=!!f.Special;
    c.gone=!!(f.Gone||f.Away);c.dead=this.statusRules(k).some(st=>st.dead);
    return true;
  }
  filterCrew({includeCaptain=true,liveOnly=true,excludeExpedition=false,excludeChoice=false,excludeInvisible=false}={}) {
    return FAMILY.filter(k=>{
      if(!this.s.people[k]||(!includeCaptain&&k===this.s.player))return false;
      return !this.statusRules(k).some(info=>(liveOnly&&info.dead)||(excludeExpedition&&!info.canDepart)
        ||(excludeChoice&&!info.canChoose)||(excludeInvisible&&!info.draw));
    });
  }
  crew(homeOnly=false){return this.filterCrew({excludeInvisible:homeOnly}).filter(k=>!this.has(k,'Gone')&&!this.has(k,'Away'));}
  conditions(k) {
    const rules=this.rules.status;
    return this.statuses(k).filter(st=>rules[st]?.visible)
      .sort((a,b)=>rules[b].priority-rules[a].priority);
  }
  onStatus(k,st,phase) {
    const event=this.rules.characters[k].actions[st]?.[phase];
    if(event)this.collect(execute(this,event,'OnStatus',null,{StatusCharacter:k,onExpedition:this.has(k,'OnExpedition')}));
  }
  persistStatuses() {
    for(const k of FAMILY) {
      const c=this.s.people[k];if(!c)continue;
      for(const st of Object.keys(this.rules.characters[k].actions)) {
        if(c.previous.includes(st)&&this.has(k,st))this.onStatus(k,st,'persist');
      }
    }
  }
  checkStatuses() {
    for(const k of FAMILY) {
      const c=this.s.people[k];if(!c)continue;
      const lost=c.previous.filter(st=>!this.has(k,st));
      for(const st of lost)this.onStatus(k,st,'exit');
      const gained=this.statuses(k).filter(st=>!c.previous.includes(st));
      for(const st of gained)this.onStatus(k,st,'enter');
      c.previous=this.statuses(k);
    }
  }

  begin({mode='full',level=0,player='Dad',seed=Date.now()}={}) {
    this.s={version:2,rng:(seed>>>0)||1,seed:seed>>>0,mode,player,level,day:0,phase:'scavenge',
      vars:{...this.profile,Difficulty:level,OnlySurvival:mode==='survival',IsScavengeOnly:mode==='scavenge'},
      stock:{Food:0,Water:0},people:{},broken:{},durability:{},disabled:[],systems:{},visuals:{},
      stats:{days:0,accepted:0,yes:0,no:0,found:0,trips:0,returned:0,food:0,water:0,saved:0},
      visited:[],executed:{},goals:[],schedule:[],deck:[],history:[],report:[],lines:[],changes:{},draft:dayDraft(),
      event:null,ending:null,trip:null,ready:false,notice:null,skipDays:0};
    this.disabled=new DisabledItems(this.s);
    if(mode==='survival')this.enter([player]);
    return this.s;
  }
  enter(delivered) {
    const s=this.s;
    if(s.phase!=='scavenge')return;
    s.stats.saved=delivered.length;
    for(const key of delivered) {
      if(FAMILY.includes(key))this.addMember(key);
      else this.change(key,1);
    }
    // GameFlow.Awake starts this flag true. FinalizeLevel clears it on
    // JumpToShelter. Depositing another adult does not clear the flag.
    s.vars.WasScavengeFailed=!s.people[s.player];
    if(s.vars.WasScavengeFailed) {
      this.addMember(s.player);
      this.status(s.player,'FailedScavenge');
    }
    s.phase='shelter';s.day=1;
    prepareScheduler(this);
    const initial=this.data['event-config'].initial;
    this.collect(execute(this,initial,'OnReport'));
    if(s.ending)return;
    this.checkStatuses();
    this.beginDay();
  }
  schedule(name,days,options={}){return schedule(this,name,days,options);}
  eligible(name){return eligible(this,name);}
  drawEvent(){return drawEvent(this);}
  event(name) {
    const prep=execute(this,name,'OnPrepare');
    const action=execute(this,name,'OnAction');
    return {name,kind:action.kind||'',choices:action.choices||[],amounts:action.amounts||{},
      terms:action.terms||[],lines:action.lines||[],history:action.history||[],visual:action.visual||prep.visual,
      sound:prep.sounds?.[0]||action.sounds?.[0]||'',trace:action.path};
  }
  beginDay() {
    const s=this.s;
    s.draft=dayDraft();s.event=null;
    const key=this.drawEvent();
    if(key)s.event=this.event(key);
    s.ready=!!this.variable('ShouldDisplaySendExpeditionPage');
    s.assessment=[];
    if(this.expeditionPage()){
      const controllers=this.rules.controllers;
      const names=s.ready?[controllers.send]:controllers.assessments;
      s.assessment=names.map(name=>execute(this,name,'Start').out?.Output).filter(Boolean);
    }
    this.finishReport();
  }
  expeditionPage(){
    const {s}=this;
    if(s.trip||s.systems.ExpeditionSystem===false||!this.variable('JournalTabExpeditionEnabled'))return false;
    return s.ready||(s.day>=2&&!this.variable('IsTutorial')&&!this.rules.expedition.forced.includes(s.event?.name));
  }
  pages(){
    const s=this.s;
    const available=[0];
    if(this.variable('JournalTabRationingEnabled'))available.push(1);
    if((s.event?.terms?.length||s.event?.kind)&&this.variable('JournalTabEventEnabled'))available.push(2);
    if(this.expeditionPage())available.push(3);
    if(s.goals.length||this.variable('JournalTabGoalsEnabled'))available.push(4);
    if(this.variable('JournalTabMetagameEnabled'))available.push(5);
    return available;
  }

  // Draft choices lock the corresponding item, serving or character until
  // JournalController.TryToEndDay releases those locks before running reports.
  available(k,except='') {
    const {draft,event,stock}=this.s;
    if(!this.usable(k))return 0;
    let n=stock[k]||0;
    if(except!=='ration')n-=(draft[k]?.length||0)*(this.spec(k)?.serving??1);
    if(except!=='event'&&event?.kind==='item'&&draft.answer===k)n-=event.amounts?.[k]??1;
    if(except!=='gear'&&draft.gear.includes(k))n--;
    return Math.max(0,n);
  }
  rationEligible(key,k) {
    if(!this.s.people[k]||!rationKeys.includes(key))return false;
    const rules=this.statusRules(k);
    if(rules.some(info=>!info.canRation||info.disallow.includes(key)))return false;
    return key!=='FirstAid'||rules.some(info=>info.requiredFor.includes(key));
  }
  canRation(key,k) {
    if(!this.rationEligible(key,k))return false;
    return this.s.draft[key].includes(k)||this.available(key)>=(this.spec(key).serving??1);
  }
  ration(key,k) {
    if(!this.canRation(key,k))return false;
    const chosen=this.s.draft[key], i=chosen.indexOf(k);
    if(i<0)chosen.push(k);else chosen.splice(i,1);
    return true;
  }
  rationBoth(k) {
    const d=this.s.draft;
    const on=!(d.Food.includes(k)&&d.Water.includes(k));
    let changed=false;
    for(const key of ['Food','Water'])if(d[key].includes(k)!==on&&this.ration(key,k))changed=true;
    return changed;
  }
  rationAllEligible(key) {
    const list=this.rules.controllers.rationing.filter(k=>this.rationEligible(key,k));
    return this.available(key,'ration')>=list.length*(this.spec(key).serving??1)?list:[];
  }
  rationEveryone(key) {
    if(!timedNeeds[key])return false;
    const list=this.rationAllEligible(key), selected=this.s.draft[key];
    if(!list.length&&!selected.length)return false;
    this.s.draft[key]=list.every(k=>selected.includes(k))?[]:list;
    return true;
  }
  canChoose(key) {
    const {event,draft}=this.s;
    if(!event)return false;
    if(key==='no')return true;
    if(!event.choices.includes(key))return false;
    if(event.kind==='item')return this.available(key,'event')>=(event.amounts?.[key]??1);
    if(event.kind==='character')return this.filterCrew({excludeChoice:true}).includes(key)&&key!==draft.person;
    return key==='yes';
  }
  choose(key) {
    if(!this.canChoose(key))return false;
    const d=this.s.draft;
    d.answer=d.answer===key?null:key;
    return true;
  }
  canSend(k) {
    return !this.s.trip&&this.s.draft.answer!==k&&this.filterCrew({excludeExpedition:true}).includes(k);
  }
  prepare() {
    if(this.s.ready||!this.expeditionPage())return false;
    this.s.draft.plan=!this.s.draft.plan;
    return true;
  }
  selectExplorer(k) {
    const {s}=this,d=s.draft;
    if(!s.ready||!this.expeditionPage()||!this.canSend(k))return false;
    d.person=d.person===k?null:k;
    if(!d.person||this.has(d.person,this.data.equipment.special))d.gear=[];
    d.destination=d.person?this.destinationFor(d.person):null;
    return true;
  }
  slots() {
    const {suitcase,capacity,special}=this.data.equipment,d=this.s.draft;
    if(!d.person||this.has(d.person,special))return 0;
    return d.gear[0]===suitcase?capacity:1;
  }
  canPack(k) {
    const {gear}=this.s.draft;
    return !!this.slots()&&!!this.spec(k)&&(gear.includes(k)||
      (this.available(k,'gear')>=1&&gear.filter(Boolean).length<this.slots()));
  }
  setSlot(index,k) {
    const d=this.s.draft;
    if(index<0||index>=this.slots())return false;
    if(k&&(this.available(k,'gear')<1||d.gear.includes(k)))return false;
    d.gear[index]=k;
    d.gear=d.gear.slice(0,this.slots());
    while(d.gear.length&&!d.gear.at(-1))d.gear.pop();
    return true;
  }
  cycleSlot(index,direction=1) {
    const {gear}=this.s.draft;
    if(index<0||index>=this.slots())return false;
    const keys=[null,...this.rules.inventory.order], start=keys.indexOf(gear[index]||null);
    for(let n=1;n<=keys.length;n++) {
      const k=keys[(start+(direction<0?-n:n)+keys.length)%keys.length];
      if(!k||(!gear.includes(k)&&this.available(k,'gear')>=1))return this.setSlot(index,k);
    }
    return false;
  }
  pack(k) {
    if(!this.canPack(k))return false;
    const {gear}=this.s.draft;
    if(gear.includes(k))return this.setSlot(gear.indexOf(k),null);
    const empty=Array.from({length:this.slots()},(_,i)=>i).find(i=>!gear[i]);
    return this.setSlot(empty,k);
  }
  consumeRations() {
    const {s}=this;
    for(const k of this.rules.controllers.rationing) {
      const c=s.people[k];if(!c)continue;
      c.dry++;c.fast++;
      for(const key of rationKeys) {
        if(!s.draft[key].includes(k))continue;
        const item=this.spec(key);
        if(item.serving) {
          this.change(key,-item.serving);
          s.stats[key.toLowerCase()]+=item.serving;
          c[timedNeeds[key]]=0;
        } else this.useItem(key);
        for(const [need,amount] of Object.entries(item.influences))this.setNeed(c,need,c[need]+amount);
        for(const status of item.add)this.status(k,status,true);
        for(const status of item.remove)this.status(k,status,false);
      }
      for(const [name,need] of Object.entries(this.rules.characters[k].needs)){
        if(!need.daily||this.statusRules(k).some(info=>info.ignoreDaily||info.ignoreDailyNeeds.includes(name)))continue;
        this.setNeed(c,name,c[name]+need.daily);
      }
    }
  }

  destinationFor(person) {
    const {places,special,specialStatus}=this.rules.expedition;
    const s=this.s, open=p=>p.enabled&&!s.visited.includes(p.event);
    if(this.has(person,specialStatus))return special;
    const possible=places.filter(p=>p.tutorial===!!this.variable('IsTutorial')&&
      (!p.characters.length||p.characters.includes(person))&&p.statuses.every(st=>this.has(person,st)));
    if(possible.filter(open).length<=this.data.destinationList.threshold)s.visited=[];
    return this.pick(possible.filter(open))?.event;
  }
  depart() {
    const s=this.s,d=s.draft,person=d.person;
    if(!person||!this.canSend(person))return;
    const gear=d.gear.filter(k=>k&&this.available(k,'gear')>=1);
    const dest=d.destination||this.destinationFor(person);
    const place=this.rules.expedition.places.find(p=>p.event===dest);
    if(!place)return;
    const duration=this.integer(this.variable(place.minDays),this.variable(place.maxDays));
    s.trip={person,gear,dest,depart:s.day,due:s.day+duration,duration,elapsed:0};
    for(const k of gear)if(this.spec(k).serving)this.change(k,-1);
    this.status(person,this.rules.expedition.away,true);
    s.lastExplorer=person;s.stats.trips++;
  }
  expeditionReports() {
    const {s}=this,t=s.trip;
    if(!t)return;
    if(t.elapsed===0)this.collect(execute(this,t.dest,'OnExpeditionStart'));
    if(t.elapsed<t.duration)return;
    this.collect(execute(this,t.dest,'OnEvaluateCharacterReturn'));
    t.returned=!this.statusRules(t.person).some(info=>info.preventsReturn);
    this.collect(execute(this,t.dest,'OnExpeditionEnd',null,{returned:t.returned}));
  }
  updateExpedition() {
    const s=this.s,t=s.trip;if(!t)return;
    if(t.elapsed<t.duration){t.elapsed++;return;}
    const returned=!this.statusRules(t.person).some(info=>info.preventsReturn);
    if(!returned)this.status(t.person,this.rules.expedition.missing,true);
    for(const k of t.gear) {
      if(this.spec(k)?.serving){if(returned)this.change(k,1);}
      else if(!returned)this.change(k,-1);
    }
    this.status(t.person,this.rules.expedition.away,false);
    if(returned)s.stats.returned++;
    s.lastTrip={person:t.person,dest:t.dest,days:t.elapsed,returned};
    s.trip=null;
  }

  note(term,character='',priority=0) {
    if(!term||!this.text(term))return;
    this.s.lines.push({term,character,priority});
    this.s.report.push(term);
  }
  log(term,character='',day=this.s.day){
    if(this.text(term))this.s.history.push([day,term,character]);
  }
  collect(response) {
    if(!response)return;
    if(response.lines?.length)this.s.lines.push(...response.lines);
    else for(const t of response.terms||[])this.note(t);
    for(const entry of response.history||[]) {
      if(typeof entry==='string')this.log(entry);
      else if(Array.isArray(entry))this.log(entry[1],entry[2],entry[0]);
      else if(entry)this.log(entry.term,entry.character,entry.day);
    }
    if(response.ending)this.end(response.ending,response);
  }
  finishReport(){
    const s=this.s;
    s.lines.sort((a,b)=>(b.priority||0)-(a.priority||0));
    s.report=s.lines.map(line=>line.term).filter(Boolean);
  }
  layer(name) {
    for(const controller of this.rules.controllers.layers[name]||[]) {
      this.collect(execute(this,controller.event||controller.function,controller.event?'OnReport':'Start'));
    }
  }
  checkEnding() {
    this.layer('GoalLayer');
    return !!this.s.ending;
  }
  next() {
    const s=this.s;
    if(s.phase!=='shelter')return false;
    if(s.event&&s.draft.answer&&!this.canChoose(s.draft.answer))return false;
    const before={...s.stock},damaged={...s.broken};
    s.report=[];s.lines=[];s.changes={};s.lastTrip=null;s.lastChoice=null;
    // EndOfDayManager increments ActualDay before notifying the listeners.
    do {
      const d=s.draft;
      s.stats.days=s.day++;
      if(s.skipDays>0)s.skipDays--;
      if(s.ready&&d.person)this.depart();
      s.vars.ShouldDisplaySendExpeditionPage=!!d.plan&&!s.trip;
      // ScheduledDay.ExecuteEndDay: survival, scheduled reports, expeditions.
      if(s.event) {
        if(d.answer&&d.answer!=='no')s.stats.accepted++;
        const result=execute(this,s.event.name,'OnReport',d.answer);
        s.lastChoice={name:s.event.name,answer:d.answer,path:result.path,sounds:result.sounds};
        this.collect(result);
      }
      this.collect(runReports(this,'OnReport'));
      this.expeditionReports();
      // Update slots 5, 6, 7, 9, 10, 15. Then system slots 3, 5, 10.
      this.consumeRations();
      this.layer('Update');
      this.updateExpedition();
      this.persistStatuses();
      this.layer('SystemEvents');
      this.collect(runReports(this,'System'));
      this.checkStatuses();
      this.checkEnding();
      if(s.ending){this.finishReport();return true;}
      this.beginDay();
    } while(s.skipDays>0);
    for(const k of Object.keys(s.stock)) {
      const diff=s.stock[k]-(before[k]||0);
      if(diff)s.changes[k]=diff;
      else if(!!s.broken[k]!==!!damaged[k])s.changes[k]=s.broken[k]?'broken':'fixed';
    }
    return true;
  }
  end(type,result={}) {
    const s=this.s;
    if(s.ending)return true;
    const success=result.won??['army','twins','safe','agent','doctor','metagame','catlady'].includes(type);
    const absence=type==='absence'?result.visual?.split('_').at(-1):null;
    const title=type==='safe'?'survived_scavenge':success?'survived_survival':type==='absence'?'perished_absence':'perished';
    if(type==='late'||type==='safe')s.day=0;
    s.phase='end';s.stats.days=Math.max(s.day,s.stats.days);
    const sound={army:'JingleArmy',twins:'JinglePeople',safe:'Fanfare2',raiders:'JingleRaiders',absence:'JingleAbsence',
      agent:'JingleAgents',doctor:'JingleDoc',catlady:'JingleCat',catdom:'JingleCat'};
    const jingle=sound[type]||'JingleDeath';
    const track=type==='metagame'?(result.jingle?.endsWith('MetaGameIceTruck')?
      'Survival/MetaGameJingleIceTruck2':'Survival/MetaGameTankJingle'):'Conclusion/'+jingle;
    const outro={late:'late_scavenge',safe:'scavenge'}[type];
    s.ending={type,success,title:result.title||'UI/Conclusions/srv_conclusion_'+title,
      term:result.terms?.at(-1)||(outro?'Events-Status/IntroOutro/srv_outro_'+outro+'1':null),absence,
      path:result.path,calls:result.calls,visual:result.visual,jingle,track};
    this.finishReport();
    return true;
  }
}
