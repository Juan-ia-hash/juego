import { audioSettings } from './audioSettings.ts';
import { fonts, palette } from '../design.ts';
import { inQuest, returnToQuest } from '../orientador/bridge.ts';
import Phaser from 'phaser';
import { audioManager } from './audio.ts';
import type { cinematic } from './cinematics.ts';
import type { Campaign } from './campaign.ts';
import { choose, people } from './derecho.ts';
import type { Node } from './derecho.ts';
import type { Target } from './floor.ts';
import { cream, pixelPanel, professionArt, professionThumbnail } from './panels.ts';
import { professions } from './professions.ts';
import { sprite } from './sprites.ts';
import { avatars, fresh, load, persist } from './state.ts';
import type { Save } from './state.ts';
import { city, street } from './streets.ts';
import { insideSpawn, World } from './world.ts';
import { currentLayout, desktopSize } from './responsive.ts';
import { element, MobileUi } from './mobileUi.ts';

type View='title'|'avatar'|'profession'|'intro'|'world'|'dialog'|'pause'|'settings'|'controls'|'inventory'|'missions'|'document'|'note'|'resolution'|'end';
type Conversation={node:Node;draft:Save;reaction?:string;next?:string;closing?:boolean};
type Entry={label:string;action:()=>void;disabled?:boolean};
type Button={draw:(active:boolean)=>void;activate:()=>void;disabled:boolean};
const color={cream:'#fff7d6',muted:'#c8b4bd',gold:'#fff2a1',dark:'#172554',rose:'#f1b6a7'};

const officeMaps:Record<string,()=>Promise<typeof import('./officeArt.ts').officeArt>>={estudio:()=>import('./officeArt.ts').then(module=>module.officeArt)};

export class Rpg extends Phaser.Scene {
  private view:View='title';
  private save:Save|null;
  private campaign:Campaign;
  private cinematic?:typeof cinematic;
  private selected=0;
  private world?:World;
  private backdrop?:Phaser.GameObjects.Container;
  private ui!:Phaser.GameObjects.Container;
  private animation?: (time:number)=>void;
  private stage?:ReturnType<typeof cinematic>;
  private alias!:HTMLInputElement;
  private choice=0;
  private buttons:Button[]=[];
  private chat?:Conversation;
  private text?:Phaser.GameObjects.Text;
  private line='';
  private typed=0;
  private nextType=0;
  private continueMark?:Phaser.GameObjects.Text;
  private keys!:Record<string,Phaser.Input.Keyboard.Key>;
  private touch=new Set<string>();
  private objectiveText?:Phaser.GameObjects.Text;
  private areaText?:Phaser.GameObjects.Text;
  private interaction?:Phaser.GameObjects.Text;
  private lastSave=0;
  private lastStep=0;
  private blocked=false;
  private mode=currentLayout();
  private hudCamera!:Phaser.Cameras.Scene2D.Camera;
  private mobileUi!:MobileUi;
  private mobileHud?:ReturnType<MobileUi['explore']>;
  private mobileDialog?:ReturnType<MobileUi['dialog']>;
  private pauseReturn:View='world';
  private optionsReturn:View='title';
  private docReturn:View='world';
  private docIndex=0;
  private audioEngine=audioManager;
  private saveAvailable=true;

  constructor(campaign:Campaign){super('Rpg');this.campaign=campaign;this.save=load(undefined,campaign.id);}

