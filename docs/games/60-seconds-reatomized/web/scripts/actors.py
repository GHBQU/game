"""Extract the six character prefabs, their skeletons, controllers and clothing from game.apk.

Usage: python3 scripts/actors.py [path/to/game.apk] [--check]
The resulting JS file also works under file://. No Unity installation or server is needed.
"""
from pathlib import Path
import argparse, base64, functools, io, json, math, struct, sys, zipfile, zlib

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.deps'))
import numpy as np
import UnityPy
from UnityPy.helpers.MeshHelper import MeshHandler
from actors_humanoid import retarget

PREFABS = {
    'Dad': ('sharedassets37.assets', 581, 'TedIOS'),
    'Mom': ('sharedassets37.assets', 548, 'Dolores'),
    'i_Dad': ('sharedassets3.assets', 83, 'i_dad'),
    'i_Mom': ('0555904c38c0b4d468251cc178bc25b0', 33, 'i_mom'),
    'i_Daughter': ('076b0d25e9b59f5498c884a7344f42ce', 60, 'i_daughter'),
    'i_Son': ('c7c25e852ab77dc4b98e0a50e254d651', 1, 'i_son'),
}
ACTIONS = {
    'Idle': 'idle', 'Run': 'run', 'Grab': 'grab', 'Drop': 'drop', 'StartRun': 'start',
    'StopRun': 'stop', 'ShelterJump': 'shelter_jump', 'Ducking': 'duck_and_cover',
    'New State': 'idle', 'idle': 'idle', 'Play': 'play',
}


def vector(v):
    return [float(getattr(v, a)) for a in ('xyzw' if hasattr(v, 'w') else 'xyz')]


def encoded(data):
    return base64.b64encode(data).decode('ascii')


def array(values, dtype='<f4'):
    a = np.asarray(values, dtype=dtype)
    assert np.isfinite(a).all()
    return encoded(a.tobytes())


def stream_keys(clip):
    """Unity stores per-key cubic coefficients in little-endian frame packets."""
    data = clip.m_MuscleClip.m_Clip.data
    packet = np.asarray(data.m_StreamedClip.data, dtype='<u4').tobytes()
    keys = [[] for _ in range(data.m_StreamedClip.curveCount)]
    pos = 0
    while pos < len(packet):
        time, count = struct.unpack_from('<fi', packet, pos)
        pos += 8
        assert 0 <= count <= len(keys)
        for _ in range(count):
            i, a, b, c, d = struct.unpack_from('<i4f', packet, pos)
            pos += 20
            # The initial packet at -Inf encodes a constant before the first authored key.
            if time < -1e10:
                keys[i].append((-1e20, 0, 0, 0, d))
            elif time < 1e10:
                keys[i].append((time, a, b, c, d))
    assert pos == len(packet) and all(keys)
    return keys


