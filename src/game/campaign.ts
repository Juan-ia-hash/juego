import type { Save } from './state.ts';
import type { Node, Person, Character } from './derecho.ts';
import type { Target } from './floor.ts';
import { documents, endings, getNode, missions, sharedCharacter } from './derecho.ts';
import { nodeForTarget, targets } from './floor.ts';
import { collect } from './state.ts';

export type Item={id:string;name:string;kind:string;description?:string;pickup?:string;body:string;icon?:'folder'|'document'|'letter'|'key'};
export type Mission={id:string;chapter:string;title:string;description:string;objective:string;npc?:Person;items?:string[];after?:string[];event?:string;notice?:string};
type Decision={label:string;reply:string;next?:string;event?:string;flags?:string[];conclude?:boolean};
type Dialogue=Omit<Node,'when'|'choices'> & {mission:string;choices:Decision[]};
type Outcome={id:string;title:string;body:string;flags?:string[]};
export type Story={
  id:string;title:string;city:string;intro:string;scenario:{street:string;office:string;interviewAfter?:string;targets:Target[]};
  chapters:{id:string;title:string}[];characters:Record<string,Character>;guest:Person;
  missions:Mission[];items:Item[];dialogues:Dialogue[];endings:Outcome[];
};
export interface Campaign{
  id:string;title:string;city:string;intro:string;maps:{street:string;office:string};guest:Person;targets:Target[];items:Item[];
  character(id:Person):Character;
  interviewOpen(save:Save):boolean;
  mission(save:Save):Mission|undefined;
  journal(save:Save):{mission:Mission;status:'completed'|'active'|'locked'}[];
  chapter(save:Save):string;
  objective(save:Save):string;
  active(target:Target,save:Save):boolean;
  targetNode(target:Target,save:Save):string|undefined;
  node(id:string,save:Save):Node|undefined;
  take(save:Save,id:string):Save;
  ending(id:string):[string,string];
  strategy(save:Save):string|undefined;
}
export function makeCampaign(story:Story):Campaign{
  const mission=(s:Save)=>story.missions[s.mission];
  const chapter=(s:Save)=>story.chapters.find(c=>c.id===(mission(s)??story.missions.at(-1))?.chapter)?.title??story.title;
  function progress(s:Save,event?:string):Save{
    const m=mission(s);
    if(!m||(m.event&&m.event!==event)||!(m.items??[]).every(id=>s.evidence.includes(id)))return s;
    if(!(m.after??[]).every(id=>story.missions.slice(0,s.mission).some(previous=>previous.id===id)))return s;
    return {...s,mission:s.mission+1};
  }
  return {
    id:story.id,title:story.title,city:story.city,intro:story.intro,maps:story.scenario,guest:story.guest,targets:story.scenario.targets,items:story.items,mission,chapter,
    journal(s){return story.missions.map((mission,index)=>({mission,status:index<s.mission?'completed':index===s.mission?'active':'locked'}));},
    character(id){return story.characters[id]??sharedCharacter(id);},
    interviewOpen(s){return !story.scenario.interviewAfter||story.missions.slice(0,s.mission+1).some(m=>m.id===story.scenario.interviewAfter);},
    objective(s){
      const m=mission(s);
      if(!m)return 'Capítulo completado';
      if(!m.items?.length)return m.objective;
      return m.objective+' · '+m.items.filter(id=>s.evidence.includes(id)).length+'/'+m.items.length;
    },
    active(t,s){return !t.unlock||story.missions.slice(0,s.mission+1).some(v=>v.id===t.unlock);},
    targetNode(t,s){return t.nodes?.[mission(s)?.id??'']??t.node;},
    node(id,s){
      const selected=story.dialogues.find(d=>d.id===id&&d.mission===mission(s)?.id);
      if(!selected)return;
      const choices=selected.choices.map(choice=>{
        const flags=[...new Set([...(s.flags??[]),...(choice.flags??[])])];
        const advanced=choice.event?progress({...s,flags},choice.event):{...s,flags};
        const ending=choice.conclude&&advanced.mission>s.mission?story.endings.find(end=>(end.flags??[]).every(flag=>flags.includes(flag)))?.id:undefined;
        return {...choice,patch:{mission:advanced.mission,flags,...(ending?{ending:ending as Save['ending']}:{})}};
      }) as Node['choices'];
      return {...selected,choices,when:save=>mission(save)?.id===selected.mission};
    },
    take(s,id){
      if(!story.items.some(item=>item.id===id)||s.evidence.includes(id))return s;
      return progress({...s,evidence:[...s.evidence,id]});
    },
    ending(id){
      const end=story.endings.find(e=>e.id===id)??story.endings.at(-1)!;
      return [end.title,end.body];
    },
    strategy(s){return s.decisions.at(-1);}
  };
}
export const original:Campaign={
  id:'original',title:'El contrato del influencer',city:'Lima',intro:'Hoy comienza tu primer día como abogado junior. Tu primer cliente está esperando.',maps:{street:'horizonte',office:'estudio'},guest:'max',targets,items:documents,
  mission(s){const row=missions[s.mission];return row&&{id:String(s.mission),chapter:'original',title:row[0],description:row[1],objective:row[1],
    npc:([ 'reception','valeria','max',undefined,'valeria','torres'] as const)[s.mission],
    items:s.mission===3?documents.map(d=>d.id):undefined};},
  chapter(){return this.title;},
  journal(s){return missions.map((_,index)=>({mission:this.mission({...s,mission:index})!,status:index<s.mission?'completed':index===s.mission?'active':'locked'}));},
  character:sharedCharacter,
  interviewOpen(s){return s.mission>=2;},
  objective(s){return s.mission===3?'Investiga las pruebas: '+s.evidence.length+'/4.':missions[Math.min(s.mission,6)][1];},
  active(t,s){return !t.doc||s.mission>=3;},
  targetNode:nodeForTarget,node:getNode,take:collect,
  ending(id){return endings[id as keyof typeof endings] as [string,string];},
  strategy(s){return ['Presentaste la autorización de la empresa.','Propusiste negociar las obligaciones de ambas partes.','Pediste retirar el reclamo de inmediato.'][s.strategy];}
};
export const availableCampaigns={
  C21:()=>import('./stories/expediente.json').then(module=>makeCampaign(module.default as Story))
} satisfies Record<string,()=>Promise<Campaign>>;
