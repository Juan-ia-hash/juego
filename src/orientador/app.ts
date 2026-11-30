import { avatars, eraseSave, load } from '../game/state.ts';
import { people } from '../game/derecho.ts';
import { artwork, portrait } from './art.ts';
import { launchMission, missionRegistry } from './bridge.ts';
import { careers, samples } from './catalog.ts';
import { button, cost, duration, el, field, group, money, pair, setSound, values } from './components.ts';
import { chapters, profileFrom, questions } from './interview.ts';
import { subjects } from './model.ts';
import type { Career } from './model.ts';
import { blank, eraseAdventure, readAdventure, writeAdventure } from './progress.ts';
import type { Adventure } from './progress.ts';
import { mockRecommendations } from './recommend.ts';
import './theme.css';

type View='title'|'avatar'|'intro'|'interview'|'analysis'|'profile'|'recommendations'|'career'|'compare'|'journal'|'catalog'|'settings'|'credits'|'demo'|'erase';
const intro='¡Bienvenido! Estás a punto de comenzar una aventura muy importante: descubrir qué caminos profesionales podrías explorar. Antes de salir al mundo, necesito conocer tus intereses, habilidades y expectativas. No existen respuestas correctas o incorrectas. Esta aventura se trata de descubrir qué te interesa.';
const analysisLines=['Organizando tus respuestas','Preparando tu perfil','Explorando caminos profesionales','Preparando tus recomendaciones'];
const note='Las pensiones son referenciales. Verifícalas directamente con cada institución.';
const select=(id:string)=>careers.find(c=>c.id===id);
let saved=readAdventure();
let state=saved??blank();
let demo=false;
try{
  const sample=sessionStorage.getItem('vocaquest-demo');
  if(sample){state=JSON.parse(sample);demo=true;}
}catch{/* Session storage unavailable. */}
let sound=true;
try{sound=localStorage.getItem('vocaquest-sound')!=='0';}catch{/* Optional setting. */}
setSound(sound);
let view:View='title', careerId='', detailReturn:View='catalog';
let token=0, editing=false, query='';
const existing=document.querySelector<HTMLElement>('#frame')!;
existing.hidden=true;
const root=el('div','','vq-root');
document.body.append(root);
document.title='VocaQuest · Tu futuro. Tu aventura.';

