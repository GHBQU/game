"""Read NodeEditorFramework ports and persistent data, retaining original path IDs."""
from records import Database,Record
from common import WORK,DATA,dump,read
import struct,re,collections,sys


def i32(b,p):return struct.unpack_from('<i',b,p)[0]
def f32(b,p):return struct.unpack_from('<f',b,p)[0]
def resolve(r,at):return r.resolve(*struct.unpack_from('<iq',r.body,at))

def text_chunks(payload):
    for offset in range(0,len(payload)-4,4):
        n=i32(payload,offset)
        if not 2<=n<=len(payload)-offset-4:continue
        try: v=payload[offset+4:offset+4+n].decode()
        except UnicodeDecodeError: continue
        if v.isprintable():yield v


def nodes(db,name,record=None):
    # The canvas lists its own nodes after the serialized identifier. A shared
    # asset may contain several canvases with independent Start nodes.
    root=record or next((q for q in db.names[name] if q.script=='ExpeditionEvent'),None) or db.find(name)
    body=root.body
    p=4+((i32(body,0)+3)&~3);count=i32(body,p)
    assert 0<count<10000 and p+4+12*count<=len(body),(name,count)
    group=[resolve(root,p+4+12*i) for i in range(count)]
    assert all(obj and obj.base==root.base for obj in group),name
    result={}
    for n in group:
        if n.type!='MonoBehaviour':continue
        b=n.body; out=[];refs=[];start=16
        if len(b)<32:continue
        for j in range(3):
            length=i32(b,start);start+=4
            if not 0<=length<=200 or start+12*length>len(b):break
            if j==2:
                for k in range(length):
                    knob=resolve(n,start+12*k)
                    if not knob or knob.script!='NodeOutput':continue
                    links=i32(knob.body,28)
                    for link in range(links):
                        target=resolve(knob,32+12*link)
                        if target:
                            dest=resolve(target,0)
                            if dest:out.append([knob.name,dest.id,target.name])
            start+=length*12
        else:
            start+=8
            payload=b[start:]
            for p,t in n.refs(payload):
                if t.base!=n.base and t.type=='MonoBehaviour' and t.name not in refs:refs.append(t.name)
            item={'type':n.script,'links':out}
            if refs:item['refs']=refs
            if n.script in ('IntNode','FloatNode','BoolNode'):
                item['value']=struct.unpack_from({'IntNode':'<i','FloatNode':'<f','BoolNode':'<?'}[n.script],payload)[0]
            chunks=list(text_chunks(payload))
            if chunks:item['strings']=chunks
            if payload:item['data']=payload.hex()
            result[n.id]=item
    return dict(sorted(result.items()))


def trace(db,name):
    for pid,d in nodes(db,name).items():
        data=d.get('data','');
        if 'value' in d:info=str(d['value'])
        elif 'strings' in d:info=' '.join(d['strings'])[:145]
        elif 'refs' in d:info=','.join(d['refs'])
        elif data and int(data,16):info=bytes.fromhex(data).hex(' ',4)[:100]
        else:info=''
        print(pid,d['type'].removesuffix('Node'),info,' '.join(f'{src}>{n}.{dest}' for src,n,dest in d['links']))

if __name__=='__main__':
    db=Database()
    for name in sys.argv[1:]:trace(db,name)
