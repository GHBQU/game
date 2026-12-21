"""Read the supplied Unity v31 metadata and the matching ELF64 registration tables.
No executable code is loaded. The type and field indices below are package indices.
"""
from common import PACKAGE,META,ARM,DATA,WORK,dump
import hashlib, io, math, struct, zipfile, re, functools
from elftools.elf.elffile import ELFFile


def export():
    with zipfile.ZipFile(PACKAGE) as z:
        m=z.read(META); lib=z.read(ARM)
    assert struct.unpack_from('<II',m)==(0xfab11baf,31)
    elf=ELFFile(io.BytesIO(lib))
    assert elf['e_machine']=='EM_AARCH64' and elf.little_endian
    segments=[(s['p_vaddr'],s['p_filesz'],s['p_offset']) for s in elf.iter_segments() if s['p_type']=='PT_LOAD']
    def offset(addr):
        for start,size,file_at in segments:
            if start<=addr<start+size:return file_at+(addr-start)
        raise ValueError(hex(addr))
    def unpack(addr,fmt='Q'):return struct.unpack_from('<'+fmt,lib,offset(addr))
    # R_AARCH64_RELATIVE values are link-time virtual addresses in this file.
    rel={at:val for at,kind,val in struct.iter_unpack('<QQq',elf.get_section_by_name('.rela.dyn').data()) if kind==1027}
    def ptr(addr):return rel[addr] if addr in rel else unpack(addr)[0]
    header=list(struct.iter_unpack('<II',m[8:256]))
    def table(section,fmt):
        start,length=header[section]
        return list(struct.iter_unpack('<'+fmt,m[start:start+length]))
    @functools.cache
    def string(idx):
        start=header[2][0]+idx
        assert 0<=idx<header[2][1]
        return m[start:m.index(b'\0',start)].decode('utf-8','replace')
    defs=table(19,'16i8HII'); fields=table(11,'iii'); methods=table(5,'7i4H')
    images=table(20,'10i'); defaults={a:(b,c) for a,b,c in table(7,'iii')}
    # Il2CppMetadataRegistration has adjacent fieldOffsets and typeDefinitionsSizes tables.
    hits=[]
    for seg,size,pos in segments:
        for match in re.finditer(re.escape(struct.pack('<Q',len(defs))),lib[pos:pos+size]):
            a=seg+match.start()
            if unpack(a+16)[0]==len(defs) and a+8 in rel and a+24 in rel:hits.append(a-80)
    assert len(hits)==1,hits
    reg=hits[0]; type_count=unpack(reg+48)[0]; types=ptr(reg+56); offsets=ptr(reg+88)
    def abi(i):return unpack(ptr(types+i*8),'QI')
    names=[(string(t[1])+'.' if string(t[1]) else '')+string(t[0]) for t in defs]
    def name_for(i):
        if i<0:return None
        d,flags=abi(i)
        return names[d] if (flags>>16)&255 in (17,18) else tn(ptr(types+i*8))
    @functools.cache
    def tn(point):
        d,f=unpack(point,'QI');k=(f>>16)&255
        if k==21:
            base=tn(ptr(d));args=ptr(d+8)
            if not args:return base
            count=unpack(args,'I')[0];assert count<100
            return base.split('`')[0]+'<'+', '.join(tn(ptr(ptr(args+8)+8*i)) for i in range(count))+'>'
        if k==29:return tn(d)+'[]'
        if k==20:return tn(ptr(d))+'['+','*(unpack(d+8,'B')[0]-1)+']'
        if k==15:return tn(d)+'*'
        if k in (19,30):return ('!' if k==19 else '!!')+str(d)
        return names[d]
    def integer(pos,signed):
        a=m[pos]
        if a<128:v,n=a,1
        elif a<192:v,n=((a&63)<<8)|m[pos+1],2
        elif a<224:v,n=int.from_bytes(m[pos:pos+4],'big')&0x1fffffff,4
        elif a==240:v,n=struct.unpack_from('<I',m,pos+1)[0],5
        elif a in (254,255):v,n=0xffffff00+a,1
        else:raise ValueError((pos,a))
        if signed:v=(v>>1)^-(v&1)
        return v,n
    def value(index,addr):
        if addr<0:return None
        a=header[8][0]+addr;k=(abi(index)[1]>>16)&255
        if k in (8,9):return integer(a,k==8)[0]
        if k==14:
            sz,n=integer(a,True)
            return m[a+n:a+n+sz].decode('utf8','replace') if sz>=0 else None
        if k==17:
            t=defs[abi(index)[0]]
            if t[24]&2:return value(t[5],addr)
            return {'rawOffset':addr,'type':name_for(index)}
        fmt={2:'?',3:'H',4:'b',5:'B',6:'h',7:'H',10:'q',11:'Q',12:'f',13:'d'}[k]
        v=struct.unpack_from('<'+fmt,m,a)[0]
        return v if math.isfinite(v) else str(v)
    result=[];enums=[];constants=[]; info=[]
    for img in images:
        assembly=string(img[0]); info.append({'assembly':assembly,'start':img[2],'count':img[3]})
        if not assembly.startswith('Assembly-CSharp'):continue
        for ix in range(img[2],img[2]+img[3]):
            t=defs[ix];members=[];defs_const={};enum=bool(t[24]&2)
            assert abi(t[2])[0]==ix,(ix,abi(t[2]))
            fo=ptr(offsets+ix*8)
            for fi in range(t[8],t[8]+t[18]):
                nm,ti,tok=fields[fi]; attr=abi(ti)[1]&65535
                f={'index':fi,'name':string(nm),'type':name_for(ti),'flags':attr,
                   'offset':unpack(fo+4*(fi-t[8]),'i')[0] if fo else None}
                if fi in defaults:
                    f['default']=value(*defaults[fi]);f['dataIndex']=defaults[fi][1]
                    if attr&64:defs_const[f['name']]=f['default']
                members.append(f)
            record={'index':ix,'name':names[ix],'parent':name_for(t[4]),'fields':members,
                    'methods':[string(methods[mi][0]) for mi in range(t[9],t[9]+t[16])],'enum':enum}
            result.append(record)
            if defs_const:
                (enums if enum else constants).append(dict(index=ix,name=names[ix],values=defs_const))
    summary={'metadata':META,'metadataSha256':hashlib.sha256(m).hexdigest(),'metadataVersion':31,
             'library':ARM,'librarySha256':hashlib.sha256(lib).hexdigest(),'elf':elf['e_machine'],
             'registrationVA':hex(reg),'typePointerTableVA':hex(types),'fieldOffsetTableVA':hex(offsets),
             'typeReferenceCount':type_count,'typeDefinitionCount':len(defs),'fieldCount':len(fields),
             'methodCount':len(methods),'gameTypeCount':len(result),'gameFieldCount':sum(len(t['fields']) for t in result),
             'gameEnumCount':len(enums),'constantCount':sum(len(r['values']) for r in constants),'images':info}
    dump(DATA/'metadata.json',summary);dump(DATA/'types.json',result,False)
    dump(DATA/'enums.json',enums);dump(DATA/'constants.json',constants)
    print({k:v for k,v in summary.items() if k.endswith('Count')})

if __name__=='__main__':export()
