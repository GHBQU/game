"""Read the APK's event canvases, deck entries and decision metadata.

Run after extract.py and localization.py. Raw graph records are archived for
comparison with the runtime nodes. IDs are Unity PathIDs local to each asset.
"""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
import struct
from common import DATA, WORK, dump, read
from graph import Database, nodes, text_chunks, resolve, i32, f32

KINDS = ('SurvivalEvent', 'ReportEvent', 'SystemEvent', 'ExpeditionEvent',
         'ConditionEvent', 'NodeFunction', 'SystemStatusEvent', 'Goal')
VALUE_TYPES = ['Int','Float','String','Bool','Character','Item','CharacterStatusConnection']


def address(record):
    return dict(source=record.base,id=record.id,script=record.script)


def key(record):
    if not record:
        return None
    # Both a function and a report have this name, but different GUIDs.
    if record.name=='SurvivalChallenge03FailConditionCheck' and record.script=='ReportEvent':
        return 'ReportEvent:'+record.name
    return record.name or None


def text_at(raw, offset):
    length=i32(raw,offset)
    assert 0<=length<=len(raw)-offset-4,(length,len(raw),offset)
    return raw[offset+4:offset+4+length].decode('utf-8'),offset+4+((length+3)&~3)


def canvas_data(record,locale):
    b=record.body
    guid,p=text_at(b,0)
    count=i32(b,p)
    p+=4+12*count
    p+=8+12*i32(b,p) # editor states plus livesInScene
    path,p=text_at(b,p)
    d=dict(**address(record),guid=guid,path=path)
    if record.script=='Goal':
        d['term']=next((s for s in text_chunks(b[p:]) if s in locale),None)
    if record.script=='SurvivalEvent':
        p+=12
        for attr in ('nameTerm','shortTerm'):
            term,p=text_at(b,p)
            if term:d[attr]=term
            p+=16
        for attr in ('characterParameters','itemParameters'):
            n=i32(b,p);p+=4
            for _ in range(n):
                label,p=text_at(b,p)
                d.setdefault(attr,{})[label]=key(resolve(record,p));p+=12
        d.update(start=i32(b,p),end=i32(b,p+4))
        p+=8
        for attr in ('tags','conditions'):
            n=i32(b,p);p+=4
            d[attr]=[key(resolve(record,p+12*j)) for j in range(n)]
            p+=12*n
        assert p+8==len(b),(record,p,len(b))
        d['wasExecuted']=bool(i32(b,p))
        d['wasSuccessful']=bool(i32(b,p+4))
    return count,d


def knob_lists(node):
    pos=16;rows=[]
    for _ in range(3):
        count=i32(node.body,pos);pos+=4
        rows.append([resolve(node,pos+12*j) for j in range(count)])
        pos+=12*count
    return rows[1],rows[2]


