/** Actual file:// playthroughs. No server, disabled network, no game state writes.
 * Run all cases with node scripts/test-browser.mjs, or pass names to select cases.
 * All decisions go through visible controls. Saved state is read for assertions and strategy.
 */
import {chromium} from '../.deps/node_modules/playwright/index.mjs';
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {Game} from '../src/game.mjs';
import '../src/tables.js';

const data=globalThis.localPackage;
const reportDir=fileURLToPath(new URL('../.work/browser/',import.meta.url));
mkdirSync(reportDir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const tests={},results={browser:browser.version(),cases:[]};
let page,stats;
const control=id=>page.locator(`button[data-act="${id}"]:not([inert] *):visible`).first();
const press=key=>page.keyboard.press(key);
const click=id=>control(id).click();
const readState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sixty.local.game')));
const recordsOnDisk=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sixty.local.history')));
const waitFor=sel=>page.locator(sel).first().waitFor({state:'visible',timeout:10000});
async function reloadAndResume(){
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  await page.reload();await click('continue');
}
async function screenshot(name) {
  await page.mouse.move(0,0);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].filter(i=>i.getClientRects().length).map(i=>i.decode()));
    await Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<500).map(a=>a.finished.catch(()=>{})));
  });
  await page.screenshot({path:reportDir+name+'.png'});
}
async function start(mode='full',level=0,player='Dad') {
  await click('new');await click('mode:'+mode);await click('configure');
  if(mode!=='survival')await click('player:'+player);
  await click('level:'+level);await click('start');
  await waitFor(mode==='survival'?'.journal':'.map');
}
async function collect(key,count) {
  await page.locator(`[data-item="${key}"]`).first().click();
  await waitFor('.hand-slots .held:nth-child('+count+')');
}
async function decide(choice) {
  const state=await readState();
  if(state?.event){await press('3');await click('answer:'+choice);}
}
async function ending(type,expectedDay) {
  await waitFor('.ending');
  const actual=await page.locator('.ending').getAttribute('data-ending');
  const rec=(await recordsOnDisk())[0];
  assert.equal(await readState(),null);assert.equal(actual,type);assert.equal(rec.type,type);
  if(expectedDay!==undefined)assert.equal(rec.days,expectedDay);
  assert.ok((await page.locator('.end-page h1').textContent()).length);
  assert.ok((await page.locator('.end-copy p').last().textContent()).length);
  stats.record=rec;await screenshot('ending-'+(stats.name==='victory'?'victory':type));
  if(rec.days){await click('details');await click('details');}
  await click('home');await click('records');await waitFor('.records');await click('close');
  assert.ok(await control('continue').isDisabled());
}
async function init(name,seed,viewport) {
  const context=await browser.newContext({offline:true,viewport,locale:'zh-CN'});
  page=await context.newPage();page.setDefaultTimeout(6000);
  stats={name,seed,viewport,remote:[],errors:[],warnings:[],interruptedAudio:0,requests:0};
  results.cases.push(stats);
  page.on('pageerror',e=>stats.errors.push(e.stack));
  page.on('console',msg=>{if(msg.type()==='error')stats.errors.push(msg.text());if(msg.type()==='warning')stats.warnings.push(msg.text());});
  page.on('request',r=>{stats.requests++;if(!r.url().startsWith('file:'))stats.remote.push(r.url());});
  page.on('requestfailed',r=>{
    // A previous, looping music file can be released before Chrome reads the last buffer.
    if(r.url().endsWith('.wav') && r.failure()?.errorText==='net::ERR_ABORTED')stats.interruptedAudio++;
    else stats.errors.push(r.url()+' '+r.failure()?.errorText);
  });
  await page.addInitScript(()=>{
    window.mediaAudit={played:[],failed:[]};
    const original=window.Audio;
    window.Audio=class extends original {
      constructor(...args){
        super(...args);
        this.addEventListener('playing',()=>window.mediaAudit.played.push(this.src.split('/').at(-1)),{once:true});
        this.addEventListener('error',()=>window.mediaAudit.failed.push([this.src,this.error?.code]));
      }
    };
  });
  if(name==='memory')await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get:()=>{throw new DOMException('Storage disabled','SecurityError');}});
  });
  const url=new URL('../index.html',import.meta.url);
  if(seed!==null)url.searchParams.set('seed',seed);
  await page.goto(url.href);await waitFor('.main-menu');
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  return context;
}
function test(name,seed,fn,width=1280,height=720){tests[name]={seed,fn,viewport:{width,height}};}

