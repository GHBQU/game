"""Export the Unity residences, collision shapes, pickup prefabs and controller data.

Geometry is in the game's coordinates. Static batches already contain world
vertices. Movable groups have a rigid transform and keep the mesh in body space.
Data scripts keep WebGL usable from file: without an HTTP server.
"""
from common import ROOT, ASSETS, WORK, DATA, PACKAGE, UNITY, read, dump
from scene import Scene, Database, matrix, vec
from house import MeshCollection
from pathlib import Path
import base64, collections, functools, gc, io, json, math, os, re, struct, sys, zlib, zipfile
import numpy as np
from PIL import Image

OUT=ASSETS/'world'
OUT.mkdir(parents=True,exist_ok=True)
def digits(v,n=6):return np.round(np.asarray(v,dtype=float),n).tolist()
def js(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
def b64(x):return base64.b64encode(x).decode('ascii')
def f32(data,offset):return struct.unpack_from('<f',data,offset)[0]
def i32(data,offset):return struct.unpack_from('<i',data,offset)[0]
def vector(t):return [float(t.x),float(t.y),float(t.z)]
def rigid_pose(m):
    r=m[:3,:3].copy()
    r/=np.maximum(1e-9,np.linalg.norm(r,axis=0))
    if np.linalg.det(r)<0:r[:,0]*=-1
    q=np.empty(4)
    tr=np.trace(r)
    if tr>0:
        d=2*math.sqrt(tr+1)
        q[:]=[(r[2,1]-r[1,2])/d,(r[0,2]-r[2,0])/d,(r[1,0]-r[0,1])/d,d/4]
    else:
        i=np.argmax(np.diag(r));j=(i+1)%3;k=(j+1)%3
        d=math.sqrt(max(0,1+r[i,i]-r[j,j]-r[k,k]))*2
        q[i]=d/4;q[j]=(r[j,i]+r[i,j])/d;q[k]=(r[k,i]+r[i,k])/d;q[3]=(r[k,j]-r[j,k])/d
    q/=np.linalg.norm(q)
    return digits(np.r_[m[:3,3],q],7)
def rigid_inverse(m):
    # Remove position and rotation only. Scale is already in the vertices.
    t=np.eye(4);r=m[:3,:3].copy();r/=np.maximum(1e-9,np.linalg.norm(r,axis=0))
    if np.linalg.det(r)<0:r[:,0]*=-1
    t[:3,:3]=r.T;t[:3,3]=-r.T@m[:3,3];return t
def ref(db,base,pp):
    return db.refs[base][pp.file_id].removeprefix('Library/'),pp.path_id
def relative(sc,go):
    return np.diag([*vec(sc.transform[go].m_LocalScale),1.])
def rows(r,fmt,offset):return list(struct.unpack_from('<'+fmt,r.body,offset))

class Batch:
    def __init__(self):
        self.buffers=collections.defaultdict(list)
        self.parts=0
    def add(self,key,positions,normals,uv,tri):
        self.parts+=1
        self.buffers[key].append((np.column_stack((positions,normals,uv)),tri))
    def pack(self):
        raw=bytearray();groups=[]
        for (body,mat),blocks in self.buffers.items():
            offset=0;ind=[];verts=[]
            for v,i in blocks:
                verts.append(v);ind.append(i+offset);offset+=len(v)
            v=np.concatenate(verts).astype('<f4')
            i=np.concatenate(ind).astype('<u4')
            assert i.max()<len(v) and np.isfinite(v).all()
            groups.append([body,mat,len(v),len(i)])
            raw.extend(v.tobytes());raw.extend(i.tobytes())
        return dict(groups=groups,parts=self.parts,triangles=sum(g[3]//3 for g in groups),
                    size=len(raw),bytes=b64(zlib.compress(raw,6)))

class ResidenceExporter:
    def __init__(self):
        self.db=Database();self.mc=MeshCollection(self.db)
        self.game=read(DATA/'gameplay.json')
        self.prefabs={r['prefab']['name']:key for key,r in self.game['items'].items()}
        self.materials=[];self.images={}
        self.missing=set()
    def ref(self,base,pp):return ref(self.db,base,pp)
    def asset(self,base,pp):
        if not pp:return None
        name=self.mc.assets.get(self.ref(base,pp))
        if name:self.images[name]=True
        else:self.missing.add(('map',self.ref(base,pp)))
        return name
    @functools.cache
    def shader(self,base,pid):
        if base=='unity default resources':return {2:'Mobile/Diffuse',3:'Mobile/Bumped Diffuse',12:'Mobile/Unlit (Supports Lightmap)'}.get(pid,'Builtin'+str(pid))
        try:return self.mc.objects(base)[pid].read().m_ParsedForm.m_Name
        except (KeyError,AttributeError,FileNotFoundError):return base+':'+str(pid)
    @functools.cache
    def material(self,base,pid):
        raw=self.mc.objects(base)[pid].read()
        saved=raw.m_SavedProperties;floats=dict(saved.m_Floats)
        colors=dict(saved.m_Colors);maps=dict(saved.m_TexEnvs)
        sha=self.shader(*self.ref(base,raw.m_Shader))
        def tex(k):
            p=maps.get(k)
            return self.asset(base,p.m_Texture) if p else None
        c=colors.get('_Color')
        tint=digits([c.r,c.g,c.b,c.a]) if c else [1,1,1,1]
        file=tex('_MainTex');t=maps.get('_MainTex')
        params=digits([t.m_Scale.x,t.m_Scale.y,t.m_Offset.x,t.m_Offset.y]) if t else [1,1,0,0]
        m=dict(name=raw.m_Name,source=base,id=pid,shader=sha,map=file,tint=tint,uv=params)
        if 'Bump' in sha or 'Standard' in sha:
            b=tex('_BumpMap')
            if b:m['normal']=b
        if '_Cutoff' in floats:m['cutoff']=round(floats['_Cutoff'],5)
        if '_Mode' in floats:m['mode']=int(floats['_Mode'])
        self.materials.append(m);return len(self.materials)-1
    def add(self,batch,sc,go,body,local=None):
        c=sc.components[go]
        if 'MeshFilter' not in c or 'MeshRenderer' not in c:return
        rend=c['MeshRenderer'].read()
        mf=c['MeshFilter'].read()
        if not (rend.m_Enabled and mf.m_Mesh and rend.m_Materials):return
        source=self.ref(sc.base,mf.m_Mesh)
        m,mh,verts,uv,tri=self.mc.mesh(*source)
        info=rend.m_StaticBatchInfo
        if info.subMeshCount:
            indices=range(info.firstSubMesh,info.firstSubMesh+info.subMeshCount)
            frame=np.eye(4) if local is None else local@np.linalg.inv(sc.world(go))
        else:
            indices=range(len(tri))
            frame=sc.world(go) if local is None else local
        ns=np.asarray(mh.m_Normals)
        a=frame[:3,:3];b=frame[:3,3]
        normal_matrix=np.linalg.pinv(a)
        for j,sub in enumerate(indices):
            if not tri[sub]:continue
            mat=rend.m_Materials[min(j,len(rend.m_Materials)-1)]
            if not mat:continue
            idx=self.material(*self.ref(sc.base,mat))
            ids=np.asarray(tri[sub],np.int32)+m.m_SubMeshes[sub].baseVertex
            if np.linalg.det(a)<0:ids=ids[:,::-1]
            used,compact=np.unique(ids.ravel(),return_inverse=True)
            p=verts[used]@a.T+b
            if ns.ndim==2:
                n=ns[used,:3]@normal_matrix
            else:
                n=np.zeros_like(p)
                t=compact.reshape(-1,3)
                normal=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
                for ii in range(3):np.add.at(n,t[:,ii],normal)
            n/=np.maximum(1e-10,np.linalg.norm(n,axis=1)[:,None])
            u=uv[used,:2] if uv.ndim==2 else np.zeros((len(p),2))
            batch.add((body,idx),p,n,u,compact)
    def shapes(self,sc,go,frame,include_trigger=False):
        # Some GameObjects have multiple colliders of the same type.
        out=[]
        for cp in sc.go[go].m_Component:
            obj=sc.objects[cp.component.path_id];kind=obj.type.name
            if kind not in ('BoxCollider','MeshCollider','SphereCollider','CapsuleCollider'):continue
            c=obj.read()
            if not c.m_Enabled or (c.m_IsTrigger and not include_trigger):continue
            entry={'layer':int(sc.go[go].m_Layer),'id':obj.path_id}
            a=frame[:3,:3]
            if kind=='MeshCollider':
                if not c.m_Mesh:continue
                m,mh,v,uv,tri=self.mc.mesh(*self.ref(sc.base,c.m_Mesh))
                ids=np.concatenate([np.asarray(vals).reshape(-1,3)+m.m_SubMeshes[j].baseVertex for j,vals in enumerate(tri) if vals])
                vs=v@a.T+frame[:3,3]
                if np.linalg.det(a)<0:ids=ids[:,::-1]
                entry.update(shape='mesh',v=digits(vs.ravel()),i=ids.ravel().tolist())
            else:
                pos=frame.copy();pos[:3,3]+=a@vec(c.m_Center)
                scale=np.linalg.norm(a,axis=0)
                if kind=='BoxCollider':
                    entry.update(shape='box',size=digits(scale*vec(c.m_Size)*.5))
                elif kind=='SphereCollider':entry.update(shape='ball',size=digits([c.m_Radius*max(scale)]))
                else:
                    r=c.m_Radius*max(np.delete(scale,c.m_Direction))
                    if c.m_Direction!=1:
                        tmp=pos[:3,1].copy();pos[:3,1]=pos[:3,c.m_Direction];pos[:3,c.m_Direction]=-tmp
                    entry.update(shape='capsule',size=digits([max(0,c.m_Height*scale[c.m_Direction]*.5-r),r]))
                if min(entry['size'])<=0 and entry['shape']=='box':continue
                entry['pose']=rigid_pose(pos)
            if c.m_IsTrigger:entry['sensor']=True
            if c.m_Material:
                src,pid=self.ref(sc.base,c.m_Material)
                try:
                    pm=self.mc.objects(src)[pid].read()
                    entry['friction']=round(pm.dynamicFriction,4);entry['bounce']=round(pm.bounciness,4)
                except (KeyError,AttributeError):pass
            out.append(entry)
        return out
    def pickups(self):
        bg=Batch();items={}
        for k,row in self.game['items'].items():
            info=row['prefab'];sc=Scene(info['source'],self.db);g=info['id']
            frame=relative(sc,g)
            item=dict(shapes=self.shapes(sc,g,frame))
            if not row['character']:self.add(bg,sc,g,k,frame)
            ch=next((i for i in sc.go if sc.parent[i]==g and 'SphereCollider' in sc.components[i]),None)
            if ch:
                sp=sc.components[ch]['SphereCollider'].read()
                item.update(reach=sp.m_Radius,target=digits((frame@matrix(sc.transform[ch]))[:3,3]))
            items[k]=item
        return items,bg.pack()
    def controller(self):
        data={};sc=Scene('sharedassets37.assets',self.db)
        setup=self.db.find('Scavenge','GameSetup')
        data.update(alarm=i32(setup.body,76),pulse=i32(setup.body,80))
        for key in ('Dad','Mom'):
            cfg=self.game['speeds'][key]
            c=self.db.files[cfg['source']][cfg['id']]
            go=i32(c.data,4)
            t=sc.objects[i32(c.body,28)].read()
            rb=sc.components[go]['Rigidbody'].read()
            interact=self.db.files[sc.base][sc.components[go]['PlayerInteraction'].path_id]
            names=['turn','forward','back','strafe','walk','walkBack','walkSide','vForce','hForce','hAcc','vAcc','change','lock','push']
            profile=dict(zip(names,digits(rows(c,'14f',36))))
            profile.update(look=digits(vec(t.m_LocalPosition)),collider=self.shapes(sc,go,np.eye(4))[0],
               angle=f32(interact.body,0),rayMask=i32(interact.body,36),delay=f32(interact.body,28),hintDelay=f32(interact.body,32),
               refresh=f32(interact.body,40),mass=rb.m_Mass,drag=rb.m_Drag,
               collisionChance=i32(c.body,148),collisionInterval=f32(c.body,152),trail=f32(c.body,132))
            data[key]=profile
        cam=next(r for r in self.db.bytype['CinemachineVirtualCamera'] if len(r.base)==32)
        follow=next(r for r in self.db.bytype['CinemachineFramingTransposer'] if r.base==cam.base)
        scene=Scene(cam.base,self.db)
        data['camera']=dict(fov=f32(cam.body,52),near=f32(cam.body,60),far=f32(cam.body,64),
             pitch=math.atan2(-scene.world(1)[1,2],scene.world(1)[2,2]),screenY=f32(follow.body,24),distance=f32(follow.body,28))
        for o in self.mc.objects('globalgamemanagers').values():
            if o.type.name=='PhysicsManager':
                phys=o.read();data['gravity']=digits(vec(phys.m_Gravity));data['layers']=phys.m_LayerCollisionMatrix
            if o.type.name=='TimeManager':
                data['step']=round(o.read().Fixed_Timestep,6)
        return data
    def house(self,n):
        sc=Scene('level'+str(n+9),self.db)
        bg=Batch()
        groups={};inverse={};gate={};points=collections.defaultdict(list);static=[]
        for g,c in sc.components.items():
            if not sc.active(g):continue
            m=sc.world(g);name=sc.name(g)
            if 'Spawner' in c:
                r=self.db.files[sc.base][c['Spawner'].path_id]
                template=r.resolve(*struct.unpack_from('<iq',r.body))
                key=self.prefabs.get(template.name) if template else 'Player'
                if key is None: print('unmapped',n,g,template);continue
                pose=rigid_pose(m)
                scatter=rows(r,'3f',28)
                if any(scatter):pose.extend(digits(scatter))
                points[key].append([g]+pose)
            if 'Shelter' in c:gate['exit']=rigid_pose(m)
            if name=='near_shelter_area':gate['zone']=self.shapes(sc,g,m,True)[0]
            if name=='jump_point' and 'shelter' in sc.path(g):gate['jump']=rigid_pose(m)
            if 'Rigidbody' in c:
                rb=c['Rigidbody'].read()
                if not rb.m_IsKinematic:
                    groups[g]=dict(pose=rigid_pose(m),name=name,shapes=[],mass=rb.m_Mass,
                        drag=rb.m_Drag,angularDrag=rb.m_AngularDrag,constraints=rb.m_Constraints,
                        gravity=bool(rb.m_UseGravity),effect='DestructionEffector' in c)
                    inverse[g]=rigid_inverse(m)
            if name in ('hatch','pointer') and '/shelter/' in sc.path(g):
                groups[g]=dict(pose=rigid_pose(m),name=name,shapes=[],anchor=True)
                inverse[g]=rigid_inverse(m)
        for g,c in sc.components.items():
            if not sc.active(g):continue
            m=sc.world(g);body=g
            while body and body not in groups:body=sc.parent[body]
            local=inverse[body]@m if body else None
            if 'MeshRenderer' in c:
                self.add(bg,sc,g,body,local)
            if not any(k.endswith('Collider') for k in c):continue
            shapes=self.shapes(sc,g,local if body else m)
            if not body:static.extend(shapes)
            else:groups[body]['shapes'].extend(shapes)
        packed=bg.pack()
        print(n,len(points['Player']),len(gate),len(groups),len(static),len(packed['groups']),packed['triangles'],packed['size'],[(k,len(points[k])) for k in set(self.game['spawns']) if len(points[k])<self.game['spawns'].count(k)],flush=True)
        assert points['Player'] and 'zone' in gate and 'exit' in gate
        return dict(index=n,spawns=points,gate=gate,bodies=groups,colliders=static,mesh=packed)
    def export(self,count=20):
        ctrl=self.controller()
        items,mesh=self.pickups()
        for n in range(1,count+1):
            level=self.house(n)
            (OUT/f'house{n}.js').write_text('globalThis.residences['+str(n)+']='+js(level)+';\n')
            del level
            gc.collect()
        print('Missing',self.missing)
        print('Images',len(self.images),'materials',len(self.materials))
        print(collections.Counter(m['shader'] for m in self.materials))
        images={}
        self.images["Textures/safe_zone_frame_stripes.png"]=True
        for file in self.images:
            img=(ASSETS/file).read_bytes()
            images[file]='data:image/png;base64,'+b64(img)
        (OUT/'textures.js').write_text('globalThis.residenceTextures='+js(images)+';\n')
        meta=dict(count=count,controller=ctrl,items=items,mesh=mesh,materials=self.materials)
        (OUT/'world.js').write_text('globalThis.residences={};globalThis.residenceData='+js(meta)+';\n')
if __name__=='__main__':ResidenceExporter().export(int(sys.argv[1]) if len(sys.argv)>1 else 20)
