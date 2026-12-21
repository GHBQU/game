"""Convert the two Humanoid item clips to local bone tracks at the source sample rate.

The controllers for Timmy and non-player Dolores contain Mecanim body and goal channels.
Retarget them offline against the actual Avatar. All other character and prop clips use
their original Transform curves directly. This is specific to the two rigs in the APK.
"""
import numpy as np


def _vec(v):
    return np.asarray([v.x, v.y, v.z, v.w] if hasattr(v, 'w') else [v.x, v.y, v.z])


def _unit(v):
    return v / np.maximum(1e-15, np.linalg.norm(v, axis=-1, keepdims=True))


def _inv(q):
    return q * [-1, -1, -1, 1]


def _mul(a, b):
    x, y, z, w = np.moveaxis(a, -1, 0)
    i, j, k, r = np.moveaxis(b, -1, 0)
    return np.stack([w*i+x*r+y*k-z*j, w*j+y*r+z*i-x*k,
                     w*k+z*r+x*j-y*i, w*r-x*i-y*j-z*k], axis=-1)


def _rot(q, v):
    a = q[..., :3]
    return v + 2*np.cross(a, np.cross(a, v) + q[..., 3:] * v)


def _dot(a, b):
    return np.sum(a*b, axis=-1, keepdims=True)


def _between(a, b):
    a, b = _unit(a), _unit(b)
    return _unit(np.concatenate([np.cross(a, b), 1+_dot(a, b)], axis=-1))


def _quat(m):
    """Vectorized matrix to quaternion. Select the largest component per frame."""
    r = np.moveaxis(m, (1, 2), (0, 1))
    x, y, z = r[0, 0], r[1, 1], r[2, 2]
    xy, xz, yz = r[0, 1]+r[1, 0], r[0, 2]+r[2, 0], r[1, 2]+r[2, 1]
    xw, yw, zw = r[2, 1]-r[1, 2], r[0, 2]-r[2, 0], r[1, 0]-r[0, 1]
    rows = np.asarray([[1+x-y-z, xy, xz, xw], [xy, 1-x+y-z, yz, yw],
                       [xz, yz, 1-x-y+z, zw], [xw, yw, zw, 1+x+y+z]])
    ii = np.argmax(np.stack([rows[k, k] for k in range(4)]), axis=0)
    return _unit(rows[ii, :, np.arange(len(ii))])


def _channels(clip, stream):
    """Decode the streamed polynomials, dense block and constant tail in binding order."""
    muscle = clip.m_MuscleClip
    hz = clip.m_SampleRate
    t = np.minimum(muscle.m_StopTime, np.arange(round(muscle.m_StopTime*hz)+1)/hz)
    values = []
    for keys in stream:
        data = np.asarray(keys).T
        i = np.maximum(0, np.searchsorted(data[0], t, side='right')-1)
        tm, a, b, c, d = data[:, i]
        dt = np.where(tm < -1e10, 0, t-tm)
        values.append(((a*dt+b)*dt+c)*dt+d)
    data = muscle.m_Clip.data
    d = data.m_DenseClip
    dense = np.asarray(d.m_SampleArray).reshape(d.m_FrameCount, d.m_CurveCount)
    for samples in dense.T:
        values.append(np.interp((t-d.m_BeginTime)*d.m_SampleRate, np.arange(len(samples)), samples))
    for value in data.m_ConstantClip.data:
        values.append(np.full(len(t), value))
    bindings = clip.m_ClipBindingConstant.genericBindings
    assert len(values) == len(bindings) == 130
    channels = np.zeros((len(t), 137))
    for binding, values in zip(bindings, values):
        channels[:, binding.attribute] = values
    return channels


def _dofs():
    # HumanTrait order. Each triple specifies the twist, swing-Y and swing-Z muscles.
    out = {7+j: (3*j+2, 3*j+1, 3*j) for j in range(5)}
    for side in range(2):
        leg = 21+8*side
        arm = 37+9*side
        out[1+side] = (leg+2, leg+1, leg)
        out[3+side] = (leg+4, None, leg+3)
        out[5+side] = (None, leg+6, leg+5)
        out[20+side] = (None, None, leg+7)
        out[12+side] = (None, arm+1, arm)
        out[14+side] = (arm+4, arm+3, arm+2)
        out[16+side] = (arm+6, None, arm+5)
        out[18+side] = (None, arm+8, arm+7)
    return out


