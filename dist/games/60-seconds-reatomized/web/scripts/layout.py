"""Project the original scene into the portable layout and navigation tables."""
from common import DATA,WORK,ASSETS,read,dump,digest
from graph import Database, resolve
from scene import Scene
from PIL import Image
import math, re, collections


def extract():
    db=Database();sc=Scene('level5',db);doodles={}
    for go,c in sc.components.items():
        if sc.name(go).startswith('Doodle_') and 'Image' in c:
            rec=db.files[sc.base][c['Image'].path_id];sp=resolve(rec,56)
            if sp and sp.script=='Sprite':doodles[sc.name(go)]=sp.name
    scenes=read(DATA/'scenes.json');files={a['name']:a['file'] for a in read(WORK/'atlases.json')}
    def sprite(r):
        return dict(name=r['name'],pos=r['pos'],order=r['order'],go=r['go'],flip=r['flip'],file=files[r['name']])
    menu=[sprite(r) for r in scenes['level37'] if r['name'].startswith('MainMenu_') and not 'PostApo' in r['name']]
    room=[sprite(r) for r in scenes['level5'] if not re.search('Skin|Xmas|Decor|Vehicle',r['name'])]
    actors={};who={'Ted':'Dad','MaryJane':'Daughter','Timmy':'Son','Dolores':'Mom'}
    for key,rows in scenes.items():
        if len(key)!=32:continue
        character=who[rows[0]['path'].split('/')[0]];poses=actors[character]={}
        for row in rows:
            name,pose,*children=row['path'].split('/')
            if 'Hat' in row['path'] or 'Skin' in row['path']:continue
            part='/'.join(children) or 'body'
            poses.setdefault(pose,{})[part]=sprite(row)
    dump(DATA/'layout.json',dict(menu=menu,bunker=room,actors=actors,slots=scenes['slots'],doodles=doodles),False)
    house=read(DATA/'house.json');setup=db.find('Scavenge','GameSetup')
    items={resolve(setup,196+12*i).name:k for i,k in enumerate(read(DATA/'gameplay.json')['spawns'])}
    spawns=[]
    for point in house['spawns']:
        r=db.files['level2'][point['script']];prefab=resolve(r,0);x,y,z=point['pos']
        spawns.append(dict(go=point['id'],template=items.get(prefab.name,'Player'),x=x,y=y,z=z,room=point['path'].split('/')[1]))
    bounds=[];doors=[];blocks=[]
    def rectangle(p):
        a,b=p;return [a[0],a[2],b[0],b[2]]
    for part in house['parts']:
        material=house['materials'][part['material']]['name'];path=part['path']
        if 'floor' in material and 'Dungeon Layout' in path:
            bounds.append(dict(room=path.split('/')[1],rect=rectangle(part['bounds']),go=part['go']))
        if path.endswith('/bottom') and 'Dungeon Layout' in path:
            x,z,x1,z1=rectangle(part['bounds']);major=max(x1-x,z1-z)
            if major<1.2 or (abs(x-5.125)<.1 and z<0):continue
            doors.append(dict(rect=[x,z,x1,z1],go=part['go']))
    fixed={'bath','parents_bed','bed_girl','bed_boy','desk_without_chair','wall_unit_v5','chest_of_drawers','fridge',
           'couch','single_wall','kids_wardrobe','fireplace','cooker','bath_closet','bedroom_wardrobe','bedroom_wardrobe (1)'}
    for go,name,lo,hi in house['colliders']:
        if name in fixed or name.startswith('cupboard'):
            blocks.append(dict(go=go,rect=rectangle([lo,hi])))
    level=Scene('level2',db)
    gate=next(go for go,c in level.components.items() if 'Shelter' in c)
    x,y,z=level.world(gate)[:3,3].round(4)
    nav=dict(plane=read(WORK/'plane.json'),rooms=bounds,doors=doors,obstacles=blocks,
             shelter=dict(x=float(x),z=float(z),go=gate),spawns=spawns)
    dump(DATA/'navigation.json',nav)
    print('Menu',len(menu),'bunker',len(room),'characters',len(actors),'journal doodles',len(doodles))
    print('Rooms',len(bounds),'door thresholds',len(doors),'fixed obstacles',len(blocks))


def derived():
    path=ASSETS/'Scenes/House.png';scene=read(DATA/'house.json')
    records=[dict(name='Dungeon Layout · House1',file='Scenes/House.png',size=list(Image.open(path).size),
       source='assets/bin/Data/level2 + sharedassets2.assets',id='data/house.json',sha256=digest(path),
       derived='MeshRenderer + MeshFilter · '+str(len(scene['parts']))+' parts')]
    records+=read(WORK/'players.json')+read(WORK/'fonts.json')
    dump(WORK/'derived.json',records)

if __name__=='__main__':
    extract();derived()

