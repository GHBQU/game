"""Recover browser fonts by following the 50% isocontour of the original TMP atlas.
The glyph mapping, advance and bearings all come from the matching TMP_FontAsset.
"""
from common import DATA,ASSETS,WORK,read,dump,digest
from graph import Database,i32
from PIL import Image
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
import numpy as np
import struct, math

TABLE=[('DroidSansFallback SDF ZH',220,'JournalZH'),('MouseMemoirs SDF EN',204,'Memoirs'),
       ('Bangers SDF EN',192,'Bangers'),('VT323-Regular SDF',196,'Terminal')]

def contours(a):
    # Marching squares. Direct edges with filled pixels on the right in image coordinates.
    inside=a>127
    mask=inside[:-1,:-1]*1+inside[:-1,1:]*2+inside[1:,1:]*4+inside[1:,:-1]*8
    links={}
    for y,x in zip(*np.where((mask!=0)&(mask!=15))):
        y,x=int(y),int(x)
        corn=((x,y),(x+1,y),(x+1,y+1),(x,y+1))
        vals=[int(a[j,i]) for i,j in corn]
        incoming=[];outgoing=[]
        for i in range(4):
            j=(i+1)%4
            if (vals[i]>127)==(vals[j]>127):continue
            x0,y0=corn[i];x1,y1=corn[j]
            u=(127.5-vals[i])/(vals[j]-vals[i])
            p=(round(x0+u*(x1-x0),5),round(y0+u*(y1-y0),5))
            (incoming if vals[i]>127 else outgoing).append((i,p))
        for i,p in incoming:
            # Resolve the ambiguous diagonal pair with the center sample.
            k=(i+(1 if sum(vals)>=510 else -1))%4
            links[p]=dict(outgoing).get(k,outgoing[0][1])
    while links:
        first=next(iter(links));points=[first];p=links.pop(first)
        while p!=first:
            points.append(p);p=links.pop(p)
        if len(points)>2:yield points


def simplify(points,tol=0.085):
    # Retain subpixel positions while removing straight runs of samples.
    def rdp(seg):
        if len(seg)<3:return seg
        x,y=seg[0];dx=seg[-1][0]-x;dy=seg[-1][1]-y
        n=math.hypot(dx,dy)
        if n==0:return [seg[0],seg[-1]]
        distance,i=max((abs(dx*(b-y)-dy*(a-x)),i) for i,(a,b) in enumerate(seg[1:-1],1))
        if distance<=tol*n:return [seg[0],seg[-1]]
        return rdp(seg[:i+1])[:-1]+rdp(seg[i:])
    split=len(points)//2
    return rdp(points[:split+1])[:-1]+rdp(points[split:]+points[:1])[:-1]


def extract(db,name,offset,family):
    r=db.find(name,'TMP_FontAsset');b=r.data
    point_size=i32(b,offset-72);scale=1000/point_size
    count=i32(b,offset);start=offset+4;end=start+count*52
    metrics={row[0]:row[1:] for row in struct.iter_unpack('<I5f4ifii',b[start:end])}
    n=i32(b,end);chars=struct.iter_unpack('<IIIf',b[end+4:end+4+n*16])
    source=next(v for v in read(WORK/'assets.json') if v['name']==name+' Atlas')
    assert source['source'].endswith(r.base)
    img=np.array(Image.open(ASSETS/source['file']).getchannel('A'))
    fb=FontBuilder(1000,isTTF=True)
    cmap={};glyphs={'.notdef':TTGlyphPen(None).glyph()};hmtx={'.notdef':(500,0)}
    for _,cp,idx,_ in chars:
        if cp<32 or cp>0x10ffff:continue
        gn=f'u{cp:04X}';cmap[cp]=gn
        w,h,bx,by,advance,x,y,gw,gh,_,_,_=metrics[idx]
        pen=TTGlyphPen(None);left=None
        if x>=0 and y>=0 and gw>0 and gh>0 and not chr(cp).isspace():
            lo=img.shape[0]-y-gh;pad=2
            a=np.pad(img[lo:lo+gh,x:x+gw],pad)
            for loop in contours(a):
                pts=[]
                for px,py in simplify(loop):
                    p=(round((px-pad+.5+bx)*scale),round((by-py+pad-.5)*scale))
                    if not pts or p!=pts[-1]:pts.append(p)
                if len(set(pts))<3:continue
                pen.moveTo(pts[0]);
                for p in pts[1:]:pen.lineTo(p)
                pen.closePath();xmin=min(p[0] for p in pts);left=min(left,xmin) if left is not None else xmin
        glyphs[gn]=pen.glyph();hmtx[gn]=(round(advance*scale),left or 0)
    fb.setupGlyphOrder(list(glyphs));fb.setupCharacterMap(cmap);fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(hmtx);fb.setupHorizontalHeader(ascent=890,descent=-210,lineGap=0)
    fb.setupNameTable({'familyName':family,'styleName':'Regular','uniqueFontIdentifier':family+'-TMP-1',
        'fullName':family+' Regular','psName':family+'-Regular','description':'Original TMP SDF contours from '+name})
    fb.setupOS2(sTypoAscender=890,sTypoDescender=-210,sTypoLineGap=0,usWinAscent=1100,usWinDescent=300)
    fb.setupPost();fb.setupMaxp();fb.font.recalcTimestamp=False
    fb.font['head'].created=fb.font['head'].modified=3760000000
    path=ASSETS/'Fonts'/(family+'.ttf');fb.save(str(path))
    with TTFont(path) as check:assert len(check.getBestCmap())==len(cmap)
    print(family,len(cmap),path.stat().st_size,flush=True)
    return dict(name=name,file=path.relative_to(ASSETS).as_posix(),size=f'{len(cmap)} glyphs · {path.stat().st_size} B',
        source=source['source'],id=f'{r.id} + {source["id"]}',sha256=digest(path),derived='TMP SDF 0.5 contour')

if __name__=='__main__':
    db=Database();records=[extract(db,*info) for info in TABLE]
    dump(WORK/'fonts.json',records)