  create(){
    this.alias=document.querySelector<HTMLInputElement>('#alias')!;
    this.hudCamera=this.cameras.add(0,0,this.scale.width,this.scale.height);
    this.mobileUi=new MobileUi(()=>{this.audioEngine.enable();this.audioEngine.play('select');},()=>!this.blocked);
    const resize=()=>this.resizeLayout();
    const observer=new ResizeObserver(resize);
    observer.observe(this.mobileUi.root.parentElement!);
    window.addEventListener('resize',resize);
    this.events.once('shutdown',()=>{observer.disconnect();window.removeEventListener('resize',resize);});
    this.keys=this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,Z,ENTER,I,M,ESC,ONE,TWO,THREE',true) as typeof this.keys;
    this.input.addPointer(2);
    this.input.on('pointerdown',()=>this.audioEngine.enable());
    this.input.keyboard!.on('keydown',(e:KeyboardEvent)=>{
      if(e.target===this.alias) return;
      if(e.target instanceof HTMLButtonElement&&(e.code==='Enter'||e.code==='Space')) return;
      this.audioEngine.enable();
      if(!e.repeat) this.command(e.code);
    });
    this.alias.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Enter'){e.preventDefault();this.confirmAvatar();}
      if(e.key==='Escape')this.show('title');
    });
    window.addEventListener('pagehide',()=>this.write());
    window.addEventListener('blur',()=>{this.touch.clear();this.write();});
    this.show('title');
    if(inQuest()&&this.save)this.resume();
  }
  private resizeLayout(){
    const frame=this.mobileUi.root.parentElement!;
    const next=currentLayout();
    const wasMobile=this.mode!=='desktop';
    this.mode=next;
    frame.dataset.layout=next;
    const bounds=frame.getBoundingClientRect();
    if(bounds.width<1||bounds.height<1)return;
    this.scale.setParentSize(bounds.width,bounds.height);
    const {width,height}=next==='desktop'?desktopSize:{width:frame.clientWidth,height:frame.clientHeight};
    if(width>0&&height>0&&(this.scale.width!==width||this.scale.height!==height))this.scale.setGameSize(width,height);
    this.hudCamera.setSize(this.scale.width,this.scale.height);
    this.world?.frame(this.cameras.main,this.mode);
    if(wasMobile!==(next!=='desktop'))this.show(this.view);
  }
  private mobileButton(parent:HTMLElement,entry:Entry,className=''){
    const button=this.mobileUi.button(entry,className);
    const activate=()=>button.click();
    const index=this.buttons.length;
    const draw=(active:boolean)=>button.classList.toggle('key-selected',active);
    this.buttons.push({activate,draw,disabled:!!entry.disabled});
    button.addEventListener('focus',()=>this.focus(index));
    parent.append(button);
    return button;
  }
  private mobileStage(){
    const chat=this.chat!;
    this.backdrop=this.add.container(0,0).setDepth(-1);
    this.backdrop.cameraFilter|=this.cameras.main.id;
    this.stage=this.cinematic!(this,this.backdrop,chat.node,chat.draft.avatar,this.campaign.guest,id=>this.campaign.character(id),()=>{
      const width=this.scale.width,height=this.scale.height;
      return {width,height,artHeight:this.mobileDialog?.dialog.offsetTop??height/2};
    });
  }
  private mobileCity(){
    this.backdrop=this.add.container(0,0).setDepth(-1);
    this.backdrop.cameraFilter|=this.cameras.main.id;
    const animate=city(this,this.backdrop,true);
    this.animation=t=>{
      const scale=Math.max(this.scale.width/768,this.scale.height/352);
      this.backdrop?.setScale(scale).setPosition(Math.round((this.scale.width-768*scale)/2),0);
      animate(t);
    };
  }
  private mobileChoices(){
    const chat=this.chat!;
    const dialog=this.mobileDialog!;
    const options=dialog.options;
    options.replaceChildren();
    this.buttons=[];
    if(chat.reaction||chat.closing)
      this.mobileButton(options,{label:'Continuar',action:()=>this.advance()},'mobile-primary');
    else chat.node.choices.forEach((choice,i)=>this.mobileButton(options,{
      label:(i+1)+'. '+choice.label,action:()=>this.answer(i)
    }));
    options.style.visibility='hidden';
    options.inert=true;
  }
  private mobileView(view:View){
    const s=this.save;
    if(view==='world'&&s){
      const objective=s.map==='street'?(s.mission===0?'Entra al estudio jurídico.':'Regresa al estudio jurídico.'):
        this.campaign.objective(s);
      this.mobileHud=this.mobileUi.explore(this.campaign.chapter(s),objective,s.alias??people[s.avatar].name,()=>this.show('inventory'),
        ()=>this.interact(),()=>this.back(),()=>this.show('missions'),(dir,id,down)=>{
          const key=dir+':'+id;
          if(down){this.audioEngine.enable();this.touch.add(key);}else this.touch.delete(key);
        });
      return;
    }
    if(view==='dialog'||view==='resolution'){
      const chat=this.chat!;
      const dialogue=this.mobileUi.dialog(view==='resolution'?'Desenlace':this.campaign.character(chat.node.speaker).name);
      this.mobileDialog=dialogue;
      const back=this.mobileUi.button({label:'B',action:()=>this.back()},'mobile-dialog-back');
      back.setAttribute('aria-label',view==='resolution'?'B · Continuar al resumen':'B · Pausa');
      dialogue.header.append(back);
      if(view==='resolution'||chat.node.mode==='importante')this.mobileStage();
      if(view==='resolution'){
        dialogue.line.textContent=this.campaign.ending(chat.draft.ending!)[1];
        this.mobileButton(dialogue.options,{label:'Continuar',action:()=>this.fade(()=>{this.chat=undefined;this.show('end');})},'mobile-primary');
      } else {
        this.line=chat.closing?chat.node.followUp??'':chat.reaction??chat.node.text;
        this.typed=0;this.nextType=0;
        dialogue.line.dataset.full=this.line;
        dialogue.line.append(element('span'));
        dialogue.line.setAttribute('aria-label',this.line);
        this.mobileChoices();
        const skip=this.mobileUi.button({label:'Mostrar texto',action:()=>this.finishTyping()},'mobile-skip');
        dialogue.header.insertBefore(skip,back);
      }
      return;
    }
    if(view==='title'){
      this.mobileCity();
      const panel=this.mobileUi.screen('MI PRIMER DÍA','mobile-title');
      panel.append(element('p','Descubre tu futuro','mobile-subtitle'));
      this.mobileButton(panel,{label:'Jugar',action:()=>this.newSelection()},'mobile-primary');
      this.mobileButton(panel,{label:'Continuar',action:()=>this.resume(),disabled:!s});
      this.mobileButton(panel,{label:'Configuración',action:()=>this.options('settings','title')});
      this.mobileButton(panel,{label:'Controles',action:()=>this.options('controls','title')});
      this.mobileButton(panel,{label:'Cambiar de caso',action:()=>this.switchCase()});
      return;
    }
    if(view==='avatar'){
      const panel=this.mobileUi.screen('Elige a tu protagonista','mobile-avatar');
      const id=avatars[this.selected];
      const art=element('div','','mobile-avatar-art');
      panel.append(art);
      const portrait=sprite(this,this.ui,0,0,id,2);
      const walker=sprite(this,this.ui,0,0,id,1.35);
      this.animation=t=>{
        const bounds=art.getBoundingClientRect(),frame=this.mobileUi.root.getBoundingClientRect();
        const x=bounds.left-frame.left,y=bounds.top-frame.top;
        if(bounds.bottom>frame.bottom||bounds.top<frame.top){portrait.body.setVisible(false);walker.body.setVisible(false);return;}
        const scale=Math.min(3.6,bounds.height/51);
        portrait.body.setVisible(true).setPosition(x+bounds.width*.32,y+bounds.height*.91).setScale(scale);
        walker.body.setVisible(true).setPosition(x+bounds.width*.72+Math.round(Math.sin(t/420)*16),y+bounds.height*.88).setScale(scale*.68);
        portrait.pose('front',0,t%3400<100);
        walker.pose(Math.cos(t/420)>0?'right':'left',[0,2,0,-2][Math.floor(t/120)%4]);
      };
      const options=element('div','','mobile-alias-row');
      const prev=this.mobileButton(options,{label:'‹',action:()=>this.switchAvatar(-1)});
      prev.setAttribute('aria-label','Personaje anterior');
      this.alias.hidden=false;this.alias.placeholder=people[id].name;
      options.append(this.alias);
      const next=this.mobileButton(options,{label:'›',action:()=>this.switchAvatar(1)});
      next.setAttribute('aria-label','Personaje siguiente');
      panel.append(element('label','Alias ficticio','mobile-alias-label'),options);
      (panel.querySelector('label') as HTMLLabelElement).htmlFor='alias';
      this.mobileButton(panel,{label:'Confirmar personaje',action:()=>this.confirmAvatar()},'mobile-primary');
      this.focus(2);
      return;
    }
    if(view==='profession'){
      const panel=this.mobileUi.screen('¿Qué profesión explorarás?','mobile-professions');
      const list=element('div','','mobile-profession-list');
      for(const p of professions){
        const card=this.mobileButton(list,{label:p.name,disabled:!p.available,action:()=>this.fade(()=>this.show('intro'))},'mobile-profession');
        const art=element('canvas');art.setAttribute('aria-hidden','true');
        professionThumbnail(art,p.color,p.icon);
        card.prepend(art);
        card.append(element('small',p.available?'Disponible':'Próximamente'));
      }
      panel.append(list);
      this.mobileButton(panel,{label:'B · Volver',action:()=>this.show('avatar')});
      return;
    }
    if(view==='intro'){
      const panel=this.mobileUi.screen('Derecho');
      panel.append(element('p',this.campaign.intro));
      if(s)panel.append(element('p','Comenzar reemplazará tu partida guardada.'));
      this.mobileButton(panel,{label:'Comenzar',action:()=>this.startNew()},'mobile-primary');
      this.mobileButton(panel,{label:'B · Volver',action:()=>this.show('profession')});
      return;
    }
    if(view==='end'&&s?.ending){
      this.mobileCity();
      const end=this.campaign.ending(s.ending);
      const panel=this.mobileUi.screen('Capítulo completado');
      panel.append(element('h2',end[0]),element('p',end[1]),element('p',s.evidence.length+' objetos revisados. Desenlace de un caso ficticio.'));
      this.mobileButton(panel,{label:'Volver a jugar',action:()=>this.replay()},'mobile-primary');
      this.mobileButton(panel,{label:'Elegir otra profesión',action:()=>this.changeProfession()});
      this.mobileButton(panel,{label:'Menú principal',action:()=>this.leaveGame()});
      return;
    }
    const headings:Partial<Record<View,string>>={pause:'Partida en pausa',settings:'Configuración',controls:'Controles',
      note:'Estudio jurídico'};
    const panel=this.mobileUi.screen(headings[view]??'');
    if(view==='pause'){
      this.mobileButton(panel,{label:'Reanudar',action:()=>this.show(this.pauseReturn)},'mobile-primary');
      this.mobileButton(panel,{label:'Controles',action:()=>this.options('controls','pause')});
      this.mobileButton(panel,{label:'Configuración',action:()=>this.options('settings','pause')});
      this.mobileButton(panel,{label:inQuest()?'Guardar y volver a VocaQuest':'Guardar y volver al menú',action:()=>this.leaveGame()});
      return;
    }
    if(view==='controls'){
      panel.append(element('p','Mantén presionada una dirección para caminar. Usa A para interactuar, B para pausar o volver, y toca una alternativa para responder.'));
      panel.append(element('p','También puedes usar WASD o flechas, E o Enter, I para el inventario y M para las misiones.'));
    }
    if(view==='note')panel.append(element('p',this.line));
    this.mobileButton(panel,{label:'B · Volver',action:()=>this.back()});
  }

  private questOverlay(view:View){
    const item=this.campaign.items[this.docIndex];
    const title=view==='missions'?'Registro de misiones':view==='inventory'?'Inventario':item?.name??'Objeto';
    const panel=this.mobileUi.screen(title,'quest-overlay');
    if(view==='inventory'){
      const items=this.campaign.items.filter(entry=>this.save?.evidence.includes(entry.id));
      panel.append(element('p',items.length+(items.length===1?' objeto guardado':' objetos guardados')));
      if(!items.length)panel.append(element('p','Aquí aparecerán las pistas y objetos que recojas.'));
      for(const entry of items){
        const b=this.mobileButton(panel,{label:entry.name,action:()=>{
          this.docIndex=this.campaign.items.indexOf(entry);this.docReturn='inventory';this.show('document');
        }},'quest-item');
        const icon=element('span','','item-icon '+(entry.icon??'document'));
        icon.setAttribute('aria-hidden','true');b.prepend(icon);
      }
    }
    if(view==='missions'&&this.save){
      const m=this.campaign.mission(this.save);
      panel.append(element('h2',this.campaign.chapter(this.save)),element('p',m?.title??'Caso completado'),
        element('p',m?.description??'El desenlace se guardó en tu aventura.'),
        element('p',m?this.campaign.objective(this.save):'Objetivo completado'));
      const journal=element('ul','','quest-journal');
      for(const {mission,status} of this.campaign.journal(this.save)){
        if(status==='locked')continue;
        const row=element('li');
        row.append(element('span',mission.title),element('small',status==='completed'?'Completada':'En curso'));
        journal.append(row);
      }
      panel.append(journal);
    }
    if(view==='document'&&item){
      const icon=element('span','','item-icon '+(item.icon??'document'));
      icon.setAttribute('aria-hidden','true');panel.prepend(icon);
      panel.append(element('p',item.kind));
      if(item.description)panel.append(element('p',item.description,'quest-item-description'));
      panel.append(element('p',item.body),element('small','Guardado en el inventario'));
    }
    this.mobileButton(panel,{label:'Volver',action:()=>this.back()});
  }
  private notify(...messages:string[]){
    const frame=this.mobileUi.root.parentElement!;
    let list=frame.querySelector<HTMLElement>('.quest-notices');
    if(!list){
      list=element('div','','quest-notices');list.setAttribute('role','status');
      frame.append(list);
    }
    for(const message of messages.filter(Boolean)){
      const toast=element('div',message,'quest-toast');
      list.append(toast);
      this.time.delayedCall(3900,()=>toast.remove());
    }
  }
  private progression(old:Save,next:Save){
    if(old.mission===next.mission)return false;
    this.audioEngine.play('complete');
    if(!next.ending){this.audioEngine.cue('mission');this.audioEngine.play('mission');}
    const previous=this.campaign.mission(old);
    const mission=this.campaign.mission(next);
    this.notify(previous?.notice??'Objetivo completado',
      mission&&this.campaign.chapter(old)!==this.campaign.chapter(next)?'Nuevo capítulo desbloqueado · '+this.campaign.chapter(next):'',
      mission?'Nueva misión: '+mission.title:'Caso completado');
    return !!mission&&this.campaign.chapter(old)!==this.campaign.chapter(next);
  }

  private write(){if(this.save)this.saveAvailable=persist(this.save,undefined,this.campaign.id);}
  private commit(save:Save){this.save=save;this.world?.setSave(save);this.write();}
  private command(code:string){
    if(this.blocked)return;
    if(code==='KeyI'&&this.view==='inventory'){this.show('world');return;}
    if(code==='KeyM'&&this.view==='missions'){this.show('world');return;}
    const confirm=['Enter','KeyE','KeyZ','Space'].includes(code);
    if(code==='Escape'){this.back();return;}
    if(this.view==='world'){
      if(confirm)this.interact();
      if(code==='KeyI')this.show('inventory');
      if(code==='KeyM')this.show('missions');
      return;
    }
    if(this.view==='avatar'&&(code==='ArrowLeft'||code==='ArrowRight')){
      this.switchAvatar(code==='ArrowLeft'?-1:1);return;
    }
    if(this.view==='dialog'){
      if(code==='ArrowUp'||code==='ArrowDown'){this.navigate(code==='ArrowUp'?-1:1);return;}
      if(['Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'].includes(code)){
        if(this.typed<this.line.length) this.finishTyping();
        if(this.chat&&!this.chat.reaction&&!this.chat.closing)this.answer(Number(code.at(-1))-1);
        return;
      }
      if(confirm){
        if(this.typed<this.line.length)this.finishTyping();
        else this.buttons[this.choice]?.activate();
      }
      return;
    }
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)){
      this.navigate(code==='ArrowUp'||code==='ArrowLeft'?-1:1);
    } else if(confirm) this.buttons[this.choice]?.activate();
  }
  private navigate(delta:number){
    if(!this.buttons.length)return;
    let next=this.choice;
    for(let i=0;i<this.buttons.length;i++){
      next=(next+delta+this.buttons.length)%this.buttons.length;
      if(!this.buttons[next].disabled){this.focus(next);return;}
    }
  }
  private focus(i:number){this.choice=i;this.buttons.forEach((b,index)=>b.draw(index===i));}
  private back(){
    const here=this.view;
    if(here==='world'||here==='dialog'){this.pauseReturn=here;this.show('pause');return;}
    if(here==='pause'){this.show(this.pauseReturn);return;}
    if(here==='settings'||here==='controls'){this.show(this.optionsReturn);return;}
    if(here==='inventory'||here==='note'||here==='missions'){this.show('world');return;}
    if(here==='document'){this.show(this.docReturn);return;}
    if(here==='resolution'){this.chat=undefined;this.show('end');return;}
    if(here==='avatar'||here==='profession'||here==='intro'||here==='end')this.show('title');
  }
  private fade(action:()=>void|Promise<void>,style:'black'|'bands'='black'){
    if(this.blocked)return;
    this.blocked=true;this.touch.clear();this.alias.style.visibility='hidden';
    this.audioEngine.play('transition');
    const shade=this.add.graphics().setDepth(100);
    this.cameras.main.ignore(shade);
    const cover=element('div','','mobile-fade');
    cover.style.opacity='0';
    this.mobileUi.root.parentElement!.append(cover);
    const paint=(progress:number,closing:boolean)=>{
      const w=this.scale.width,h=this.scale.height;
      shade.clear().fillStyle(0x17162b);
      if(style==='black'||!closing)shade.fillStyle(0x151525,progress).fillRect(0,0,w,h);
      else for(let i=0;i<8;i++)shade.fillRect(i%2?w-Math.ceil(progress*w):0,i*h/8,Math.ceil(progress*w),Math.ceil(h/8));
      cover.style.opacity=String(progress);
    };
    this.tweens.addCounter({from:0,to:1,duration:440,onUpdate:t=>{
      paint(t.getValue()??0,true);
    },onComplete:async()=>{
      try{await action();}catch{this.notify('No se pudo cargar la escena. Intenta de nuevo.');}
      this.tweens.addCounter({from:1,to:0,duration:430,onUpdate:t=>paint(t.getValue()??0,false),
        onComplete:()=>{shade.destroy();cover.remove();this.alias.style.visibility='';this.blocked=false;}});
    }});
  }
  private label(x:number,y:number,value:string,size=12,opts:{center?:boolean;fill?:string;bold?:boolean;wrap?:number;stroke?:string;font?:string}={}){
    const family=opts.font??(size>=17?fonts.title:fonts.ui);
    const pixels=family===fonts.title&&!opts.font?Math.round(size*.74):size;
    const label=this.add.text(x,y,value,{fontFamily:family,fontSize:pixels+'px',color:opts.fill??color.cream,
      fontStyle:opts.bold?'bold':'normal',align:opts.center?'center':'left',wordWrap:{width:opts.wrap??480,useAdvancedWrap:false},
      stroke:opts.stroke,strokeThickness:opts.stroke?3:0,lineSpacing:2}).setOrigin(opts.center?.5:0,0);
    this.ui.add(label);return label;
  }
  private graphics(){
    const g=this.add.graphics();this.ui.add(g);return g;
  }
  private panel(x:number,y:number,w:number,h:number,light=false){pixelPanel(this.graphics(),x,y,w,h,light);}
  private button(x:number,y:number,w:number,h:number,entry:Entry,light=false){
    const {label,action,disabled=false}=entry;
    const box=this.graphics();
    const index=this.buttons.length;
    const size=light&&h<=22?9:11;
    const twoLines=label.length>(w-19)/(size*.62);
    const text=this.label(x+10,y+(twoLines?0:Math.floor((h-size-2)/2)),label,size,{wrap:w-19,bold:true,fill:disabled?color.muted:light?color.dark:color.cream});
    const draw=(active:boolean)=>{
      box.clear().fillStyle(light?0xca9b8e:palette.deep).fillRect(x,y,w,h);
      box.fillStyle(active?(light?0xffe3a4:palette.gold):light?0xf5d9ad:0x244998).fillRect(x+2,y+2,w-4,h-4);
      if(active)box.fillStyle(light?0x825070:cream).fillRect(x+3,y+4,2,h-8);
      text.setColor(disabled?color.muted:(light||active)?color.dark:color.cream);
    };
    const activate=()=>{if(!disabled&&!this.blocked){this.audioEngine.play('select');action();}};
    const zone=this.add.zone(x+w/2,y+h/2,w,h);this.ui.add(zone);
    if(!disabled)zone.setInteractive({useHandCursor:true}).on('pointerover',()=>this.focus(index)).on('pointerdown',activate);
    this.buttons.push({draw,activate,disabled});draw(index===this.choice&&!disabled);
  }
  private darkBackdrop(){
    const g=this.graphics().fillStyle(palette.deep).fillRect(0,0,480,320);
    for(let x=10;x<480;x+=19)for(let y=8;y<320;y+=19)if((x+y)%3===0)g.fillStyle(0x344997,.75).fillRect(x,y,2,2);
    g.fillStyle(palette.violet).fillRect(0,49,480,2).fillRect(0,286,480,2);
  }
  private titleArt(){
    this.backdrop=this.add.container(-80,0).setDepth(-1);
    this.backdrop.cameraFilter|=this.cameras.main.id;
    this.animation=city(this,this.backdrop,true);
    const shade=this.graphics();
    shade.fillStyle(0x252541,.14).fillRect(0,0,480,320);
    for(let y=200;y<320;y+=12)shade.fillStyle(0x25213a,(y-187)/155).fillRect(0,y,480,12);
    this.label(240,35,'MI PRIMER DÍA',25,{center:true,fill:color.gold,stroke:'#3b304b',font:fonts.title});
    this.label(240,83,this.campaign.title.toUpperCase(),13,{center:true,bold:true,stroke:'#47405e'});
    this.panel(147,156,186,147);
    const entries:Entry[]=[
      {label:'JUGAR',action:()=>this.newSelection()},
      {label:'CONTINUAR',disabled:!this.save,action:()=>this.resume()},
      {label:'CONFIGURACIÓN',action:()=>this.options('settings','title')},
      {label:'CONTROLES',action:()=>this.options('controls','title')}
    ];
    entries.forEach((e,i)=>this.button(160,168+i*31,160,27,e));
    this.button(344,278,125,27,{label:'Cambiar de caso',action:()=>this.switchCase()});
  }
  private selection(){
    this.darkBackdrop();this.label(240,17,'ELIGE A TU PROTAGONISTA',19,{center:true,bold:true,fill:color.gold});
    const id=avatars[this.selected];
    this.panel(32,65,202,137);this.panel(246,65,202,137);
    this.label(133,76,'RETRATO',11,{center:true,fill:color.muted});
    this.label(347,76,'VISTA EN MOVIMIENTO',11,{center:true,fill:color.muted});
    const portrait=sprite(this,this.ui,133,185,id,2.08);
    const walker=sprite(this,this.ui,347,174,id,1.52);
    this.animation=t=>{
      portrait.pose('front',0,t%3400<100);
      const step=Math.floor(t/120)%4;
      walker.body.x=347+Math.round(Math.sin(t/420)*26);
      walker.pose(Math.cos(t/420)>0?'right':'left',[0,2,0,-2][step]);
    };
    this.label(240,208,'Alias ficticio',11,{center:true,fill:color.muted});
    this.alias.placeholder=people[id].name;
    this.alias.hidden=false;
    this.button(32,231,39,25,{label:'‹',action:()=>this.switchAvatar(-1)});
    this.button(409,231,39,25,{label:'›',action:()=>this.switchAvatar(1)});
    this.button(143,264,194,27,{label:'CONFIRMAR PERSONAJE',action:()=>this.confirmAvatar()});
    this.focus(2);
  }
  private switchAvatar(delta:number){
    this.audioEngine.play('select');this.selected=(this.selected+delta+avatars.length)%avatars.length;this.show('avatar');
  }
  private confirmAvatar(){
    if(this.view==='avatar'&&!this.blocked)this.fade(()=>this.show('profession'));
  }
  private professionMenu(){
    this.darkBackdrop();this.label(240,24,'¿QUÉ PROFESIÓN EXPLORARÁS?',18,{center:true,bold:true,fill:color.gold});
    professions.forEach((p,i)=>{
      const x=20+i*149;
      this.panel(x,80,142,150);
      professionArt(this.graphics(),x+6,88,p.color,p.icon);
      this.label(x+71,168,p.name,16,{center:true,bold:true});
      this.button(x+10,194,122,25,{label:p.available?'ELEGIR':'PRÓXIMAMENTE',disabled:!p.available,action:()=>this.fade(()=>this.show('intro'))});
    });
    this.button(20,258,100,29,{label:'VOLVER',action:()=>this.show('avatar')});
  }
  private showIntro(){
    this.darkBackdrop();
    professionArt(this.graphics(),175,55,professions[0].color,professions[0].icon);
    this.label(240,138,'DERECHO',23,{center:true,bold:true,fill:color.gold});
    this.panel(42,176,396,112,true);
    this.label(59,192,this.campaign.intro,13,{fill:color.dark,wrap:360});
    this.button(163,250,154,25,{label:'COMENZAR',action:()=>this.startNew()},true);
    if(this.save)this.label(240,295,'Comenzar reemplazará tu partida guardada.',10,{center:true,fill:color.muted});
  }
  private startNew(){
    const id=avatars[this.selected];
    const alias=this.alias.value.trim().replace(/\s+/g,' ').slice(0,18)||people[id].name;
    this.fade(async()=>{
      this.commit({...fresh(id),alias,careerId:this.save?.careerId,recommendationIds:this.save?.recommendationIds,map:'street',...street.spawn});
      await this.openWorld();this.show('world');
      this.notify('Nueva misión: '+(this.campaign.mission(this.save!)?.title??''));
    });
  }
  private resume(){
    if(!this.save)return;
    this.fade(async()=>{
      if(this.save?.ending){this.show('end');return;}
      await this.openWorld();this.show('world');
      if(this.save?.mission===0)this.notify('Nueva misión: '+(this.campaign.mission(this.save)?.title??''));
    });
  }
  private async openWorld(){
        const save=this.save;
    const drawOffice=save?.map==='street'?undefined:await officeMaps[this.campaign.maps.office]?.();
    this.world?.destroy();
    this.world=save?new World(this,save,this.campaign,drawOffice):undefined;
    if(this.world){
      this.world.layer.setDepth(-2);
      this.world.layer.cameraFilter|=this.hudCamera.id;
      this.world.frame(this.cameras.main,this.mode);
    }
  }
  private drawHud(){
    const s=this.save!;
    const mission=s.map==='street'?(s.mission===0?'Entra al estudio jurídico.':'Regresa al estudio jurídico.'):
      this.campaign.objective(s);
    const g=this.graphics();
    g.fillStyle(0x25253e,.9).fillRect(8,8,350,34).fillRect(373,8,99,46);
    g.fillStyle(0xd5a48c).fillRect(8,40,350,2).fillRect(373,52,99,2);
    this.label(17,11,this.campaign.chapter(s),9,{fill:color.gold,wrap:330,font:fonts.title});
    this.objectiveText=this.label(17,25,mission,10,{fill:color.cream,wrap:330});
    const bag=this.label(382,12,'I  EXPEDIENTE',10,{fill:color.cream,bold:true});
    this.label(382,26,(s.alias??people[s.avatar].name).slice(0,14),9,{fill:color.gold});
    this.label(382,38,'M  MISIONES',10,{fill:color.cream,bold:true}).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.show('missions'));
    bag.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.show('inventory'));
    this.interaction=this.label(240,291,'',11,{center:true,stroke:'#3a2c46',bold:true});
    this.interaction.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.interact());
  }
  private interact(){
    if(this.view!=='world'||this.blocked)return;
    const t=this.world?.near,s=this.save;
    if(!t||!s)return;
    if(t.door){
      this.fade(async()=>{
        this.commit({...s,map:t.door,...(t.door==='office'?insideSpawn:{x:384,y:255})});
        await this.openWorld();this.show('world');
      });
      return;
    }
    if(t.doc){
      this.docIndex=this.campaign.items.findIndex(d=>d.id===t.doc);
      this.docReturn='world';
      const next=this.campaign.take(s,t.doc);
      const item=this.campaign.items[this.docIndex];
      if(next!==s){this.audioEngine.play(item.icon==='letter'?'clue':'pickup');this.audioEngine.cue('evidence');}
      if(next!==s)this.notify(item.pickup??'Has obtenido '+item.name,...(s.evidence.length?[]:['Presiona I para revisar tus documentos']));
      const changed=this.progression(s,next);
      this.commit(next);
      if(changed)this.fade(()=>this.show('document'),'bands');else this.show('document');
      return;
    }
    if(t.note){this.line=t.note;this.show('note');return;}
    this.openChat(t);
  }
  private openChat(t:Target){
    const s=this.save!;
    const id=this.campaign.targetNode(t,s);
    const node=id&&this.campaign.node(id,s);
    if(!node){
      this.line=t.person==='reception'?'La doctora Valeria te espera en su oficina.':'Consulta el objetivo actual para saber qué hacer a continuación.';
      this.show('note');return;
    }
    const open=()=>{this.audioEngine.play('conversation');this.chat={node,draft:s};this.show('dialog');};
    if(node.mode==='importante')this.fade(async()=>{this.cinematic??=(await import('./cinematics.ts')).cinematic;open();},'bands');else open();
  }
  private drawDialogue(){
    const chat=this.chat!;
    const isMajor=chat.node.mode==='importante';
    if(isMajor){
      this.backdrop=this.add.container(0,0).setDepth(-1);
      this.backdrop.cameraFilter|=this.cameras.main.id;
      this.stage=this.cinematic!(this,this.backdrop,chat.node,chat.draft.avatar,this.campaign.guest,id=>this.campaign.character(id));
    }
    this.panel(9,198,462,120,true);
    this.panel(18,181,161,24);
    this.label(26,187,this.campaign.character(chat.node.speaker).name,11,{bold:true,fill:color.gold});
    this.line=chat.closing?chat.node.followUp??'':chat.reaction??chat.node.text;
    this.typed=0;this.nextType=0;
    this.text=this.label(22,210,'',15,{fill:color.dark,wrap:430,font:fonts.story});
    this.continueMark=this.label(451,289,'▼',13,{fill:'#86546a',bold:true});
    const zone=this.add.zone(240,231,452,52).setInteractive();this.ui.add(zone);
    zone.on('pointerdown',()=>{
      if(this.blocked)return;
      if(this.typed<this.line.length)this.finishTyping();
      else if(chat.reaction||chat.closing)this.advance();
    });
    this.label(22,288,'E / Z / ENTER',9,{fill:'#86546a'});
  }
  private finishTyping(){
    if(this.mobileDialog&&this.view==='dialog'){
      this.typed=this.line.length;
      this.mobileDialog.line.firstElementChild!.textContent=this.line;
      this.mobileDialog.options.style.visibility='';
      this.mobileDialog.options.inert=false;
      this.mobileDialog.header.querySelector('.mobile-skip')?.remove();
      this.focus(0);
      return;
    }
    if(this.typed===this.line.length&&this.buttons.length)return;
    this.typed=this.line.length;this.text?.setText(this.line);this.continueMark?.setVisible(false);
    if(this.chat?.reaction||this.chat?.closing){
      this.button(345,276,110,24,{label:'CONTINUAR',action:()=>this.advance()},true);
    }else this.chat?.node.choices.forEach((c,i)=>this.button(20,249+22*i,440,21,{label:(i+1)+'. '+c.label,action:()=>this.answer(i)},true));
    this.focus(0);
  }
  private answer(index:number){
    const chat=this.chat;
    if(!chat||chat.reaction||chat.closing||this.blocked)return;
    this.audioEngine.play('confirm');
    const choice=chat.node.choices[index];
    this.chat={node:chat.node,draft:choose(chat.draft,choice),reaction:choice.reply,next:choice.next};
    this.show('dialog');
  }
  private advance(){
    const chat=this.chat;
    if(!chat||this.blocked)return;
    if(chat.node.followUp&&!chat.closing){
      this.chat={...chat,closing:true};this.show('dialog');return;
    }
    const next=chat.next&&this.campaign.node(chat.next,chat.draft);
    if(next){this.chat={node:next,draft:chat.draft};this.show('dialog');return;}
    const changed=this.save?this.progression(this.save,chat.draft):false;
    this.commit(chat.draft);
    const done=()=>{
      if(chat.draft.ending){this.show('resolution');return;}
      this.chat=undefined;this.show('world');
    };
    if(chat.node.mode==='importante'||changed)this.fade(done,'bands');else done();
  }
  private options(view:'controls'|'settings',from:View){this.optionsReturn=from;this.show(view);}
  private menuOverlay(){
    const view=this.view;
    if(!this.world||!this.world.layer.visible)this.darkBackdrop();
    else this.graphics().fillStyle(0x292341,.47).fillRect(0,0,480,320);
    this.panel(54,40,372,240);
    const heading:Partial<Record<View,string>>={pause:'PARTIDA EN PAUSA',settings:'CONFIGURACIÓN',controls:'CONTROLES',note:'ESTUDIO JURÍDICO'};
    this.label(240,56,heading[view]??'',17,{center:true,fill:color.gold,bold:true});
    if(view==='controls'){
      ['WASD / Flechas     Caminar','E / Z / Enter      Interactuar y continuar','↑ / ↓ y Enter      Elegir una respuesta','1 / 2 / 3          Respuesta directa','I / M              Inventario / Misiones','Esc                Pausa / Volver'].forEach((s,i)=>this.label(76,91+i*22,s,11));
    }
    if(view==='pause'){
      const entries:Entry[]=[
        {label:'REANUDAR',action:()=>this.show(this.pauseReturn)},
        {label:'CONTROLES',action:()=>this.options('controls','pause')},
        {label:'CONFIGURACIÓN',action:()=>this.options('settings','pause')},
        {label:inQuest()?'GUARDAR Y VOLVER A VOCAQUEST':'GUARDAR Y VOLVER AL MENÚ',action:()=>this.leaveGame()}
      ];
      entries.forEach((e,i)=>this.button(98,93+i*38,284,31,e));
      return;
    }
    if(view==='note')this.label(78,107,this.line,13,{wrap:320});
    this.button(171,244,138,27,{label:'VOLVER',action:()=>this.back()});
  }
  private resolution(){
    const chat=this.chat!;
    const end=this.campaign.ending(chat.draft.ending!);
    this.backdrop=this.add.container(0,0).setDepth(-1);
    this.backdrop.cameraFilter|=this.cameras.main.id;
    this.stage=this.cinematic!(this,this.backdrop,chat.node,chat.draft.avatar,this.campaign.guest,id=>this.campaign.character(id));
    this.panel(9,198,462,120,true);
    this.panel(18,181,161,24);
    this.label(26,187,'DESENLACE',11,{bold:true,fill:color.gold});
    this.label(22,212,end[1],15,{fill:color.dark,wrap:430,font:fonts.story});
    this.button(334,280,120,25,{label:'CONTINUAR',action:()=>this.fade(()=>{
      this.chat=undefined;this.show('end');
    })},true);
  }
  private ending(){
    const s=this.save!;
    const end=this.campaign.ending(s.ending!);
    this.backdrop=this.add.container(-111,0).setDepth(-1);
    this.backdrop.cameraFilter|=this.cameras.main.id;
    this.animation=city(this,this.backdrop,true);
    this.graphics().fillStyle(0x25213a,.60).fillRect(0,0,480,320);
    this.panel(36,27,408,265);
    this.label(240,44,'CAPÍTULO COMPLETADO',13,{center:true,bold:true,fill:color.gold});
    this.label(240,68,end[0],20,{center:true,bold:true});
    this.label(56,104,end[1],12,{wrap:370});
    const strategy=this.campaign.strategy(s);
    this.label(56,158,s.evidence.length+' objetos revisados. '+(strategy??''),10,{fill:color.muted,wrap:370});
    this.label(56,183,'Desenlace de un caso ficticio.',10,{fill:color.muted});
    this.button(52,215,177,30,{label:'VOLVER A JUGAR',action:()=>this.replay()});
    this.button(235,215,193,30,{label:'ELEGIR OTRA PROFESIÓN',action:()=>this.changeProfession()});
    this.button(151,251,178,27,{label:'MENÚ PRINCIPAL',action:()=>this.leaveGame()});
  }
  private switchCase(){
    const url=new URL(location.href);
    if(this.campaign.id==='original')url.searchParams.delete('caso');else url.searchParams.set('caso','original');
    location.assign(url);
  }
  private newSelection(){this.fade(()=>{this.alias.value='';this.selected=0;this.show('avatar');});}
  private leaveGame(){this.write();this.chat=undefined;inQuest()?returnToQuest():this.show('title');}
  private replay(){
    const s=this.save!;
    this.alias.value=s.alias??'';this.selected=avatars.indexOf(s.avatar);this.startNew();
  }
  private changeProfession(){
    const s=this.save!;
    this.alias.value=s.alias??'';this.selected=avatars.indexOf(s.avatar);this.show('profession');
  }
  private show(view:View){
    const previous=this.view;
    if(previous!==view){
      if(view==='inventory')this.audioEngine.play('inventory');
      if(previous==='inventory'&&view!=='document')this.audioEngine.play('close');
      if(view==='resolution')this.audioEngine.play('ending');
    }
    this.view=view;this.alias.hidden=true;this.touch.clear();
    this.mobileUi.root.parentElement!.append(this.alias);
    this.mobileUi.reset(view);
    this.mobileUi.root.hidden=this.mode==='desktop';
    this.mobileHud=undefined;this.mobileDialog=undefined;
    this.ui?.destroy();this.backdrop?.destroy();this.backdrop=undefined;
    this.ui=this.add.container(0,0);this.buttons=[];this.choice=0;this.animation=undefined;this.stage=undefined;
    this.ui.cameraFilter|=this.cameras.main.id;
    this.text=undefined;this.objectiveText=undefined;this.areaText=undefined;this.interaction=undefined;this.continueMark=undefined;
    const menu=['title','avatar','profession','intro','end'].includes(view)||
      ((view==='controls'||view==='settings')&&this.optionsReturn==='title');
    this.world?.layer.setVisible(!menu);
    if(view==='title')this.audioEngine.track='title';
    else if(view==='avatar')this.audioEngine.track='avatar';
    else if(view==='resolution'||view==='end')this.audioEngine.track='ending';
    else if(view==='dialog'&&this.chat?.node.mode==='importante')this.audioEngine.track='scene';
    else if(view==='world')this.audioEngine.track=this.campaign.mission(this.save!)?.id==='carta'?'mystery':'world';
    if(view==='settings'){
      this.mobileUi.root.hidden=false;
      const settings=this.mobileUi.screen('Configuración de audio','quest-overlay');
      settings.append(audioSettings(this.audioEngine));
      this.mobileButton(settings,{label:'Volver',action:()=>this.back()});
      return;
    }
    if(view==='inventory'||view==='document'||view==='missions'){this.mobileUi.root.hidden=false;this.questOverlay(view);return;}
    if(this.mode!=='desktop'){this.mobileView(view);return;}
    switch(view){
      case 'title':this.titleArt();break;
      case 'avatar':this.selection();break;
      case 'profession':this.professionMenu();break;
      case 'intro':this.showIntro();break;
      case 'world':this.drawHud();break;
      case 'dialog':this.drawDialogue();break;
      case 'resolution':this.resolution();break;
      case 'end':this.ending();break;
      default:this.menuOverlay();
    }
  }
  update(t:number,dt:number){

    this.animation?.(t);
    this.stage?.(t,!!this.chat?.reaction);
    if(this.view==='dialog'&&!this.blocked&&(this.text||this.mobileDialog)&&this.typed<this.line.length&&t>=this.nextType){
      this.typed=Math.min(this.line.length,this.typed+2);
      const line=this.line.slice(0,this.typed);
      this.text?.setText(line);
      if(this.mobileDialog)this.mobileDialog.line.firstElementChild!.textContent=line;
      if(this.typed%8===0)this.audioEngine.play('type');
      this.nextType=t+25;
      if(this.typed===this.line.length)this.finishTyping();
    }
    this.continueMark?.setAlpha(.65+Math.sin(t/160)*.35);
    if(!this.world||this.view!=='world'||this.blocked)return;
    const down=(dir:string,key:string)=>this.keys[dir].isDown||this.keys[key].isDown||[...this.touch].some(code=>code.startsWith(dir+':'));
    const dx=Number(down('RIGHT','D'))-Number(down('LEFT','A'));
    const dy=Number(down('DOWN','S'))-Number(down('UP','W'));
    this.world.update(t,dt,dx,dy,(x,y)=>{
      if(!this.save)return;
      this.save.x=x;this.save.y=y;
      if(t-this.lastStep>230){this.lastStep=t;this.audioEngine.play('step');}
      if(t-this.lastSave>600){this.lastSave=t;this.write();}
    });
    this.world.frame(this.cameras.main,this.mode,dt);
    if(this.mobileHud){
      const hint=this.world.near?.label??'';
      if(this.mobileHud.area.textContent!==this.world.area)this.mobileHud.area.textContent=this.world.area;
      this.mobileHud.hint.hidden=!hint;
      if(this.mobileHud.hint.textContent!==hint)this.mobileHud.hint.textContent=hint;
    }
    this.areaText?.setText(this.world.area);
    this.interaction?.setText(this.world.near?'E · '+this.world.near.label:this.saveAvailable?'':'Guardado local no disponible');
  }
}
