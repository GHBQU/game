"""Read the I2Languages term array, skipping service configuration after the language table."""
from common import WORK,DATA,read,dump
import struct


def localize():
    index=read(WORK/'objects.json')
    base,info=next((k,r) for k,asset in index.items() for r in asset['objects'] if r[2]=='I2Languages')
    data=(WORK/'objects'/base).read_bytes()[info[4]:info[4]+info[5]]
    offset=56
    def uint():
        nonlocal offset
        value=struct.unpack_from('<I',data,offset)[0];offset+=4
        return value
    def string():
        nonlocal offset
        size=uint()
        assert size < 100000, (offset,size,data[offset-16:offset+20])
        result=data[offset:offset+size].decode('utf-8');offset+=(size+3)&~3
        return result
    terms={}
    count=uint()
    for n in range(count):
        key=string();kind=uint();length=uint()
        assert length==12,(n,offset,key,kind,length)
        values=[string() for _ in range(length)]
        flags=uint(); offset+=(flags+3)&~3
        extras=[string() for _ in range(uint())]
        assert key not in terms,key
        terms[key]=values
    print(count,"terms")
    offset += 12
    codes=[]
    for i in range(uint()):
        name=string();code=string();flag=uint();codes.append(code)
    assert len(codes)==12 and 'zh-CN' in codes and 'en' in codes
    print(codes)
    dump(DATA/'localization.json',dict(source=base,pathId=info[0],languages=codes,terms=terms),False)
    for code in ['zh-CN','en']:
        out={key:values[codes.index(code)] for key,values in terms.items()}
        dump(WORK/(code+'.json'),out)

if __name__=='__main__':localize()
