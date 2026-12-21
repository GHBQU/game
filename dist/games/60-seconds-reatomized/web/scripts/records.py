"""Locate serialized Unity objects by original source, path ID and script name."""
from common import WORK,DATA,read
import struct,functools,collections,re,zipfile
from common import PACKAGE,UNITY


@functools.lru_cache(64)
def file_bytes(base):
    path=WORK/('objects' if len(base)==32 else '')/base
    if path.is_file():return path.read_bytes()
    with zipfile.ZipFile(PACKAGE) as z:
        key=UNITY+base
        if key in z.NameToInfo:return z.read(key)
        parts=[]
        while (part:=key+'.split'+str(len(parts))) in z.NameToInfo:parts.append(z.read(part))
        if parts:return b''.join(parts)
    raise FileNotFoundError(base)

class Record:
    __slots__=('base','id','type','name','script','at','length','db')
    def __init__(self,db,base,row):
        self.base=base;self.db=db
        self.id,self.type,self.name,script,self.at,self.length=row
        self.script=db.scripts.get(str(script),['','',''])[2] or self.type
    @property
    def data(self):return file_bytes(self.base)[self.at:self.at+self.length]
    @property
    def body(self):return self.data[32+((len(self.name.encode())+3)&~3):]
    def resolve(self,fi,pid):
        if not pid:return None
        refs=self.db.refs[self.base]
        if 0<=fi<len(refs):return self.db.files.get(refs[fi],{}).get(pid)
    def __repr__(self):return f'{self.base[:8]}:{self.id} {self.script} {self.name}'
    def refs(self,raw=None):
        raw=self.body if raw is None else raw
        for i in range(0,len(raw)-11,4):
            if (obj:=self.resolve(*struct.unpack_from('<iq',raw,i))):yield i,obj
    def inspect(self):
        buf=self.body
        print(self,len(buf))
        for i in range(0,len(buf),24):print('%4d'%i,buf[i:i+24].hex(' ',4),repr(buf[i:i+24]))
        print([(o,str(r)) for o,r in self.refs()][:50])

class Database:
    def __init__(self):
        self.scripts=read(WORK/'scripts.json');self.files={}; self.refs={}; self.names=collections.defaultdict(list);self.bytype=collections.defaultdict(list)
        for base,asset in read(WORK/'objects.json').items():
            self.refs[base]=asset['refs']; objects=self.files[base]={}
            for row in asset['objects']:
                r=objects[row[0]]=Record(self,base,row)
                if r.name:self.names[r.name].append(r)
                self.bytype[r.script].append(r)
    def find(self,name,script=None):
        rows=self.names[name]
        return next(r for r in rows if (script is None or r.script==script) and r.type=='MonoBehaviour')
    def group(self,name):
        base=self.find(name).base
        return list(self.files[base].values())
    def graph(self,name):
        for r in self.group(name):
            if r.script in ['NodeInput','NodeOutput','NodeMultiInput','MainEditorState','NodeEditorState']:continue
            print(r.id,r.script,r.name,' '.join(f'{o}:{q.name}' for o,q in r.refs() if q.base!=r.base))