class Archive:
    def __init__(self, path):
        self.zip = zipfile.ZipFile(path)
        self.textures = {}
        self.materials = {}

    @functools.cache
    def objects(self, source):
        name = 'assets/bin/Data/' + source.removeprefix('Library/')
        if name in self.zip.NameToInfo:
            buf = self.zip.read(name)
        else:
            parts = []
            while (piece := name + '.split' + str(len(parts))) in self.zip.NameToInfo:
                parts.append(self.zip.read(piece))
            assert parts, name
            buf = b''.join(parts)
        return {o.path_id: o for o in UnityPy.load(buf).objects}

    def ref(self, source, ptr):
        if not ptr.path_id:
            return None
        file = source
        if ptr.file_id:
            section = next(iter(self.objects(source).values())).assets_file
            file = section.externals[ptr.file_id-1].path
        return file, ptr.path_id

    def get(self, source, id):
        return self.objects(source)[id].read()

    def texture(self, source, id):
        key = f'{source}:{id}'
        if key not in self.textures:
            texture = self.get(source, id)
            img = texture.image.convert('RGBA')
            # Keep the full source dimensions. A data URL avoids tainted WebGL textures offline.
            if img.getextrema()[3] == (255, 255):
                img = img.convert('RGB')
            dst = io.BytesIO()
            img.save(dst, format='PNG', compress_level=6)
            self.textures[key] = dict(name=texture.m_Name, source=source, id=id,
                                      png='data:image/png;base64,' + encoded(dst.getvalue()))
        return key

    def material(self, source, id):
        key = f'{source}:{id}'
        if key in self.materials:
            return key
        obj = self.get(source, id)
        shader = self.get(*self.ref(source, obj.m_Shader)).m_ParsedForm.m_Name
        colors = dict(obj.m_SavedProperties.m_Colors)
        c = colors.get('_Color', colors.get('_TintColor'))
        tint = [c.r, c.g, c.b, c.a] if c else [1, 1, 1, 1]
        textures = {k: self.texture(*self.ref(source, v.m_Texture))
                    for k, v in obj.m_SavedProperties.m_TexEnvs
                    if k in ('_MainTex', '_BumpMap') and v.m_Texture.path_id}
        entry = dict(name=obj.m_Name, shader=shader, tint=tint, texture=textures['_MainTex'],
                     normal=textures.get('_BumpMap'))
        self.materials[key] = entry
        return key


