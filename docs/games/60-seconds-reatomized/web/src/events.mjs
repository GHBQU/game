import {pickFromDeck} from './event-scheduler.mjs';

// Unity serializes the item as Handbook. The inventory and art use HandBook.
export const itemKey=value=>value==='Handbook'?'HandBook':value;
const eventPorts=new WeakMap();
function inputsFor(graph) {
  if (eventPorts.has(graph)) return eventPorts.get(graph);
  const map={};
  for (const [id,n] of Object.entries(graph)) {
    for (const [out,dest,port] of n.links) (map[dest]??={})[port]=[id,out];
  }
  eventPorts.set(graph,map);
  return map;
}

function endingKey(name,args,won) {
  if (name==='SetProperEndgame') {
    for(const ending of ['Army','Twins','Agent','Doctor','CatLady','Metagame']) {
      if(args['is'+ending+'End']) return ending.toLowerCase();
    }
  }
  if (name==='Function_EndgameConditionCheck') return 'dead';
  if (name==='Function_ExecuteEndingAbsence'||name.startsWith('Absence')) return 'absence';
  if (name==='InitialEvent'||name==='ConfigurationEvent') return won?'safe':'late';
  if (name.startsWith('CatDomEnd')) return 'catdom';
  if (name.startsWith('CatLadyEnd')) return 'catlady';
  if (name.startsWith('Invasion')||name==='FakeRescueTime') return 'raiders';
  return name;
}

