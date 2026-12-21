"""Build a second offline texture set for software WebGL and small devices."""
from common import ASSETS
from PIL import Image
import base64
import io
import json

world=ASSETS/'world'
info=json.loads((world/'world.js').read_text().split('globalThis.residenceData=')[1].rstrip(';\n'))
files={m['map'] for m in info['materials'] if m.get('map')}
files.add('Textures/safe_zone_frame_stripes.png')
textures={}
pixels=0
for name in sorted(files):
    with Image.open(ASSETS/name) as im:
        im.thumbnail((512,512),Image.Resampling.LANCZOS)
        data=io.BytesIO()
        im.save(data,format='PNG',compress_level=3)
        pixels+=im.width*im.height
        textures[name]='data:image/png;base64,'+base64.b64encode(data.getvalue()).decode()
(world/'compact.js').write_text('globalThis.residenceTextures='+json.dumps(textures,separators=(',',':'))+';\n')
print(len(textures),'textures,',pixels,'pixels')
