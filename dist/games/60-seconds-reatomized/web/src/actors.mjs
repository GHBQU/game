/** Runtime for the exported skinned prefabs. All transforms, including animation
 * tracks, are in the same Unity XYZ coordinates as the residence and colliders. */
function actorBuffer(encoded, Type=Float32Array) {
  const raw=atob(encoded), bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return new Type(bytes.buffer);
}

function actorMesh(T, desc, nodes, material) {
  const geometry=new T.BufferGeometry();
  function attribute(name, data, count, Type) {
    geometry.setAttribute(name,new T.BufferAttribute(actorBuffer(data, Type),count));
  }
  attribute('position',desc.position,3);
  attribute('normal',desc.normals,3);
  attribute('uv',desc.uv,2);
  geometry.setIndex(new T.BufferAttribute(actorBuffer(desc.index,Uint16Array),1));
  let mesh;
  if(desc.bones) {
    attribute('skinIndex',desc.indices,4,Uint8Array);
    attribute('skinWeight',desc.weights,4);
    const bind=actorBuffer(desc.bind);
    const skeleton=new T.Skeleton(desc.bones.map(i=>nodes[i]),
      desc.bones.map((_,i)=>new T.Matrix4().fromArray(bind,16*i)));
    // Bind poses already include the imported mesh's pivot and FBX axis conversion.
    // The shader applies the live bone world transforms, never the pivot twice.
    mesh=new T.SkinnedMesh(geometry,material);
    mesh.bind(skeleton,new T.Matrix4());
    mesh.frustumCulled=false;
    nodes[0].add(mesh);
  } else {
    mesh=new T.Mesh(geometry,material);
    nodes[desc.node].add(mesh);
  }
  mesh.name=desc.name;
  mesh.castShadow=desc.cast;
  mesh.receiveShadow=desc.receive;
  return mesh;
}

// A Transform clip stores cubic streamed curves, a dense block and constant
// channels in binding order. The two Humanoid clips have been retargeted at
// their native sample rate in actors_humanoid.py.
function actorClip(T, clip, nodes) {
  const field=(node,attr)=>[null,nodes[node].position,nodes[node].quaternion,nodes[node].scale][attr];
  const targets=clip.fields.map(([node,attr])=>field(node,attr));
  for(const [node,attr,value] of clip.baseline||[])field(node,attr).fromArray(value);
  const stream=actorBuffer(clip.stream||''), fixed=actorBuffer(clip.fixed||'');
  const dense=actorBuffer(clip.samples||clip.dense||'');
  const counts=clip.counts||[], start=new Int32Array(counts.length+1);
  for(let i=0;i<counts.length;i++)start[i+1]=start[i]+counts[i]*5;
  const cursor=start.slice();
  const stride=clip.cols??dense.length/clip.stats.samples;
  const last=stride?dense.length/stride-1:0;
  const values=new Float32Array(counts.length+stride+fixed.length);
  values.set(fixed,counts.length+stride);
  const v=new T.Vector3(), q=new T.Quaternion();
  return function sample(elapsed, weight) {
    const local=elapsed*clip.speed;
    const t=clip.loop?local%clip.duration:Math.min(clip.duration,local);
    for(let i=0;i<counts.length;i++) {
      let j=cursor[i];
      if(t<stream[j])j=start[i];
      while(j+5<start[i+1]&&t>=stream[j+5])j+=5;
      cursor[i]=j;
      const dt=stream[j]<-1e10?0:Math.max(0,t-stream[j]);
      values[i]=((stream[j+1]*dt+stream[j+2])*dt+stream[j+3])*dt+stream[j+4];
    }
    if(stride) {
      const frame=Math.min(last,Math.max(0,(t-(clip.begin||0))*clip.hz));
      const a=Math.floor(frame), b=Math.min(last,a+1), f=frame-a;
      for(let i=0;i<stride;i++) {
        const x=dense[a*stride+i], y=dense[b*stride+i];
        values[i+counts.length]=x+(y-x)*f;
      }
    }
    let j=0;
    for(const target of targets) {
      if(target.isQuaternion) {
        q.fromArray(values,j).normalize();
        if(weight===1)target.copy(q);
        else target.slerp(q,weight);
        j+=4;
      } else {
        if(weight===1)target.fromArray(values,j);
        else target.lerp(v.fromArray(values,j),weight);
        j+=3;
      }
    }
  };
}