def decode(record,pid,q):
    t=q['type'].replace('Node','')
    raw=bytes.fromhex(q.get('data',''))
    d=dict(type=t,links=q['links'])
    node=record.db.files[record.base][pid]
    def obj(offset=0):
        return record.resolve(*struct.unpack_from('<iq',raw,offset)) if len(raw)>=offset+12 else None
    def ref(offset=0):
        return key(obj(offset))
    def integer(offset=0):
        return i32(raw,offset)
    def number(offset=0):
        return f32(raw,offset)
    def flag(offset=0):
        return bool(integer(offset))
    if 'value' in q:d['value']=q['value']
    if t in ('Bool','Int','Float','Comment'):
        pass
    elif t in ('String','GetText','SetEndGameText','AddHistoryText','DisplayText','DisplayTextV2',
               'DisplayTextV3','DisplayTextIcon','SetDayTitle','SetTooltipTerm'):
        term,p=text_at(raw,0)
        if t=='String':d['value']=term
        elif term:d['term']=term
        if t=='AddHistoryText':
            d.update(currentDay=flag(-8),day=integer(-4))
        if t=='SetEndGameText':d['slot']=ref(-12)
        if t=='SetTooltipTerm':d['slot']=ref(-12)
        if t in ('DisplayTextV2','DisplayTextV3','DisplayText'):
            d.update(character=ref(p+16),item=ref(p+28))
            if t=='DisplayTextV3':d['group']=ref(-12)
            if t!='DisplayText':d['priority']=integer(-16 if t=='DisplayTextV3' else -4)
        if t=='DisplayTextIcon':d.update(amount=integer(-12),priority=integer(-8),iconType=integer(-4))
    elif t in ('If','Negate','SetConditionResult','GetYesNoStats'):
        d['value']=flag()
    elif t in ('SRGetItemResultOption','SRDisplayChooseItem','GetItemResultOption','DisplayChooseItem'):
        stride=16 if 'Get' in t else 12
        count=4 if t.startswith('SR') else 3
        d['items']=[ref(i*stride) for i in range(count)]
        if stride==16:d['use']=[flag(i*16+12) for i in range(count)]
    elif t in ('DisplayChooseCharacterV2','DisplayChooseCharacter','SRGetCharacterResult'):
        d['characters']=[ref(i*12) for i in range(4)]
        if t.endswith('V2'):d['term']=text_at(raw,48)[0]
    elif t=='DisplayChooseSprite':
        d['sprites']=[ref(i*12) for i in range(4)]
    elif t in ('ScheduleV2','ScheduleV3'):
        d.update(target=ref(),min=integer(12),max=integer(16),force=flag(28),
                 ignore=t=='ScheduleV3' and flag(32))
        assert integer(20)==integer(24)==0
    elif t=='Reschedule':
        d.update(min=integer(),max=integer(4),force=flag(8))
    elif t=='IsEventScheduleV2':d.update(target=ref(),includeToday=flag(12))
    elif t in ('Deschedule','WasEventExecuted','WasExpeditionExecuted','SurvivalEvent'):d['target']=ref()
    elif t in ('Repeat','SkipDays','GetListElement','IntList','TermList'):d['count']=integer()
    elif t=='IsRemediumRationed':d.update(item=ref(),character=ref(12))
    elif t in ('GetInputValue','SetOutputValue','GetCharacterParameter','AddGlobalStats'):
        d['name'],p=text_at(raw,0)
        if t in ('GetInputValue','SetOutputValue'):d['kind']=text_at(raw,p)[0]
        if t=='AddGlobalStats':d['value']=integer(-4)
    elif t=='GetGlobalStat':d['stat']=integer()
    elif t=='EndGame':d['won']=flag()
    elif t=='GetNeedValue':d.update(character=ref(),need=ref(12))
    elif t in ('Add','Subtract','Multiply','Divide'):
        n=integer()
        assert integer(4+4*n)==n
        d['kind']=VALUE_TYPES[integer(8+8*n)]
        d['values']=[number(8+4*n+4*i) if d['kind']=='Float' else integer(4+4*i) for i in range(n)]
        # The labels may repeat and some were edited from 1-based to 0-based.
        # Preserve the array index in the serialized input list.
        inputs,_=knob_lists(node)
        assert len(inputs)==n,(t,n,inputs)
        args=[]
        for j,inp in enumerate(inputs):
            src=resolve(inp,40)
            if src:
                assert src.script=='NodeOutput'
                args.append([resolve(src,0).id,src.name])
            else:args.append(None)
        d['args']=args
    elif t=='GetRandomRoundedValue':
        d.update(a=number(),b=number(4),floor=flag(8),scale=integer(12))
    elif t in ('RemoveConsumable','AddConsumable'):
        d.update(item=ref(4),amount=number(),show=flag(16))
    elif t in ('ModifyNeed','SetNeed'):
        d.update(need=ref(),amount=number(12),character=ref(16))
    elif t in ('AddStatus','RemoveStatus'):
        d.update(character=ref(4),status=ref(16),runEvent=flag())
    elif t in ('HasStatus','GetCharacterStatus','FilterOutWithoutStatus','FilterOutWithStatus'):
        d.update(character=ref(12),status=ref())
    elif t in ('SetTimeSinceRationing','GetTimeSinceRationing'):
        d.update(character=ref(),item=ref(12))
        if t.startswith('Set'):d['amount']=integer(24)
        else:d['dayShift']=flag(24)
    elif t in ('ShowVisual','HideVisual','IsVisualShown'):
        d.update(group=ref(),visual=ref(12))
        if t=='ShowVisual':
            sound,p=text_at(raw,24)
            if sound:d['sound']=sound
            term,p=text_at(raw,p)
            if term:d['term']=term
    elif t=='GetVisualId':d.update(visual=ref())
    elif t in ('GetVariable','SetVariable','IncrementIntVariable','DecrementIntVariable','ExecuteFunction',
               'ExecuteFunctionOnly','GetFunction','LockExpeditionDestination','AddGoal','FinishGoal',
               'RemoveActiveGoal','ActivateDeck','DeactivateDeck','IsDeckActive','GetRandomEventFromDeck',
               'DisableSystem','EnableSystem','UnlockAchievement','ProgressAchievement','UnlockMedal','IsGoalAchieved'):
        d['name']=ref()
        if t=='FinishGoal':d['achieved']=flag(12)
        if t=='ProgressAchievement':d['max']=integer(12)
        if t.endswith('Variable') and obj():d['kind']=obj().script.removeprefix('Global').removeprefix('Local').removesuffix('Variable')
    elif t in ('BreakItemLegacy','BreakItem','SRBreakItem','FixItem','DamageItemV2','AddItemVisual','RemoveItemVisual',
               'GetItem','IsItemDamaged','GetAvailableConsumable','GetAvailableConsumableV2','Consumable',
               'IsItemAvailable','GetTotalConsumption','RemoveExpeditionItem'):
        d['item']=ref()
        if len(raw)==16:d['show']=flag(12)
    elif t=='SetItemEnabled':d.update(item=ref(4),enabled=flag())
    elif t=='SetItemDurability':d.update(item=ref(),amount=integer(12))
    elif t=='UseItemWithDurability':d.update(item=ref(),min=integer(12),max=integer(16))
    elif t in ('GetCharacter','IsInGame','AddCrewMember','FilterOutCharacter','IsAlive','GetSoundSlotForCharacter','BreakCharacterV2'):
        d['character']=ref()
    elif t in ('GetCrew','GetCrewCountAdditionalFilters','GetRandomCrewMember'):
        d['filters']=dict(zip(('includeCaptain','liveOnly','excludeExpedition','excludeChoice','excludeInvisible'),
                               [flag(4*j) for j in range(5)]))
    elif t in ('GetItems','GetEnabledItems'):
        d.update(available=flag(),items=flag(4),remedies=flag(8),consumables=flag(12))
    elif t in ('Smaller','Greater','SmallerOrEqual','GreaterOrEqual','GetRandomValue'):
        d['kind']=VALUE_TYPES[integer(16)]
        d.update(a=number(8) if d['kind']=='Float' else integer(),b=number(12) if d['kind']=='Float' else integer(4))
    elif t=='ChangeSign':
        d['kind']=VALUE_TYPES[integer(8)]
        d['value']=number(4) if d['kind']=='Float' else integer()
    elif t=='Chance':
        d['weights']=[integer(4+4*i) for i in range(integer())]
        assert len(d['weights'])==len(q['links'])
    elif t in ('PlaySoundWithPriority','PlaySoundV2','SetSoundSlotEvent'):
        d['sound'],p=text_at(raw,0)
        if t=='SetSoundSlotEvent':d['slot']=ref(p)
        else:
            d.update(volume=number(p),pan=number(p+4),pitch=number(p+8))
            if t=='PlaySoundWithPriority':d['priority']=integer(-4)
    elif t=='Switch':
        d['kind']=q['strings'][-1]
        p=44
        for item in ('String','Int','Character','Item','CharacterStatusConnection'):
            count=integer(p);p+=4
            values=[]
            for j in range(count):
                if item=='String':
                    val,p=text_at(raw,p)
                elif item=='Int':
                    val=integer(p);p+=4
                else:
                    val=ref(p);p+=12
                values.append(val)
            if item==d['kind']:d['values']=values
        _,outputs=knob_lists(node)
        d['ports']=[port.name for port in outputs if port.name not in ('Result','Default')]
    elif t in ('Equal','NotEqual'):
        d['kind']=kind=VALUE_TYPES[integer(-12)]
        values={'Bool':[flag(0),flag(4)],'Int':[integer(8),integer(12)],'Float':[number(24),number(28)]}
        if t=='Equal':
            values.update(Character=[ref(56),ref(68)],Item=[ref(80),ref(92)],CharacterStatusConnection=[ref(32),ref(44)])
        d['a'],d['b']=values[kind]
        d['compare']=d['b']
    elif t=='ForceSkinUse':d.update(name=ref(),skin=ref(12))
    elif t=='DisplaySprite':d.update(name=ref(),priority=integer(12))
    return d


