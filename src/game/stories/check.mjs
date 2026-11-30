import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeCampaign} from '../campaign.ts';
import {choose} from '../derecho.ts';
import {officeArt} from '../officeArt.ts';
import {canOccupy} from '../movement.ts';
import {fresh, load, persist} from '../state.ts';

const raw=JSON.parse(readFileSync(new URL('./expediente.json',import.meta.url),'utf8'));
const story=makeCampaign(raw);
assert.equal(new Set(raw.endings.map(e=>e.id)).size,raw.endings.length);
assert.equal(raw.chapters.length,4);
for(const d of raw.dialogues){
  assert.ok(raw.characters[d.speaker]);
  assert.equal(d.choices.length,3);
  for(const c of d.choices)if(c.next)assert.ok(raw.dialogues.some(n=>n.id===c.next));
}

const noop=new Proxy({}, {get:()=>()=>noop});
const blocks=officeArt({add:{graphics:()=>noop,text:()=>noop}}, {add(){}},story.targets);
for(const t of story.targets)if(t.person)blocks.push({x:t.x-8,y:t.y-7,w:16,h:10});
function reachable(save,target){
  const door={x:533,y:328,w:48,h:8};
  const seen=new Set();
  const queue=[[121,496]];
  for(let i=0;i<queue.length;i++){
    const [x,y]=queue[i];
    if(Math.hypot(x-target.x,y-target.y)<(target.doc?35:55))return true;
    for(const [dx,dy] of [[0,3],[0,-3],[3,0],[-3,0]]){
      const nx=x+dx,ny=y+dy,key=ny*896+nx;
      if(!seen.has(key)&&canOccupy(nx,ny,880,29,529,blocks,story.interviewOpen(save)?undefined:door)){
        seen.add(key);queue.push([nx,ny]);
      }
    }
  }
  return false;
}
const data=new Map();
globalThis.localStorage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
function pick(save,id,index){
  const node=story.node(id,save);
  assert.ok(node,'Nodo habilitado: '+id);
  return choose(save,node.choices[index]);
}
for(const [contrast,plan,opening,final,ending] of [
  [0,0,0,0,'favorable'],[2,1,1,0,'favorable-urgencia'],[1,2,0,0,'pending'],[0,0,2,2,'unresolved']
]){
  let s={...fresh('leo'),alias:'Astro'};
  assert.equal(story.chapter(s),'Una visita inesperada');
  assert.equal(story.interviewOpen(s),false);
  assert.equal(story.node('escuchar',s),undefined);
  assert.ok(reachable(s,story.targets[0]));
  s=pick(s,'llegada',0);
  assert.ok(story.interviewOpen(s));
  assert.ok(reachable(s,story.targets.find(t=>t.person==='elena')));
  s=pick(s,'escuchar',1);
  assert.equal(story.chapter(s),'Algo no encaja');
  const item=story.targets.find(t=>t.doc==='carta');
  assert.equal(story.active(item,s),false);
  for(const id of ['expediente','anexo','registro']){
    assert.ok(reachable(s,story.targets.find(t=>t.doc===id)));
    s=story.take(s,id);
    if(id!=='registro')assert.equal(story.node('contrastar',s),undefined);
  }
  assert.equal(story.take(s,'expediente'),s);
  s=pick(s,'contrastar',contrast);
  assert.equal(story.chapter(s),'La carta anónima');
  assert.ok(story.active(item,s)&&reachable(s,item));
  s=story.take(s,'carta');
  s=pick(s,'preparar',plan);
  assert.equal(story.chapter(s),'La decisión');
  assert.ok(reachable(s,story.targets.find(t=>t.person==='torres')));
  s=pick(s,'reunion',opening);
  s=pick(s,'acuerdo',final);
  assert.equal(s.ending,ending);
  assert.equal(s.mission,7);
  assert.equal(s.evidence.length,4);
  assert.ok(story.ending(ending)[1].length);
  persist(s,false,story.id);
  assert.deepEqual(load(false,story.id),s);
  assert.equal(load(false,'original'),null);
}
console.log('Expediente 027: cuatro capítulos, rutas con colisiones, cuatro desenlaces y guardado verificados.');
