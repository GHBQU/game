"""Recover scene mesh batches, original material textures, spawners and colliders."""
from common import ASSETS,DATA,WORK,PACKAGE,UNITY,read,dump
from scene import Scene,Database,vec,file_bytes
from UnityPy.helpers.MeshHelper import MeshHandler
import UnityPy,numpy as np
import zipfile,math,collections,functools,struct

class MeshCollection:
    def __init__(self,db):
        self.db=db;self.zip=zipfile.ZipFile(PACKAGE)
        self.assets={}
        for r in read(WORK/'assets.json'):
            self.assets[r['source'].split('/')[-1].split('.split')[0],int(r['id']) if r['id'].isdigit() else -1]=r['file']
    @functools.cache
    def objects(self,base):
        if (len(base)==32 or base=='unity default resources') and UNITY+base in self.zip.NameToInfo:buf=self.zip.read(UNITY+base)
        else:buf=file_bytes(base)
        return {o.path_id:o for o in UnityPy.load(buf).objects}
    @functools.cache
    def mesh(self,base,pid):
        m=self.objects(base)[pid].read();mesh=MeshHandler(m);mesh.process()
        return m,mesh,np.array(mesh.m_Vertices),np.array(mesh.m_UV0),mesh.get_triangles()
    @functools.cache
    def material(self,base,pid):
        mr=self.objects(base)[pid].read();prop=mr.m_SavedProperties
        color=dict(prop.m_Colors).get('_Color');texture=None;offset=[0,0];scale=[1,1]
        for k,p in prop.m_TexEnvs:
            if k!='_MainTex' or not p.m_Texture:continue
            file=self.db.refs[base][p.m_Texture.file_id];ref=(file,p.m_Texture.path_id)
            texture=self.assets.get(ref);offset=[p.m_Offset.x,p.m_Offset.y];scale=[p.m_Scale.x,p.m_Scale.y]
            if not texture:print('Unknown texture',ref)
        tint=[color.r,color.g,color.b,color.a] if color else [1,1,1,1]
        return {'name':mr.m_Name,'file':texture,'tint':tint,'scale':scale,'offset':offset,'source':base,'id':pid}


def extract():
    db=Database();sc=Scene('level2',db);mc=MeshCollection(db);mc.objects.cache_clear()
    groups=[];spawn=[];materials=[];meta=[];colliders=[];omitted=[]
    def ref(pp):return db.refs[sc.base][pp.file_id].removeprefix('Library/'),pp.path_id
    for go,c in sc.components.items():
        if not sc.active(go):continue
        path=sc.path(go);pos=sc.world(go)
        if 'Spawner' in c:
            obj=c['Spawner'];spawn.append({'id':go,'pos':pos[:3,3].round(3).tolist(),'path':path,'script':obj.path_id})
        if 'BoxCollider' in c:
            b=c['BoxCollider'].read()
            if b.m_Enabled and not b.m_IsTrigger:
                corners=np.array([[x,y,z] for x in [-.5,.5] for y in [-.5,.5] for z in [-.5,.5]])*vec(b.m_Size)+vec(b.m_Center)
                xyz=corners@pos[:3,:3].T+pos[:3,3]
                colliders.append([go,sc.name(go),xyz.min(axis=0).round(3).tolist(),xyz.max(axis=0).round(3).tolist()])
        if 'MeshFilter' not in c or 'MeshRenderer' not in c:continue
        renderer=c['MeshRenderer'].read()
        if not renderer.m_Enabled:continue
        obj=c['MeshFilter'].read();refmesh=ref(obj.m_Mesh)
        if refmesh[0]=='unity default resources' and 'single_wall' not in path:
            omitted.append([path,refmesh]);continue
        m,mesh,vert,uv,tri=mc.mesh(*refmesh)
        batch=renderer.m_StaticBatchInfo
        if batch.subMeshCount:
            world=vert; indices=range(batch.firstSubMesh,batch.firstSubMesh+batch.subMeshCount)
        else:
            world=vert@pos[:3,:3].T+pos[:3,3];indices=range(len(tri))
        if uv.ndim!=2:uv=np.zeros((len(world),2))
        for j,index in enumerate(indices):
            if not tri[index]:continue
            mat=renderer.m_Materials[min(j,len(renderer.m_Materials)-1)];matinfo=mc.material(*ref(mat))
            if matinfo not in materials:materials.append(matinfo)
            matidx=materials.index(matinfo)
            uvs=uv[:,:2]*matinfo['scale']+matinfo['offset']
            vi=np.array(tri[index]).ravel()+m.m_SubMeshes[index].baseVertex
            vs=world[vi];data=np.column_stack([vs,uvs[vi],np.full(len(vi),matidx),np.full(len(vi),len(groups))]);groups.append(data)
            meta.append(dict(go=go,mesh=list(refmesh),sub=index,path=path,material=matidx,triangles=len(vi)//3,
                             bounds=[vs.min(axis=0).round(3).tolist(),vs.max(axis=0).round(3).tolist()]))
    np.save(WORK/'house.npy',np.vstack(groups).astype('float32'))
    dump(DATA/'house.json',dict(scene=sc.base,spawns=spawn,materials=materials,parts=meta,colliders=colliders,omitted=omitted),False)
    print('Parts',len(groups),'triangles',sum(p['triangles'] for p in meta),'spawners',len(spawn),'materials',len(materials),'colliders',len(colliders),'omitted',omitted)

if __name__=='__main__':extract()