test('full',628374,async()=>{
  await screenshot('menu');await click('help');await press('Escape');await click('settings');
  await page.locator('#music-volume').focus();await press('ArrowRight');
  assert.equal(await page.locator('#music-volume').inputValue(),'50');await click('close');
  await click('new');await screenshot('modes');await click('configure');await screenshot('setup');await click('start');
  await waitFor('.map');assert.ok((await readState()).house.preview>15);await screenshot('house');
  await press('Escape');await waitFor('.pause');const preview=(await readState()).house.preview;
  await page.waitForTimeout(250);await press('Escape');await press('Escape');assert.equal((await readState()).house.preview,preview);
  await click('home');await click('new');await click('configure');await click('start');await waitFor('.confirm');await click('close');
  await click('home');await click('continue');await press('Space');
  assert.equal((await readState()).house.preview,0);
  await page.keyboard.down('a');await page.waitForTimeout(160);await page.keyboard.up('a');
  await collect('Son',1);await collect('Water',2);await collect('Food',3);
  assert.equal(await page.locator('.load').textContent(),'4 / 4');await screenshot('loaded');
  await press('r');await page.waitForFunction(()=>document.querySelector('.depot-count')?.textContent==='3');
  await press('Enter');await waitFor('.journal');
  let s=await readState();assert.deepEqual(s.house.delivered,['Son','Water','Food','Dad']);assert.equal(s.stock.Water,3);
  await screenshot('full-report');await press('j');await screenshot('full-bunker');await press('j');
  await press('4');await click('prepare');await press('n');
  s=await readState();assert.equal(s.day,2);assert.equal(s.ready,true);
  await decide('no');await press('4');await click('explorer:Dad');
  const before=await readState();await reloadAndResume();
  assert.deepEqual(await readState(),before,'resuming must preserve choices and random state');
  await press('n');s=await readState();assert.equal(s.trip.person,'Dad');
  assert.equal(s.trip.dest,'Destination_Neighbourhood');assert.equal(s.trip.due,7);
  await press('n');s=await readState();assert.equal(s.day,4);assert.ok(s.event);
  await press('n');assert.equal((await readState()).day,4);await waitFor('.event-story');
  await click('answer:no');const decision=await readState();await reloadAndResume();
  assert.deepEqual(await readState(),decision);
  while(s && s.day<20){
    if(s.day===4){await press('2');await click('all:Water');await click('all:Food');}
    if(s.day===5)assert.equal(s.stock.Water,2.75);
    if(s.lastTrip){stats.returned=s.lastTrip;await screenshot('trip-return');}
    await decide('no');await press('n');s=await readState();
  }
  assert.equal(stats.returned?.dest,'Destination_Neighbourhood');await ending('dead',11);
  assert.ok((await page.evaluate(()=>window.mediaAudit.played)).length,'no audio playback');
},1366,768);

test('absence',1,async()=>{
  await start('full',2,'Mom');await click('enter');await waitFor('.journal');
  await click('page:3');await click('prepare');await click('endDay');await decide('no');
  await click('page:3');await click('explorer:Mom');await click('endDay');await ending('absence',6);
});

test('keyboard',77,async()=>{
  await press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'new');
  await press('Enter');await press('3');
  await waitFor('.tv-start');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'configure');
  await press('Enter');await press('Enter');await waitFor('.map');
  await press('Space');await page.keyboard.down('d');
  // Crossing the hatch takes less than the locator's backoff between polls.
  await page.waitForFunction(()=>!!document.querySelector('.enter-btn.ready'),null,{polling:'raf'});
  await page.keyboard.up('d');
  await press('Enter');await ending('safe',0);
},1024,768);

