// Coordinates, rotations, collider dimensions and game clock use Unity units.
const limitAxis=(n,a,b)=>Math.max(a,Math.min(b,n));
const bodyQ=p=>({x:p[3],y:p[4],z:p[5],w:p[6]});
const bodyPos=p=>({x:p[0],y:p[1],z:p[2]});
const yawOf=p=>Math.atan2(2*(p[3]*p[5]+p[6]*p[4]),1-2*(p[3]**2+p[4]**2));
const unityLayers=[0,1,2,4,5,8,9,10,11,12,13,14,15,17,18,20];
function shapeGroups(layer,layers) {
  const i=unityLayers.indexOf(layer);
  if(i<0)return 0;
  let filter=0;
  for(let j=0;j<unityLayers.length;j++)if(layers[layer] & (1<<unityLayers[j]))filter|=1<<j;
  return ((1<<(16+i))|filter)>>>0;
}
function addShape(world,body,s,layers,mass) {
  const C=globalThis.RAPIER.ColliderDesc;
  const desc=s.shape==='mesh'?C.trimesh(new Float32Array(s.v),new Uint32Array(s.i)):
    s.shape==='box'?C.cuboid(...s.size):s.shape==='ball'?C.ball(s.size[0]):C.capsule(...s.size);
  if(s.pose)desc.setTranslation(...s.pose.slice(0,3)).setRotation(bodyQ(s.pose));
  desc.setCollisionGroups(shapeGroups(s.layer,layers)).setFriction(s.friction??.6).setRestitution(s.bounce||0);
  if(mass)desc.setMass(mass);
  const collider=world.createCollider(desc,body);
  collider.unityLayer=s.layer;
  return collider;
}
function storeBody(rb) {
  const p=rb.translation(),q=rb.rotation(),v=rb.linvel(),w=rb.angvel();
  return [p.x,p.y,p.z,q.x,q.y,q.z,q.w,v.x,v.y,v.z,w.x,w.y,w.z,rb.isSleeping()];
}
let physicsReady;
const scriptRequests=new Map();
export function loadLocalScript(src) {
  if(!scriptRequests.has(src))scriptRequests.set(src,new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.onload=()=>resolve();
    tag.onerror=()=>{scriptRequests.delete(src);reject(new Error('Cannot read '+src));};
    tag.src=src;document.head.append(tag);
  }));
  return scriptRequests.get(src);
}
export class Scavenge {
  constructor(game,sound,update) {
    this.game=game;this.sound=sound;this.update=update;
    this.keys=new Set();this.resetInput();this.acc=0;this.ready=false;
    this.catalog=globalThis.residenceData;
    this.ctrl=this.catalog.controller[game.s.player];
    const s=game.s, timing=game.data.difficulty[s.level];
    this.h=s.house??={index:game.integer(1,this.catalog.count),remaining:timing.scavenge,preview:timing.explore,
      delivered:[],held:[],age:0,movable:{},items:null,cooldown:0,lock:0};
    this.events=globalThis.ACTOR_DATA.actors[s.player].events;
    this.bodies=new Map();this.itemBodies=new Map();this.target=null;this.refreshAt=0;this.lastBump=0;
  }
  async initialize() {
    const h=this.h, R=globalThis.RAPIER;
    await Promise.all([physicsReady??=R.init(),globalThis.residences[h.index]||loadLocalScript('assets/world/house'+h.index+'.js')]);
    if(this.disposed)return;
    this.level=globalThis.residences[h.index];
    if(!h.items)this.populate();
    const cfg=this.catalog.controller;
    this.world=new R.World(bodyPos(cfg.gravity));this.world.timestep=cfg.step;
    for(const s of this.level.colliders)addShape(this.world,null,s,cfg.layers);
    for(const [id,b] of Object.entries(this.level.bodies)) {
      if(b.anchor)continue;
      const pose=h.movable[id]||b.pose, f=b.constraints;
      const desc=R.RigidBodyDesc.dynamic().setTranslation(...pose.slice(0,3)).setRotation(bodyQ(pose))
        .setLinearDamping(b.drag).setAngularDamping(b.angularDrag).setGravityScale(+b.gravity)
        .enabledTranslations(!(f&2),!(f&4),!(f&8)).enabledRotations(!(f&16),!(f&32),!(f&64));
      if(pose.length>7)desc.setLinvel(...pose.slice(7,10)).setAngvel(bodyPos(pose.slice(10))).setSleeping(!!pose[13]);
      const rb=this.world.createRigidBody(desc);
      this.bodies.set(id,rb);
      for(const s of b.shapes)addShape(this.world,rb,s,cfg.layers,b.mass/b.shapes.length);
    }
    for(const t of h.items) {
      const desc=R.RigidBodyDesc.fixed().setTranslation(...t.pose.slice(0,3)).setRotation(bodyQ(t.pose));
      const rb=this.world.createRigidBody(desc);
      this.itemBodies.set(t.go,rb);
      for(const s of this.catalog.items[t.key].shapes)addShape(this.world,rb,s,cfg.layers);
    }
    const desc=R.RigidBodyDesc.dynamic().setTranslation(h.x,h.y,h.z).enabledTranslations(true,false,true)
      .lockRotations().setLinearDamping(this.ctrl.drag).setCcdEnabled(true).setCanSleep(false);
    this.player=this.world.createRigidBody(desc);
    this.player.setRotation(this.rotation(),true);
    this.playerShape=addShape(this.world,this.player,this.ctrl.collider,cfg.layers,this.ctrl.mass);
    if(h.velocity)this.player.setLinvel(h.velocity,true);
    this.world.step();
    this.refresh();this.initialized=true;
  }
  populate() {
    const g=this.game,h=this.h,points=this.level.spawns;
    const p=points.Player[0].slice(1);
    h.x=p[0];h.y=p[1];h.z=p[2];h.yaw=yawOf(p);h.items=[];
    const pool={};
    for(const [key,options] of Object.entries(points))pool[key]=options.slice().reverse();
    for(const key of g.data.spawns) {
      if(key===g.s.player||!pool[key]?.length)continue;
      const [[go,...pose]]=pool[key].splice(g.integer(0,pool[key].length-1),1);
      if(pose.length>7) {
        const T=globalThis.THREE,rot=new T.Euler();
        rot.setFromQuaternion(new T.Quaternion().fromArray(pose,3),'ZXY');
        for(const [i,k] of ['x','y','z'].entries())if(pose[7+i])rot[k]+=(2*g.random()-1)*pose[7+i]*Math.PI/180;
        new T.Quaternion().setFromEuler(rot).toArray(pose,3);pose.length=7;
      }
      h.items.push({key,go,pose});
    }
  }
  snapshot(){
    if(!this.initialized||this.disposed)return;
    for(const [id,rb] of this.bodies)this.h.movable[id]=storeBody(rb);
    const v=this.player.linvel();this.h.velocity={x:v.x,y:v.y,z:v.z};
  }
  resetInput(){this.keys.clear();this.strafe=0;this.forward=0;this.turn=0;this.pressed=false;this.holdTime=0;this.touchId=null;}
  rotation(){return {x:0,y:Math.sin(this.h.yaw/2),z:0,w:Math.cos(this.h.yaw/2)};}
  load(){return this.h.held.reduce((n,t)=>n+this.game.data.items[t.key].weight,0);}
  fits(t){return this.load()+this.game.data.items[t.key].weight<=this.game.data.hands.capacity;}
  nearGate() {
    const {pose,size}=this.level.gate.zone,h=this.h;
    const a=yawOf(pose),dx=h.x-pose[0]-.06*Math.sin(h.yaw),dz=h.z-pose[2]-.06*Math.cos(h.yaw);
    const x=Math.max(0,Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-size[0]);
    const z=Math.max(0,Math.abs(dz*Math.cos(a)+dx*Math.sin(a))-size[2]);
    return Math.hypot(x,z)<=this.ctrl.collider.size[1];
  }
  facing(p) {
    const h=this.h,dx=p[0]-h.x,dz=p[2]-h.z;
    return dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw)>=Math.hypot(dx,dz)*Math.cos(this.ctrl.angle*Math.PI/180);
  }
  visible(t) {
    const T=globalThis.THREE,R=globalThis.RAPIER,h=this.h;
    const point=new T.Vector3().fromArray(this.catalog.items[t.key].target||[0,0,0])
      .applyQuaternion(new T.Quaternion().fromArray(t.pose,3)).add(new T.Vector3().fromArray(t.pose));
    const origin={x:h.x,y:h.y+1,z:h.z},dir=point.sub(origin);
    const mask=this.ctrl.rayMask??0x4400;
    const hit=this.world.castRay(new R.Ray(origin,dir),1,true,undefined,undefined,undefined,this.player,
      c=>(mask&(1<<c.unityLayer))!==0);
    return !hit||hit.collider.parent()===this.itemBodies.get(t.go);
  }
  refresh() {
    const h=this.h;
    this.target=null;this.atGate=this.nearGate();
    this.unload=this.atGate&&h.held.length>0&&this.facing(this.level.gate.exit);
    let best=Infinity;
    for(const t of h.items) {
      const d=Math.hypot(t.pose[0]-h.x,t.pose[2]-h.z);
      if(d>=best||d>this.catalog.items[t.key].reach||!this.facing(t.pose)||!this.visible(t))continue;
      best=d;this.target=t;
    }
    this.refreshAt=h.age+this.ctrl.refresh;
  }
  stop() {this.player.setLinvel({x:0,y:0,z:0},true);this.running=false;this.speed=0;}
  act(clip,duration){
    this.stop();this.h.lock=duration;this.h.cooldown=this.ctrl.delay;
    this.h.ease=this.ctrl.lock;this.play?.(clip);
  }
  interact() {
    const h=this.h;
    if(!this.ready||h.preview>0||h.ending||h.cooldown>0||h.lock>0)return;
    this.refresh();
    if(this.atGate&&h.held.length) {
      if(!this.unload)return;
      this.act('drop',this.events.OnDropFinished);
      h.delivered.push(...h.held.map(t=>t.key));h.held=[];h.dropping=true;
    } else if(this.target) {
      const t=this.target;
      if(!this.fits(t)) {
        if((this.hintUntil||0)<=h.age){
          this.hintUntil=h.age+this.ctrl.hintDelay;
          this.sound(this.game.s.player==='Dad'?'Scavenge/NopeMale':'Scavenge/NopeFem1');
        }
        return;
      }
      this.act('grab',this.events.OnGrabFinished);
      h.held.push(t);h.items.splice(h.items.indexOf(t),1);this.target=null;
      this.world.removeRigidBody(this.itemBodies.get(t.go));this.itemBodies.delete(t.go);
      this.grabbing=t;this.hideAt=h.age+this.events.OnGrabTouchdown;
    } else return;
    this.refresh();this.update();
  }
  move(dt) {
    const c=this.ctrl,h=this.h,has=(...keys)=>+keys.some(k=>this.keys.has(k));
    const turn=has('e','arrowright')-has('q','arrowleft');
    h.yaw+=this.turn+turn*c.turn*.42*dt;this.turn=0;
    this.player.setRotation(this.rotation(),true);
    const f=limitAxis(has('w','arrowup')-has('s','arrowdown')+this.forward,-1,1);
    const r=limitAxis(has('d')-has('a')+this.strafe,-1,1);
    const v=this.player.linvel(),cs=Math.cos(h.yaw),sn=Math.sin(h.yaw);
    let z=v.z*cs+v.x*sn,x=v.x*cs-v.z*sn;
    const slow=h.preview>0,side=slow?c.walkSide:c.strafe;
    const ease=1-(h.ease||0)/c.lock;
    h.ease=Math.max(0,(h.ease||0)-dt);
    if(z*f<0)z*=c.change;
    if(x*r<0)x*=c.change;
    z=f?limitAxis(z+f*c.vForce*ease,-(slow?c.walkBack:c.back),slow?c.walk:c.forward):0;
    x=r?limitAxis(x+r*c.hForce*ease,-side,side):0;
    if(h.lock>0)x=z=0;
    this.player.setLinvel({x:x*cs+z*sn,y:0,z:z*cs-x*sn},true);
    this.world.step();
    const pos=this.player.translation();
    h.x=pos.x;h.z=pos.z;this.speed=z;this.running=!!(x||z);
    if(this.running&&h.age>this.lastBump+c.collisionInterval) {
      this.world.contactPairsWith(this.playerShape,col=>{
        const rb=col.parent();if(!rb?.isDynamic()||this.lastBump===h.age)return;
        const p=rb.translation(),dx=p.x-h.x,dz=p.z-h.z,len=Math.hypot(dx,dz)||1;
        rb.applyImpulse({x:dx*c.push/len,y:0,z:dz*c.push/len},true);
        if(Math.random()*100<c.collisionChance){this.lastBump=h.age;this.sound('Scavenge/Collision'+(1+Math.floor(Math.random()*3)));}
      });
    }
  }
  tick(dt) {
    if(!this.ready||this.disposed)return;
    const h=this.h,step=this.catalog.controller.step;
    this.acc+=dt;
    while(this.acc+1e-8>=step){
      this.acc-=step;h.age+=step;
      if(h.ending) {
        h.ending.elapsed+=step;
        if(h.ending.elapsed>=h.ending.duration){
          this.ready=false;
          this.game.enter(h.delivered);this.update();return;
        }
        continue;
      }
      h.lock=Math.max(0,h.lock-step);h.cooldown=Math.max(0,h.cooldown-step);
      if(this.grabbing&&h.age>=this.hideAt){this.grabbing=null;this.sound('Scavenge/Grab1');}
      if(h.dropping&&!h.lock){h.dropping=false;this.sound('Scavenge/Drop2');}
      this.move(step);
      if(h.age>=this.refreshAt)this.refresh();
      if(this.pressed||this.keys.has(' ')) {
        this.holdTime-=step;
        if(this.holdTime<=0){this.interact();this.holdTime=.15;}
      }
      const old=Math.ceil(h.remaining+h.preview-1e-6);
      if(h.preview>0) {
        h.preview=Math.max(0,h.preview-step);
        if(h.preview<1e-6){h.preview=0;this.sound('Scavenge/Siren');this.update();}
      } else {
        h.remaining=Math.max(0,h.remaining-step);
        if(h.remaining<1e-6){this.sound('Scavenge/WatchRing');this.finish();continue;}
      }
      if(old!==Math.ceil(h.remaining+h.preview-1e-6))this.sound('Scavenge/Tick1');
    }
  }
  finish() {
    const h=this.h;
    if(h.ending)return;
    this.resetInput();this.stop();h.remaining=0;
    const safe=this.nearGate(),jump=this.level.gate.jump;
    if(safe){
      h.delivered.push(...h.held.map(t=>t.key),this.game.s.player);h.held=[];
      if(jump){h.x=jump[0];h.y=jump[1];h.z=jump[2];h.yaw=yawOf(jump);}
    }
    h.ending={safe,elapsed:0,duration:(safe?this.events.OnShelterJumpComplete:this.events.OnDuckAndCoverComplete)+.65};
    this.play?.(safe?'shelter_jump':'duck_and_cover');this.sound('Scavenge/Bomb');this.update();
  }
  dispose(){this.ready=false;this.disposed=true;this.world?.free();this.world=null;}
}
