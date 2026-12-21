"""Read shelter rules from the same serialized Unity objects as scripts/graph.py.

Run extract.py first, or provide --objects with its .work directory. This script
only needs those serialized objects and the metadata tables already in data/.
"""
from pathlib import Path
import argparse
import collections
import json
import struct

import records
from graph import Database, i32, f32, resolve, text_chunks

ROOT = Path(__file__).resolve().parents[1]


def source(o, offset=None):
    address = {'source': o.base, 'id': o.id}
    if offset is not None:
        address['offset'] = offset
    return address


def ref(o, offset):
    q = resolve(o, offset)
    return q.name if q else None


def item(name):
    return 'HandBook' if name == 'Handbook' else name


def strings(o):
    return list(text_chunks(o.body))


def list_of(o, at):
    size = i32(o.body, at)
    assert 0 <= size <= 128 and at+size*12+4 <= len(o.body)
    return [resolve(o, at+4+n*12) for n in range(size)]


def statuses(db):
    result = {}
    for r in db.bytype['CharacterStatus']:
        # Layout: RGScriptableObject id, CharacterProperty id, name, description,
        # sprite, followed by priority and the 16 serialized flags / arrays.
        labels = strings(r)
        extra = sum(q.script in ['SecondsRemedium', 'SecondsItem',
                                 'SecondsConsumableRemedium', 'CharacterNeed']
                    for _, q in r.refs() if q.base != r.base)
        start = pos = len(r.body) - (68 + extra*12)
        assert pos > 0
        data = {**source(r, start), 'identifier': labels[0],
                'term': next((s for s in labels if s.startswith('UI/')), None),
                'priority': i32(r.body, pos)}
        pos += 4
        for field in ('draw', 'endsGame', 'canDepart', 'preventsReturn', 'canChoose',
                      'canRation', 'disallow', 'requiredFor', 'ignoreDaily',
                      'ignoreDailyNeeds', 'ignoreAll', 'ignoreAllNeeds',
                      'visible', 'positive', 'negative', 'dead'):
            if field in ('disallow', 'requiredFor', 'ignoreDailyNeeds', 'ignoreAllNeeds'):
                entries = list_of(r, pos)
                data[field] = [item(q.name) for q in entries]
                pos += 4 + 12*len(entries)
            else:
                flag = i32(r.body, pos)
                assert flag in (0, 1), (r, pos, flag)
                data[field] = bool(flag)
                pos += 4
        assert pos == len(r.body)
        result[r.name] = data
    return result


def characters(db):
    result = {}
    cset = db.find('DefaultCharacterSet', 'CharacterSet')
    for r in list_of(cset, 36):
        assert r.script == 'SecondsCharacter'
        first = next(p for p, q in r.refs() if q.script == 'CharacterStatus')
        size = i32(r.body, first-4)
        actions = collections.OrderedDict()
        for p in range(first, first+size*48, 48):
            st = resolve(r, p)
            assert st.script == 'CharacterStatus'
            actions[st.name] = {}
            for j, k in enumerate(('enter', 'persist', 'exit'), 1):
                event = resolve(r, p+j*12)
                if event:
                    assert event.script == 'SystemStatusEvent'
                    actions[st.name][k] = event.name
        pos = first + 48*size
        initial = list_of(r, pos)
        pos += 4 + 12*len(initial)
        assert i32(r.body, pos) == 0  # no attributes in this version
        pos += 4
        need_count = i32(r.body, pos)
        needs = {}
        for j in range(need_count):
            p = pos+8+j*116
            q = resolve(r, p)
            assert q.script == 'CharacterNeed'
            needs[q.name] = {'offset': p, 'value': f32(r.body, p+16),
                             'daily': f32(r.body, p+44)}
            assert not any(r.body[p+20:p+44]) and not any(r.body[p+48:p+112])
        result[r.name] = {**source(r, first), 'actions': actions,
                          'initial': [st.name for st in initial], 'needs': needs}
    return result


def inventory(db):
    inventory = db.find('ItemsList', 'ItemList')
    ordered = list_of(inventory, 24)
    result = collections.OrderedDict()
    for r in ordered:
        info = {**source(r), 'type': r.script,
                'term': next(s for s in strings(r) if s.startswith('UI/Item/')),
                'icon': next(s for s in strings(r) if s.startswith('Misc/Icons/'))}
        if r.script == 'SecondsItem':
            info['damageable'] = bool(i32(r.body, -16))
            info['durability'] = i32(r.body, -108)
            assert i32(r.body, -60) == info['durability']
        elif r.script in ('SecondsConsumableRemedium', 'SecondsRemedium'):
            consumable = r.script == 'SecondsConsumableRemedium'
            # These are offsets inside ConsumableStaticData / RemediumStaticData.
            pos = 332 if consumable else 344
            if consumable:
                info['serving'] = f32(r.body, pos-4)
                assert info['serving'] == .25
            assert i32(r.body, pos) == 1
            size = i32(r.body, pos+4)
            info['influences'] = {}
            pos += 8
            for _ in range(size):
                q = resolve(r, pos)
                assert q.script == 'CharacterNeed'
                info['influences'][q.name] = f32(r.body, pos+12)
                pos += 16
            if consumable:
                if i32(r.body, pos):
                    info['maxAmount'] = f32(r.body, pos+4)
                pos += 8
            for k in ('add', 'remove'):
                info[k] = [q.name for q in list_of(r, pos)]
                pos += 4+12*len(info[k])
            if not consumable:
                info['damageable'] = True
        else:
            raise ValueError(r.script)
        result[item(r.name)] = info
    manager, = db.bytype['ItemManager']
    return {'items': result, 'order': list(result),
            'usage': i32(manager.body, 0), 'manager': source(manager)}


