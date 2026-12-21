import {DATA,txt,escape,image,icon,nameOf,dayLabel,btn,pressed,tip,disabled,sprite,place,menuText,bookPic,pauseButton,storyText,number} from './ui.mjs';
import {FAMILY} from './game.mjs';

const roomArt=Object.fromEntries(DATA.layout.bunker.map(r=>[r.name,r]));
const journalTabs=['Report','Rationing','Event','Expedition','Goals','Metagame'];
const tabTitle=(i,suffix='')=>txt('UI/Tooltip/Tab/'+journalTabs[i]+suffix);
const bookControl=key=>txt('Menu/Platform/Console/Controls/'+key);
const survivalText=key=>txt('UI/Survival/srv_'+key);
const bunkerSprite=(key,cls='')=>sprite(roomArt[key],38.4,21.6,0,0,cls);
const itemName=(g,key)=>g.s.broken[key]?txt('UI/Item/srv_info_dmg_'+key.toLowerCase()):nameOf(key);
const stateText=(g,key)=>g.has(key,'OnExpedition')?txt('UI/Tooltip/Rationing/Expedition'):
  g.conditions(key).map(st=>txt(g.rules.status[st].term)).filter(Boolean).join(' · ');
const checkMark=(on,i=0)=>`<i class="check">${bookPic('Checkbox'+(i%5+1))}${on?bookPic('Checkbox_Positive'+(i%5+1),'mark'):''}</i>`;
const personInfo=(g,k)=>[nameOf(k),stateText(g,k)].filter(Boolean).join(' · ');
const iconLabel=t=>`aria-label="${escape(t)}" ${tip(t)}`;
const journalDrawing=(key,cls='doodle')=>DATA.layout.doodles[key]?image('SurvivalUI/'+DATA.layout.doodles[key]+'.png',cls):'';
function bookLines(lines,day) {
  return lines.map(line=>{
    const text=storyText(line.term,day,line.character,line);
    if(!text)return '';
    if(line.iconType!=null){
      const mark=['','+','−'][line.iconType]||'';
      return `<span class="report-icon ${line.iconType===2?'loss':'gain'}">${text}${mark}${line.amount?number(line.amount):''}</span>`;
    }
    return `<p>${text}</p>`;
  }).join('');
}
function actor(g,k) {
  const {s}=g,c=s.people[k];
  if(!c||g.statusRules(k).some(st=>!st.draw))return '';
  const tired=g.has(k,'Tired'),crazy=c.crazy;
  const pose=g.has(k,'DeadRobot')?'DeadRobot':c.dead?'Dead':c.special?'Mutant':crazy&&tired?'CrazyTired':crazy?'Crazy':tired?'Tired':'Normal';
  const parts=DATA.layout.actors[k]['Body'+pose];if(!parts?.body)return '';
  const [x,y]=DATA.layout.slots[k].pos;
  const mood=c.sick?'Sick':g.has(k,'Fatigued')?'Fatigue':'';
  const progress=[3,2,1].find(n=>g.has(k,'Progress'+n))||0;
  function layer(what,level=0) {
    for(let i=level;i>=0;i--){
      const suffix=i?'_Progress'+i:'';
      const part=parts[mood+'_'+what+suffix]||parts[what+suffix]||(i===1&&parts[what+'_Progress']);
      if(part)return part;
    }
  }
  const eyes=layer('Eyelids');
  const beard=k==='Dad'&&progress&&(parts[mood+'_Face_Progress'+progress]||parts['Face_Progress'+progress]);
  const layers=[parts.body,parts[mood],layer('Hair',progress),layer('Face'),eyes,beard,c.hurt&&parts.Hurt]
    .filter(Boolean).sort((a,b)=>a.order-b.order);
  const art=layers.map(p=>sprite(p,38.4,21.6,x,y,p===eyes?'blink blink-'+k:'')).join('');
  const bounds=place(parts.body,38.4,21.6,x,y);
  return art+(c.dead?'':btn('person:'+k,'','inspect-person',`style="${bounds}" ${iconLabel(personInfo(g,k))}`));
}
function storyLayers(g,prefix) {
  return Object.values(g.s.visuals).filter(key=>key?.startsWith(prefix)).flatMap(key=>g.rules.visuals[key]||[])
    .sort((a,b)=>a.order-b.order);
}
export function shelterArt(g,interactive=true) {
  const {s}=g, water=Math.ceil(s.stock.Water), food=Math.ceil(s.stock.Food);
  const object=k=>{
    if(!g.owned(k))return '';
    const base={Checkers:'Checker',GasMask:'Gasmask'}[k]||k;
    return bunkerSprite(base+(s.broken[k]?'_Damaged':''));
  };
  const furniture=(...names)=>names.map(k=>bunkerSprite('Bunker_'+k)).join('');
  const group=(prefix,first,last)=>Array.from({length:Math.max(0,last-first+1)},(_,i)=>bunkerSprite(prefix+(first+i))).join('');
  const layers=storyLayers(g,'Bunker_').filter(r=>!r.name.startsWith('Ending_'));
  const sceneAt=filter=>layers.filter(filter).map(r=>sprite(r,38.4,21.6)).join('');
  const background=r=>r.layer===2125627441&&r.order<1;
  const foreground=r=>r.layer===-773379939||r.name.startsWith('Bunker_Crates_');
  return `<div class="bunker" ${interactive?'':'inert'}>
    ${furniture('Background')+sceneAt(background)+furniture('Ventilator')}
    ${bunkerSprite('Bunker_Ventilator_Fan','fan')+furniture('Ventilator_Cover','Background_Light','Cabinet','Shelf','Nails','Hanger_Rifle','Hanger_Padlock')}
    ${group('Water',1,Math.min(water,6))+group('Can',2,Math.min(food,6))}
    ${water>6?bunkerSprite('WaterBig'):''}${food>6?bunkerSprite('CanBox'):''}
    ${['Map','Torch','HandBook','Rifle','Ammo','Padlock','FirstAid','GasMask','Spray'].map(object).join('')}
    ${furniture('Table','Stools')+['Suitcase','Radio','Axe'].map(object).join('')}
    ${sceneAt(r=>!background(r)&&!foreground(r))}
    ${['Daughter','Mom','Dad','Son'].map(k=>actor(g,k)).join('')}
    ${furniture('Crates')+['Checkers','Harmonica','Cards'].map(object).join('')}
    ${food?bunkerSprite('Can1'):''}${sceneAt(foreground)}
  </div>`;
}
function supplies(g,available=false) {
  return ['Food','Water'].map(k=>`<span class="amount" ${tip(nameOf(k))}>${icon(k)}<b>${number(available?g.available(k):g.s.stock[k])}</b></span>`).join('');
}
function dailyReport(g) {
  const {s}=g,v=s.visuals;
  const top=journalDrawing(v.Doodles_OnReport_Top+'_Top'),big=journalDrawing(v.Doodles_OnReport_Big+'_Big','report-drawing');
  return `<div class="journal-copy report-copy">${top}${bookLines(s.lines,s.day)}${big}</div>`;
}
function rationPage(g) {
  const {s}=g,d=s.draft;
  const people=g.rules.controllers.rationing.filter(k=>g.crew().includes(k));
  const row=key=>{
    const chosen=d[key],each=g.spec(key).serving||1;
    const header=key==='FirstAid'?`<span class="ration-aid" ${tip(itemName(g,key))}>${icon(key)}</span>`:
      btn('all:'+key,icon(key),'allot-all',`${pressed(chosen.length)} ${iconLabel(nameOf(key))} ${disabled(!chosen.length&&!g.rationAllEligible(key).length)}`);
    return `<div class="ration-row">${header}${people.map((k,i)=>{
      const selected=chosen.includes(k),usable=g.canRation(key,k);
      const message=[nameOf(k),nameOf(key)+' '+number(each),!usable&&txt('UI/Tooltip/Event/Unavailable')].filter(Boolean).join(' · ');
      return btn('ration:'+key+':'+k,checkMark(selected,i),'ration-box',`${iconLabel(message)} ${pressed(selected)} ${disabled(!usable)}`);
    }).join('')}</div>`;
  };
  return `<div class="ration" style="--crew:${Math.max(1,people.length)}">
    <div class="roster ration-row"><span></span>${people.map(k=>{
      const face=icon(k)+'<b>'+nameOf(k)+'</b><span>'+stateText(g,k)+'</span>';
      return btn('both:'+k,face,'crew-face'+(g.has(k,'OnExpedition')?' away':''),
        iconLabel(personInfo(g,k))+' '+disabled(!g.canRation('Food',k)&&!g.canRation('Water',k)));
    }).join('')}</div>
    ${row('Food')+row('Water')+row('FirstAid')}
    <div class="remaining">${survivalText('journal_rations2')}${supplies(g,true)}</div>
  </div>`;
}
function eventPage(g) {
  const {s}=g,e=s.event;
  if(!e)return '';
  const choices=e.kind?[...new Set([...e.choices,'no'])].map(k=>{
    const ok=g.canChoose(k),selected=s.draft.answer===k,binary=k==='yes'||k==='no';
    const amount=e.amounts?.[k]||1;
    const label=binary?txt('UI/Tooltip/Event/'+(k==='yes'?'Yes':'No')):nameOf(k)+(amount>1?' × '+number(amount):'');
    const message=label+(ok?'':' · '+txt('UI/Tooltip/Event/Unavailable'));
    const art=binary?bookPic(k==='yes'?'Yes':'No'):amount>1&&['Water','Food'].includes(k)?image('SurvivalUI/'+k.toLowerCase()+amount+'.png'):DATA.items[k]?icon(k):'';
    return btn('answer:'+k,art+checkMark(selected),'decision',`${pressed(selected)} ${disabled(!ok)} ${iconLabel(message)}`);
  }).join(''):'';
  return `<div class="journal-copy event-story" data-event="${escape(e.name)}">
    ${journalDrawing(e.visual)}${bookLines(e.lines,s.day)}
    </div>${choices?'<div class="choice-area"><div class="choices">'+choices+'</div></div>':''}`;
}
function expeditionPage(g) {
  const {s}=g,d=s.draft;
  const note=bookLines(s.assessment.map(term=>({term})),s.day);
  if(!s.ready)return `<div class="journal-copy expedition-note">${note}
    ${btn('prepare',checkMark(d.plan,2)+txt('UI/Tooltip/Expedition/Schedule'),'plan',pressed(d.plan))}
    ${bookPic('Icon_Expedition_Whole','pack-drawing')}</div>`;
  const person=d.person;
  const roster=g.crew(true).map(k=>btn('explorer:'+k,icon(k)+'<b>'+nameOf(k)+'</b>'+checkMark(person===k),
    'explorer',`${tip(personInfo(g,k))} ${disabled(!g.canSend(k))} ${pressed(person===k)}`)).join('');
  const slot=(index,direction)=>btn('slot:'+index+':'+direction,bookPic(direction>0?'Next':'Previous'),'slot-arrow',
    iconLabel(bookControl(direction>0?'NextItem':'PreviousItem')));
  const kit=Array.from({length:g.slots()},(_,i)=>{
    const key=d.gear[i];
    return `<div class="gear-slot">${slot(i,-1)}${key?btn('pack:'+key,icon(key),'pack-item',iconLabel(itemName(g,key))):'<i></i>'}${slot(i,1)}</div>`;
  }).join('');
  return `<div class="pack-page">${note}<h3>${survivalText('journal_expedition')}</h3>
    <div class="choices">${roster}</div>
    ${kit?'<h3>'+survivalText('journal_inventory')+'</h3><div class="gear-slots">'+kit+'</div>':''}
  </div>`;
}
function goalsPage(g) {
  const terms=g.data['event-config'].goals;
  return `<div class="journal-copy goals">${g.s.goals.map((k,i)=>`<p>${checkMark(false,i)}<span>${storyText(terms[k]||k)}</span></p>`).join('')}</div>`;
}
function vehiclePage(g) {
  return '<div class="vehicle-plan">'+image('SurvivalUI/Vehicle_Journal_Smudges.png')+
    storyLayers(g,'Vehicle_Journal_').map(row=>image(row.file)).join('')+'</div>';
}
export function journal(g,page) {
  const {s}=g,available=g.pages();
  if(!available.includes(page))page=0;
  const tabs=journalTabs.map((key,i)=>{
    const off=!available.includes(i);
    if(off&&i>=4)return '';
    const pending=!off&&(g.variable('JournalTab'+key+'Attention')||(i===2&&s.event?.kind&&!s.draft.answer)||(i===3&&s.ready&&!s.draft.person));
    const title=tabTitle(i,off?(i===3&&s.trip?'InProgress':'Off'):'')||tabTitle(i);
    return btn('page:'+i,bookPic('Tab'+(i+1),'tab-sheet')+bookPic('Tab_'+key+'Icon'+(off?'_Inactive':''),'tab-art')+
      (pending?bookPic('Tab_ExclamationMark','alert-mark'):''),'book-tab',`${pressed(page===i)} ${disabled(off)} ${iconLabel(title)}`);
  }).join('');
  const content=[dailyReport,rationPage,eventPage,expeditionPage,goalsPage,vehiclePage][page](g);
  // Ending the day belongs to the rightmost (last) journal tab only.
  const endDay=page===available.at(-1)?btn('endDay',bookPic('Endday'),'end-day',iconLabel(txt('UI/Conclusions/srv_end')+' · '+dayLabel(s.day))):'';
  return `<aside class="journal" aria-label="${bookControl('OpenJournal')}">
    <nav class="tabs">${tabs}</nav>
    ${bookPic('Background','paper')}
    ${btn('journal',bookPic('Hide'),'book-hide',iconLabel(bookControl('OpenJournal')))}
    <div class="paper-area">
      <header><h2>${dayLabel(s.day)}</h2><h3>${tabTitle(page)}</h3></header>
      <div class="page-content page-${page}" tabindex="0">${content}</div>
      <footer class="journal-actions">
        ${btn('prev',bookPic('Previous'),'prev-page',iconLabel(bookControl('PreviousPage'))+' '+disabled(page===0))}
        ${btn('next',bookPic('Next'),'next-page',iconLabel(bookControl('NextPage'))+' '+disabled(page===available.at(-1)))}
        ${endDay}
      </footer>
    </div>
  </aside>`;
}
export function shelterView(g,page) {
  const {s}=g;
  return `<section class="shelter ${page>=0?'reading':''}" aria-label="${menuText('game_survival')}">
    ${shelterArt(g)}
    <div class="shelter-tools">${pauseButton()}${btn('page:0',dayLabel(s.day),'shelter-day',tip(tabTitle(0)))}
      ${btn('page:1',supplies(g,true),'shelter-supply',tip(tabTitle(1)))}</div>
    <div class="book-holder">${page>=0?journal(g,page):''}</div>
    <div class="closed-tools">
      ${s.event?.kind?btn('page:2',bookPic('Tab_ExclamationMark'),'closed-alert',iconLabel(tabTitle(2))+(s.draft.answer?' hidden':'')):''}
      ${btn('journal',bookPic('Icon'),'open-journal',iconLabel(bookControl('OpenJournal')))}
    </div>
  </section>`;
}
function endScene(g,details) {
  const {s}=g,{type,absence}=s.ending,v=s.visuals;
  if(type==='absence')return `<div class="bunker">${bunkerSprite('Ending_Absence_Background')+(absence==='Unknown'?'':bunkerSprite('Ending_Absence_'+absence))}</div>`;
  if(s.day&&type!=='metagame'&&(!details||!v.EndgameBackgrounds)){
    const visitors=storyLayers(g,'Bunker_Ending').map(r=>sprite(r,38.4,21.6,0,0,'final-visitors')).join('');
    return shelterArt(g,false)+visitors;
  }
  const illustration=(k,cls)=>image('SurvivalUI/Ending_Default_'+k+'.png','end-layer '+cls);
  const vehicle=v.EndgameVehicle_DefaultEnding?.split('_').at(-1);
  return illustration('Background','end-bg')+illustration('Sun','end-sun')+illustration('Street','end-street')+
    (v.EndgameRocket?illustration('Rocket','end-rocket'):'')+(vehicle?illustration('Metagame'+vehicle,'end-vehicle'):'')+
    (v.EndgameTed?illustration('Ted','end-ted'):'')+(v.EndgameDolores?illustration('Dolores','end-dolores'):'')+
    (v.EndgameDog?illustration('Dog','end-dog'):'');
}
export function endView(g,details=false) {
  const {s}=g,e=s.ending;
  const list=Object.entries(s.stock).filter(([k,v])=>v>0&&DATA.items[k]).map(([k,v])=>`<span ${tip(itemName(g,k))}>${icon(k)}${v>1||v<1?number(v):''}</span>`).join('');
  const summary=s.day?`<p class="end-days">${storyText('Events-Status/IntroOutro/srv_outro_survival1',s.day)}</p>`:'';
  const history=s.history.slice().reverse().map(([d,k,c])=>`<p><b>${dayLabel(d)}</b>　${storyText(k,d,c)}</p>`).join('');
  const term=s.lines.findLast(line=>line.term===e.term)||{term:e.term};
  return `<section class="ending scene-in" data-ending="${escape(e.type)}" aria-label="${txt(e.title)}">
    <div class="end-scene">${endScene(g,details)}</div>
    <div class="end-journal">${bookPic('Background','paper')}
      <div class="end-page">
        <h1>${txt(e.title)}</h1>
        <div class="end-copy" tabindex="0">
        ${details?bookLines(s.lines.filter(line=>line.term!==e.term),s.day)+history:
        `${summary}${bookLines([term],s.day)}
          <div class="end-family">${FAMILY.filter(k=>s.people[k]&&!g.has(k,'FailedScavenge')).map(k=>`<span class="${s.people[k].dead?'lost':''}" ${tip(personInfo(g,k))}>${icon(k)}</span>`).join('')}</div>
          <div class="end-kit">${list}</div>`}
        </div>
        <div class="end-actions">${s.day&&(history||s.lines.some(line=>line.term!==e.term))?btn('details',details?txt('Menu/Options/menu_options_back'):menuText('score'),'inline-btn'):''}
        ${btn('again',txt('Menu/ErrorPause/Restart'),'primary')+btn('home',txt('Menu/ErrorPause/menu_pause_exit'),'inline-btn')}</div>
      </div>
    </div>
  </section>`;
}
