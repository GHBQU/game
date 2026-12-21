import {DATA,txt,escape,image,icon,nameOf,dayLabel,btn,pressed,tip,disabled,sprite,place,menuText,pauseText,optionText,bookPic} from './ui.mjs';

const endingNames={army:'军方营救',twins:'重建营地',dead:'家长均已不在',absence:'被赶走',raiders:'掠夺者来袭',late:'为时已晚',safe:'暂时安全'};
const gameTypes={full:'Apocalypse',survival:'Survival',scavenge:'Scavenge'};
const themePic=(key,cls='')=>image('MenuSprites/MainMenu_'+key+'.png',cls);
const tvPic=(key,cls='')=>image('MenuUI/NewGame_'+key+'.png',cls);
const scene=Object.fromEntries(DATA.layout.menu.map(r=>[r.name.replace('MainMenu_',''),r]));
export function mainMenu(save,settings) {
  const w=43.2,h=24.3;
  const layer=(key,cls='')=>sprite(scene[key],w,h,0,-.35,cls);
  const boards=[['new','NewGame',menuText('start'),4.65],['continue','Continue',menuText('continue'),2.5],
    ['settings','Settings',menuText('options'),.87],['help','Credits',optionText('controls'),-.64],['records','Records',menuText('score'),-2.18],
    ['achievements','Achievements',menuText('achievements'),-3.43],['about','Exit','关于',-4.94]];
  const labels=boards.map(([action,key,label,y])=>{
    const pic=scene['Board_'+key],desc=action==='continue'?(save?(save.phase==='shelter'?dayLabel(save.day):menuText('game_scavenge')):''):'';
    const pos={...pic,pos:[pic.pos[0],y,0,pic.pos[3],pic.pos[4],0]};
    return btn(action,image(pic.file)+`<span>${label}</span>`,'sign sign-'+key,
      `style="${place(pos,w,h,0,-.35)}" ${desc?tip(desc):''} ${disabled(action==='continue'&&!save)}`);
  }).join('');
  return `<section class="main-menu scene-in" aria-label="主菜单">
    <div class="street-art" aria-hidden="true">
      ${layer('Background')+layer('Cloud1','cloud')+layer('Cloud2','cloud slow')+layer('Decor_Plane','plane')}
      ${layer('Houses_Center')+layer('Achievements')+layer('Houses_Left')+layer('NewGame','house-face')}
      ${layer('Decor_Trashcan')+layer('Decor_Newspaper')}
      ${themePic('Continue','crate')+layer('Settings','car')+layer('Tree')+layer('Records_Animation_01','mailbox')}
      ${layer('PowerLineFullBack')+layer('PowerLineFullFront')+layer('Pole')+layer('Exit')+layer('Board_Poles')}
    </div>
    ${image('MenuSprites/Icon_512x512.png','logo')}
    <nav class="signs" aria-label="选择操作">${labels}</nav>
    <div class="corner-buttons">${btn('mute',settings.muted?'开启声音':'静音','sound-toggle',tip('M · 切换声音'))}
    ${btn('fullscreen',document.fullscreenElement?'退出全屏':optionText('fullscreen'),'screen-toggle',tip('F · 切换全屏'))}</div>
  </section>`;
}
function tvTile(action,key,label,selected=false,cls='') {
  return btn(action,tvPic(key+'_Neutral','neutral')+tvPic(key+'_Pushed','pushed')+`<span>${label}</span>`,
    'tv-tile '+cls,pressed(selected));
}
export function setupMenu(config,step) {
  const {mode,player,level}=config, rules=DATA.difficulty[level];
  const row=(label,v)=>`<div><span>${label}</span><b>${v}</b></div>`;
  const range=key=>txt('Menu/Main/Difficulty/'+rules.name+'/'+key);
  const diff=key=>txt('Menu/Difficulty/menu_game_diff_'+key);
  const details=mode==='survival'?row(diff('family'),range('FamilyMembers'))+row(diff('food'),range('FoodSupply'))+row(diff('water'),range('WaterSupply')):
    row(diff('exploretime'),range('ExplorationTime'))+row(diff('scavengetime'),txt('Menu/Main/Difficulty/ScavengeTime'));
  const types=Object.entries(gameTypes).map(([k,imageName])=>tvTile('mode:'+k,'MainMenu_'+imageName,menuText('game_'+k),mode===k,'mode-'+k)).join('');
  const characters=['Dad','Mom'].map(k=>tvTile('player:'+k,'CharacterSelect_'+nameOf(k),nameOf(k),player===k,'actor-tile')).join('');
  const levels=DATA.difficulty.map(d=>tvTile('level:'+d.index,'DifficultySelect_'+d.name,txt(d.term),level===d.index,'level-tile')).join('');
  const next=btn(step===1?'configure':'start',tvPic('StartButton_Pushed')+`<span>${step===1?menuText('continue'):optionText('start')}</span>`,'tv-start');
  return `<section class="tv scene-in" aria-label="新游戏">
    ${tvPic('Background','tv-bg')}
    <div class="tv-screen">
    ${step===1?`<h1>${menuText('game_select')}</h1><div class="mode-grid">${types}</div>
        <p class="mode-desc">${menuText('game_'+mode+'_descr')}</p>`:
      `<h1>${menuText('game_'+mode)}</h1>
        <div class="config-grid ${mode==='survival'?'only-level':''}">
          ${mode!=='survival'?`<div class="setup-pick"><h3>${txt('Menu/Main/Select/Character').replace('：','')}</h3><div>${characters}</div></div>`:''}
          <div class="setup-pick"><h3>${txt('Menu/Main/Select/Difficulty').replace('：','')}</h3><div>${levels}</div></div>
        </div>
        <div class="setup-info"><b>${txt(rules.description)}</b>${details}</div>`}
      ${next}
    </div>
    <div class="tv-controls">
      ${btn('home',tvPic('ExitButton_Neutral'),'tv-exit','aria-label="主菜单"')}
      ${tvPic('SwitchBase','tv-base')+tvPic('SwitchKnob','tv-knob step-'+step)}
      ${btn('back',tvPic('MenuArrow_Neutral')+optionText('back'),'tv-back')}
    </div>
  </section>`;
}

