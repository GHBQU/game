"""Bake the original house mesh to a directly loadable image, and produce a navigation mask."""
from common import ROOT,ASSETS,DATA,WORK,read,dump
from PIL import Image,ImageFilter,ImageEnhance
import numpy as np,sys,subprocess,ctypes,functools,math,collections

@functools.cache
def raster():
    cpp=ROOT/'scripts/raster.cpp';lib=WORK/'raster.dylib'
    if not lib.exists() or lib.stat().st_mtime<cpp.stat().st_mtime:
        subprocess.run(['c++','-O3','-std=c++17','-fPIC','-shared',str(cpp),'-o',str(lib)],check=True)
    fn=ctypes.CDLL(str(lib)).draw
    p=ctypes.c_void_p;i=ctypes.c_int;f=ctypes.c_float
    fn.argtypes=[p,p,i,i,p,i,p,i,i,p,f,f];fn.restype=None
    return fn

@functools.cache
def texture(file):
    if not file:return np.full((1,1,4),255,'uint8')
    img=Image.open(ASSETS/file).convert('RGBA')
    if not any(k in file.lower() for k in ('foliage','_alpha','bush','lamp_', 'grill_','newspaper', 'pavement')):img.putalpha(255)
    return np.ascontiguousarray(img,dtype='uint8')

class Surface:
    def __init__(self,w,h):
        self.w=w;self.h=h
        self.img=np.zeros((h,w,4),dtype='uint8');self.depth=np.full((h,w),-10000,dtype='float32')
    def draw(self,v,tex,color=(1,1,1,1),ambient=.68,light=.46):
        v=np.ascontiguousarray(v,dtype='float32');c=np.array(color,dtype='float32');a=texture(tex)
        assert len(v)%3==0 and v.shape[1]==5
        raster()(self.img.ctypes.data,self.depth.ctypes.data,self.w,self.h,v.ctypes.data,len(v)//3,a.ctypes.data,a.shape[1],a.shape[0],c.ctypes.data,ambient,light)
    def finish(self):return Image.fromarray(self.img)

# The map uses x/z for world coordinates and a shallow tilt so doorways stay visible.
W,H,SKEW=36,27,.325
CX,CZ=0,1

def render_house(scale=100):
    d=read(DATA/'house.json');a=np.load(WORK/'house.npy');surface=Surface(scale*W,scale*H)
    floors=Surface(360,270);walls=Surface(360,270)
    p=0
    for part in d['parts']:
        size=part['triangles']*3;v=a[p:p+size,:5].copy();p+=size
        m=d['materials'][part['material']];name=m['name'];path=part['path']
        x,y,z=v[:,:3].T.copy()
        if 'Dungeon Layout' in path:
            grid=v.copy();grid[:,0]=(x+W/2-CX)*10;grid[:,1]=(H/2+CZ-z)*10;grid[:,2]=y*10
            if 'floor' in name:
                floor=grid.reshape(-1,3,5);floor=floor[floor[:,:,2].max(axis=1)<2]
                floors.draw(floor.reshape(-1,5),None)
            if 'wall_top'==name:walls.draw(grid,None)
        if 'wall' in name or 'window' in name or 'door' in name:
            y=np.where(y>1.9,1.9+(y-1.9)*.18,y)
        v[:,0]=(x+W/2-CX)*scale;v[:,1]=(H/2+CZ-z-y*SKEW)*scale;v[:,2]=(y-z*SKEW)*scale
        color=m['tint'] if not m['file'] else [1,1,1,1]
        surface.draw(v,m['file'],color)
    img=surface.finish();img.thumbnail((1260,945));img.save(WORK/'house-preview.png')
    # Depth differences give contact shading without adding non-package artwork.
    ypx=np.arange(surface.h,dtype='float32')[:,None];hgt=(surface.depth/scale+SKEW*(H/2+CZ-ypx/scale))/(1+SKEW**2)
    ao=np.zeros_like(hgt)
    for step,weight in [(0.055,.17),(.18,.13),(.44,.11)]:
        dist=max(1,round(step*scale))
        for dx,dy in ((0,-1),(-1,0),(1,0),(0,1)):
            ao+=np.clip((np.roll(hgt,(dy*dist,dx*dist),(0,1))-hgt)/step,0,1)*(weight/2.5)
    ao=np.array(Image.fromarray(np.clip(ao*255,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(scale*.04)),dtype='float32')/255
    rgb=surface.img[:,:,:3];rgb[:]=np.clip(rgb*(1-ao[:,:,None]),0,255).astype('uint8')
    out=ASSETS/'Scenes';out.mkdir(exist_ok=True)
    im=surface.finish();im=ImageEnhance.Color(im).enhance(1.08);im.save(out/'House.png',compress_level=4)
    im.thumbnail((1260,945));im.save(WORK/'house-preview.png')
    walk=(floors.img[:,:,3]>0)&(walls.img[:,:,3]==0)
    Image.fromarray((walk*255).astype('uint8')).save(WORK/'walk.png')
    dump(WORK/'plane.json',{'width':W,'height':H,'center':[CX,CZ],'skew':SKEW,'scale':scale})

if __name__=='__main__':render_house(int(sys.argv[1]) if len(sys.argv)>1 else 100)