function actorController(T, ctl, nodes, notify) {
  const clips=ctl.clips;
  const samples={};
  const state=(key,time=0)=>{
    const clip=clips[key];
    const sample=samples[key]??=actorClip(T,clip,nodes);
    return {key,clip,sample,time,duration:clip.duration/clip.speed,events:Object.entries(clip.events)};
  };
  let current=state(ctl.start), previous=null, fade=0, blend=0;
  function change(key,transition) {
    if(!clips[key])return false;
    transition??=current.clip.transitions.find(t=>t.to===key)||ctl.any.find(t=>t.to===key);
    previous=current;
    current=state(key);
    current.time=(transition?.offset||0)*current.duration;
    fade=(transition?.duration||0)*(transition?.fixed?1:previous.duration);
    blend=0;
    if(!fade)previous=null;
    return true;
  }
  function advance(s,dt) {
    const from=s.time;
    s.time+=dt;
    for(const [event,when] of s.events) {
      if(from<when&&s.time>=when)notify(event);
    }
  }
  function update(dt,running) {
    if(clips.run) {
      if(current.key==='idle'&&running)change('start');
      else if(current.key==='run'&&!running)change('stop');
      else if(current.key==='start'&&!running)change('idle');
      else if(current.key==='stop'&&running)change('start',clips.idle.transitions.find(t=>t.to==='start'));
    }
    advance(current,dt);
    if(previous) {
      advance(previous,dt);
      blend+=dt;
      if(blend>=fade)previous=null;
    }
    const {key,clip,time,duration}=current;
    if(key==='grab'||key==='drop') {
      const finished=key==='grab'?clip.events.OnGrabFinished:clip.events.OnDropFinished;
      if(time>=(finished??duration))change(running?'start':'idle');
    } else {
      const exit=clip.transitions.find(t=>t.exit!==null&&time>=duration*t.exit&&
        t.conditions.every(([name,mode])=>name==='running'&&running===(mode===1)));
      if(exit)change(exit.to,exit);
    }
    if(previous)previous.sample(previous.time,1);
    current.sample(current.time,previous?blend/fade:1);
  }
  return {change,update,get state(){return current.key;}};
}

