"""Sample the original Transform curves, apply Unity skin matrices and render motion sheets."""
from common import ASSETS,WORK,DATA,read,dump,digest
from house import Scene,MeshCollection,Database
from render import Surface
from PIL import Image
import math,numpy as np,zlib,struct,functools,sys

SCENE='sharedassets37.assets'
ROLES={'Dad':(568,'bfe5a22cf83f36c498ffe46f9b832a37',[6,3,5,2]),'Mom':(544,SCENE,[117,118,116,122])}

class Motion:
    def __init__(self,clip,paths):
        data=clip.m_MuscleClip.m_Clip.data
        self.duration=clip.m_MuscleClip.m_StopTime-clip.m_MuscleClip.m_StartTime
        self.bindings=[(paths[b.path],b.attribute,4 if b.attribute==2 else 3) for b in clip.m_ClipBindingConstant.genericBindings]
        self.stream=[[] for _ in range(data.m_StreamedClip.curveCount)]
        raw=np.asarray(data.m_StreamedClip.data,dtype='<u4').tobytes();p=0
        while p<len(raw):
            time,n=struct.unpack_from('<fi',raw,p);p+=8
            assert 0<=n<=len(self.stream)
            for _ in range(n):
                idx,*params=struct.unpack_from('<i4f',raw,p);p+=20
                self.stream[idx].append((time,params))
        dense=data.m_DenseClip;self.freq=dense.m_SampleRate;self.begin=dense.m_BeginTime
        self.dense=np.asarray(dense.m_SampleArray).reshape((dense.m_FrameCount,dense.m_CurveCount))
        self.fixed=data.m_ConstantClip.data
        assert sum(n for _,_,n in self.bindings)==len(self.stream)+dense.m_CurveCount+len(self.fixed)
    def pose(self,t):
        vals=[]
        for curve in self.stream:
            tm,coef=curve[0]
            for time,params in curve[1:]:
                if t<time:break
                tm,coef=time,params
            a,b,c,d=coef;dt=(t-tm) if math.isfinite(tm) and tm>-1e10 else 0
            vals.append(((a*dt+b)*dt+c)*dt+d)
        if len(self.dense):
            frame=min(len(self.dense)-1,max(0,(t-self.begin)*self.freq));i=int(frame);u=frame-i
            vals.extend(self.dense[i]*(1-u)+self.dense[min(i+1,len(self.dense)-1)]*u)
        vals.extend(self.fixed);cur=0;fields={}
        for go,attr,n in self.bindings:
            fields.setdefault(go,{})[attr]=vals[cur:cur+n];cur+=n
        out={}
        for go,ch in fields.items():
            quat=np.array(ch[2]);x,y,z,w=quat/np.linalg.norm(quat)
            m=np.eye(4);m[:3,3]=ch[1]
            m[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],
                [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],
                [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])@np.diag(ch[3]);out[go]=m
        return out


def bake(sc,mc,role,preview=False):
    go,source,clip_ids=ROLES[role];root=sc.parent[go];renderer=sc.components[go]['SkinnedMeshRenderer'].read()
    mref=sc.ref(renderer.m_Mesh);m,mesh,v,uv,tri=mc.mesh(mref.base,mref.id)
    mat=sc.ref(renderer.m_Materials[0]);tex=mc.material(mat.base,mat.id)['file']
    bones=[sc.objects[bone.path_id].read().m_GameObject.path_id for bone in renderer.m_Bones]
    bind=np.array([[[getattr(t,'e%d%d'%(i,j)) for j in range(4)]for i in range(4)] for t in m.m_BindPose]);
    verts=np.column_stack((v,np.ones(len(v))));idx=np.array(mesh.m_BoneIndices);wt=np.array(mesh.m_BoneWeights)
    assert np.allclose(wt.sum(axis=1),1,atol=1e-3)
    paths={zlib.crc32(sc.path(i).partition('/')[2].encode()):i for i in sc.go if sc.path(i).startswith(sc.name(root)+'/')}
    size=144; ss=2;directions=8;cols=12;frames=[6,12,5,5];rows=len(frames)*directions
    sheet=Image.new('RGBA',(size*cols,size*rows));info={}
    for k,(clip_id,action,n) in enumerate(zip(clip_ids,['idle','run','grab','drop'],frames)):
        clip=mc.objects(source)[clip_id].read();motion=Motion(clip,paths)
        info[action]=dict(id=clip_id,name=clip.m_Name,frames=n,duration=round(motion.duration,4),row=k*directions)
        for f in range(n if not preview else 1):
            local=motion.pose(motion.duration*f/n)
            @functools.cache
            def world(b):
                if b==root:return np.eye(4)
                return world(sc.parent[b])@local[b]
            transforms=np.array([world(b) for b in bones])@bind
            pos=np.zeros((len(v),3))
            for j in range(4):
                active=wt[:,j]>0
                pos[active]+=np.einsum('ijk,ik->ij',transforms[idx[active,j],:3],verts[active])*wt[active,j,None]
            if f==0:print(role,action,clip.m_Name,round(motion.duration,3),pos.min(0).round(2),pos.max(0).round(2),flush=True)
            for direction in range(directions):
                angle=math.pi*(1-direction/4);s,c=math.sin(angle),math.cos(angle)
                x,y,z=pos.T; x,z=c*x+s*z,-s*x+c*z
                sur=Surface(size*ss,size*ss);scale=size*ss/3.12
                proj=np.column_stack([size*ss*.5+x*scale,size*ss*.74-(.64*y+.768*z)*scale,(.768*y-.64*z)*scale,uv[:,:2]])
                sur.draw(proj[np.asarray(tri[0]).ravel()],tex,ambient=.79,light=.36)
                image=sur.finish().resize((size,size),Image.Resampling.LANCZOS)
                sheet.paste(image,(size*f,size*(k*directions+direction)))
    if preview:
        demo=Image.new('RGBA',(size*8,size*len(frames)),'#ac9872')
        for i in range(rows):
            im=sheet.crop((0,i*size,size,(i+1)*size));demo.paste(im,(size*(i%8),size*(i//8)),im)
        demo.save(WORK/(role+'-preview.png'));return None,None
    path=ASSETS/'Scenes'/(role+'.png');sheet.save(path,compress_level=5)
    return (dict(name=m.m_Name+' · '+', '.join(x['name'] for x in info.values()),file='Scenes/'+path.name,size=list(sheet.size),
       source='assets/bin/Data/'+source+(' + assets/bin/Data/'+SCENE if source!=SCENE else ''),
       id=f'Mesh {mref.id} · Clips '+','.join(map(str,clip_ids))+f' · GO {go}',sha256=digest(path),derived='SkinnedMeshRenderer + AnimationClip',texture=tex),
       dict(cell=size,columns=cols,rows=rows,directions=directions,actions=info))

if __name__=='__main__':
    db=Database();mc=MeshCollection(db);sc=Scene(SCENE,db);mc.objects(SCENE)
    preview='preview' in sys.argv;out=[];index={}
    for key in ROLES:
        rec,index[key]=bake(sc,mc,key,preview);out.append(rec)
    if not preview:
        dump(WORK/'players.json',out);dump(DATA/'motion.json',index)