test('timeout',123,async()=>{
  await start('full',2);const now=Date.now();
  await page.locator('.ending').waitFor({state:'visible',timeout:68000});stats.elapsed=(Date.now()-now)/1000;
  assert.ok(stats.elapsed>56 && stats.elapsed<67,'60 second real-time countdown');await ending('late',0);
});

test('memory',null,async()=>{
  // Open the unmodified file URL in an environment that blocks persistent storage.
  await click('settings');await click('motion');await click('mute');await click('close');
  await start('survival',0);await waitFor('#toast');
  assert.match(await page.locator('#toast').textContent(),/存档/);
  await click('page:1');await click('all:Water');
  const left=await page.locator('.shelter-supply').textContent();
  await click('pause');await click('home');assert.ok(await control('continue').isEnabled());
  await click('continue');await waitFor('.page-1');
  assert.equal(await page.locator('.shelter-supply').textContent(),left);
  assert.equal(await page.locator('[data-act^="ration:Water:"][aria-pressed=true]').count(),4);
  await click('pause');await click('restart');await click('relaunch');await waitFor('.page-0');
  await click('page:1');assert.equal(await page.locator('[data-act^="ration:Water:"][aria-pressed=true]').count(),0);
  stats.memoryOnly=true;
},960,540);

async function tabSelect(id){
  for(let n=0;n<45;n++){
    if(await page.evaluate(()=>document.activeElement.dataset.act)===id){await press('Enter');return;}
    await press('Tab');
  }
  throw new Error('No keyboard route to '+id);
}
test('journal',391,async()=>{
  await press('Enter');await press('2');await press('Enter');await press('1');await press('Enter');
  await waitFor('.journal');await press('j');await waitFor('.open-journal');await press('j');
  await press('2');await tabSelect('all:Water');
  assert.equal((await readState()).draft.Water.length,4);
  await tabSelect('all:Water');assert.equal((await readState()).draft.Water.length,0);
  await press('4');await tabSelect('prepare');await press('n');
  assert.ok((await readState()).ready);
  for(let i=0;i<4;i++){
    const s=await readState();
    if(s.event){await press('3');await tabSelect('answer:no');}
    await press('n');
  }
  await waitFor('.ending');assert.equal(await page.locator('.ending').getAttribute('data-ending'),'dead');
  stats.record=(await recordsOnDisk())[0];assert.equal(stats.record.days,5);
  await tabSelect('details');await tabSelect('home');await waitFor('.main-menu');
},1024,640);