def retarget(avatar, clip, paths, stream):
    av = avatar.m_Avatar
    human = av.m_Human.data
    sk = av.m_AvatarSkeleton.data
    rig = human.m_Skeleton.data
    default = av.m_DefaultPose.data.m_X
    binding = {i: paths[h] for i, h in enumerate(sk.m_ID)}
    bones = {i: av.m_HumanSkeletonIndexArray[j]
             for i, j in enumerate(human.m_HumanBoneIndex) if j >= 0}
    axes = {i: rig.m_AxesArray[rig.m_Node[human.m_HumanBoneIndex[i]].m_AxesId] for i in bones}
    dof = _dofs()
    curves = _channels(clip, stream)
    n = len(curves)
    body = _unit(curves[:, 10:14])
    center = curves[:, 7:10] * human.m_Scale
    local_q = {i: _unit(_vec(p.q)) for i, p in enumerate(default)}
    local_t = {i: _vec(p.t) for i, p in enumerate(default)}
    assert all(np.allclose(_vec(p.s), 1, atol=1e-5) for p in default)
    rest_q, rest_t = {}, {}
    for i, node in enumerate(sk.m_Node):
        parent = node.m_ParentId
        if parent == -1:
            rest_q[i], rest_t[i] = local_q[i], local_t[i]
        else:
            rest_q[i] = _mul(rest_q[parent], local_q[i])
            rest_t[i] = rest_t[parent] + _rot(rest_q[parent], local_t[i])

    # The Avatar's imported default pose is frame zero. It preserves the twist split
    # and all unmapped finger, prop and attachment offsets from the original FBX.
    for j, i in bones.items():
        if j not in dof:
            continue
        ax = axes[j]
        values = np.stack([curves[:, k+42] if k is not None else np.zeros(n)
                           for k in dof[j]], axis=1)
        limits = np.where(values >= 0, _vec(ax.m_Limit.m_Max), -_vec(ax.m_Limit.m_Min))
        twist, y, z = (values*limits*_vec(ax.m_Sgn)/2).T
        zero = np.zeros(n)
        swing = _unit(np.stack([zero, np.tan(y), np.tan(z), np.ones(n)], axis=1))
        axis = np.stack([np.sin(twist), zero, zero, np.cos(twist)], axis=1)
        q = _mul(_vec(ax.m_PreQ), _mul(swing, axis))
        local_q[i] = _unit(_mul(_mul(q, _inv(q[0])), local_q[i]))

    # Resolve the body frame from the leg and arm roots. Unity's body orientation is
    # independent of the current pelvis transform and accounts for the Avatar's RootX.
    relative_q = {bones[0]: np.array([0., 0., 0., 1.])}
    relative_t = {bones[0]: np.zeros(3)}
    for i in range(bones[0]+1, len(sk.m_Node)):
        parent = sk.m_Node[i].m_ParentId
        if parent not in relative_q:
            continue
        relative_q[i] = _mul(relative_q[parent], local_q[i])
        relative_t[i] = relative_t[parent] + _rot(relative_q[parent], local_t[i])
    legs, arms = [[relative_t[bones[j]], relative_t[bones[j+1]]] for j in (1, 14)]
    up = _unit(arms[0]+arms[1]-legs[0]-legs[1])
    forward = _unit(np.cross(arms[1]-arms[0]+legs[1]-legs[0], up))
    frame = _quat(np.stack([np.cross(up, forward), up, forward], axis=-1))
    hips = _unit(_mul(_mul(body, _vec(human.m_RootX.q)), _inv(frame)))
    hips = _mul(hips, _mul(_inv(hips[0]), rest_q[bones[0]]))
    relative = {j: _rot(hips, relative_t[i]) for j, i in bones.items()}
    global_q = {j: _mul(hips, relative_q[i]) for j, i in bones.items()}
    # Body mass in these two Avatars uses upper/lower limb and trunk segments.
    segment = {7:8, 8:11, 12:14, 13:15, 14:16, 15:17, 16:18, 17:19, 1:3, 2:4, 3:5, 4:6}

    def com(points):
        return sum(human.m_HumanBoneMass[j]*(points[j]+points[segment.get(j, j)])*.5 for j in bones)

    rest_center = com({j: rest_t[i] for j, i in bones.items()})
    corrected = center + _rot(_mul(body, _inv(body[0])), rest_center-center[0])
    origin = corrected-com(relative)
    desired = {}
    max_start_error = 0
    for g, j in enumerate((5, 6, 18, 19)):
        k = 14+7*g
        q = _mul(body, _unit(curves[:, k+3:k+7]))
        t = center + _rot(body, curves[:, k:k+3]*human.m_Scale)
        if j in (5, 6):
            t = t - _rot(q, np.asarray([axes[j].m_Length, 0, 0]))
        desired[j] = t, _mul(q, _inv(_vec(axes[j].m_PostQ)))
        max_start_error = max(max_start_error, float(np.linalg.norm(rest_t[bones[j]]-t[0])))
    assert max_start_error < 1e-4, (avatar.m_Name, max_start_error)

    # Anchor wrists and ankles to the four original goal tracks. Derive the elbow
    # and knee plane from the muscle curves, then solve the two fixed lengths.
    chains = ((1,3,5), (2,4,6), (14,16,18), (15,17,19))
    lengths = {j: float(np.linalg.norm(local_t[bones[j]])) for j in bones}
    poles = {}
    for a, b, c in chains:
        axis = _unit(relative[c]-relative[a])
        offset = relative[b]-relative[a]
        poles[a] = _unit(offset-axis*_dot(offset, axis))
    for _ in range(5):
        world = {j: origin+relative[j] for j in bones}
        for a, b, c in chains:
            t, q = desired[c]
            delta = t-world[a]
            d = np.maximum(np.linalg.norm(delta, axis=1, keepdims=True), 1e-8)
            direction = delta/d
            pole = _unit(poles[a]-direction*_dot(poles[a], direction))
            length = (lengths[b]**2-lengths[c]**2+d*d)/(2*d)
            height = np.sqrt(np.maximum(0, lengths[b]**2-length*length))
            world[b] = world[a]+direction*length+pole*height
            world[c] = t
            if c in (5, 6):
                world[c+15] = t + _rot(q, local_t[bones[c+15]])
        origin = origin + (corrected-com(world))
    max_stretch = 0
    for a, b, c in chains:
        p = sk.m_Node[bones[a]].m_ParentId
        parent_q = _mul(hips, relative_q[p])
        for j, child in ((a, b), (b, c)):
            delta = world[child]-world[j]
            orig_dir = _rot(global_q[j], local_t[bones[child]])
            new_q = _unit(_mul(_between(orig_dir, delta), global_q[j]))
            local_q[bones[j]] = _mul(_inv(parent_q), new_q)
            max_stretch = max(max_stretch, float(np.max(np.abs(np.linalg.norm(delta, axis=1)/lengths[child]-1))))
            local_t[bones[child]] = _rot(_inv(new_q), delta)
            parent_q = new_q
        local_q[bones[c]] = _mul(_inv(parent_q), desired[c][1])
    parent = sk.m_Node[bones[0]].m_ParentId
    local_q[bones[0]] = _mul(_inv(rest_q[parent]), hips)
    local_t[bones[0]] = _rot(_inv(rest_q[parent]), world[0]-rest_t[parent])
    # Save a static TRS baseline alongside only the changing channels. Quaternion
    # hemispheres are made continuous so interpolation works across all clip samples.
    fields, samples, baseline = [], [], []
    for i in range(1, len(default)):
        for attr, values in ((1, local_t[i]), (2, _unit(local_q[i])), (3, _vec(default[i].s))):
            if values.ndim == 1:
                baseline.append([binding[i], attr, values.tolist()])
                continue
            if attr == 2:
                flips = _dot(values[1:], values[:-1])[:, 0] < 0
                values[1:] *= np.cumprod(np.where(flips, -1, 1))[:, None]
            if np.ptp(values, axis=0).max() < 1e-7:
                baseline.append([binding[i], attr, values[0].tolist()])
            else:
                fields.append([binding[i], attr])
                samples.append(values)
    stats = dict(avatar=avatar.m_Name, samples=n, goalErrorAtStart=max_start_error,
                 maxStretch=max_stretch)
    print(' ', stats, flush=True)
    return fields, np.column_stack(samples), baseline, stats
