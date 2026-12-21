/** Render all supported panels without a browser, and check every local file reference. */
import '../src/tables.js';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {DATA,storyText,Sound} from '../src/ui.mjs';
import {Game,FAMILY} from '../src/game.mjs';
import {Navigation,Scavenge} from '../src/house.mjs';
import {houseView} from '../src/scavenge-view.mjs';
import {mainMenu,setupMenu,overlay,endingNames} from '../src/menu.mjs';
import {shelterView,endView} from '../src/shelter.mjs';

globalThis.document={fullscreenElement:null,hidden:false};
const manifest=new Set(JSON.parse(readFileSync(new URL('../data/assets.json',import.meta.url))).map(a=>a.file));
const images=new Set(),audio=new Set();let screens=0;
function check(markup,source){
  assert.ok(markup,source);
  assert.doesNotMatch(markup,/\b(undefined|NaN|Infinity)\b|\{\[\w+\]\}|\{\d+\}/,source);
  for(const [,path] of markup.matchAll(/src="([^"]+)"/g)){
    assert.ok(path.startsWith('assets/')&&manifest.has(path.slice(7)),source+' '+path);
    images.add(path);
  }
  for(const [,path] of markup.matchAll(/(?:href="|url\(')([^"']+)/g)){
    assert.ok(!path.includes('://')&&existsSync(new URL('../'+path,import.meta.url)),source+' '+path);
  }
  screens++;
}
const settings={music:45,fx:60,muted:false,calm:false};
check(mainMenu(null,settings),'new');check(mainMenu({phase:'shelter',day:52},settings),'saved');
for(const name of ['pause','settings','help','about','confirm','confirmRestart','records','achievements'])
  check(overlay(name,settings,[{type:'army',days:41,mode:'full'}],true),name);
const nav=new Navigation(DATA.navigation);
for(const mode of ['full','survival','scavenge'])for(const player of ['Mom','Dad'])for(const level of [0,1,2]){
  const cfg={mode,level,player,seed:56};
  check(setupMenu(cfg,1),mode);check(setupMenu(cfg,2),mode);
  const g=new Game(DATA);g.begin(cfg);
  if(mode!=='survival')check(houseView(new Scavenge(g,nav,()=>{},()=>{})),player);
  if(mode==='scavenge')for(const type of ['safe','late']){g.s.ending=null;g.end(type);check(endView(g),type);}
}
const g=new Game(DATA);g.begin({seed:719});g.enter([...FAMILY,...g.items(),'Water','Food']);
const s=g.s;
for(const name of [...DATA.story,...DATA.regular,...DATA.special]){
  const current=new Game(DATA,structuredClone(s));current.s.event=current.event(name);
  const markup=shelterView(current,2);check(markup,name);
  assert.ok(markup.includes('data-act="answer:no"'),name);
  for(const k of current.s.event.choices)assert.ok(markup.includes('data-act="answer:'+k+'"'),name+' '+k);
}
const clips=new Sound(settings);clips.play=k=>audio.add(k);
for(const [name,graph] of Object.entries(DATA.events))for(const [id,node] of Object.entries(graph.nodes)) {
  if(node.term){
    const markup=storyText(node.term,11,'Mom');
    if(DATA.zh[node.term].includes('{[CHARACTER_NAME]}'))assert.ok(markup.includes('Dolores'));
    check(markup,name+' #'+id);
  }
  if(node.sound)clips.event(node.sound);
}
for(const key of Object.values(DATA.goals))check(storyText(key),key);
for(const [day,mode] of [[1,'healthy'],[12,'sick'],[28,'hurt'],[40,'fatigued'],[55,'crazy'],[64,'tired'],[85,'special']]) {
  const curr=new Game(DATA,structuredClone(s));curr.s.day=day;
  if(mode==='special')curr.status('Daughter','Special',true);
  for(const key of FAMILY){
    const p=curr.s.people[key];
    if(mode==='sick')p.sick=7;
    if(mode==='hurt')p.hurt=5;
    if(mode==='crazy')p.Sanity=0;
    if(mode==='tired')p.Energy=0;
  }
  for(let i=-1;i<5;i++)check(shelterView(curr,i),mode+' '+i);
  curr.s.ready=true;curr.selectExplorer('Dad');check(shelterView(curr,3),'packing');
  curr.depart();check(shelterView(curr,3),'travelling');
}
for(const k of ['GasMask','Radio','Map','Torch','FirstAid','Rifle'])g.damage(k);
check(shelterView(g,1),'damaged equipment');
for(const type of Object.keys(endingNames)){
  s.ending=null;g.end(type);audio.add('Conclusion/'+s.ending.jingle);
  for(const n of type==='absence'?['Gman','Raiders','Unknown','Others','Sect']:[null]) {
    if(n)s.ending.absence=n;
    if(n&&n!=='Unknown')assert.ok(endView(g).includes('Ending_Absence_'+n+'.png'),n);
    check(endView(g),type);check(endView(g,true),type+' details');
  }
}
for(const src of ['main','house']) {
  const js=readFileSync(new URL('../src/'+src+'.mjs',import.meta.url),'utf8');
  for(const [raw] of js.matchAll(/'(Menu|Scavenge|Survival)\/[\w-]+'/g)){
    const k=raw.slice(1,-1);
    if(k==='Scavenge/Tick'||k==='Survival/DiaryPage'){audio.add(k+'1');audio.add(k+'2');}
    else audio.add(k);
  }
}
for(const clip of audio)assert.ok(manifest.has('Audio/'+clip+'.wav'),clip);
console.log('Markup checks passed',screens,'views and text fragments,',images.size,'images,',audio.size,'audio clips');