function save(){
  if(demo){try{sessionStorage.setItem('vocaquest-demo',JSON.stringify(state));}catch{/* Demo can run in memory. */}}
  else {saved=state;writeAdventure(state);}
}
function go(next:View,focus=true){
  view=next;
  root.dataset.view=next;
  render(focus);
}
function phase(next:Adventure['phase']){
  state.phase=next;save();go(next);
}
function newAdventure(){
  state=blank();editing=false;demo=false;
  try{sessionStorage.removeItem('vocaquest-demo');}catch{/* Optional session save. */}
  go('avatar');
}
function leaveDemo(){
  demo=false;state=saved??blank();editing=false;
  try{sessionStorage.removeItem('vocaquest-demo');}catch{/* Optional session save. */}
  go('title');
}
function section(title:string,kicker?:string){
  const content=el('main','','vq-page vq-enter');
  if(kicker)content.append(el('p',kicker,'vq-kicker'));
  content.append(el('h1',title));
  root.append(content);
  return content;
}
function top(){
  const header=el('header','','vq-header');
  const brand=button('VocaQuest',()=>go('title'),'vq-brand');
  const badge=el('span','V','vq-mark');badge.setAttribute('aria-hidden','true');brand.prepend(badge);
  header.append(brand);
  if(view!=='title')header.append(group(button('Profesiones',()=>go('catalog'),'quiet'),button('Diario',()=>go('journal'),'quiet')));
  root.append(header);
  if(demo)root.append(group(el('p','Modo demostración · Datos ficticios','vq-demo'),button('Salir de la demo',leaveDemo,'quiet')));
}
function title(){
  const main=el('main','','vq-home vq-enter');
  const left=el('div','','vq-home-copy');
  left.append(el('h1','VocaQuest'),el('p','Tu futuro. Tu aventura.','vq-tagline'),
    el('p','Conoce tus intereses y fortalezas. Después, pon a prueba tu curiosidad en una misión profesional.','vq-lead'));
  const menu=el('div','','vq-menu');
  menu.append(button('Jugar',newAdventure,'primary'));
  if(saved||demo)menu.append(button('Continuar aventura',()=>go(state.phase)));
  menu.append(button('Configuración',()=>go('settings')),button('Créditos',()=>go('credits')));
  left.append(menu,group(button(sound?'Silenciar sonido':'Activar sonido',()=>{toggleSound();go('title');},'quiet'),
    button('Modo demostración',()=>go('demo'),'quiet')));
  const hero=el('div','','vq-hero');hero.append(artwork('city'),el('div','','vq-stars'));
  main.append(left,hero);root.append(main);
}
function toggleSound(){
  sound=!sound;setSound(sound);
  try{localStorage.setItem('vocaquest-sound',sound?'1':'0');}catch{/* Optional setting. */}
}
function avatar(){
  const page=section('Elige a tu personaje');
  const grid=el('div','','vq-avatars');
  for(const id of avatars){
    const choice=button(people[id].name,()=>{state.draft.avatar=id;go('avatar',false);},'vq-avatar');
    choice.prepend(portrait(id));choice.setAttribute('aria-pressed',String(state.draft.avatar===id));grid.append(choice);
  }
  const alias=field('Apodo ficticio',state.draft.alias,value=>{state.draft.alias=value;},'text',18);
  const confirm=()=>{state.draft.alias=state.draft.alias.trim()||people[state.draft.avatar].name;phase('intro');};
  alias.querySelector('input')?.addEventListener('keydown',e=>{if(e.key==='Enter')confirm();});
  page.append(grid,alias,group(button('Volver',()=>go('title')),button('Confirmar personaje',confirm,'primary')));
}
function lab(){
  const art=el('div','','vq-lab');
  art.append(artwork('lab'),portrait('nova'));
  return art;
}
function introduction(){
  const page=section('Laboratorio de Nova');
  page.append(lab());
  const panel=el('section','','vq-dialog');
  panel.append(el('h2','Profesor Nova'),el('p',intro),
    group(button('Volver',()=>go('avatar')),button('Empezar entrevista',()=>phase('interview'),'primary')));
  page.append(panel);
}
function answer(key:string,value:string|string[]|undefined){
  if(value===undefined)delete state.draft.answers[key];
  else state.draft.answers[key]=value;
  save();
}
function nextQuestion(delta:number){
  const step=state.draft.step+delta;
  if(step<0){phase('intro');return;}
  if(step>=questions.length){state.profile=profileFrom(state.draft);editing=false;startAnalysis();return;}
  state.draft.step=step;save();go('interview');
}
function interview(){
  const index=state.draft.step;
  const q=questions[index];
  const a=state.draft.answers;
  const page=section(chapters[q.chapter],'Capítulo '+(q.chapter+1)+' de '+chapters.length);
  const meter=el('progress');meter.max=questions.length;meter.value=index+1;
  meter.setAttribute('aria-label','Avance de la entrevista');
  page.append(meter,el('p','Pregunta '+(index+1)+' de '+questions.length,'muted'));
  const dialog=el('section','','vq-dialog');
  const head=el('div','','vq-speaker');head.append(portrait('nova'),el('strong','Profesor Nova'));
  dialog.append(head,el('h2',q.text));
  const current=a[q.key];
  const val=(key:string)=>typeof a[key]==='string'?a[key] as string:'';
  const altKey=q.key+'-extra';
  const canContinue=()=>!!(q.optional||a[q.key]||val(altKey));
  const next=button(index===questions.length-1?'Preparar perfil':'Siguiente',()=>nextQuestion(1),'primary',!canContinue());
  if(q.kind==='grades'){
    dialog.append(el('p','Estas calificaciones son datos de tu perfil. Puedes explorar cualquier profesión con cualquier nota.','muted'));
    const grid=el('div','','vq-skills');
    for(const subject of subjects){
      const name='grades-'+subject;
      const l=el('label','','vq-field');l.append(el('span',subject));
      const sel=el('select');
      for(const [value,text] of [['','No lo sé'],['AD','AD · Logro destacado'],['A','A · Logro esperado'],['B','B · En proceso'],['C','C · En inicio']]){
        const opt=el('option',text);opt.value=value;sel.append(opt);
      }
      sel.value=val(name);sel.addEventListener('change',()=>answer(name,sel.value||undefined));
      l.append(sel);grid.append(l);
    }
    dialog.append(grid);
  }
  if(q.kind==='text')dialog.append(field('Tu respuesta',val(q.key),v=>answer(q.key,v),'area'));
  if(q.options){
    const options=el('div','','vq-options');
    for(const option of q.options){
      const b=button(option,()=>{
        if(q.kind==='multi'){
          const set=new Set(Array.isArray(a[q.key])?a[q.key]:[]);
          if(set.has(option))set.delete(option);else set.add(option);
          answer(q.key,[...set]);b.setAttribute('aria-pressed',String(set.has(option)));
        }else{
          answer(q.key,option);
          if(q.extra==='age'&&option!=='Otra edad'||q.extra==='budget'||q.key==='city'&&option!=='Otra ciudad')answer(altKey,undefined);
          if(q.extra)go('interview',false);
          else for(const child of options.querySelectorAll('button'))child.setAttribute('aria-pressed',String(child===b));
        }
        next.disabled=!canContinue();
      });
      b.setAttribute('aria-pressed',String(Array.isArray(current)?current.includes(option):current===option));
      options.append(b);
    }
    dialog.append(options);
  }
  if(q.extra&&(q.extra!=='age'||current==='Otra edad')){
    const label=q.extra==='budget'?'O escribe una cantidad en soles':q.extra==='age'?'Escribe tu edad':q.key==='city'?'O escribe solo el nombre de tu ciudad':'Otro tema';
    const input=field(label,val(altKey),v=>{
      const value=q.extra==='age'||q.extra==='budget'?(/^\d{1,7}$/.test(v)?v:''):v;
      answer(altKey,value||undefined);
      if(v.trim()&&(q.key==='city'||q.key==='budget')){
        delete a[q.key];save();
        for(const option of dialog.querySelectorAll('.vq-options button'))option.setAttribute('aria-pressed','false');
      }
      next.disabled=!canContinue();
    },q.extra==='budget'||q.extra==='age'?'number':'text',80);
    dialog.append(input);
  }
  const actions=group(button('Anterior',()=>nextQuestion(-1)));
  if(q.optional)actions.append(button('Omitir',()=>{
    delete a[q.key];delete a[altKey];
    if(q.kind==='grades')for(const subject of subjects)delete a['grades-'+subject];
    save();nextQuestion(1);
  },'quiet'));
  if(editing)actions.append(button('Guardar y volver a la ficha',()=>{
    state.profile=profileFrom(state.draft);state.recommendations=[];editing=false;phase('profile');
  }));
  actions.append(next);dialog.append(actions);page.append(dialog);
}
function startAnalysis(){
  if(!state.profile)return;
  const run=++token, previous=state;
  state.phase='profile';state.recommendations=[];save();go('analysis');
  void (async()=>{
    const result=await mockRecommendations.recommend(previous.profile!,careers);
    for(let i=0;i<analysisLines.length;i++){
      if(run!==token||view!=='analysis'||state!==previous)return;
      root.querySelector('.vq-status')!.textContent=analysisLines[i];
      await new Promise(resolve=>window.setTimeout(resolve,330));
    }
    if(run!==token||view!=='analysis'||state!==previous)return;
    state.recommendations=result;phase('profile');
  })();
}
function renderAnalysis(){
  const page=section('Preparando tu aventura');
  const box=el('div','','vq-panel vq-analysis');
  const status=el('p',analysisLines[0],'vq-status');status.setAttribute('role','status');
  box.append(portrait('nova'),status,el('p','Demostración del frontend con reglas predefinidas.','muted'));page.append(box);
}
const profile=()=>state.profile??profileFrom(state.draft);
function renderProfile(){
  const p=profile(),page=section('Ficha vocacional');
  const hero=el('div','','vq-panel vq-profile-hero');hero.append(portrait(p.avatar),el('h2',p.apodo),
    el('p',[p.edad===null?null:p.edad+' años',p.grado,p.ciudad].filter(Boolean).join(' · '),'muted'));
  const info=el('dl','','vq-panel vq-details');
  info.append(pair('Intereses',values(p.intereses)),pair('Fortalezas',values(p.fortalezas)),pair('Materias favoritas',values(p.materiasFavoritas)),
    pair('Tipo de estudios',p.preferencia??'Sin datos'),pair('Presupuesto mensual',p.presupuesto_mensual_soles===null?p.presupuestoReferencial??'Sin datos':money.format(p.presupuesto_mensual_soles)),
    pair('Preocupaciones',p.preocupacion??'Sin datos'),pair('Lo más importante para ti',p.expectativas??'Sin datos'),pair('Actividades preferidas',p.actividadesPreferidas??'Sin datos'));
  const grades=el('dl','','vq-panel vq-details');grades.append(el('h2','Materias escolares'));
  subjects.forEach(s=>grades.append(pair(s,p[('nota_'+s) as keyof typeof p] as string??'Sin datos')));
  const grid=el('div','','vq-profile');grid.append(hero,info,grades);
  const actions=group();
  if(!demo)actions.append(button('Editar respuestas',()=>{editing=true;state.draft.step=0;phase('interview');}));
  actions.append(button('Ver recomendaciones',()=>state.recommendations.length?phase('recommendations'):startAndOpen(),'primary'));
  page.append(grid,actions);
}
async function startAndOpen(){
  const current=state;
  state.recommendations=await mockRecommendations.recommend(profile(),careers);
  if(state===current)phase('recommendations');
}
function see(c:Career,from:View){
  careerId=c.id;detailReturn=from;
  state.journal.explored=[...new Set([...state.journal.explored,c.id])];save();go('career');
}
function launch(id:string){
  state.journal.selected=id;state.journal.explored=[...new Set([...state.journal.explored,id])];save();
  const player=profile();
  launchMission(id,{...player,apodo:player.apodo||people[player.avatar].name},state.recommendations.map(r=>r.careerId),demo);
}
function missionButton(c:Career,label:string){return button(missionRegistry[c.id]?label:'Próximamente',()=>launch(c.id),'primary',!missionRegistry[c.id]);}
function careerCard(c:Career,from:View,reason?:string){
  const card=el('article','','vq-card');
  card.append(artwork('career',Number(c.id.slice(1))||0),el('p',c.area,'vq-kicker'),el('h2',c.nombre),
    el('p',c.tipo+' · '+duration(c),'muted'));
  if(reason)card.append(el('p',reason));
  card.append(group(button('Ver profesión',()=>see(c,from)),missionButton(c,'Explorar misión')));
  return card;
}
function recommendations(){
  const page=section('Tres caminos por explorar');
  page.append(el('p','Recomendaciones de demostración basadas en coincidencias con tus respuestas.','muted'));
  const grid=el('div','','vq-cards');
  for(const r of state.recommendations){const c=select(r.careerId);if(c)grid.append(careerCard(c,'recommendations',r.reason));}
  const available=state.recommendations.find(r=>missionRegistry[r.careerId])?.careerId??Object.keys(missionRegistry)[0];
  page.append(grid,el('p','Misión disponible: '+(select(available)?.nombre??'Derecho'),'muted'),group(button('Ver ficha vocacional',()=>go('profile')),button('Comparar profesiones',()=>go('compare')),
    button('Explorar todas',()=>go('catalog')),button('Comenzar mi aventura profesional',()=>launch(available),'primary')));
}
const careerRows=(c:Career)=>[
  ['Duración',duration(c)],['Tipo de estudios',c.tipo],['Pensión mensual referencial',cost(c)],['Requisitos',values(c.requisitos)],
  ['Materias relacionadas',values(c.cursos_relacionados)],['Intereses afines',values(c.intereses_afines)],['Salidas laborales',values(c.salidas_laborales)]
];
function career(){
  const c=select(careerId)!;const page=section(c.nombre,c.area);
  const panel=el('div','','vq-panel');const dl=el('dl','','vq-details');
  careerRows(c).forEach(([key,value])=>dl.append(pair(key,value)));
  panel.append(dl,el('p',note,'muted'));
  const reason=state.recommendations.find(r=>r.careerId===c.id);
  if(reason)panel.append(el('p','Explicación de demostración: '+reason.reason));
  const favorite=state.journal.favorite.includes(c.id);
  page.append(panel,group(button('Regresar',()=>go(detailReturn)),button(favorite?'Quitar de favoritos':'Añadir a favoritos',()=>{
    state.journal.favorite=favorite?state.journal.favorite.filter(id=>id!==c.id):[...state.journal.favorite,c.id];save();go('career');
  }),missionButton(c,'Iniciar simulación')));
}
function compare(){
  const page=section('Comparador profesional');
  const table=el('table','','vq-compare');
  const header=el('tr');header.append(el('th','Característica'));
  const rows=state.recommendations.map(r=>select(r.careerId)).filter((c):c is Career=>!!c);
  for(const c of rows)header.append(el('th',c.nombre));
  const thead=el('thead');thead.append(header);table.append(thead);
  const body=el('tbody');
  rows[0]&&careerRows(rows[0]).forEach(([label],i)=>{
    const tr=el('tr');tr.append(el('th',label));
    for(const c of rows){const td=el('td');td.append(el('strong',c.nombre,'vq-mobile-name'),el('span',careerRows(c)[i][1]));tr.append(td);}
    body.append(tr);
  });
  table.append(body);
  page.append(table,el('p',note,'muted'),button('Volver a recomendaciones',()=>go('recommendations')));
}
function catalog(){
  const page=section('Mapa de profesiones');
  const grid=el('div','','vq-cards');
  const result=el('p','','muted');result.setAttribute('aria-live','polite');
  const paint=()=>{
    const needle=query.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const visible=careers.filter(c=>[c.nombre,c.area,c.tipo].join(' ').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(needle));
    result.textContent=visible.length+' profesiones';
    grid.replaceChildren(...visible.map(c=>careerCard(c,'catalog')));
  };
  page.append(field('Buscar por nombre, área o tipo',query,value=>{query=value;paint();},'search'),result,grid);
  paint();
}
function journal(){
  const page=section('Diario vocacional');
  const j=state.journal;
  const game=load(demo);
  const panel=el('section','','vq-panel');
  const dl=el('dl','','vq-details');const names=(ids:string[])=>values(ids.flatMap(id=>select(id)?.nombre??[]));
  dl.append(pair('Profesiones exploradas',names(j.explored)),pair('Profesiones favoritas',names(j.favorite)),
    pair('Misión de Derecho',game?.ending?'Capítulo completado · El contrato del influencer':game?'En curso · Objetivo '+(game.mission+1)+' de 7':'Por explorar'));
  panel.append(dl,field('Actividades que disfruté',j.likes,value=>{j.likes=value;save();},'area',800),
    field('Reflexiones personales',j.reflection,value=>{j.reflection=value;save();},'area',1200));
  page.append(panel,button('Volver al menú',()=>go('title')));
}
function settings(){
  const page=section('Configuración');
  page.append(group(button(sound?'Sonido · Activado':'Sonido · Desactivado',()=>{toggleSound();go('settings');}),
    button('Borrar datos de la partida',()=>go('erase')),button('Volver',()=>go('title'))));
}
function erase(){
  const page=section('Borrar datos de la partida');
  page.append(el('p','Se borrarán las respuestas, las reflexiones y el progreso del videojuego en este navegador.'),
    group(button('Cancelar',()=>go('settings')),button('Borrar partida',()=>{
      eraseAdventure();eraseSave();saved=null;leaveDemo();
    },'danger')));
}
function credits(){
  const page=section('Créditos');
  page.append(el('p','VocaQuest · Orientador vocacional RPG V0.1'),el('p','Ilustración pixel art original. Catálogo y perfiles ficticios de los CSV de Manantial. Simulación de Derecho: Mi primer día.'),
    button('Volver',()=>go('title')));
}
function demoMenu(){
  const page=section('Modo demostración');
  page.append(el('p','Elige un perfil ficticio oficial para recorrer el orientador desde la ficha vocacional.'));
  const grid=el('div','','vq-options');
  for(const p of samples)grid.append(button(p.id+' · '+(p.ciudad??'Sin ciudad'),()=>{
    state=blank();demo=true;state.profile=p;state.draft.avatar=p.avatar;state.draft.alias=p.apodo;phase('profile');
  }));
  page.append(grid,button('Volver',()=>go('title')));
}
const routes:Record<View,()=>void>={title,avatar,intro:introduction,interview,analysis:renderAnalysis,profile:renderProfile,
  recommendations,career,compare,journal,catalog,settings,credits,demo:demoMenu,erase};
function render(focus=true){
  root.replaceChildren();top();routes[view]();
  if(focus){
    window.scrollTo(0,0);
    const heading=root.querySelector('h1');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
}
const returned=new URLSearchParams(location.search).has('regreso');
if(returned){
  const url=new URL(location.href);url.searchParams.delete('regreso');history.replaceState(null,'',url);
}
go(demo?state.phase:returned?'journal':'title');
