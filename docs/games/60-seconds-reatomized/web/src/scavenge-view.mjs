import {DATA,txt,image,icon,btn,optionText} from './ui.mjs';
import {createActor} from './actors.mjs';
import {loadLocalScript} from './house.mjs';

const housePic=(key,cls='')=>image('ScavengeUI/'+key+'.png',cls);
export function houseView() {
  return `<section class="scavenging" aria-label="${txt('Menu/Main/menu_game_scavenge')}">
    <canvas class="world"></canvas>
    <div class="house-hud">
      ${housePic('RedEdges','red-edges')}
      <div class="watch">${housePic('Clock','clock')}<div class="dial"><div class="red-wedge"></div>${housePic('Clock_Pointer','pointer')}</div>${housePic('Clock_Highlight','clock-glint')}</div>
      <div class="hand-slots"></div>
      <div class="stick">${image('Textures/joystick_pad.png','pad')+image('Textures/joystick_stick.png','thumb')}</div>
      <p class="scavenge-message"></p>
      ${btn('pause',image('Textures/menu_button.png'),'scv-menu','aria-label="'+optionText('controls_pause')+'"')}
      ${btn('restart',image('Textures/fast_restart_button.png'),'scv-restart','aria-label="'+txt('Menu/ErrorPause/Restart')+'"')}
    </div>
    <div class="flash"></div>
    <div class="loading">${image('Common/LoadingScreen_Soup.png')}</div>
  </section>`;
}
async function unpackBatch(T,pack) {
  const bytes=Uint8Array.from(atob(pack.bytes),c=>c.charCodeAt(0));
  const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  if(buf.byteLength!==pack.size)throw new Error('Invalid mesh buffer');
  let at=0;
  return pack.groups.map(([body,mat,n,m])=>{
    const g=new T.BufferGeometry();
    const v=new T.InterleavedBuffer(new Float32Array(buf,at,n*8),8);
    at+=n*32;
    g.setAttribute('position',new T.InterleavedBufferAttribute(v,3,0));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(v,3,3));
    g.setAttribute('uv',new T.InterleavedBufferAttribute(v,2,6));
    g.setIndex(new T.BufferAttribute(new Uint32Array(buf,at,m),1));at+=m*4;
    g.computeBoundingSphere();
    return {body,mat,g};
  });
}
function poseMesh(obj,p) {
  obj.position.fromArray(p);obj.quaternion.fromArray(p,3).normalize();
}
function characterShadow(T){
  const geometry=new T.PlaneGeometry(1.45,1.1);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; void main(){gl_FragColor=vec4(.08,.04,.02,.46*(1.-smoothstep(.02,.5,distance(v,vec2(.5)))));}'}); 
  const shade=new T.Mesh(geometry,material);shade.rotation.x=-Math.PI/2;shade.position.y=.023;return shade;
}
// The highlighted silhouettes are generated from the currently posed 3D meshes.
class PickupOutline {
  constructor(T) {
    this.buffer=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    this.depth=new T.MeshBasicMaterial({colorWrite:false});
    this.colors=[0xffffff,0x0a9209,0xff0000].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    this.post=new T.Scene();this.lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.uniforms={mask:{value:this.buffer.texture},pixel:{value:new T.Vector2()}};
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true,depthTest:false,depthWrite:false,uniforms:this.uniforms,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 v;uniform sampler2D mask;uniform vec2 pixel;
        void main(){
          vec4 center=texture2D(mask,v);
          vec4 c=vec4(0.);
          for(int i=0;i<12;i++){
            float a=float(i)*.52359878;
            vec4 n=texture2D(mask,v+pixel*vec2(cos(a),sin(a)));
            if(n.a>c.a)c=n;
          }
          float alpha=max(0.,c.a-center.a);
          if(alpha<.01)discard;
          gl_FragColor=vec4(pow(max(c.rgb,vec3(.0)),vec3(.4545)),alpha*.93);
        }`
    }));this.post.add(this.quad);
  }
  size(w,h) {
    this.buffer.setSize(w,h);this.uniforms.pixel.value.set(Math.max(1.55,h*.0034)/w,Math.max(1.55,h*.0034)/h);
  }
  draw(renderer,scene,camera) {
    renderer.setRenderTarget(this.buffer);renderer.setClearColor(0,0);renderer.clear();
    renderer.autoClear=false;
    // All pickup prefabs have seeThrough off. Keep opaque scenery and the
    // player's current pose in the depth buffer before writing silhouette IDs.
    camera.layers.set(4);scene.overrideMaterial=this.depth;
    renderer.render(scene,camera);
    for(let i=0;i<3;i++){
      camera.layers.set(i+1);scene.overrideMaterial=this.colors[i];
      renderer.render(scene,camera);
    }
    camera.layers.set(0);scene.overrideMaterial=null;
    renderer.setRenderTarget(null);renderer.autoClear=true;renderer.setClearColor(0x241d1b,1);
    renderer.render(scene,camera);renderer.autoClear=false;renderer.render(this.post,this.lens);renderer.autoClear=true;
  }
  dispose(){this.buffer.dispose();this.depth.dispose();this.quad.geometry.dispose();this.quad.material.dispose();for(const c of this.colors)c.dispose();}
}
export class HouseDisplay {
  constructor(el,controller) {
    this.el=el;this.sc=controller;
    this.canvas=el.querySelector('canvas');this.slots=el.querySelector('.hand-slots');
    this.hand=el.querySelector('.pointer');this.wedge=el.querySelector('.red-wedge');
    this.message=el.querySelector('.scavenge-message');this.thumb=el.querySelector('.thumb');
    this.flash=el.querySelector('.flash');this.cache=new Map();this.pending=[];this.mats=new Map();
    this.groups=new Map();this.pickups=new Map();this.actors=[];this.owned=new Set();
    this.lastAge=controller.h.age;this.controls();
  }
  controls(){
    const sc=this.sc,el=this.el,canvas=this.canvas;
    const drag=e=>{
      const b=el.getBoundingClientRect();
      if(sc.touchId===e.pointerId) {
        const radius=b.width*.057;
        const dx=(e.clientX-this.startX)/radius,dy=(e.clientY-this.startY)/radius;
        const d=Math.max(1,Math.hypot(dx,dy));
        sc.strafe=dx/d;sc.forward=-dy/d;
        this.thumb.style.transform='translate('+sc.strafe*65+'%,'+(-sc.forward*65)+'%)';
      }else if(this.look?.id===e.pointerId) {
        const delta=e.clientX-this.look.x;
        this.look.dx+=Math.abs(delta);this.look.x=e.clientX;
        sc.turn+=delta/b.width*sc.ctrl.turn;
      }
    };
    canvas.addEventListener('pointerdown',e=>{
      if(!sc.ready||sc.h.ending)return;
      canvas.setPointerCapture(e.pointerId);
      const b=el.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
      if((e.pointerType==='touch'&&x<.5)||(x<.248&&y>.58)) {
        const pad=el.querySelector('.stick').getBoundingClientRect();
        const near=Math.hypot(e.clientX-pad.left-pad.width/2,e.clientY-pad.top-pad.height/2)<pad.width*.65;
        this.startX=near?pad.left+pad.width/2:e.clientX;this.startY=near?pad.top+pad.height/2:e.clientY;
        sc.touchId=e.pointerId;drag(e);
      } else this.look={id:e.pointerId,x:e.clientX,dx:0};
    });
    canvas.addEventListener('pointermove',drag);
    const release=e=>{
      if(e.pointerId===sc.touchId){sc.forward=sc.strafe=0;sc.touchId=null;this.thumb.style.transform='';}
      if(e.pointerId===this.look?.id){
        if(this.look.dx<8&&e.type==='pointerup')sc.interact();
        this.look=null;
      }
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
  }
  texture(path,uv=[1,1,0,0],normal=false) {
    if(!path)return null;
    const k=path+'/'+uv.join();
    if(!this.cache.has(k)){
      const T=globalThis.THREE;
      let texture;
      this.pending.push(new Promise((resolve,reject)=>{
        texture=this.loader.load(globalThis.residenceTextures[path],resolve,undefined,()=>reject(new Error(path)));
      }));
      if(!normal)texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.repeat.set(uv[0],uv[1]);texture.offset.set(uv[2],uv[3]);
      texture.anisotropy=4;this.cache.set(k,texture);
    }
    return this.cache.get(k);
  }
  material(id) {
    if(this.mats.has(id))return this.mats.get(id);
    const T=globalThis.THREE,m=this.sc.catalog.materials[id];
    const flat=/Unlit|Sprites/.test(m.shader),cut=m.shader.includes('Cutout'),glass=m.shader.includes('Transmissive')&&!cut;
    const map=this.texture(m.map,m.uv);
    const mat=flat?new T.MeshBasicMaterial({map}):new T.MeshLambertMaterial({map});
    mat.name=m.name;
    if(!m.shader.startsWith('Mobile/'))mat.color.fromArray(m.tint);
    if(m.shader.includes('Self-Illumin')&&map){mat.emissiveMap=map;mat.emissive.copy(mat.color).multiplyScalar(.64);}
    // Mobile shaders retain stale Standard _Mode fields after a material change.
    const standard=m.shader==='Standard'||m.shader==='Autodesk Interactive';
    if(cut||m.shader==='Sprites/Default'||(standard&&m.mode===1)){mat.side=T.DoubleSide;mat.alphaTest=m.cutoff??.3;}
    if(glass||(standard&&m.mode>=2)){mat.transparent=true;mat.depthWrite=false;mat.opacity=glass?.48:m.tint[3];mat.side=T.DoubleSide;}
    if(m.name==='blockerMaterial')mat.visible=false;
    this.mats.set(id,mat);return mat;
  }
  actor(key){
    const a=createActor(key);this.actors.push(a);this.pending.push(a.ready);
    const shade=characterShadow(globalThis.THREE);a.root.add(shade);
    this.owned.add(shade.geometry);this.owned.add(shade.material);
    this.space.add(a.root);return a;
  }
  async initialize(){
    const sc=this.sc,T=globalThis.THREE;
    const gl=this.canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL 2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
    this.software=/swiftshader|llvmpipe|software rasterizer/i.test(rendererName);
    this.compact=this.software||navigator.deviceMemory<=4||matchMedia('(pointer: coarse)').matches;
    // Texture bundles are split into small chunks so each file stays easy to host.
    const chunkFiles=(count,name)=>Array.from({length:count},(_,i)=>`assets/world/${name}-${i+1}.js`);
    const textures=this.compact?chunkFiles(5,'compact'):chunkFiles(13,'textures');
    await Promise.all([sc.initialize(),...textures.map(loadLocalScript)]);
    if(this.disposed)return;
    const [building,items]=await Promise.all([unpackBatch(T,sc.level.mesh),unpackBatch(T,sc.catalog.mesh)]);
    if(this.disposed)return;
    this.renderer=new T.WebGLRenderer({canvas:this.canvas,context:gl,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.loader=new T.TextureLoader();
    const scene=this.scene=new T.Scene(),space=this.space=new T.Group();
    space.scale.z=-1;scene.add(space);
    const lens=sc.catalog.controller.camera;
    this.camera=new T.PerspectiveCamera(lens.fov,16/9,lens.near,lens.far);
    this.outline=new PickupOutline(T);
    scene.add(new T.HemisphereLight(0xfff9f1,0xe2c8b6,2.28));
    const sun=new T.DirectionalLight(0xfff6e8,1.22);sun.position.set(-1.5,6,1.5);scene.add(sun);
    this.groups.set('0',space);
    for(const [id,b] of Object.entries(sc.level.bodies)){
      const obj=new T.Group();obj.name=b.name;poseMesh(obj,b.pose);
      this.groups.set(id,obj);space.add(obj);
      if(b.name==='pointer')this.arrow=obj;
      if(b.name==='hatch')this.hatch=obj;
    }
    for(const {body,mat,g} of building) {
      const m=new T.Mesh(g,this.material(mat));
      if(m.material.visible&&m.material.depthWrite&&!m.material.alphaTest)m.layers.enable(4);
      this.groups.get(String(body)).add(m);this.owned.add(g);
    }
    for(const part of items)this.owned.add(part.g);
    const zone=sc.level.gate.zone;
    const geom=new T.PlaneGeometry(zone.size[0]*2,zone.size[2]*2);
    const zoneMap=this.texture('Textures/safe_zone_frame_stripes.png');
    const material=new T.MeshBasicMaterial({map:zoneMap,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.72});
    const area=this.area=new T.Mesh(geom,material);
    area.position.fromArray(zone.pose);area.position.y=.026;
    area.quaternion.fromArray(zone.pose,3);area.rotateX(-Math.PI/2);area.rotateZ(-Math.PI/2);space.add(area);
    this.owned.add(geom);this.owned.add(material);
    this.player=this.actor(sc.game.s.player);sc.play=key=>this.player.play(key);
    for(const m of this.player.meshes)m.layers.enable(4);
    for(const t of sc.h.items){
      let obj,meshes,actor;
      if(DATA.items[t.key].character) {
        actor=this.actor('i_'+t.key);obj=actor.root;meshes=actor.meshes;
        if(t.key==='Daughter')actor.onEvent=event=>{if(event==='PlayWithAudioManager'&&obj.visible)sc.sound('Scavenge/Tuba');};
      } else {
        obj=new T.Group();meshes=[];
        for(const p of items)if(p.body===t.key){const m=new T.Mesh(p.g,this.material(p.mat));meshes.push(m);obj.add(m);}
        space.add(obj);
      }
      poseMesh(obj,t.pose);
      this.pickups.set(t.go,{obj,meshes,actor,t});
    }
    await Promise.all(this.pending);
    if(this.disposed)return;
    this.resize();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.el);
    if(sc.h.ending)this.player.play(sc.h.ending.safe?'shelter_jump':'duck_and_cover');
    this.sync();this.paint();
    // Wait for texture uploads and shader compilation before starting the clock.
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(fence){
      gl.flush();
      while(!this.disposed&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
        await new Promise(resolve=>requestAnimationFrame(resolve));
      if(this.disposed)return;
      gl.deleteSync(fence);
    }
    this.el.querySelector('.loading').remove();sc.ready=true;
  }
  resize() {
    if(this.disposed||!this.el.clientWidth)return;
    const maxWidth=this.software?960:this.compact?1280:1920;
    const pixelRatio=Math.min(2,window.devicePixelRatio||1,maxWidth/this.el.clientWidth);
    const w=Math.round(this.el.clientWidth*pixelRatio),h=Math.round(this.el.clientHeight*pixelRatio);
    this.renderer.setSize(w,h,false);this.outline.size(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  sync(){
    const {h}=this.sc;
    const tiles=[];
    for(const t of h.held){
      tiles.push(icon(t.key));
      for(let i=1;i<DATA.items[t.key].weight;i++)tiles.push(image('Common/X_PickableObject.png','item-icon'));
    }
    while(tiles.length<DATA.hands.capacity)tiles.push(image('Common/Hand_PickableObject.png','item-icon'));
    this.slots.innerHTML=tiles.join('');
    this.el.classList.toggle('preview',!!h.preview);
    this.el.classList.toggle('finishing',!!h.ending);
    this.clearAt=this.sc.load()===DATA.hands.capacity?h.age+1.1:0;
  }
  paint(){
    const sc=this.sc,h=sc.h,T=globalThis.THREE;
    if(this.disposed||!this.player)return;
    const dt=h.age-this.lastAge;this.lastAge=h.age;
    const root=this.player.root;
    root.position.set(h.x,h.y,h.z);root.rotation.y=h.yaw;
    this.player.update(dt,sc.running,sc.speed>sc.ctrl.trail);
    for(const [id,rb] of sc.bodies) {
      const obj=this.groups.get(id);obj.position.copy(rb.translation());obj.quaternion.copy(rb.rotation());
    }
    for(const {obj,meshes,actor,t} of this.pickups.values()){
      obj.visible=h.items.includes(t)||sc.grabbing===t;
      if(!obj.visible)continue;
      actor?.update(dt);
      const highlight=sc.target===t&&!h.preview&&!sc.unload&&!h.ending;
      const layer=highlight?(sc.fits(t)?2:3):1;
      for(const m of meshes)m.layers.mask=1|(1<<layer);
    }
    const {pitch,distance,screenY,fov}=sc.catalog.controller.camera;
    const cs=Math.cos(h.yaw),sn=Math.sin(h.yaw),[x,y,z]=sc.ctrl.look;
    const target=new T.Vector3(h.x+x*cs+z*sn,h.y+y,-h.z+x*sn-z*cs);
    const upOffset=(.5-screenY)*2*distance*Math.tan(fov*Math.PI/360);
    const camera=this.camera;
    camera.rotation.set(-pitch,-h.yaw,0,'YXZ');
    camera.position.set(0,upOffset,distance).applyQuaternion(camera.quaternion).add(target);
    this.area.material.opacity=.62+.24*Math.sin(h.age*5);
    if(this.arrow)this.arrow.quaternion.setFromEuler(new T.Euler(0,h.yaw,0));
    this.outline.draw(this.renderer,this.scene,camera);
    if(sc.touchId===null)this.thumb.style.transform='';
    const seconds=Math.ceil(h.remaining+h.preview-1e-6);
    if(this.seconds!==seconds) {
      this.seconds=seconds;
      const total=sc.game.data.difficulty[sc.game.s.level].scavenge;
      const angle=(1-seconds/total)*360;
      this.hand.style.transform='translate(-50%,-78.3%) rotate('+angle+'deg)';
      this.wedge.style.setProperty('--elapsed',Math.max(0,angle)+'deg');
      this.el.classList.toggle('pulsing',!h.preview&&seconds<=sc.catalog.controller.pulse);
      this.el.classList.toggle('urgent',!h.preview&&seconds<=sc.catalog.controller.alarm);
    }
    const key=h.age<sc.hintUntil?'scv_noroom':h.age<this.clearAt?'scv_full':'';
    if(key!==this.msg){this.msg=key;this.message.textContent=key?txt('UI/Scavenge/'+key):'';}
    if(h.ending)this.flash.style.opacity=Math.max(0,1-(h.ending.duration-h.ending.elapsed)/.65);
  }
  dispose(){
    this.disposed=true;this.observer?.disconnect();
    for(const a of this.actors)a.dispose();
    for(const resource of [...this.owned,...this.mats.values(),...this.cache.values()])resource.dispose();
    this.outline?.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();
  }
}
