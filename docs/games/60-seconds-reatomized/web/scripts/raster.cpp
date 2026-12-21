// Off-line orthographic renderer for Unity triangles. Interpolate texture coordinates
// before sampling to keep the original tiled floors, wall patterns and labels intact.
#include <cmath>
#include <algorithm>
#include <cstdint>
using namespace std;
struct V { float x,y,z,u,v; };
static int wrap(int i,int m) {return ((i%m)+m)%m;}
extern "C" void draw(uint8_t *out,float *depth,int w,int h,const float *tri,int n,const uint8_t *tex,int tw,int th,const float *color,float ambient,float light){
    for(int t=0;t<n;t++,tri+=15){
        V a=*(const V*)tri,b=*(const V*)(tri+5),c=*(const V*)(tri+10);
        const float dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,ex=c.x-a.x,ey=c.y-a.y,ez=c.z-a.z;
        const float det=dx*ey-dy*ex;
        if (fabsf(det)<0.0001f)continue;
        int x0=max(0,(int)floor(min({a.x,b.x,c.x}))),x1=min(w-1,(int)ceil(max({a.x,b.x,c.x})));
        int y0=max(0,(int)floor(min({a.y,b.y,c.y}))),y1=min(h-1,(int)ceil(max({a.y,b.y,c.y})));
        const float nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=det;
        float sun=abs((-nx*.36f-ny*.45f+nz*.82f)/sqrt(nx*nx+ny*ny+nz*nz));
        float shade=ambient+light*sun;
        for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
            float px=x+.5f-a.x,py=y+.5f-a.y;
            float f=(px*ey-py*ex)/det,g=(dx*py-dy*px)/det;
            if(f<-.00001f||g<-.00001f||f+g>1.00001f)continue;
            int pos=y*w+x;float z=a.z+f*dz+g*ez;
            if (z<depth[pos]-.00001f)continue;
            float u=(a.u+(b.u-a.u)*f+(c.u-a.u)*g)*tw-.5f;
            float v=(1-a.v-(b.v-a.v)*f-(c.v-a.v)*g)*th-.5f;
            int ix=(int)floor(u),iy=(int)floor(v);float fu=u-ix,fv=v-iy;
            int l=wrap(ix,tw),r=wrap(ix+1,tw),top=wrap(iy,th)*tw,bot=wrap(iy+1,th)*tw;
            auto sample=[&](int k){return ((1-fu)*tex[(top+l)*4+k]+fu*tex[(top+r)*4+k])*(1-fv)+((1-fu)*tex[(bot+l)*4+k]+fu*tex[(bot+r)*4+k])*fv;};
            if(sample(3)*color[3]<70)continue;
            depth[pos]=z;
            for(int j=0;j<3;j++)out[pos*4+j]=(uint8_t)clamp(sample(j)*color[j]*shade,0.f,255.f);
            out[pos*4+3]=255;
        }
    }
}
