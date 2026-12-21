"""Compile the serialized decisions, numeric defaults and item definitions for the web game.

Keep path IDs and the original graph links in the public JSON.  References in the
executable subset are read at the actual serialized field, never by looking for a
matching byte sequence anywhere in a node.
"""
from common import DATA,WORK,read,dump
from graph import Database, nodes, text_chunks, i32, f32, resolve
import struct, re

STORY = 'RescueRadio RescueMission11 RescueMission21 RescueMission31 RescueMission12 RescueMission22 RescueMission32 RescueMissionHarmonica RescueMission13 RescueTime RebuildCall RebuildMeet RebuildRescue1 RebuildRescue2 RebuildSharing RebuildPlace RebuildLocation RebuildHeal RebuildFun RebuildRoach RebuildSchool RebuildEnd'.split()
REGULAR = 'VisitorsTraders1 VisitorsTraders2 VisitorsTraders3 ARat Rodents GiftGood VisitorsWanderer VisitorsCoconuts SecretRoom NedsSafe BehindMap TooQuiet VisitorsMutant1 VisitorsMutant2 Fishcase Trapcase Stench Mushroom LostAmmo Noises Washing VisitorsWolverines PipeMalfunction RadioBroadcast1 RadioBroadcast2 VisitorsBeggar VisitorsDoctors FixGasmask FixFirstAid FixTorch FixMap FixRifle MissingFamily VisitorBob RadioProblems Insomnia'.split()
SPECIAL = 'FakeRescueTime InvasionAssault CounterAttack ExpeditionInjury2 ExpeditionInjury3 ExpeditionInjury4'.split()
AUX = '''VisitorsDoctorsPE VisitorsBeggarPE Function_IntroductionAddExtraItems
Function_IntroductionAddSuitcaseItems Function_ConfigScheduleStorylines
Function_ConfigAddPeopleToShelter Function_ConfigAddItemsToShelter Function_ConfigSetDifficultyValues
Function_ConfigInitializeCharacterNeedLevels Function_IntroductionPrintSurvivorsAssessment
Function_IntroductionPrintStockAssessment Function_CheckVitals Function_EndgameConditionCheck
Function_ExpeditionAbsenceBehavior Function_ExecuteEndingAbsence OnEvaluateCharacterReturn
Function_ExpeditionInitializeBonusChance Function_ExpeditionEvaluateCharacterReturn
Function_ExpeditionBanditBehavior Function_ExpeditionUpdateCharacter EndgameDirector
ScavengeEvent EndingDirector SetProperEndgame Function_SetSick Function_UpdateHunger
Function_UpdateThirst Function_UpdateEnergy Function_UpdateHealth Function_UpdateSanity Function_UpdateFatigue
Function_ExpeditionConsumeProtection Function_ExpeditionItems ExpeditionAmmo ExpeditionBugspray ExpeditionCards
ExpeditionCheckers ExpeditionHarmonica ExpeditionPadlock ExpeditionRadio Function_ExpeditionBreakItems
MarkItemsToDestroyOnExpedition Function_ExpeditionPrintOnReturnText Function_ExpeditionReturnPrintAutoEnd
Function_ExpeditionPrintDamagedItems Function_ExpeditionTryToScheduleInjury Function_UpdateCharacterStatuses
OnExpeditionStart CharacterReturned CharacterLost'''.split()
EVIDENCE = '''EndingDirector EndgameDirector SetProperEndgame IntroductionEvent ScavengeEvent
Function_IntroductionPrintStockAssessment Function_IntroductionPrintSurvivorsAssessment
Function_ExpeditionAbsenceBehavior GetCrewCountAwayIncluded Function_ExecuteEndingAbsence
Function_CheckVitals Function_UpdateHunger Function_UpdateThirst Function_UpdateHealth
Function_UpdateEnergy Function_UpdateFatigue Function_UpdateSanity NeedsDirector
Function_SetCharacterTimeouts Function_SwitchCharacterTimeouts Function_SwitchCharacterNeedLevels
Function_ExpeditionInitializeBonusChance Function_ExpeditionUpdateCharacter Function_ExpeditionBreakItems
Function_ExpeditionEvaluateCharacterReturn Function_ExpeditionGetRandomDestination CharacterReturned
Function_ExpeditionBanditBehavior Function_ExpeditionItems Function_ExpeditionConsumeProtection
OnExpeditionStart OnEvaluateCharacterReturn CharacterLost ExpeditionDirector AddExpeditionItem
PrintOnEnterText_DeadHungry PrintOnEnterText_DeadThirsty PrintOnEnterText_DeadSick
PrintOnEnterText_DeadExpedition PrintOnEnterText_DeadGeneric Function_SetSick
FalloutDirector FalloutEnd ConfigurationEvent DeckDirector GetRandomPossibleToAddItem
Function_ConfigScheduleEvents MarkItemsToDestroyOnExpedition SetCapturedCharacterAlive'''.split()


