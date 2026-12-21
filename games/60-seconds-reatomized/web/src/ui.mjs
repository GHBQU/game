export const DATA = globalThis.localPackage;
export const txt = key => DATA.zh[key] || '';
export const escape = value=>String(value??'').replace(/[&<>'"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[x]));
export const image = (file,cls='',attrs='') => `<img draggable="false" alt="" class="${cls}" src="assets/${file}" ${attrs}>`;
export const icon = key => image(DATA.items[key].icon,'item-icon');
export const nameOf = key=>txt(DATA.items[key]?.term);
export const dayLabel = day=>txt('UI/Survival/srv_day').replace('{0}',day);
export const slug = k=>k.replace(/[^A-Za-z0-9]/g,'');
export const number = x=>{
  const frac=['','¼','½','¾'][Math.round((Math.abs(x)%1)*4)];
  return (x<0?'−':'')+(Math.floor(Math.abs(x))||(!frac?'0':''))+(frac||'');
};
export const tip = message=>`data-tip="${escape(message)}"`;
export const btn = (action,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-act="${action}" ${attrs}>${label}</button>`;
export const pressed = b=>`aria-pressed="${!!b}"`;
export const disabled = b=>b?'disabled':'';
export const head = (str)=>`<h2>${escape(str)}</h2>`;
const inlineItems={gun:'Rifle',bugspray:'Spray'};
for (const k of Object.keys(DATA.items))inlineItems[k.toLowerCase()]=k;
export function storyText(key,day=1,character='') {
  // Parse the original TMP text as text plus the supported inline image and line-break tokens.
  const raw=txt(key).replace(/\{\[0\]\}|\{0\}/g,String(day))
    .replaceAll('{[CHARACTER_NAME]}',nameOf(character));
  return raw.split(/(<[^>]*>)/g).map(part=>{
    if(/^<br\s*\/?\s*>$/i.test(part) || part==='\n')return '<br>';
    const code=part.match(/<sprite[^>]*name="([^"]+)"/i)?.[1]?.toLowerCase();
    if(code) {
      const key=inlineItems[code] || inlineItems[code.replace(/\d+$/,'')];
      if(key) {
        const asset=/^(?:water|food)[1-5]$/.test(code)?code:key.toLowerCase();
        return `<span class="inline-item" role="img" aria-label="${nameOf(key)}" ${tip(nameOf(key))}>${image('SurvivalUI/'+asset+'.png','item-icon')}</span>`;
      }
    }
    return part.startsWith('<')?'':escape(part).replace(/\n/g,'<br>');
  }).join('');
}
export function place(r,w,h,ox=0,oy=0) {
  const [x,y,,sx,sy,angle]=r.pos;
  const flip=r.flip||[0,0];
  return `left:${50+100*(x+ox)/w}%;top:${50-100*(y+oy)/h}%;width:${sx*100/w}%;height:${sy*100/h}%;--angle:${-angle}deg;--flipX:${flip[0]?-1:1};--flipY:${flip[1]?-1:1}`;
}
export function sprite(r,w,h,ox=0,oy=0,cls='') {
  return r?image(r.file,'sprite '+cls,`style="${place(r,w,h,ox,oy)}"`):'';
}
export const pauseButton = ()=>btn('pause','<span>Ⅱ</span>','pause-btn',`aria-label="暂停菜单" ${tip('暂停菜单  Esc')}`);
export const menuText = key=>txt('Menu/Main/menu_'+key);
export const pauseText = key=>txt('Menu/ErrorPause/menu_pause_'+key);
export const optionText = key=>txt('Menu/Options/menu_options_'+key);
export const bookPic = (key,cls='')=>image('SurvivalUI/Journal_'+key+'.png',cls);
export function saved(key,backup=null) {
  try{return JSON.parse(localStorage.getItem('sixty.local.'+key))??backup;} catch {return backup;}
}
export function persist(key,object) {
  try {
    if(object===null)localStorage.removeItem('sixty.local.'+key);
    else localStorage.setItem('sixty.local.'+key,JSON.stringify(object));
    return true;
  } catch {return false;}
}

export class Sound {
  constructor(settings) { this.settings=settings;this.active=false;this.music=null;this.effects=new Set(); }
  unlock() { if(!this.active){this.active=true;this.refresh();} }
  refresh() {
    const muted=this.settings.muted || document.hidden;
    if(this.music) {
      this.music.volume=(this.settings.music/100)*.55;
      if(muted || !this.music.volume || !this.active)this.music.pause();
      else if(this.music.paused)this.music.play().catch(()=>{});
    }
    for(const a of this.effects){a.volume=muted?0:this.settings.fx/100*.67;}
  }
  theme(name) {
    if(this.now===name)return;
    this.music?.pause();this.music=null;this.now=name;
    if(name){this.music=new Audio('assets/Audio/'+name+'.wav');this.music.loop=true;this.refresh();}
  }
  play(name) {
    if(!this.active || !name || this.settings.muted || !this.settings.fx || document.hidden)return;
    const a=new Audio('assets/Audio/'+name+'.wav');a.volume=this.settings.fx/100*.67;
    if(this.effects.size>=7){const oldest=this.effects.values().next().value;oldest.pause();this.effects.delete(oldest);}
    this.effects.add(a);
    const done=()=>this.effects.delete(a);
    a.addEventListener('ended',done,{once:true});a.addEventListener('error',done,{once:true});
    a.play().catch(done);
  }
  event(path) {
    const fx={Knock:'Knock1',Transmission:'RadioTune',PhoneRing:'PhoneRing',CashRegister:'CashRegister',Cards:'Cards',MapDraw:'MapDraw',Mask:'Mask',Torch:'TorchClick',Suitcase:'Suitcase3',BunkerDoorOpen:'BunkerDoorOpen',Padlock:'Padlock',Water:'Water',Harmonica:'Harmonica1',Eating:'Eating',Geiger:'Geiger'};
    const key=fx[path?.split('/').at(-1)];if(key)this.play('Survival/'+key);
  }
}