def deck_table(db):
    decks={}
    lists={}
    for r in db.bytype['Deck']:
        b=r.body;guid,p=text_at(b,0)
        count=i32(b,p+4)
        entry=decks[r.name]=dict(**address(r),probability=f32(b,p),entries=[])
        assert len(b)==p+20+count*20
        for i in range(count):
            offset=p+8+20*i
            target=resolve(r,offset)
            assert target and target.script=='SurvivalEvent',(r,i)
            entry['entries'].append([key(target),f32(b,offset+12),bool(i32(b,offset+16))])
    for r in db.bytype['DeckList']:
        lists[r.name]=[key(resolve(r,4+12*i)) for i in range(i32(r.body,0))]
    return decks,lists


def constants(db,locale):
    sprites={}
    for kind in ('ConsumableActionCondition','ItemActionCondition'):
        for r in db.bytype[kind]:
            consumable=kind.startswith('Consumable')
            p=-20 if consumable else -12
            sprites[r.name]=dict(**address(r),item=key(resolve(r,p)),amount=f32(r.body,-8) if consumable else 1,
                                 sprite=key(resolve(r,text_at(r.body,0)[1])),
                                 term=next((s for s in text_chunks(r.body) if s in locale),None))
    decks,deck_lists=deck_table(db)
    mission=db.find('SurvivalMission','Mission')
    initial=resolve(mission,-76)
    deck_list=resolve(mission,-48)
    assert initial.script=='ReportEvent' and deck_list.script=='DeckList'
    persistent=[];defaults={}
    for script,rows in db.bytype.items():
        if not (script.startswith('Global') and script.endswith('Variable')):continue
        kind=script.removeprefix('Global').removesuffix('Variable')
        for r in rows:
            b=r.body;p=text_at(b,0)[1];save=resolve(r,p)
            if save and save.name=='GlobalGameData':persistent.append(r.name)
            a=p+16
            if kind=='List':value=[]
            elif kind in ('Item','Character'):value=key(resolve(r,a))
            elif kind=='String':value=text_at(b,a)[0]
            elif kind=='Int':value=i32(b,a)
            elif kind=='Bool':value=bool(i32(b,a))
            elif kind=='Float':value=f32(b,a)
            else:continue
            defaults[r.name]=value
    processing=[]
    for r in db.bytype['CustomEndOfDayProcessingRegistrationData']:
        processing.append(dict(**address(r),name=key(resolve(r,-12)),slot=i32(r.body,-20),priority=i32(r.body,-16)))
    return dict(initial=key(initial),startDecks=key(deck_list),decks=decks,deckLists=deck_lists,sprites=sprites,
                persistent=sorted(persistent),defaults=defaults,processing=processing,goals={})


