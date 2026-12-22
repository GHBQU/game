import {DATA,txt,nameOf,number,saved,persist,Sound,dayLabel,escape} from './ui.mjs';
import {Game} from './game.mjs';
import {Scavenge,loadLocalScript} from './house.mjs';
import {mainMenu,setupMenu,overlay} from './menu.mjs';
import {shelterView,journal,endView} from './shelter.mjs';
import {houseView,HouseDisplay} from './scavenge-view.mjs';

const root=document.getElementById('game'), view=document.getElementById('view');
const modal=document.getElementById('modal'), toast=document.getElementById('toast'), tooltip=document.getElementById('tooltip');
const daySplash=document.getElementById('daySplash');
const settings={music:45,fx:60,muted:false,calm:matchMedia('(prefers-reduced-motion: reduce)').matches,...saved('settings',{})};
const audio=new Sound(settings);
let config={player:'Dad',mode:'full',level:0},screen='home',stepNo=1,dialogs=[],page=0,storedPage=0,details=false;
let game=null,scavenging=null,display=null,save=saved('game'),records=saved('history',[]);
let toastTimer,focusReturn,keyboard=false,lastFrame=0,lastSave=0,saveWarning=false;
let dayBreak=false,dayBreakTimer=0,launchToken=0;
const DAY_BREAK_MS=3000;
if(!Array.isArray(records))records=[];
if(!save || save.version!==2 || !['scavenge','shelter'].includes(save.phase) || !save.draft || !save.people)save=null;
const currentDialog=()=>dialogs.at(-1);
const active=()=>screen==='play'&&game?.s.phase!=='end'&&!dayBreak;
const running=()=>!!scavenging?.ready&&!dialogs.length&&!document.hidden;
const seedValue=new URLSearchParams(location.search).get('seed');
const newSeed=()=>/^\d{1,10}$/.test(seedValue)?Number(seedValue)>>>0:Date.now()>>>0;
const playSound=key=>audio.play(key);
const byAction=(body,name)=>{
  if(!name)return null;
  const selector=`[data-act="${name}"]:not(:disabled)`;
  // The book and the toolbar offer duplicate shortcuts. Prefer the visible tab.
  return body.querySelector('.tabs '+selector)||[...body.querySelectorAll(selector)].find(el=>el.getClientRects().length);
};
function focusAction(body,name) {
  if(keyboard)byAction(body,name)?.focus({preventScroll:true});
}
function notifyPlayer(message) {
  clearTimeout(toastTimer);toast.textContent=message||'';
  if(message)toastTimer=setTimeout(()=>toast.textContent='',2000);
}
function saveGame() {
  if(!active() || (scavenging&&!scavenging.initialized))return;
  scavenging?.snapshot();
  persist('profile',game.profileState());
  game.s.page=page;game.s.storedPage=storedPage;
  save=game.s;
  if(!persist('game',save)&&!saveWarning){notifyPlayer('无法写入本机存档，仅在此页面保留进度。');saveWarning=true;}
}
function syncPreferences() {
  persist('settings',settings);audio.refresh();root.classList.toggle('calm',settings.calm);
}
function hideTip(){tooltip.hidden=true;}
function showTip(target,x,y) {
  const element=target.closest('[data-tip]');
  if(!element||target.closest('[inert]'))return hideTip();
  const b=root.getBoundingClientRect();
  tooltip.textContent=element.dataset.tip;tooltip.hidden=false;
  const bounds=tooltip.getBoundingClientRect();
  tooltip.style.left=Math.max(4,Math.min(x-b.left+12,b.width-bounds.width-5))+'px';
  tooltip.style.top=(y-b.top+bounds.height+25>b.height?Math.max(4,y-b.top-bounds.height-10):y-b.top+19)+'px';
}
function drawModal() {
  hideTip();view.inert=!!dialogs.length;lastFrame=0;
  display?.el.classList.toggle('paused',!!dialogs.length);
  modal.innerHTML=dialogs.length?overlay(currentDialog(),settings,records,active()):'';
  if(dialogs.length) {
    const first=modal.querySelector('button:not(:disabled),input,a');
    first?.focus({preventScroll:true});
  } else if(keyboard)focusReturn?.focus?.({preventScroll:true});
}
function showModal(name) {
  if(!dialogs.length)focusReturn=document.activeElement;
  dialogs.push(name);scavenging?.resetInput();saveGame();drawModal();
}
function dismiss() {
  dialogs.pop();drawModal();playSound('Menu/RoundButton');
}
function clearDialog() {
  dialogs=[];modal.innerHTML='';view.inert=false;focusReturn=null;hideTip();
}
function mainScreen(focus) {
  hideTip();
  if(screen==='home')view.innerHTML=mainMenu(save,settings);
  else if(screen==='setup')view.innerHTML=setupMenu(config,stepNo);
  if(focus)focusAction(view,focus);
}
function cancelDayBreak() {
  clearTimeout(dayBreakTimer);dayBreak=false;
  daySplash.hidden=true;daySplash.innerHTML='';
  view.inert=false;modal.inert=false;
}
// Black screen for three seconds between days, showing the new day number.
function showDayBreak(day,reveal) {
  clearTimeout(dayBreakTimer);
  dayBreak=true;hideTip();
  daySplash.innerHTML=`<p>${escape(dayLabel(day))}</p>`;
  daySplash.hidden=false;view.inert=true;modal.inert=true;
  playSound('Survival/Flipboard_day_heavy');
  dayBreakTimer=setTimeout(()=>{
    cancelDayBreak();reveal();
  },DAY_BREAK_MS);
}
function disposeField() {
  display?.dispose();scavenging?.dispose();scavenging=display=null;
}
function home() {
  cancelDayBreak();saveGame();disposeField();game=null;
  screen='home';clearDialog();notifyPlayer();mainScreen();audio.theme('Menu/IntroTheme');
}
function setup(step,focus) {
  screen='setup';stepNo=step;clearDialog();mainScreen(focus);audio.theme('Menu/IntroTheme');
}
async function launch(resume=false) {
  const token=++launchToken;
  cancelDayBreak();disposeField();
  clearDialog();screen='play';details=false;notifyPlayer();
  if(resume && save) {
    game=new Game(DATA,save,saved('profile',{}));config={mode:save.mode,level:save.level,player:save.player};
    page=save.page??0;storedPage=save.storedPage??0;
  } else {
    game=new Game(DATA,null,saved('profile',{}));game.begin({...config,seed:newSeed()});storedPage=page=0;
  }
  if(game.s.phase==='scavenge') {
    // The 3D house libraries are only fetched when a scavenging run actually starts.
    view.innerHTML=houseView();
    let sceneDisplay=null;
    try {
      // Keep the original load order: actors.js and world.js reference THREE at evaluation time.
      await loadLocalScript('vendor/three.min.js');
      await loadLocalScript('vendor/rapier.min.js');
      await loadLocalScript('assets/world/world.js');
      await loadLocalScript('assets/actors/actors.js');
      scavenging=new Scavenge(game,playSound,fieldUpdate);
      display=new HouseDisplay(view.querySelector('.scavenging'),scavenging);
      sceneDisplay=display;
      await sceneDisplay.initialize();
    } catch(error) {
      if(token!==launchToken||display!==sceneDisplay)return;
      console.error(error);disposeField();game=null;screen='home';mainScreen();
      notifyPlayer(error.message||String(error));return;
    }
    if(token!==launchToken||display!==sceneDisplay)return;
    lastFrame=0;lastSave=performance.now();audio.theme('Scavenge/ScavengeTheme');
    if(!resume&&!scavenging.h.preview)playSound('Scavenge/Siren');
  } else if(game.s.phase==='end')return endGame();
  else enterShelter(!resume);
  saveGame();
}
function fieldUpdate(message) {
  if(game.s.phase!=='scavenge') {
    disposeField();notifyPlayer();hideTip();
    if(game.s.phase==='shelter')enterShelter(true);else endGame();
    return;
  }
  if(message)notifyPlayer(message);
  display?.sync();saveGame();
}
function enterShelter(intro=false) {
  // A fresh arrival (after scavenging or a new survival run) opens on the day card.
  if(intro) {
    saveGame();
    showDayBreak(game.s.day,()=>enterShelter(false));
    return;
  }
  audio.theme('Survival/Music1');playSound('Survival/BunkerDoorClose');
  view.innerHTML=shelterView(game,page);saveGame();
}
function redrawBook(next,focus,keepScroll=false) {
  const {s}=game;
  hideTip();
  const scroll=keepScroll?view.querySelector('.page-content')?.scrollTop||0:0;
  if(next>=0)storedPage=next;
  page=next;
  const shelter=view.querySelector('.shelter');
  shelter.classList.toggle('reading',page>=0);
  view.querySelector('.book-holder').innerHTML=page>=0?journal(game,page):'';
  const amountButtons=view.querySelectorAll('.shelter-supply b');
  ['Food','Water'].forEach((key,i)=>{amountButtons[i].textContent=number(game.available(key));});
  const alert=view.querySelector('.closed-alert');if(alert)alert.hidden=!!s.draft.answer;
  const pageBody=view.querySelector('.page-content');if(pageBody)pageBody.scrollTop=scroll;
  if(focus)focusAction(view,focus);
  saveGame();
}
function flip(next) {
  if(!game.pages().includes(next))return;
  if(next===2 && game.s.event && page!==2)audio.event(game.s.event.sound);
  playSound(page<0?'Survival/ShowJournal':'Survival/DiaryPage'+(next%2+1));
  redrawBook(next,'page:'+next);
}
function endDay() {
  const {s}=game;
  // The day can only be ended from the rightmost (last) journal tab.
  if(page!==game.pages().at(-1))return false;
  if(!game.next()) {
    flip(2);playSound('Menu/AccessDenied');return true;
  }
  if(s.ending){endGame();return true;}
  notifyPlayer();hideTip();
  if(s.lastChoice?.sounds?.length)audio.event(s.lastChoice.sounds[0]);
  if(s.lastTrip)playSound('Survival/BunkerDoorOpen');
  page=storedPage=0;saveGame();
  showDayBreak(s.day,()=>{
    page=storedPage=0;view.innerHTML=shelterView(game,page);saveGame();
    focusAction(view,'page:0');
  });
  return true;
}
function endGame() {
  const {s}=game;clearDialog();notifyPlayer();save=null;persist('profile',game.profileState());persist('game',null);
  records.unshift({type:s.ending.type,mode:s.mode,days:s.stats.days,seed:s.seed,level:s.level});
  records=records.slice(0,100);persist('history',records);
  audio.theme(null);playSound(s.ending.track);
  view.innerHTML=endView(game);focusAction(view,'home');
}
function doShelter(action,key,arg,whole) {
  let result=true,fx='Survival/DiaryWriting_01';
  switch(action) {
    case 'page':return flip(+key);
    case 'next':return flip(game.pages().find(i=>i>page));
    case 'prev':return flip(game.pages().filter(i=>i<page).at(-1));
    case 'journal':
      if(page<0)return flip(storedPage);
      playSound('Survival/HideJournal');return redrawBook(-1,'journal');
    case 'endDay':if(!endDay())playSound('Menu/AccessDenied');return;
    case 'person':return flip(1);
    case 'ration':result=game.ration(key,arg);break;
    case 'both':result=game.rationBoth(key);break;
    case 'slot':result=game.cycleSlot(+key,+arg);break;
    case 'all':result=game.rationEveryone(key);break;
    case 'answer':result=game.choose(key);fx='Survival/DiaryConfirm';break;
    case 'prepare':result=game.prepare();fx='Survival/Suitcase3';break;
    case 'explorer':result=game.selectExplorer(key);break;
    case 'pack':result=game.pack(key);fx='Survival/DiaryWriting_02';break;
    default:return;
  }
  if(!result){playSound('Menu/AccessDenied');return;}
  notifyPlayer();playSound(fx);redrawBook(page,whole,true);
}
function preferences() {
  const focus=document.activeElement?.dataset.act;
  syncPreferences();
  if(currentDialog()==='settings'){drawModal();focusAction(modal,focus);}
  else if(screen==='home')mainScreen(focus);
}
async function fullscreen() {
  try {
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  } catch {notifyPlayer('此窗口无法全屏，请使用浏览器全屏功能。');}
}
function act(whole) {
  const [action,key,arg]=whole.split(':');
  hideTip();
  switch(action) {
    case 'home':playSound('Menu/Exit');return home();
    case 'new':playSound('Menu/NewGame');return setup(1);
    case 'continue':if(save){playSound('Menu/Continue');launch(true);}return;
    case 'back':playSound('Menu/TvSwitch2');return stepNo===2?setup(1):home();
    case 'configure':playSound('Menu/TvSwitch1');return setup(2);
    case 'start':return save?showModal('confirm'):launch();
    case 'restart':return showModal('confirmRestart');
    case 'again':case 'launch':case 'relaunch':return launch();
    case 'details':details=!details;view.innerHTML=endView(game,details);return focusAction(view,'details');
    case 'mode':case 'player':case 'level':
      config[action]=action==='level'?+key:key;
      playSound('Menu/ClickMenu2');return mainScreen(whole);
    case 'pause':case 'settings':case 'help':case 'about':case 'records':case 'achievements':
      playSound('Menu/RoundButton');return showModal(action);
    case 'close':case 'resume':return dismiss();
    case 'mute':settings.muted=!settings.muted;preferences();return;
    case 'motion':settings.calm=!settings.calm;preferences();return;
    case 'fullscreen':return fullscreen();
  }
  if(!active()||dialogs.length)return;
  if(!scavenging)doShelter(action,key,arg,whole);
}
root.addEventListener('pointerdown',()=>{keyboard=false;audio.unlock();hideTip();});
root.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')showTip(e.target,e.clientX,e.clientY);});
root.addEventListener('pointerleave',hideTip);
root.addEventListener('focusin',e=>{
  if(keyboard){const b=e.target.getBoundingClientRect();showTip(e.target,b.left+b.width/2,b.bottom);}
});
root.addEventListener('focusout',hideTip);
root.addEventListener('click',e=>{
  const button=e.target.closest('button[data-act]');
  if(button){if(!button.disabled){if(!keyboard)button.blur();act(button.dataset.act);}return;}
  if(dialogs.length){if(e.target.classList.contains('overlay'))dismiss();return;}
});
root.addEventListener('input',e=>{
  const setting=e.target.dataset.setting;if(!setting)return;
  settings[setting]=Number(e.target.value);e.target.nextElementSibling.textContent=e.target.value;syncPreferences();
});
root.addEventListener('change',e=>{if(e.target.dataset.setting==='fx')playSound('Menu/SliderPauseMenu');});
document.addEventListener('fullscreenchange',()=>{if(screen==='home')mainScreen();if(currentDialog()==='settings')drawModal();});
const movements=new Set(['w','a','s','d','e','q',' ','arrowup','arrowleft','arrowdown','arrowright']);
document.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
  const key=event.key.toLowerCase(), focused=document.activeElement;
  keyboard=true;audio.unlock();
  if(key==='tab') {
    if(dialogs.length){
      const focusable=modal.querySelectorAll('button:enabled,input,a');
      if(event.shiftKey&&focused===focusable[0]){focusable[focusable.length-1].focus();event.preventDefault();}
      else if(!event.shiftKey&&focused===focusable[focusable.length-1]){focusable[0].focus();event.preventDefault();}
    }
    return;
  }
  if(key==='escape') {
    event.preventDefault();if(event.repeat)return;
    if(dialogs.length)return dismiss();
    if(dayBreak)return;
    if(active())return act('pause');
    if(screen==='setup')return act('back');
    if(screen==='play')return home();
    return;
  }
  if((key==='enter'||key===' ')&&focused?.matches('button,a')){
    if(event.repeat)event.preventDefault();return;
  }
  if((key==='m'||key==='f')&&!event.repeat){event.preventDefault();return act(key==='m'?'mute':'fullscreen');}
  if(dialogs.length||dayBreak)return;
  if(scavenging&&movements.has(key)) {
    event.preventDefault();focused?.blur();
    if(key===' '&&!event.repeat){scavenging.interact();scavenging.holdTime=.2;}
    scavenging.keys.add(key);return;
  }
  if(event.repeat)return;
  let command;
  if(key==='?'||key==='h')command='help';
  else if(screen==='home')command=({enter:'new',c:'continue'})[key];
  else if(screen==='setup'){
    if(key==='enter')command=stepNo===1?'configure':'start';
    else if(/^[123]$/.test(key))command=stepNo===1?'mode:'+['full','survival','scavenge'][+key-1]:'level:'+(+key-1);
    else if(stepNo===2&&config.mode!=='survival'&&['arrowleft','arrowright'].includes(key))command='player:'+(key==='arrowleft'?'Dad':'Mom');
  } else if(scavenging){
    if(key==='enter'){event.preventDefault();scavenging.interact();return;}
  } else if(game.s.phase==='shelter'){
    if(/^[1-6]$/.test(key))command='page:'+(+key-1);
    else command=({j:'journal',n:'endDay',arrowright:'next',arrowleft:'prev'})[key];
  } else if(key==='enter')command='home';
  if(command){
    event.preventDefault();act(command);
    if(screen==='setup'&&/^(mode|level|player):/.test(command))focusAction(view,stepNo===1?'configure':'start');
  }
});
document.addEventListener('keyup',e=>scavenging?.keys.delete(e.key.toLowerCase()));
function suspend() {
  hideTip();lastFrame=0;
  if(scavenging&&!dialogs.length)showModal('pause');
  else saveGame();
}
window.addEventListener('blur',suspend);
window.addEventListener('pagehide',saveGame);
document.addEventListener('visibilitychange',()=>{audio.refresh();if(document.hidden)suspend();});
function loop(now) {
  if(running()){
    let dt=lastFrame?Math.max(0,(now-lastFrame)/1000):0;
    while(dt>0&&running()){
      const tick=Math.min(dt,.05);scavenging.tick(tick);dt-=tick;
    }
    display?.paint();
    if(now-lastSave>1000){saveGame();lastSave=now;}
    lastFrame=now;
  } else lastFrame=0;
  requestAnimationFrame(loop);
}
root.classList.toggle('calm',settings.calm);home();requestAnimationFrame(loop);