def address(r):
    return dict(source=r.base,id=r.id)


def expedition_table(db,locale,evidence):
    """Trace DefaultDestinations → destination → ExpeditionEvent → CharacterReturned.

    Several locations have extra translations never wired to the return prompt.
    Preserve repeated strings and explicit ordering from the original input ports.
    """
    config=db.find('DefaultDestinations','ExpeditionDestinationList')
    constant=next(v for v in read(DATA/'constants.json') if v['index']==6136)
    threshold=constant['values']['ACTIVE_DESTINATIONS_THRESHOLD_TO_ACTIVATE_INACTIVE_DESTINATIONS']
    pos=4+((i32(config.body,0)+3)&~3)
    count=i32(config.body,pos);pos+=4
    result={};keys={}
    for _ in range(count):
        offset=pos
        destination=resolve(config,pos);pos+=12
        assert destination.script=='ExpeditionDestination'
        requirements={}
        for attr in ('characters','statuses'):
            length=i32(config.body,pos);pos+=4
            requirements[attr]=[resolve(config,pos+12*i).name for i in range(length)]
            pos+=12*length
        tutorial=i32(config.body,pos);pos+=4
        if tutorial:continue
        event=resolve(destination,-52)
        assert event.script=='ExpeditionEvent' and event.name==destination.name
        graph=nodes(db,event.name,event)
        assert event.name not in evidence
        evidence[event.name]=dict(**address(event),script=event.script,nodes=graph)
        inputs={(other,port):pid for pid,n in graph.items() for _,other,port in n['links']}
        returned,=[pid for pid,n in graph.items() if n.get('refs')==['CharacterReturned']]
        fn=graph[inputs[returned,'Destination']]
        assert fn['type']=='GetFunctionNode'
        key,=fn['refs']
        summary=graph[inputs[returned,'ExpeditionHistoryText']]['strings'][0]
        desc=inputs[returned,'ExpeditionDescription']
        paths=[desc] if graph[desc]['type']=='GetTextNode' else [
            v for (target,port),v in sorted(inputs.items()) if target==desc and port.startswith('Term ')]
        descriptions=[graph[pid]['strings'][0] for pid in paths]
        assert descriptions and all(locale[t] for t in [summary,*descriptions]),key
        assert key not in result
        result[key]=dict(**address(destination),event=event.name,offset=offset,**requirements,
                         minDays=resolve(event,-32).name,maxDays=resolve(event,-20).name,
                         descriptions=descriptions,summary=summary)
        keys[destination.name]=key
    assert pos+24==len(config.body)
    return result,dict(**address(config),threshold=threshold,
        special=keys[resolve(config,pos).name],status=resolve(config,pos+12).name)


def globals_table(db):
    result={}
    for kind in ['Int','Float','Bool']:
        for r in db.bytype['Global'+kind+'Variable']:
            raw=r.body
            at=4+((i32(raw,0)+3)&~3)+16
            value,other=struct.unpack_from({'Int':'<ii','Float':'<ff','Bool':'<??'}[kind],raw,at)
            if kind=='Float':value,other=round(value,7),round(other,7)
            result[r.name]=dict(**address(r),type=kind,offset=at,value=value,second=other)
    return dict(sorted(result.items()))