def export(output):
    db=Database()
    locale=read(WORK/'zh-CN.json')
    config=constants(db,locale)
    raw={};runtime={};counts=Counter()
    for kind in KINDS:
        for record in db.bytype[kind]:
            name=key(record)
            assert name not in runtime,name
            count,details=canvas_data(record,locale)
            data=nodes(db,record.name,record) if count else {}
            raw[name]=dict(**details,nodes=data)
            slim={k:v for k,v in details.items() if k not in ('path','guid')}
            graph={}
            for pid,q in data.items():
                try:graph[pid]=decode(record,pid,q)
                except Exception:
                    print(record,pid,q)
                    raise
            for pid,q in graph.items():
                for _,target,_ in q['links']:assert target in graph,(name,pid,target)
            runtime[name]=dict(**slim,nodes=graph)
            if kind=='Goal' and details.get('term'):config['goals'][name]=details['term']
            counts[kind]+=1
    for name,record in runtime.items():
        for target in record.get('conditions',[]):assert target in runtime,(name,target)
        for node in record['nodes'].values():
            if node['type'] in ('ScheduleV2','ScheduleV3','Deschedule','WasEventExecuted','WasExpeditionExecuted','IsEventScheduleV2'):
                assert not node['target'] or node['target'] in runtime,(name,node)
    dump(output/'graphs.json',raw,False)
    dump(output/'events.json',runtime,False)
    dump(output/'event-config.json',config,False)
    print(len(runtime),'canvases,',sum(len(v['nodes']) for v in runtime.values()),'nodes,',len(config['decks']),'decks')
    print(dict(counts))


if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('--out',type=Path,default=DATA)
    export(parser.parse_args().out)