export function execute(game,name,phase,answer=null,args={}) {
  const spec=game.data.events[name], graph=spec?.nodes;
  const response={terms:[],lines:[],history:[],choices:[],amounts:{},sounds:[],visual:'',kind:'',path:[],calls:[],out:{}};
  if (!graph) return response;
  const start=Object.keys(graph).find(id=>graph[id].type===phase);
  if (!start) return response;
  const s=game.s, inputs=inputsFor(graph), results={}, spriteDefs=game.data['event-config'].sprites;
  const outgoing=(id,key)=>graph[id].links.find(([p])=>p.trim()===key)?.[1];
  const input=(id,label,fallback)=>{
    const link=inputs[id]?.[label];
    return link?value(...link):fallback;
  };
  const property=(id,label)=>itemKey(input(id,label,graph[id].item));
  const who=id=>input(id,'Character',graph[id].character??args.Character??args.StatusCharacter);
  const choice=(id,prefix,standard)=>standard.map((v,i)=>itemKey(input(id,prefix+' '+(i+1),v)));
  const connected=id=>Object.keys(inputs[id]||{}).filter(key=>/^[A-Z]$/.test(key));
  const valuesOf=(id,prefix)=>Object.keys(inputs[id]||{}).filter(p=>p.startsWith(prefix))
    .sort((a,b)=>Number(a.slice(prefix.length))-Number(b.slice(prefix.length))).map(p=>input(id,p));
  const range=(lo,hi)=>hi<=lo?lo:game.integer(lo,hi-1);
  function value(id,port) {
    const n=graph[id], get=(k,d)=>input(id,k,d);
    if (Object.hasOwn(results[id]||{},port)) return results[id][port];
    switch(n.type) {
      case 'Bool':case 'Float':case 'Int':case 'String':return n.value;
      case 'GetCharacterParameter':case 'GetInputValue':return args[n.name]??({Int:0,Float:0,Bool:false,String:''})[n.kind]??null;
      case 'GetCurrentDay':return s.day;
      case 'GetCaptain':return s.player;
      case 'GetExpeditionCharacter':return s.trip?.person;
      case 'GetTimeSinceRationing':return s.people[who(id)]?.[n.item==='Water'?'dry':'fast']||0;
      case 'IsRemediumRationed':return !!s.draft[n.item]?.includes(who(id));
      case 'GetNeedValue':return s.people[who(id)]?.[n.need]??0;
      case 'IsInGame':return !!s.people[who(id)];
      case 'IsAlive':return !!s.people[who(id)]&&!s.people[who(id)].dead;
      case 'BreakCharacterV2':return s.player===who(id);
      case 'IsSomeoneOnExpedition':case 'IsExpeditionOngoing':return !!s.trip;
      case 'IsGameFinished':return port==='Is Won'?!!(response.won||s.ending?.success):!!(response.ending||s.ending);
      case 'IsEventScheduleV2': {
        const target=get('Event',n.target);
        return (n.includeToday&&s.event?.name===target)||s.schedule.some(e=>e.name===target&&(n.includeToday||e.due>s.day));
      }
      case 'WasEventExecuted':case 'WasExpeditionExecuted': {
        const previous=s.executed[n.target];
        return port==='Was Successful'?!!previous?.success:!!previous;
      }
      case 'IsNull':return get('Object')==null;
      case 'GetRandomValue':case 'GetRandomRoundedValue': {
        const lo=get('Min',n.a), hi=get('Max',n.b);
        if(n.kind==='Int')return range(lo,hi);
        const v=Math.fround(lo+(hi-lo)*game.random());
        if (!n.scale) return v;
        const scaled=Math.fround(v*n.scale);
        return Math.fround((n.floor?Math.floor(scaled):Math.ceil(scaled))/n.scale);
      }
      case 'IntToFloat':return Math.fround(get('Value',0));
      case 'FloatToInt': {
        const value=get('Value',0), lo=Math.floor(value);
        return value-lo===.5&&lo%2===0?lo:Math.round(value);
      }
      case 'ChangeSign':return -get('Value ',n.value);
      case 'IsListEmpty':case 'ExecuteIfListEmpty':return !get('List')?.length;
      case 'Count':return get('List')?.length||0;
      case 'Add':case 'Multiply':case 'Divide':case 'Subtract': {
        const values=n.args.map((link,i)=>link?value(...link):n.values[i]);
        // A final blank editor port is ignored by Divide/Multiply, even if
        // its serialized default is zero. All preceding slots count.
        if ((n.type==='Multiply'||n.type==='Divide')&&values.at(-1)===0&&!n.args.at(-1)) values.pop();
        return values.reduce((a,b)=>Math.fround(n.type==='Add'?a+b:n.type==='Subtract'?a-b:n.type==='Divide'?a/b:a*b));
      }
      case 'GetText':return n.term;
      case 'GetRandomText':return game.pick(valuesOf(id,'Term ').filter(Boolean));
      case 'GetRandomVisualId':return game.pick(valuesOf(id,'VisualId ').filter(Boolean));
      case 'GetVariable':case 'SetVariable':case 'IncrementIntVariable':case 'DecrementIntVariable':return game.variable(n.name);
      case 'GetVisualId':return n.visual;
      case 'GetCharacter':return n.character;
      case 'GetCharacterStatus':return n.status;
      case 'GetFunction':return n.name;
      case 'GetCrew':return game.filterCrew(n.filters);
      case 'FilterOutCharacter':return (get('Characters')||[]).filter(k=>k!==get('Filtered out character',n.character));
      case 'FilterOutWithStatus':case 'FilterOutWithoutStatus':
        return (get('Characters')||[]).filter(k=>game.has(k,n.status)===(n.type==='FilterOutWithoutStatus'));
      case 'GetCrewCountAdditionalFilters':return game.filterCrew(n.filters).length;
      case 'GetItems':case 'GetEnabledItems':return game.filterItems(n,n.type==='GetEnabledItems');
      case 'GetEmptyList':return [];
      case 'GetListElement':return get('List')?.[get('Element index',n.count)];
      case 'IntList':case 'TermList':return valuesOf(id,'Value ');
      case 'ListDifference': {
        const b=get('List 2')||[];
        return (get('List 1')||[]).filter(v=>!b.includes(v));
      }
      case 'GetExpeditionItems':return s.trip?.gear||[];
      case 'GetItem':case 'Consumable':return itemKey(n.item);
      case 'GetAvailableConsumable':case 'GetAvailableConsumableV2': {
        const key=property(id,'Consumable');
        if(port==='Planned consumption')return (s.draft[key]?.length||0)*(game.spec(key)?.serving??1);
        return s.stock[key]||0;
      }
      case 'GetTotalConsumption':return s.stats[n.item.toLowerCase()]||0;
      case 'GetYesNoStats':return n.value?s.stats.yes:s.stats.no;
      case 'GetExpeditionTime':return s.trip?(port==='Left Days'?s.trip.duration-s.trip.elapsed:s.trip.elapsed):0;
      case 'SRGetCharacterResult':case 'SRGetItemResultOption':case 'GetItemResultOption':return answer==='no'?null:answer;
      case 'CastToItem':case 'CastToCharacter':case 'CastToStatus':return get('Object');
      case 'HasStatus':return game.has(who(id),get('Status',n.status));
      case 'IsVisualShown':return n.visual?s.visuals[n.group]===n.visual:!!s.visuals[n.group];
      case 'IsItemDamaged':return !!s.broken[property(id,'Item')];
      case 'BreakItem':case 'BreakItemLegacy':case 'SRBreakItem':case 'IsItemAvailable': {
        const key=property(id,'Item');
        if (port==='Is On Expedition') return game.carried(key);
        if (port==='Durability') return game.durability(key);
        if (port==='Is damage') return !!s.broken[key];
        if (port==='Icon Term') return game.data.items[key]?.term;
        if (port==='Is max level') return game.durability(key)>=100;
        return game.owned(key);
      }
      case 'Negate':return !get('Value',n.value);
      case 'Or':return connected(id).some(key=>get(key));
      case 'And':return connected(id).every(key=>get(key));
      case 'Equal':case 'NotEqual': {
        const a=itemKey(get('Value 1',n.a)), b=itemKey(get('Value 2',n.b));
        return n.type==='Equal'?a===b:a!==b;
      }
      case 'Greater':return get('A',n.a)>get('B',n.b);
      case 'GreaterOrEqual':return get('A',n.a)>=get('B',n.b);
      case 'Smaller':return get('A',n.a)<get('B',n.b);
      case 'SmallerOrEqual':return get('A',n.a)<=get('B',n.b);
      case 'SurvivalEvent':return n.target;
      case 'GetRandomEventFromDeck':return pickFromDeck(game,n.name);
      case 'IsDeckActive':return s.deck.includes(n.name);
      case 'IsGoalAchieved':return !!s.achieved[n.name];
      case 'GetSoundSlotForCharacter':return who(id);
      case 'ExpeditionCount':return s.stats.trips;
      default:return undefined;
    }
  }

  function call(id,fn) {
    const params={};
    for (const key of Object.keys(inputs[id]||{})) {
      if(key!=='In'&&key!=='IN'&&key!=='Function')params[key]=input(id,key);
    }
    const nested=execute(game,fn,'Start',null,params);
    results[id]=nested.out;
    response.calls.push([fn,nested.path],...nested.calls);
    for (const key of ['terms','lines','history','sounds']) response[key].push(...nested[key]);
    for (const key of ['ending','won','title','jingle']) if(nested[key]!=null)response[key]=nested[key];
    if(nested.visual&&(!response.visual||nested.visual.startsWith('Bunker_Ending')))response.visual=nested.visual;
  }

  function flow(entry) {
    let id=entry;
    while(id!=null) {
      if (response.path.length>=8192)throw new Error('Cycle in '+name+' at '+id);
      response.path.push(Number(id));
      const n=graph[id], get=(p,d)=>input(id,p,d);
      let port='Out';
      switch(n.type) {
        case 'EndFlow':case 'EndCharacterReturnEvaluation':return;
        case 'OnStatus':port=args.onExpedition?'On Expedition':'Normal';break;
        case 'OnExpeditionEnd':port=args.returned?'Character Returned':'Character Lost';break;
        case 'SetConditionResult':response.condition=!!get('Result',n.value);return;
        case 'SetOutputValue':response.out[n.name]=get('Value');break;
        case 'SetEndGameText':response.title=get('Term',n.term);break;
        case 'SetDayTitle':s.dayTitle=n.term;break;
        case 'SetTooltipTerm':(s.tooltips??={})[n.slot]=get('Value to set',n.term);break;
        case 'SetSoundSlotEvent': {
          const slot=get('Sound slot',n.slot);
          (s.soundSlots??={})[slot]=n.sound;
          if(n.sound&&slot?.endsWith('Jingle')) response.jingle=n.sound;
          break;
        }
        case 'ExecuteIfListEmpty': {
          const empty=!get('List')?.length;
          results[id]={'Is Empty Bool':empty};port=empty?'Out Empty':'Out Not Empty';break;
        }
        case 'AddCrewMember':game.addMember(who(id));break;
        case 'Repeat': {
          const count=get('Repeats Amount',n.count);
          for(let i=0;i<count;i++)flow(outgoing(id,'Loop'));
          break;
        }
        case 'If': {
          const condition=!!get('Condition',n.value);
          results[id]={Result:condition};
          port=condition?'True':'False';break;
        }
        case 'Chance': {
          const total=n.weights.reduce((a,b)=>a+b,0),roll=Math.fround(game.random()*total);
          let sum=0,index=0;
          for(;index<n.weights.length-1;index++) if(roll<=(sum+=n.weights[index]))break;
          // Duplicate labels such as two 50% outputs need the serialized order.
          id=n.links[index]?.[1];continue;
        }
        case 'Foreach': {
          for(const element of [...(get('List')||[])]) {
            results[id]={Element:element};
            flow(outgoing(id,'Loop'));
          }
          port='End Loop';break;
        }
        case 'Switch': {
          const match=n.values.map(itemKey).indexOf(itemKey(get('Value')));
          port=match<0?'Default':n.ports[match];break;
        }
        case 'DisplayText':case 'DisplayTextV2':case 'DisplayTextV3':case 'DisplayTextIcon': {
          const term=get('Term',get('Icon Term',n.term));
          if(term) {
            const line={term,character:get('Character',n.character)||'',priority:get('Priority',get('Display Priority',n.priority||0))};
            const vars=get('Variables',valuesOf(id,'Var ')),terms=get('Terms');
            if(vars?.length)line.variables=vars;
            if(terms?.length)line.terms=terms;
            if(n.type==='DisplayTextIcon')Object.assign(line,{iconType:n.iconType,amount:get('Amount',n.amount)});
            response.terms.push(term);response.lines.push(line);
          }
          break;
        }
        case 'AddHistoryText': {
          const term=get('Term',n.term);
          if(term)response.history.push({term,day:get('Use Current Day',n.currentDay)?s.day:get('Day',n.day)});
          break;
        }
        case 'ShowVisual': {
          const visual=get('Visual Id to display',n.visual);
          if(visual) {
            s.visuals[n.group]=visual;
            if (!response.visual||visual.startsWith('Bunker_Ending')||n.group==='Doodles_OnAction')response.visual=visual;
          }
          break;
        }
        case 'HideVisual':delete s.visuals[n.group];break;
        case 'PlaySoundV2':case 'PlaySoundWithPriority':if(n.sound)response.sounds.push(n.sound);break;
        case 'DisplayYesNo':response.kind='yesno';response.choices=['yes','no'];return;
        case 'SRDisplayChooseItem':case 'DisplayChooseItem':
          response.kind='item';response.choices=choice(id,'Item',n.items).filter(Boolean);return;
        case 'DisplayChooseSprite':
          response.kind='item';
          for(const slot of n.sprites) {
            if(!spriteDefs[slot])continue;
            const {item,amount}=spriteDefs[slot];
            response.choices.push(itemKey(item));response.amounts[itemKey(item)]=amount;
          }
          return;
        case 'DisplayChooseCharacterV2':case 'DisplayChooseCharacter':
          response.kind='character';response.choices=choice(id,'Character',n.characters).filter(Boolean);return;
        case 'DisplayChooseCharacterList':response.kind='character';response.choices=get('Character list',[]);return;
        case 'GetYesNoResult':port=answer==='yes'?'Yes':'No';s.stats[port.toLowerCase()]++;break;
        case 'SRGetCharacterResult':case 'SRGetCharacterResultList': {
          const options=n.characters?choice(id,'Character',n.characters):get('CharacterList',[]);
          const index=answer?options.indexOf(answer):-1;
          port=index>=0?'Character '+(index+1):'No Choice';break;
        }
        case 'GetSpriteResult': {
          const source=graph[inputs[id]?.Result?.[0]];
          const index=answer?source.sprites.findIndex(k=>spriteDefs[k]?.item===answer):-1;
          results[id]={Choice:index};
          port=index>=0?'Choice '+(index+1):'No Choice';break;
        }
        case 'SRGetItemResultOption':case 'GetItemResultOption': {
          const options=choice(id,'Item',n.items);
          const index=answer?options.indexOf(answer):-1;
          if(index>=0&&n.use[index])game.useItem(answer);
          port=index>=0?'Item '+(index+1):'No Choice';break;
        }
        case 'GetRandomCrewMember': {
          const k=game.pick(game.filterCrew(n.filters));
          results[id]={'Crew member':k,'Member matching criteria found':!!k};break;
        }
        case 'GetRandomCharacterFromList':results[id]={Character:game.pick(get('Character list',[]))};break;
        case 'ExecuteFunction':call(id,n.name);break;
        case 'ExecuteFunctionOnly':call(id,get('Function',n.name));break;
        case 'AddToList':case 'RemoveFromList': {
          const list=get('List')||[];
          if(n.type==='AddToList') {
            list.push(get('Item to add'));results[id]={'List with addition':list};
          } else {
            const index=list.indexOf(get('Item to remove'));
            if(index>=0)list.splice(index,1);
            results[id]={'List with removal':list};
          }
          break;
        }
        case 'AddConsumable':case 'RemoveConsumable': {
          const amount=get('Amount',n.amount);
          if(game.change(property(id,'Consumable'),n.type==='AddConsumable'?amount:-amount)&&name==='AddExpeditionItem')s.stats.found++;
          break;
        }
        case 'SetItemEnabled': {
          const key=property(id,'Item');
          if(n.enabled)game.disabled.delete(key);else game.disabled.add(key);
          break;
        }
        case 'AddItemVisual':case 'RemoveItemVisual':
          if(game.change(property(id,'Item'),n.type==='AddItemVisual'?1:-1)&&name==='AddExpeditionItem')s.stats.found++;
          break;
        case 'DamageItemV2':game.damage(property(id,'Item'));break;
        case 'UseItemWithDurability':game.useItem(property(id,'Item'),range(n.min,n.max));break;
        case 'SetItemDurability':game.setDurability(property(id,'Item'),n.amount);break;
        case 'RemoveExpeditionItem': {
          const key=property(id,'Item');
          if(game.carried(key)) {
            s.trip.gear=s.trip.gear.filter(k=>k!==key);
            if(!game.spec(key)?.serving)game.change(key,-1);
          }
          break;
        }
        case 'FixItem':game.fix(property(id,'Item'));break;
        case 'SetVariable':s.vars[n.name]=get('Data');break;
        case 'IncrementIntVariable':s.vars[n.name]=game.variable(n.name)+1;break;
        case 'DecrementIntVariable':s.vars[n.name]=game.variable(n.name)-1;break;
        case 'AddStatus':case 'RemoveStatus': {
          const k=who(id),status=get('Status',n.status),adding=n.type==='AddStatus';
          if(game.status(k,status,adding)&&n.runEvent)game.onStatus(k,status,adding?'enter':'exit');
          break;
        }
        case 'SetTimeSinceRationing': {
          const person=s.people[who(id)];
          if(person)person[n.item==='Water'?'dry':'fast']=n.amount;
          break;
        }
        case 'ModifyNeed':case 'SetNeed': {
          const c=s.people[who(id)];
          if(c)game.setNeed(c,n.need,n.type==='ModifyNeed'?c[n.need]+get('Change amount',n.amount):get('Value to set',n.amount));
          break;
        }
        case 'ScheduleV2':case 'ScheduleV3':case 'Reschedule': {
          const min=get('Min',n.min),max=get('Max',n.max),days=range(min,max);
          const options={min,max,force:n.force,ignore:n.ignore};
          if(n.type==='Reschedule') {
            if(args.scheduled)response.retry={...options,days};
            return;
          }
          game.schedule(get('Event',n.target),days,options);break;
        }
        case 'Deschedule': {
          const target=get('Event',n.target);
          s.schedule=s.schedule.filter(x=>x.name!==target);break;
        }
        case 'ActivateDeck':if(!s.deck.includes(n.name))s.deck.push(n.name);break;
        case 'DeactivateDeck':s.deck=s.deck.filter(k=>k!==n.name);break;
        case 'AddGoal':if(!s.goals.includes(n.name))s.goals.push(n.name);break;
        case 'FinishGoal':case 'RemoveActiveGoal':
          if(n.type==='FinishGoal')s.achieved[n.name]=n.achieved;
          s.goals=s.goals.filter(x=>x!==n.name);break;
        case 'EnableSystem':case 'DisableSystem':s.systems[n.name]=n.type==='EnableSystem';break;
        case 'LockExpeditionDestination':if(!s.visited.includes(n.name))s.visited.push(n.name);break;
        case 'SkipDays':s.skipDays=get('Days To Skip',n.count);break;
        case 'UnlockAchievement':case 'UnlockMedal':(s.unlocks??={})[n.name]=true;break;
        case 'ProgressAchievement':(s.progress??={})[n.name]=get('Progress',0);break;
        case 'AddGlobalStats':s.stats[n.name]=(s.stats[n.name]||0)+n.value;break;
        case 'EndGame':response.won=n.won;response.ending=endingKey(name,args,n.won);break;
      }
      id=outgoing(id,port);
    }
  }
  if (spec.script==='SurvivalEvent'&&phase==='OnPrepare')s.eventStates[name]=spec.end;
  flow(start);
  if (spec.script==='SurvivalEvent'&&phase==='OnPrepare') {
    // SetInitialPhase moves the card to its end state. Execute marks the
    // event as seen after OnPrepare, before the choice and its report.
    s.executed[name]={day:s.day,success:s.executed[name]?.success??spec.wasSuccessful};
  }
  if (spec.script==='SurvivalEvent'&&phase==='OnReport') {
    const decision=response.path.some(i=>/^(SR)?Get(YesNo|Item|Character|Sprite)Result/.test(graph[i].type));
    s.executed[name]={day:s.executed[name]?.day??s.day,success:decision?!!answer&&answer!=='no':spec.wasSuccessful};
    s.eventStates[name]=spec.end;
  }
  if (phase==='OnExpeditionEnd')s.executed[name]={day:s.day,success:args.returned};
  return response;
}
