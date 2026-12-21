"""Publish the checked-in, directly playable file:// entry and a local data snapshot.
No build or Python is required when opening index.html.
"""
from common import ROOT,DATA,read
import json, re, sys

SRC=ROOT/'src'

def publish(path,value):
    if '--check' in sys.argv:
        assert path.exists() and path.read_text(encoding='utf8')==value, 'Stale local copy: '+str(path)
    else:
        path.write_text(value,encoding='utf8')


def export():
    tr=read(DATA/'localization.json');cn=tr['languages'].index('zh-CN')
    obj=read(DATA/'gameplay.json');obj['zh']={k:v[cn] for k,v in tr['terms'].items() if v[cn]}
    obj['defaults']={k:v['value'] for k,v in read(DATA/'variables.json').items()}
    for key in ('layout','events','event-config','survival'):obj[key]=read(DATA/(key+'.json'))
    js='// Direct-open snapshot of the published JSON tables. Source: scripts/offline.py.\n'
    js+='globalThis.localPackage = '+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+';\n'
    publish(SRC/'tables.js',js)
    seen=set();blocks=[]
    def include(name):
        if name in seen:return
        seen.add(name)
        code=(SRC/name).read_text(encoding='utf8')
        def module_import(match):
            include(match[1]);return ''
        code=re.sub(r"^import \{[^}]+\} from '\./([\w.-]+\.mjs)';\n",module_import,code,flags=re.M)
        assert not re.search(r'^import\s',code,re.M),name
        assert '</script' not in code.lower(),name
        blocks.append('// ─── src/'+name+' ───\n'+code.rstrip()+'\n')
    include('main.mjs')
    html=(SRC/'index.template.html').read_text(encoding='utf8').replace('/* LOCAL_MODULES */','\n'.join(blocks))
    publish(ROOT/'index.html',html)
    print('Local module',len(blocks),'source files,',len(html.encode()),'bytes. Data',len(js.encode()),'bytes.')

if __name__=='__main__':export()