def config(db,locale):
    setup=db.find('Scavenge','GameSetup');hands=next(r for r in db.bytype['HandsController'] if r.base=='level2')
    slots,=db.bytype['RemasterItemsSlotsController']
    slot_count=i32(slots.body,0)
    equipment=dict(**address(slots),capacity=slot_count,suitcase=resolve(slots,4+12*slot_count+24).name,
                   special=resolve(slots,-12).name)
    icons={a['name']:a['file'] for a in read(WORK/'atlases.json')}
    count=i32(setup.body,192);assert count==i32(setup.body,616)==35
    spawns=[];items={}
    for n in range(count):
        prefab=resolve(setup,196+n*12);ctrl=resolve(setup,620+n*12)
        r,= [ref for at,ref in ctrl.refs() if ref.script=='ScavengeItem']
        key=next(text_chunks(ctrl.body))
        is_char=key.startswith('name_')
        term=('UI/Character/' if is_char else 'UI/Item/')+key
        assert locale[term]
        spawns.append(r.name)
        items[r.name]=dict(**address(r),term=term,character=is_char,weight=i32(r.body,-28),
            icon=icons[resolve(r,-24).name],menuIcon=icons[resolve(r,-12).name],
            prefab=dict(**address(prefab),name=prefab.name),controller=address(ctrl))
    speeds={}
    for r in db.bytype['ThirdPersonController']:
        if r.base!=setup.base: continue
        obj=r.resolve(*struct.unpack_from('<iq',r.data,0));who={'Dolores':'Mom','TedIOS':'Dad'}[obj.name]
        speeds[who]=dict(**address(r),scavenge=round(f32(r.body,40),3),explore=round(f32(r.body,52),3))
    levels=[]
    for r in sorted(db.bytype['DifficultyLevel'],key=lambda r:i32(r.body,36)):
        index=i32(r.body,36);suffix=r.name.split('_')[-1];p=1048+104*index
        terms=[s for s in text_chunks(r.body) if s in locale]
        ranges={}
        for resource in ('FamilyMembers','WaterSupply','FoodSupply'):
            key='Menu/Main/Difficulty/'+suffix+'/'+resource
            values=[int(x) for x in re.findall(r'[0-9]+',locale[key])]
            ranges[resource]=[min(values),max(values)]
        levels.append(dict(**address(r),index=index,name=suffix,term=terms[0],description=terms[1],
                    explore=i32(setup.body,p),scavenge=i32(setup.body,p+4),survival=ranges))
    constants=next(x for x in read(DATA/'constants.json') if x['index']==6162)
    goals={r.name:next((s for s in text_chunks(r.body) if s in locale),None) for r in db.bytype['Goal'] if r.name.startswith(('GoalTwins','GoalArmy'))}
    return dict(setup=address(setup),hands=dict(**address(hands),capacity=i32(hands.body,0)),items=items,
        speeds=speeds,spawns=spawns,difficulty=levels,serving=constants['values']['SERVING_SIZE'],equipment=equipment,
        goals=goals,story=STORY,regular=REGULAR,special=SPECIAL)