class Prefab:
    def __init__(self, db, source, id, name):
        self.db, self.source = db, source
        self.components = []
        self.nodes = []
        self.transform_index = {}
        root = db.get(source, id)
        assert root.m_Name == name
        self.visit(id, -1)
        self.events = {}
        self.meshes = []
        self.controllers = []
        self.particles = []
        for i, comps in enumerate(self.components):
            if 'Animator' in comps:
                animator = comps['Animator'].read()
                if animator.m_Enabled and animator.m_Controller.path_id:
                    self.controllers.append(self.controller(i, animator))
            if 'SkinnedMeshRenderer' in comps or 'MeshRenderer' in comps:
                self.meshes.append(self.mesh(i, comps))
            if 'ParticleSystemRenderer' in comps:
                self.particles.append(self.particle(i, comps))

    def visit(self, go, parent):
        game = self.db.get(self.source, go)
        assert game.m_IsActive, game.m_Name
        comps = {}
        for ptr in game.m_Component:
            obj = self.db.objects(self.source)[ptr.component.path_id]
            comps[obj.type.name] = obj
        tid = comps['Transform'].path_id
        t = comps['Transform'].read()
        i = len(self.nodes)
        self.transform_index[tid] = i
        self.components.append(comps)
        self.nodes.append(dict(name=game.m_Name, id=go, parent=parent,
                               t=vector(t.m_LocalPosition), q=vector(t.m_LocalRotation),
                               s=vector(t.m_LocalScale)))
        for ch in t.m_Children:
            child = self.db.get(*self.db.ref(self.source, ch))
            self.visit(child.m_GameObject.path_id, i)

    def paths(self, animator):
        results = {}
        for i in range(len(self.nodes)):
            prefix = []
            j = i
            while j != -1 and j != animator:
                prefix.insert(0, self.nodes[j]['name'])
                j = self.nodes[j]['parent']
            if j == animator:
                results[zlib.crc32('/'.join(prefix).encode())] = i
        return results

    def mesh(self, index, comps):
        skin = 'SkinnedMeshRenderer' in comps
        renderer = (comps.get('SkinnedMeshRenderer') or comps.get('MeshRenderer')).read()
        assert renderer.m_Enabled and len(renderer.m_Materials) == 1
        material = self.db.material(*self.db.ref(self.source, renderer.m_Materials[0]))
        ptr = renderer.m_Mesh if skin else comps['MeshFilter'].read().m_Mesh
        source, pid = self.db.ref(self.source, ptr)
        mesh = self.db.get(source, pid)
        decoder = MeshHandler(mesh)
        decoder.process()
        triangles = decoder.get_triangles()
        assert len(triangles) == 1
        index_buffer = np.asarray(triangles[0]) + mesh.m_SubMeshes[0].baseVertex
        n = len(decoder.m_Vertices)
        assert index_buffer.min() >= 0 and index_buffer.max() < n < 65536
        result = dict(name=mesh.m_Name, node=index, source=source, id=pid, material=material,
                      cast=bool(renderer.m_CastShadows), receive=bool(renderer.m_ReceiveShadows),
                      position=array(decoder.m_Vertices), normals=array(decoder.m_Normals),
                      uv=array(np.asarray(decoder.m_UV0)[:, :2]), index=array(index_buffer, '<u2'))
        if skin:
            bones = [self.transform_index[p.path_id] for p in renderer.m_Bones]
            bind = [[[getattr(b, f'e{r}{c}') for r in range(4)] for c in range(4)]
                    for b in mesh.m_BindPose]  # Three.js takes column-major matrices.
            indices = np.asarray(decoder.m_BoneIndices)
            if indices.shape == (n, 1):
                # The brass instrument has one rigid influence per vertex, so no weight buffer.
                assert decoder.m_BoneWeights is None
                indices = np.pad(indices, ((0, 0), (0, 3)))
                weights = np.zeros((n, 4))
                weights[:, 0] = 1
            else:
                weights = np.asarray(decoder.m_BoneWeights)
            assert np.allclose(weights.sum(axis=1), 1, atol=.0001)
            assert indices.min() >= 0 and indices.max() < len(bones) == len(bind) < 256
            assert indices.shape == weights.shape == (n, 4)
            result.update(bones=bones, bind=array(bind), indices=array(indices, 'u1'),
                          weights=array(weights))
        return result

    def controller(self, index, animator):
        base, pid = self.db.ref(self.source, animator.m_Controller)
        ctl = self.db.get(base, pid)
        sm = ctl.m_Controller.m_StateMachineArray[0].data
        names = dict(ctl.m_TOS)
        states = [s.data for s in sm.m_StateConstantArray]
        keys = [ACTIONS[names[s.m_NameID]] for s in states]
        paths = self.paths(index)

        def transition(t):
            return dict(to=keys[t.m_DestinationState], duration=t.m_TransitionDuration,
                        offset=t.m_TransitionOffset, fixed=bool(t.m_HasFixedDuration),
                        exit=t.m_ExitTime if t.m_HasExitTime else None,
                        conditions=[[names[c.data.m_EventID], c.data.m_ConditionMode]
                                    for c in t.m_ConditionConstantArray])

        clips = {}
        for key, state in zip(keys, states):
            nodes = state.m_BlendTreeConstantArray[0].data.m_NodeArray
            assert len(nodes) == 1
            ref = self.db.ref(base, ctl.m_AnimationClips[nodes[0].data.m_ClipID])
            clip = self.db.get(*ref)
            muscle = clip.m_MuscleClip
            assert muscle.m_StartTime == 0
            events = {event.functionName: event.time / state.m_Speed for event in clip.m_Events}
            self.events.update(events)
            entry = dict(name=clip.m_Name, source=ref[0], id=ref[1], speed=state.m_Speed,
                         duration=muscle.m_StopTime, loop=bool(state.m_Loop), events=events,
                         transitions=[transition(t.data) for t in state.m_TransitionConstantArray])
            data = muscle.m_Clip.data
            bindings = clip.m_ClipBindingConstant.genericBindings
            stream = stream_keys(clip)
            dense = data.m_DenseClip
            constants = data.m_ConstantClip.data
            if all(b.typeID == 4 for b in bindings):
                fields = [[paths[b.path], b.attribute] for b in bindings]
                count = sum(4 if attr == 2 else 3 for _, attr in fields)
                assert count == len(stream) + dense.m_CurveCount + len(constants)
                assert all(a in (1, 2, 3) for i, a in fields)
                entry.update(model='transform', fields=fields, counts=[len(c) for c in stream],
                             stream=array([key for curve in stream for key in curve]),
                             dense=array(dense.m_SampleArray), cols=dense.m_CurveCount,
                             hz=dense.m_SampleRate, begin=dense.m_BeginTime, fixed=array(constants))
            else:
                assert all(b.typeID == 95 for b in bindings)
                avatar = self.db.get(*self.db.ref(self.source, animator.m_Avatar))
                tracks, samples, baseline, stats = retarget(avatar, clip, paths, stream)
                entry.update(model='humanoid', fields=tracks, samples=array(samples), baseline=baseline,
                             hz=clip.m_SampleRate, stats=stats)
            clips[key] = entry
        return dict(node=index, name=ctl.m_Name, source=base, id=pid, clips=clips,
                    start=keys[sm.m_DefaultState], any=[transition(t.data) for t in sm.m_AnyStateTransitionConstantArray])

    def particle(self, index, comps):
        renderer = comps['ParticleSystemRenderer'].read()
        material = self.db.material(*self.db.ref(self.source, renderer.m_Materials[0]))
        ps = comps['ParticleSystem'].read()

        def curve(c):
            def keys(raw):
                return [[k.time, k.value, k.inSlope, k.outSlope] for k in raw.m_Curve]
            return dict(mode=c.minMaxState, low=c.minScalar, high=c.scalar,
                        keys=keys(c.maxCurve), minimum=keys(c.minCurve))

        def color(g):
            def rgba(c):
                if hasattr(c, 'rgba'):
                    return [(c.rgba >> (8*i) & 255) / 255 for i in range(4)]
                return [c.r, c.g, c.b, c.a]
            return dict(rgb=[[getattr(g, 'ctime'+str(i))/65535, *rgba(getattr(g, 'key'+str(i)))[:3]]
                             for i in range(g.m_NumColorKeys)],
                        alpha=[[getattr(g, 'atime'+str(i))/65535, rgba(getattr(g, 'key'+str(i)))[3]]
                               for i in range(g.m_NumAlphaKeys)])

        init = ps.InitialModule
        return dict(node=index, material=material, duration=ps.lengthInSec, scale=ps.simulationSpeed,
                    lifetime=curve(init.startLifetime), size=curve(init.startSize),
                    overLife=curve(ps.SizeModule.curve), velocity=curve(init.startSpeed),
                    rate=curve(ps.EmissionModule.rateOverTime), frames=ps.UVModule.tilesX,
                    sheet=curve(ps.UVModule.frameOverTime), maxSize=renderer.m_MaxParticleSize,
                    motion=[curve(getattr(ps.VelocityModule, ax)) for ax in 'xyz'],
                    color=color(ps.ColorModule.gradient.maxGradient),
                    capacity=init.maxNumParticles, radius=ps.ShapeModule.radius.value)

    def export(self):
        return dict(source=self.source, nodes=self.nodes, meshes=self.meshes, events=self.events,
                    controllers=self.controllers, particles=self.particles)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('apk', type=Path, nargs='?', default=ROOT/'original/app.bin')
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    db = Archive(args.apk)
    actors = {}
    for key, (source, pid, name) in PREFABS.items():
        data = actors[key] = Prefab(db, source, pid, name).export()
        print(key, len(data['nodes']), 'transforms,', len(data['meshes']), 'meshes,',
              sum(len(c['clips']) for c in data['controllers']), 'clips', flush=True)
    payload = dict(actors=actors, materials=db.materials, textures=db.textures)
    out = 'globalThis.ACTOR_DATA=' + json.dumps(payload, ensure_ascii=False, allow_nan=False,
                                                  separators=(',', ':')) + ';\n'
    dest = ROOT/'assets/actors/actors.js'
    if args.check:
        assert dest.read_text(encoding='utf8') == out, 'Outdated character export'
    else:
        dest.parent.mkdir(exist_ok=True, parents=True)
        dest.write_text(out, encoding='utf8')
    print(dest.name, len(out), 'bytes,', len(db.textures), 'textures')


if __name__ == '__main__':
    main()
