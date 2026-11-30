export function createDialogue(speaker:string){
  const dialog=document.createElement('section');dialog.className='mobile-dialog';
  const header=document.createElement('div');header.className='mobile-dialog-header';
  const name=document.createElement('strong');name.textContent=speaker;
  const body=document.createElement('div');body.className='mobile-dialog-body';
  const line=document.createElement('p');line.className='mobile-dialog-line';
  const options=document.createElement('div');options.className='mobile-dialog-options';
  header.append(name);
  body.append(line,options);dialog.append(header,body);
  return {dialog,header,line,options};
}

export function typeDialogue(line:HTMLElement,text:string,skip:HTMLButtonElement,tick:()=>void){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    line.textContent=text;skip.hidden=true;return ()=>{};
  }
  line.setAttribute('aria-label',text);
  const visible=document.createElement('span');
  visible.setAttribute('aria-hidden','true');
  line.append(visible);
  let index=0;
  let timer:number;
  const reveal=()=>{
    clearInterval(timer);visible.textContent=text;skip.hidden=true;
  };
  timer=window.setInterval(()=>{
    if(!line.isConnected){clearInterval(timer);return;}
    index=Math.min(text.length,index+2);
    if(index>=text.length){reveal();return;}
    visible.textContent=text.slice(0,index);
    if(index%12===0)tick();
  },24);
  skip.addEventListener('click',reveal,{once:true});
  return reveal;
}
