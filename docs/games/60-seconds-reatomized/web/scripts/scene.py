"""Read Unity transforms and pivot-aware SpriteRenderer bounds in scene space."""
from common import WORK,DATA,read,dump
from records import Database,file_bytes
import UnityPy,struct
import numpy as np
import re,math,collections

def vec(v):return np.array([v.x,v.y,v.z])
def matrix(t):
    q=t.m_LocalRotation
    x,y,z,w=q.x,q.y,q.z,q.w
    m=np.eye(4);m[:3,3]=vec(t.m_LocalPosition)
    rot=np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],
                  [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],
                  [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
    m[:3,:3]=rot@np.diag(vec(t.m_LocalScale))
    return m

class Scene:
    def __init__(self,base,db):
        self.db=db;self.base=base
        self.env=UnityPy.load(file_bytes(base));self.objects={o.path_id:o for o in self.env.objects}
        self.go={};self.transform={};self.components=collections.defaultdict(dict);self.matrices={};self.parent={}
        trans={}
        for pid,o in self.objects.items():
            if o.type.name in ('GameObject','Transform','RectTransform'):
                data=o.read()
                if o.type.name=='GameObject':self.go[pid]=data
                else:
                    go=data.m_GameObject.path_id; self.transform[go]=data;trans[pid]=go
        for go,t in self.transform.items():
            self.parent[go]=trans.get(t.m_Father.path_id,0)
            for cp in self.go[go].m_Component:
                o=self.objects[cp.component.path_id]
                if o.type.name=='MonoBehaviour':k=db.files[base][o.path_id].script
                else:k=o.type.name
                self.components[go][k]=o
    def name(self,go):return self.go[go].m_Name
    def path(self,go):return ((self.path(self.parent[go])+'/') if self.parent[go] else '')+self.name(go)
    def active(self,go):return bool(self.go[go].m_IsActive and (not self.parent[go] or self.active(self.parent[go])))
    def world(self,go):
        if go not in self.matrices:
            if go==0:return np.eye(4)
            self.matrices[go]=self.world(self.parent[go])@matrix(self.transform[go])
        return self.matrices[go]
    def ref(self,pp):
        return self.db.files.get(self.db.refs[self.base][pp.file_id],{}).get(pp.path_id)
    def sprites(self,sprites):
        for go,comps in self.components.items():
            if 'SpriteRenderer' not in comps:continue
            r=comps['SpriteRenderer'].read();s=self.ref(r.m_Sprite)
            if not s or s.name not in sprites:continue
            a=sprites[s.name];m=self.world(go);ppu=a['ppu']
            sc=[float(np.linalg.norm(m[:2,i])) for i in range(2)]
            w,h=[a['size'][i]/ppu*sc[i] for i in range(2)]
            x,y=[(a['offset'][i]-a['pivot'][i]*a['rect'][i]+a['size'][i]/2)/ppu for i in range(2)]
            X,Y,Z,_=m@np.array([x,y,0,1]);angle=math.degrees(math.atan2(m[1,0],m[0,0]))
            yield dict(name=s.name,go=go,source=s.base,sourceId=s.id,scene=self.base,
                       path=self.path(go),active=self.active(go),enabled=bool(r.m_Enabled),
                       pos=[round(float(p),4) for p in (X,Y,Z,w,h,angle)],
                       layer=r.m_SortingLayerID,order=r.m_SortingOrder,
                       flip=[bool(r.m_FlipX),bool(r.m_FlipY)])

def export():
    db=Database();sprites={r['name']:r for r in read(WORK/'atlases.json')};scenes={}
    for base in ['level37','level5']+[r.base for r in db.bytype['CharacterBody']]:
        scene=Scene(base,db);items=list(scene.sprites(sprites));scenes[base]=items
        print(base,len(items))
        if base=='level5':
            scenes['slots']={}
            for go,c in scene.components.items():
                if 'CharacterSlot' in c:
                    rec=db.files[base][c['CharacterSlot'].path_id];nm=next(o.name for _,o in rec.refs() if o.script=='SecondsCharacter')
                    scenes['slots'][nm]=dict(go=go,pos=scene.world(go)[:3,3].round(4).tolist(),scale=scene.world(go).diagonal()[:3].round(4).tolist())
    dump(DATA/'scenes.json',scenes,False)

if __name__=='__main__':export()