// The run trail uses the two prefab emitters in world space, so particles stay
// at their original footfalls while the player changes direction.
function actorTrail(T, root, descriptors, nodes, map) {
  const settings=descriptors[0], live=[], velocity=new T.Vector3(), pos=new T.Vector3();
  const emitters=descriptors.map(d=>({d,node:nodes[d.node],phase:0,spawn:0}));
  const capacity=descriptors.reduce((sum,d)=>sum+d.capacity,0);
  const geometry=new T.BufferGeometry();
  function dynamic(name,n) {
    const attr=new T.BufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attr);
    return attr;
  }
  const position=dynamic('position',3), tint=dynamic('particleTint',4), params=dynamic('sheet',2);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{atlas:{value:map},columns:{value:settings.frames},maxSize:{value:settings.maxSize},height:{value:1}},
    vertexShader:`
      uniform float maxSize,height;
      attribute vec4 particleTint;
      attribute vec2 sheet;
      varying vec4 tint;
      varying float frameIndex;
      void main(){
        tint=particleTint;
        frameIndex=sheet.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=height*min(maxSize,sheet.x*projectionMatrix[1][1]*0.5/gl_Position.w);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform float columns;
      varying vec4 tint;
      varying float frameIndex;
      void main(){
        gl_FragColor=texture2D(atlas,vec2((gl_PointCoord.x+frameIndex)/columns,1.-gl_PointCoord.y))*tint;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Points(geometry,material), size=new T.Vector2(), inverse=new T.Matrix4();
  cloud.name='PC_RunTrail';cloud.frustumCulled=false;cloud.visible=false;
  cloud.onBeforeRender=renderer=>{material.uniforms.height.value=renderer.getDrawingBufferSize(size).y;};
  root.add(cloud);
  function cubic(keys,t) {
    if(t<=keys[0][0])return keys[0][1];
    for(let i=1;i<keys.length;i++)if(t<keys[i][0]) {
      const a=keys[i-1],b=keys[i],dt=b[0]-a[0],u=(t-a[0])/dt;
      return a[1]+u*u*(3-2*u)*(b[1]-a[1])+dt*u*(1-u)*((1-u)*a[3]-u*b[2]);
    }
    return keys[keys.length-1][1];
  }
  function sample(curve,t,u=0) {
    if(curve.mode===0)return curve.high;
    if(curve.mode===3)return curve.low+(curve.high-curve.low)*u;
    let value=cubic(curve.keys,t);
    if(curve.mode===2)value=value*u+cubic(curve.minimum,t)*(1-u);
    return curve.high*value;
  }
  function gradient(keys,t,component) {
    let j=1;
    while(j<keys.length-1&&t>keys[j][0])j++;
    const a=keys[j-1],b=keys[j];
    return a[component]+(b[component]-a[component])*(t-a[0])/(b[0]-a[0]);
  }
  function emit(e) {
    const {node,d}=e,u=e.phase/d.duration;
    const rotation=root.quaternion.clone().multiply(node.quaternion);
    const direction=new T.Vector3().randomDirection().applyQuaternion(rotation);
    const origin=node.position.clone().applyMatrix4(root.matrix);
    const point=origin.clone().addScaledVector(direction,d.radius*Math.cbrt(Math.random()));
    live.push({d,point,rotation,velocity:direction.multiplyScalar(sample(d.velocity,u)),
      age:0,life:sample(d.lifetime,u),start:sample(d.size,u),random:Math.random(),
      frame:Math.floor(d.frames*sample(d.sheet,u,Math.random()))});
  }
  function update(dt,active) {
    if(!active&&!live.length)return;
    root.updateMatrix();inverse.copy(root.matrix).invert();
    for(const e of emitters) {
      if(!active){e.phase=e.spawn=0;continue;}
      const d=e.d;
      e.phase=(e.phase+dt*d.scale)%d.duration;
      e.spawn+=dt*d.scale*sample(d.rate,e.phase/d.duration);
      while(e.spawn>=1) {
        e.spawn--;
        if(live.length<capacity)emit(e);
      }
    }
    for(let i=0;i<live.length;) {
      const p=live[i],d=p.d,step=dt*d.scale, t=(p.age+=step)/p.life;
      if(t>=1){live.splice(i,1);continue;}
      const [x,y,z]=d.motion, {rgb,alpha}=d.color;
      velocity.set(sample(x,t,p.random),sample(y,t,p.random),sample(z,t,p.random));
      velocity.applyQuaternion(p.rotation).add(p.velocity);
      p.point.addScaledVector(velocity,step);
      // The scene floors are horizontal. A puff is lost when it hits the floor.
      if(p.point.y<root.position.y){live.splice(i,1);continue;}
      pos.copy(p.point).applyMatrix4(inverse);
      position.setXYZ(i,pos.x,pos.y,pos.z);
      params.setXY(i,p.start*sample(d.overLife,t),p.frame);
      tint.setXYZW(i,gradient(rgb,t,1),gradient(rgb,t,2),gradient(rgb,t,3),gradient(alpha,t,1));
      i++;
    }
    cloud.visible=live.length>0;geometry.setDrawRange(0,live.length);
    position.needsUpdate=tint.needsUpdate=params.needsUpdate=true;
  }
  return {update,dispose(){geometry.dispose();material.dispose();}};
}

/** The returned object's root accepts the same pose as the prefab spawn point.
 * Await ready before starting the clock. Event times are in real seconds. */
export function createActor(key) {
  const T=globalThis.THREE, data=globalThis.ACTOR_DATA;
  const prefab=data.actors[key];
  if(!prefab)throw new Error('Unknown actor '+key);
  const nodes=[], root=new T.Group();
  for(const tr of prefab.nodes) {
    const node=tr.parent<0?root:new T.Bone();
    node.name=tr.name;
    node.scale.fromArray(tr.s);
    if(tr.parent>=0) {
      node.position.fromArray(tr.t);
      node.quaternion.fromArray(tr.q).normalize();
      nodes[tr.parent].add(node);
    }
    nodes.push(node);
  }
  const loader=new T.TextureLoader(), pending=[], textures=new Map(), materials=new Map();
  function texture(id,normal=false) {
    if(!textures.has(id)) {
      let map;
      pending.push(new Promise((resolve,reject)=>{
        map=loader.load(data.textures[id].png,resolve,undefined,reject);
      }));
      map.name=data.textures[id].name;
      if(!normal)map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      textures.set(id,map);
    }
    return textures.get(id);
  }
  function material(id) {
    if(materials.has(id))return materials.get(id);
    const desc=data.materials[id], map=texture(desc.texture);
    // Mobile/Diffuse doesn't expose a tint parameter. Several saved materials
    // retain a _Color from a previous shader that is ignored on the device.
    const m=new T.MeshLambertMaterial({map,name:desc.name});
    if(desc.shader!=='Mobile/Diffuse')m.color.fromArray(desc.tint);
    if(desc.normal)m.normalMap=texture(desc.normal,true);
    if(desc.shader.includes('Self-Illumin')) {
      m.emissiveMap=map;
      m.emissive.copy(m.color);
    }
    if(desc.shader==='Sprites/Default') {
      m.side=T.DoubleSide;m.transparent=true;m.depthWrite=false;
    }
    materials.set(id,m);
    return m;
  }
  const meshes=prefab.meshes.map(desc=>actorMesh(T,desc,nodes,material(desc.material)));
  const controllers=prefab.controllers.map(c=>actorController(T,c,nodes,name=>actor.onEvent?.(name)));
  const dust=prefab.particles.length?actorTrail(T,root,prefab.particles,nodes,
    texture(data.materials[prefab.particles[0].material].texture)):null;
  const actor={
    root,meshes,events:prefab.events,ready:Promise.all(pending),onEvent:null,
    get state(){return controllers[0].state;},
    play(key){return controllers[0].change(key);},
    update(dt,running=false,trail=running) {
      for(const c of controllers)c.update(dt,running);
      dust?.update(dt,trail);
    },
    dispose() {
      root.removeFromParent();
      dust?.dispose();
      for(const mesh of meshes){mesh.skeleton?.dispose();mesh.geometry.dispose();}
      for(const m of materials.values())m.dispose();
      for(const map of textures.values())map.dispose();
    }
  };
  actor.update(0);
  return actor;
}
