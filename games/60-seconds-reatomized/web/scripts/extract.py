"""Export original sprites, textures, PCM samples and source data from the supplied ZIP."""
from common import ASSETS, DATA, PACKAGE, WORK, UNITY, safe_name, digest, dump, read, unity_files
import collections, io, struct, wave, zipfile, gc, argparse
import UnityPy
import fmod_toolkit


def entry(name, path, size, source, key, **extra):
    return dict(name=name, file=path.relative_to(ASSETS).as_posix(), size=size,
                source=source, id=str(key), sha256=digest(path), **extra)


def save_image(img, base, name, used):
    path = ASSETS / base / (safe_name(name) + '.png')
    n = 1
    while str(path).casefold() in used:
        n += 1
        path = path.with_name(f'{safe_name(name)}_{n}.png')
    used.add(str(path).casefold())
    path.parent.mkdir(exist_ok=True, parents=True)
    if img.mode not in ['RGB','RGBA','L','LA']:
        img = img.convert('RGBA')
    img.save(path, compress_level=3)
    return path


def atlases(z):
    used, records = set(), []
    for name in sorted(z.namelist()):
        if not name.startswith('assets/Android/') or name.endswith('.manifest'):
            continue
        if z.getinfo(name).file_size < 10000:
            continue
        env = UnityPy.load(z.read(name))
        group = name.split('/')[-2]
        print(group, len(env.objects), flush=True)
        atlas = next(o.read() for o in env.objects if o.type.name == 'SpriteAtlas')
        mapping = {str(k):v for k,v in atlas.m_RenderDataMap}
        for o in sorted((o for o in env.objects if o.type.name == 'Sprite'),key=lambda o:o.path_id):
            s = o.read()
            img = s.image
            data = mapping[str(s.m_RenderDataKey)]
            path = save_image(img, group, s.m_Name, used)
            records.append(entry(s.m_Name, path, list(img.size), name, o.path_id,
                                 rect=[s.m_Rect.width,s.m_Rect.height],
                                 offset=[data.textureRectOffset.x,data.textureRectOffset.y],
                                 pivot=[s.m_Pivot.x,s.m_Pivot.y], ppu=s.m_PixelsToUnits))
        dump(WORK / 'atlases.json',records, False)
    return records


def audio(z):
    records = []
    for name in sorted(z.namelist()):
        if not name.endswith('.bank'):
            continue
        raw=z.read(name)
        pos=raw.find(b'FSB5')
        if pos < 0:
            continue
        buf=raw[pos:]
        version,count,hs,ns=struct.unpack_from('<4I',buf,4)
        assert version == 1 and ns >= count*4
        table=buf[60+hs:60+hs+ns]
        names=[table[i:table.index(b'\0',i)].decode() for i in struct.unpack_from(f'<{count}I',table)]
        clips=fmod_toolkit.raw_to_wav(buf,'sample',2,44100)
        assert len(clips)==len(names)
        print(name, len(names), flush=True)
        for index,key in enumerate(names):
            wav=clips['sample'+(f'-{index}' if index else '')+'.wav']
            with wave.open(io.BytesIO(wav)) as stream:
                desc=f'{stream.getframerate()} Hz × {stream.getnchannels()} · {stream.getnframes()/stream.getframerate():.3f} s'
                assert len(stream.readframes(stream.getnframes()))==stream.getnframes()*stream.getsampwidth()*stream.getnchannels()
            path=ASSETS/'Audio'/safe_name(name[7:-5])/(safe_name(key)+'.wav')
            path.parent.mkdir(exist_ok=True,parents=True)
            path.write_bytes(wav)
            records.append(entry(key,path,desc,name,index))
    dump(WORK/'audio.json',records,False)