def expedition(db):
    config = db.find('DefaultDestinations','ExpeditionDestinationList')
    pos = 4 + ((i32(config.body, 0)+3)&~3)
    count = i32(config.body, pos)
    pos += 4
    places = []
    for _ in range(count):
        addr = pos
        place = resolve(config, pos)
        assert place.script == 'ExpeditionDestination'
        pos += 12
        row = {**source(place), 'indexOffset': addr, 'event': ref(place, -52),
               'enabled': bool(i32(place.body, -40))}
        for key in ('characters','statuses'):
            row[key] = [x.name for x in list_of(config, pos)]
            pos += 4+len(row[key])*12
        row['tutorial'] = bool(i32(config.body, pos))
        pos += 4
        event = resolve(place,-52)
        row['minDays'] = ref(event, -32)
        row['maxDays'] = ref(event, -20)
        places.append(row)
    forced = db.find('ForcedExpeditionsList','CanvasesList')
    data, = db.bytype['ExpeditionData']
    return {'places': places, 'special': ref(config, pos),
            'specialStatus': ref(config, pos+12), 'away': ref(data,652),
            'missing': ref(data,664),
            'forced': [q.name for q in list_of(forced, 0)]}


def controllers(db):
    custom = db.bytype['CustomEndOfDayProcessingRegistrationData']
    slots = next(t['values'] for t in json.loads((ROOT/'data/enums.json').read_text())
                 if t['name'] == 'EndOfDayProcessingSlot')
    names = {v:k for k,v in slots.items()}
    layers = {}
    for r in custom:
        slot = names[i32(r.body, -20)]
        layer = layers.setdefault(slot, [])
        layer.append({**source(r), 'priority':i32(r.body, -16), 'event':ref(r,-12)})
    for layer in layers.values():
        layer.sort(key=lambda d:d['priority'])
    end, = db.bytype['EndGameManager']
    assert i32(end.body, 60)
    layers.setdefault('GoalLayer', []).insert(0, {**source(end), 'priority':4,
                                                 'function':ref(end,84)})
    ration, = db.bytype['RationPageController']
    plan, = db.bytype['PlanExpeditionPageController']
    send, = db.bytype['SendExpeditionPageController']
    return {'layers':layers,
            'rationing': [ref(q,108) for q in list_of(ration,44)],
            'assessments': [ref(q,0) for q in list_of(plan,104)],
            'send': ref(resolve(send,208),0)}


def visuals(db):
    from scene import Scene
    scene = Scene('level5', db)
    rows = json.loads((ROOT/'data/scenes.json').read_text())['level5']
    files = {a['name']: a['file'] for a in json.loads((records.WORK/'atlases.json').read_text())}
    keys = {}
    for go, components in scene.components.items():
        if 'Visual' not in components:
            continue
        key = ref(db.files['level5'][components['Visual'].path_id], 0)
        if not key or not key.startswith(('Bunker_', 'Vehicle_Journal_')):
            continue
        if 'Image' in components:
            sprite = resolve(db.files['level5'][components['Image'].path_id], 56)
            parent = scene.parent[go]
            order = [x.path_id for x in scene.transform[scene.parent[parent]].m_Children]
            keys[key] = [{'file':files[sprite.name], 'order':order.index(scene.components[parent]['RectTransform'].path_id)}]
            continue
        entries = []
        for row in rows:
            current = row['go']
            # The state root can be disabled at startup. Respect the active
            # default skin, animation pieces and tail under each visual root.
            while current and current != go and scene.go[current].m_IsActive:
                current = scene.parent[current]
            if current == go and row['enabled']:
                entries.append({**{k:row[k] for k in ('name','pos','flip','layer','order')},
                                'file':files[row['name']]})
        keys[key] = sorted(entries, key=lambda d:d['order'])
    return keys


def export(db):
    return {'status':statuses(db), 'characters':characters(db),
            'inventory':inventory(db), 'expedition':expedition(db),
            'controllers':controllers(db), 'visuals':visuals(db)}


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--objects', type=Path, default=records.WORK)
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    records.WORK = args.objects
    bundle = export(Database())
    path = ROOT/'data/survival.json'
    blob = json.dumps(bundle, ensure_ascii=False, indent=2)+'\n'
    if args.check:
        assert path.read_text(encoding='utf-8') == blob
    else:
        path.write_text(blob, encoding='utf-8')
    print('Characters', len(bundle['characters']), 'statuses', len(bundle['status']),
          'items', len(bundle['inventory']['items']), 'expeditions', len(bundle['expedition']['places']))