async function survivalRun(type,level,days,mouseOnly=false){
  if(!mouseOnly){await click('mute');await start('survival',level);}
  stats.trips=[];stats.decisions=[];
  const story=[],seen=new Set();let turns=0,s;
  while((s=await readState()) && turns++<160) {
    if(s.lastTrip)stats.trips.push({day:s.day,...s.lastTrip});
    const model=new Game(data,s); // Only decide which buttons to press. The browser processes every day.
    const actions=[];
    if(s.event){
      const first=s.event.choices.find(k=>model.canChoose(k));
      const help=data.story.includes(s.event.name)||['GiftGood','SecretRoom','VisitorsBeggar','VisitorsWanderer','ARat','Rodents','InvasionAssault'].includes(s.event.name);
      const key=help && first ? first:'no';
      if(data.story.includes(s.event.name)||s.event.name==='InvasionAssault')story.push([s.day,s.event.name,key]);
      model.choose(key);actions.push('page:2','answer:'+key);
    }
    const rations=[];
    for(const k of model.crew(true)) {
      const c=s.people[k];
      if(c.dry>=4 && model.ration('Water',k))rations.push('ration:Water:'+k);
      if((c.fast>=4 || c.Hunger<.3) && model.ration('Food',k))rations.push('ration:Food:'+k);
      if((c.hurt>=4||c.sick>=9)&&model.ration('FirstAid',k))rations.push('ration:FirstAid:'+k);
    }
    if(rations.length)actions.push('page:1',...rations);
    if(!s.trip && model.crew().length>1){
      if(!s.ready)actions.push('page:3','prepare');
      else {
        const target=model.crew().filter(k=>model.canSend(k)).sort((a,b)=>model.tripChance(b,[])-model.tripChance(a,[]))[0];
        if(target){model.selectExplorer(target);actions.push('page:3','explorer:'+target);if(model.pack('GasMask'))actions.push('pack:GasMask');}
      }
    }
    stats.decisions.push([s.day,s.event?.name||null,actions.filter(a=>!a.startsWith('page:'))]);
    for(const action of actions){
      if(!mouseOnly&&action.startsWith('page:'))await press(String(1+Number(action.split(':')[1])));
      else await click(action);
      if(action==='page:2' && ['RescueTime','RebuildEnd','InvasionAssault'].includes(s.event.name)&&!seen.has(s.event.name)){
        await screenshot(s.event.name);seen.add(s.event.name);
      }
    }
    if(s.day===1&&type==='twins'){await press('j');await screenshot('family');await press('2');await screenshot('ration');}
    if(!mouseOnly && s.day===24){await press('5');await screenshot('goals-'+type);}
    if(mouseOnly)await click('endDay');else await press('n');
    const after=await readState();assert.ok(!after || after.day>s.day,'day stuck '+s.day+' '+actions);
    if(!(turns%15))console.log(type,turns,'turns completed');
  }
  stats.story=story;stats.turns=turns;await ending(type,days);
}
test('twins',628374,()=>survivalRun('twins',0,47));
test('army',418916,()=>survivalRun('army',1,51),1366,768);
test('raiders',1570935,()=>survivalRun('raiders',0,39));
test('victory',10,async()=>{
  // A complete mouse-only run from the street to a successful rescue.
  await start('full');await click('skip');
  await collect('Mom',1);await collect('Water',2);await collect('Food',3);
  await click('gate');await page.waitForFunction(()=>document.querySelector('.depot-count')?.textContent==='3');
  await collect('Water',1);await collect('Food',2);await collect('Radio',3);await collect('GasMask',4);
  await click('enter');await waitFor('.journal');
  const state=await readState();stats.delivered=state.house.delivered;stats.remaining=state.house.remaining;
  assert.deepEqual(stats.delivered,['Mom','Water','Food','Water','Food','Radio','GasMask','Dad']);
  assert.equal(state.stock.Food,4);assert.equal(state.stock.Water,4);
  await screenshot('victory-first-day');
  await survivalRun('army',0,41,true);
  assert.equal(stats.trips.length,4);
  assert.equal(stats.record.mode,'full');
},1440,900);
try {
  for(const name of process.argv.length>2?process.argv.slice(2):Object.keys(tests)) {
    console.log('Testing',name);
    const {fn,seed,viewport}=tests[name];const context=await init(name,seed,viewport);
    try {
      await fn();
      stats.media=await page.evaluate(()=>({played:[...new Set(window.mediaAudit.played)],failed:window.mediaAudit.failed}));
      assert.deepEqual(stats.media.failed,[]);assert.deepEqual(stats.errors,[]);assert.deepEqual(stats.remote,[]);
      console.log('PASS',name,stats.record||'in-memory resume',stats.requests,'requests,',stats.interruptedAudio,'cancelled streams');
    } catch(e) {
      console.error(stats.errors);await page.screenshot({path:reportDir+'failure-'+name+'.png'});throw e;
    } finally {await context.close();writeFileSync(reportDir+name+'.json',JSON.stringify({browser:browser.version(),...stats},null,2));}
  }
  if(process.argv.length===2){
    results.hashes=Object.fromEntries(['index.html','src/tables.js','assets/MANIFEST.md','css/main.css','css/house.css','css/shelter.css'].map(path=>[
      path,createHash('sha256').update(readFileSync(new URL('../'+path,import.meta.url))).digest('hex')
    ]));
    writeFileSync(reportDir+'results.json',JSON.stringify(results,null,2)+'\n');
  }
} finally {await browser.close();}