def assets(z):
    used, records, counts, misses, scripts = set(), [], collections.Counter(), [], {}
    unity = {}
    raw_dir=WORK/'objects'
    raw_dir.mkdir(exist_ok=True)
    for index,(base,parts,buf) in enumerate(unity_files(z)):
        if index%500==0:
            print(index,base,flush=True)
            gc.collect()
        env = UnityPy.load(buf)
        if not env.objects:
            continue
        if base in ['level2','level5','level7','level37','globalgamemanagers','globalgamemanagers.assets'] or base.startswith('sharedassets'):
            (WORK/base).write_bytes(buf)
        refs=[base]+[i.path for i in env.objects[0].assets_file.externals]
        index_map=[]
        if len(parts)==1:
            source=parts[0]
        else:
            source=parts[0]+' … .split'+str(len(parts)-1)
        for o in env.objects:
            t=o.type.name; counts[t]+=1
            if t in ('MonoBehaviour','MonoScript','Sprite','Texture2D','Font','Mesh','Material','TextAsset','GameObject'):
                try:
                    n=o.peek_name() or ''
                except (ValueError,TypeError,AttributeError):
                    n=''
                if t=='MonoBehaviour':
                    data=o.get_raw_data()
                    s,sp,l=struct.unpack_from('<iqI',data,16)
                    n=data[32:32+l].decode('utf-8','replace')
                    index_map.append([o.path_id,t,n,sp,o.byte_start,o.byte_size])
                    if len(base)==32 and not (raw_dir/base).exists():
                        (raw_dir/base).write_bytes(buf)
                else:
                    index_map.append([o.path_id,t,n,0,o.byte_start,o.byte_size])
                if t=='MonoScript' and base=='globalgamemanagers.assets':
                    obj=o.read(); scripts[o.path_id]=[obj.m_AssemblyName,obj.m_Namespace,obj.m_ClassName]
                if t=='Font' and base!='unity default resources':
                    obj=o.read(); path=ASSETS/'Fonts'/(safe_name(n)+'.ttf')
                    path.parent.mkdir(exist_ok=True);path.write_bytes(bytes(obj.m_FontData))
                    records.append(entry(n,path,f'{path.stat().st_size} B',source,o.path_id))
                if t=='Texture2D' and base not in ['unity default resources','Resources/unity_builtin_extra']:
                    obj=o.read()
                    if not obj.m_Width or not obj.m_Height:
                        misses.append([n,base,'empty texture']);continue
                    try:
                        img=obj.image
                        path=save_image(img,'Textures',n,used)
                        records.append(entry(n,path,list(img.size),source,o.path_id,textureFormat=obj.m_TextureFormat))
                    except Exception as e:
                        misses.append([n,base,str(e)])
        if index_map:
            unity[base]={'refs':refs,'objects':index_map}
    for name in ['assets/VT323_License.txt','assets/Apache_license.txt','assets/Unifont_license.txt','assets/NodeFramework_license.txt']:
        if name in z.namelist():
            path=ASSETS/'Licenses'/name.split('/')[-1];path.parent.mkdir(exist_ok=True)
            path.write_bytes(z.read(name));records.append(entry(path.name,path,f'{path.stat().st_size} B',name,'–'))
    dump(WORK/'counts.json',counts);dump(WORK/'misses.json',misses);dump(WORK/'scripts.json',scripts,False)
    dump(WORK/'objects.json',unity,False);dump(WORK/'assets.json',records,False)
    print('Textures and fonts',len(records),'exceptions',len(misses),flush=True)


def manifest():
    records=[]
    with zipfile.ZipFile(PACKAGE) as package:
        sources=set(package.namelist())
    def archived_path(part):
        source=part if part.startswith('assets/') else UNITY+part
        if source in sources:
            return source
        assert source+'.split0' in sources,source
        last=0
        while source+'.split'+str(last+1) in sources:
            last+=1
        return source+'.split0 … .split'+str(last)
    for name in ['atlases','audio','assets','derived']:
        path=WORK/(name+'.json')
        if not path.exists():continue
        for record in read(path):
            if name=='derived':
                record['source']=' + '.join(archived_path(p) for p in record['source'].split(' + '))
            records.append(record)
    records.sort(key=lambda r:r['file'].casefold())
    assert len(records)==len(set(r['file'].casefold() for r in records))
    dump(DATA/'assets.json',records,False)
    md=['# 资源清单','',f'输入包 `original/app.bin` 的 SHA-256 为 `{digest(PACKAGE)}`。','',
        f'共 {len(records)} 个文件。PNG 尺寸为裁边后的实际像素。每个图集条目的逻辑尺寸、偏移、轴心和输出文件 SHA-256 见 `../data/assets.json`。ID 为 Unity PathID 或从 0 开始的 FSB5 子样本号。分片从 .split0 连续读取至所列尾片。',
        '', '按高分辨率图集导出，低分辨率副本和 Unity 内置资源不重复列入。WAV 由包中 FMOD 采样解码，保留声道和采样率。','']
    last=None
    for r in records:
        section=r['file'].split('/')[0]
        if section!=last:
            md.extend(['',f'## {section}','','| 文件 | 原名 | 尺寸或规格 | 来源条目 | ID |','|---|---|---|---|---|']);last=section
        size=' × '.join(map(str,r['size'])) if isinstance(r['size'],list) else r['size']
        md.append('| [{}]({}) | {} | {} | `{}` | {} |'.format(r['file'],r['file'],r['name'].replace('|','\\|'),size,r['source'],r['id']))
    (ASSETS/'MANIFEST.md').write_text('\n'.join(md)+'\n',encoding='utf8')
    print('Manifest',len(records))


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('steps',nargs='*',default=['atlases','audio','assets','manifest'])
    with zipfile.ZipFile(PACKAGE) as z:
        for step in ap.parse_args().steps:
            if step=='manifest':manifest()
            else:{'atlases':atlases,'audio':audio,'assets':assets}[step](z)