def decode(db,r,pid,n,locale):
    t=n['type'].replace('Node','');raw=bytes.fromhex(n.get('data',''))
    def ref(at=0):
        if len(raw)<at+12:return None
        q=r.resolve(*struct.unpack_from('<iq',raw,at))
        if not q or not q.name:return None
        return q.name
    d=dict(type=t,links=n['links'])
    strings=n.get('strings',[])
    if 'value' in n:d['value']=n['value']
    if strings and strings[0] in locale:d['term']=strings[0]
    if t in ('SRGetItemResultOption','SRDisplayChooseItem'):
        stride=16 if t.startswith('SRGet') else 12
        d['items']=[ref(i*stride) for i in range(4)]
        if stride==16:d['use']=[bool(raw[i*16+12]) for i in range(4)]
    elif t in ('ScheduleV2','ScheduleV3'):
        d.update(target=ref() or r.name,min=i32(raw,12),max=i32(raw,16))
    elif t=='IsEventScheduleV2':d['target']=ref()
    elif t in ('Deschedule','WasEventExecuted'):d['target']=ref() or r.name
    elif t=='Repeat':d['count']=i32(raw,0)
    elif t=='IsRemediumRationed':d.update(item=ref(),character=ref(12))
    elif t=='GetInputValue':d['name']=strings[0]
    elif t=='EndGame':d['won']=bool(raw[0]) if raw else False
    elif t=='GetNeedValue':d.update(character=ref(),need=ref(12))
    elif t in ('Add','Subtract','Multiply','Divide'):
        count=i32(raw,0);assert i32(raw,4+4*count)==count
        kind=d['kind']=strings[-1]
        d['values']=[round(f32(raw,8+4*count+4*i),7) if kind=='Float' else i32(raw,4+4*i) for i in range(count)]
    elif t=='GetRandomRoundedValue':d.update(a=round(f32(raw,0),7),b=round(f32(raw,4),7),scale=i32(raw,12))
    elif t in ('RemoveConsumable','AddConsumable'):
        d.update(item=ref(4),amount=f32(raw,0))
    elif t in ('ModifyNeed','SetNeed'):
        d.update(need=ref(),amount=round(f32(raw,12),6),character=ref(16))
    elif t in ('AddStatus','RemoveStatus'):
        d.update(character=ref(4),status=ref(16))
    elif t in ('HasStatus','GetCharacterStatus'):
        d.update(character=ref(12),status=ref())
    elif t in ('SetTimeSinceRationing','GetTimeSinceRationing'):
        d.update(character=ref(),item=ref(12),amount=i32(raw,24) if len(raw)>=28 else 0)
    elif t in ('ShowVisual','GetVisualId'):
        d.update(visual=ref(12) if t=='ShowVisual' else ref())
    elif t in ('GetVariable','SetVariable','IncrementIntVariable','DecrementIntVariable','ExecuteFunction','GetFunction','LockExpeditionDestination','AddGoal','FinishGoal','RemoveActiveGoal'):
        d['name']=ref()
    elif t in ('BreakItemLegacy','SRBreakItem','FixItem','DamageItemV2','AddItemVisual','RemoveItemVisual','GetItem','IsItemDamaged','GetAvailableConsumable','GetAvailableConsumableV2','Consumable','IsItemAvailable'):
        d['item']=ref()
    elif t=='SetItemEnabled':d.update(item=ref(4),enabled=bool(raw[0]))
    elif t in ('SetItemDurability','UseItemWithDurability'):d.update(item=ref(),amount=i32(raw,12))
    elif t=='RemoveExpeditionItem':d.update(item=ref())
    elif t in ('GetCharacter','IsInGame','AddCrewMember','FilterOutCharacter'):d['character']=ref()
    elif t in ('Smaller','Greater','SmallerOrEqual','GreaterOrEqual','GetRandomValue'):
        if len(raw)>=20:
            is_float=i32(raw,16)==1
            d.update(a=f32(raw,8) if is_float else i32(raw,0),b=f32(raw,12) if is_float else i32(raw,4))
            if t=='GetRandomValue':d['kind']='Float' if is_float else 'Int'
    elif t=='Chance':
        # Printed port values are normalized by the editor. Three equal outcomes
        # are serialized as 33/33/33 but the port reports 33.33334%.
        d['weights']=[float(a.rstrip('%')) for a,_,_ in n['links'] if a.endswith('%')]
    elif t in ('PlaySoundWithPriority','SetSoundSlotEvent') and strings:d['sound']=strings[0]
    elif t=='Switch' and strings:
        kind=d['kind']=strings[-1]
        if kind=='Int':
            count=i32(raw,44);at=56+4*count
            assert i32(raw,at)==count
            d['values']=[i32(raw,at+4+4*i) for i in range(count)]
        if kind in ('Item','Character'):
            count=i32(raw,44)-1
            at=72+8*count+(4+12*count if kind=='Item' else 0)
            assert i32(raw,at-4)==count
            d['values']=[ref(at+i*12) for i in range(count)]
            assert all(d['values'])
    elif t=='Equal':d['compare']=ref(68) or i32(raw,12)
    elif t=='String' and strings:d['value']=strings[0]
    return d


def export():
    db=Database();locale=read(WORK/'zh-CN.json');config_data=config(db,locale)
    variables=globals_table(db);dump(DATA/'variables.json',variables)
    evidence={};runtime={}
    dests=sorted(r.name for r in db.bytype['NodeFunction'] if r.name.startswith('Destination_') and 'Tutorial' not in r.name)
    events=STORY+REGULAR+SPECIAL+AUX+dests
    for name in dict.fromkeys(events+EVIDENCE):
        rec=db.find(name);g=nodes(db,name);assert g,name
        evidence[name]=dict(**address(rec),script=rec.script,nodes=g)
        if name not in events:continue
        graph={i:decode(db,rec,i,v,locale) for i,v in g.items()}
        for i,v in graph.items():
            for a,b,c in v['links']:assert b in graph,(name,i,b)
        runtime[name]=dict(**address(rec),nodes=graph)
    destinations,config_data['destinationList']=expedition_table(db,locale,evidence)
    assert set(destinations)==set(dests)
    config_data['destinations']=destinations
    dump(DATA/'gameplay.json',config_data);dump(DATA/'graphs.json',evidence,False);dump(DATA/'events.json',runtime,False)
    print('Tables',len(variables),'variables,',len(runtime),'runtime graphs,',len(evidence),'source graphs,',len(destinations),'destinations')
    print('Difficulty',[(v['name'],v['explore'],v['scavenge']) for v in config_data['difficulty']])
    print('Missing destination descriptions',[n for n,d in destinations.items() if not d['descriptions']])

if __name__=='__main__':export()