export function settingsForm(st) {
  const slider=(key,label)=>`<label for="${key}-volume"><span>${optionText(label)}</span><input type="range" id="${key}-volume" data-setting="${key}" min="0" max="100" step="5" value="${st[key]}"><output>${st[key]}</output></label>`;
  return `<div class="audio-settings">${slider('music','musicvol')+slider('fx','sfxvol')}
    <div class="settings-row">${btn('mute',st.muted?'开启声音':'静音','inline-btn',pressed(st.muted))}
    ${btn('fullscreen',document.fullscreenElement?'退出全屏':optionText('fullscreen'),'inline-btn')}</div>
    ${btn('motion','减少动态效果','inline-btn',pressed(st.calm))}</div>`;
}
const helpPage=`<div class="howto">
  ${[['forward','W / ↑'],['backward','S / ↓'],['left','A'],['right','D'],['rotation_left','Q / ←'],['rotation_right','E / →'],['action_full','Space / Enter'],['pause','Esc']].map(([k,v])=>`<div>${optionText('controls_'+k)}　<b>${v}</b></div>`).join('')}
  <p>${[1,2,3].map(i=>txt('Tutorial/Mobile/tut_mobile_'+i)).join('<br>')}</p></div>`;
export function overlay(kind,settings,history,inGame) {
  let body='',title='',actions='';
  if(kind==='pause') {
    title=pauseText('title');
    body=`<p>${pauseText('save_info')}</p><div class="pause-picker">${[['resume','Continue',pauseText('game')],['restart','Restart',txt('Menu/ErrorPause/Restart')],['home','Exit',pauseText('exit')]].map(([id,img,text])=>btn(id,image('Common/PauseMenu_'+img+'Button.png')+`<span>${text}</span>`,'pause-choice')).join('')}</div>`;
    actions=btn('help',optionText('controls'),'inline-btn')+btn('settings',menuText('options'),'inline-btn');
  } else if(kind==='settings') {
    title=menuText('options');body=settingsForm(settings);
  } else if(kind==='help') {
    title=optionText('controls');body=helpPage;
  } else if(kind==='about') {
    title='60 Seconds! Reatomized';body=`<p>${menuText('game_full_descr')}</p>`;
  } else if(kind==='confirm' || kind==='confirmRestart') {
    title=kind==='confirm'?menuText('start'):txt('Menu/ErrorPause/Restart');body=`<p>${menuText('game_overwrite')}</p>`;
    actions=btn('close',txt('UI/Tooltip/Event/No'),'inline-btn')+btn(kind==='confirm'?'launch':'relaunch',txt('UI/Tooltip/Event/Yes'),'primary');
  } else if(kind==='records') {
    title=menuText('score');body=history.length?`<div class="records">${history.map(r=>`<div><b>${escape(endingNames[r.type])}</b><span>${menuText('game_'+r.mode)}</span><span>${r.days?dayLabel(r.days):'60 秒'}</span></div>`).join('')}</div>`:'<p>还没有完成的冒险。</p>';
  } else if(kind==='achievements') {
    title='结局记录';body=`<div class="achievements">${Object.entries(endingNames).map(([id,label],i)=>{
      const earned=history.some(r=>r.type===id);
      return `<div>${bookPic('Checkbox'+(i%5+1))}${earned?bookPic('Checkbox_Positive1','earned'):''}${label}</div>`;
    }).join('')}</div>`;
  }
  return `<div class="overlay"><section role="dialog" aria-modal="true" aria-labelledby="dialog-title" class="dialog ${kind}">
    <div class="modal-content"><h2 id="dialog-title">${title}</h2><div class="modal-body">${body}</div>
    <footer>${actions||btn('close',inGame?optionText('back'):'返回主菜单','primary')}</footer></div>
    ${btn('close',image('Common/PauseMenu_CloseButton.png'),'close-modal','aria-label="关闭"')}
  </section></div>`;
}
export {endingNames};
