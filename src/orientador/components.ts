import type { Career } from './model.ts';
export const money=new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN',maximumFractionDigits:0});
export function el<K extends keyof HTMLElementTagNameMap>(tag:K,content='',className=''){
  const node=document.createElement(tag);
  if(content)node.textContent=content;
  if(className)node.className=className;
  return node;
}
let sound=true;
let audio:AudioContext|undefined;
export function setSound(enabled:boolean){sound=enabled;}
function clickTone(){
  if(!sound)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
    const oscillator=audio.createOscillator(),gain=audio.createGain();
    oscillator.type='triangle';oscillator.frequency.setValueAtTime(540,audio.currentTime);
    oscillator.frequency.setValueAtTime(680,audio.currentTime+.035);
    gain.gain.setValueAtTime(.045,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.09);
    oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.1);
  }catch{/* Optional audio. */}
}
export function button(label:string,action:()=>void,variant='',disabled=false){
  const b=el('button',label,variant);b.type='button';b.disabled=disabled;
  b.addEventListener('click',()=>{clickTone();action();});
  return b;
}
export function group(...children:HTMLElement[]){
  const row=el('div','','vq-actions');row.append(...children);return row;
}
export function pair(title:string,value:string){
  const row=el('div','','vq-pair');row.append(el('dt',title),el('dd',value));return row;
}
export const values=(items:readonly string[])=>items.length?items.join(' · '):'Sin datos';
export const duration=(c:Career)=>c.duracion_anios===null?'Sin datos':c.duracion_anios+' '+(c.duracion_anios===1?'año':'años');
export function cost(c:Career){
  const {pension_mensual_min_soles_ref:min,pension_mensual_max_soles_ref:max}=c;
  return [min,max].map(n=>n===null?'Sin datos':money.format(n)).join(' – ');
}
export function field(label:string,value:string,change:(value:string)=>void,kind='text',max=240){
  const l=el('label','','vq-field');l.append(el('span',label));
  const input=kind==='area'?el('textarea'):el('input');
  if(input instanceof HTMLInputElement){ input.type=kind;input.autocomplete='off';if(kind==='number'){input.min='0';input.step='1';}}
  input.maxLength=max;input.value=value;
  input.addEventListener('input',()=>change(input.value));l.append(input);return l;
}
