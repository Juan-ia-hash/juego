const scores={
  title:[158,[60,64,67,72,71,67,64,62],48],
  avatar:[128,[67,69,72,76,74,72,69,67],55],
  interview:[215,[60,64,67,64,62,65,69,65],48],
  analysis:[155,[62,65,69,72,69,65,64,60],50],
  results:[180,[67,72,76,79,76,74,72,67],48],
  world:[165,[64,67,69,72,74,72,69,67],48],
  scene:[205,[57,60,64,67,65,64,62,60],45],
  mystery:[225,[57,60,63,64,58,62,65,63],45],
  evidence:[180,[60,67,72,74,76,72,67,64],48],
  mission:[145,[67,71,74,79,77,74,72,67],55],
  ending:[235,[72,76,79,76,74,72,67,60],48]
} as const;
const effects={
  step:[45],select:[81],confirm:[74,81],conversation:[67,72],type:[62],
  pickup:[69,76,81],inventory:[57,64],close:[64,57],clue:[65,68,77],
  mission:[62,69,74],complete:[64,67,72,76],unlock:[67,72,76,84],
  transition:[57,52],ending:[60,64,67,72]
} as const;
export type Track=keyof typeof scores;
type Effect=keyof typeof effects;
type Channel='master'|'music'|'effects';
type Toggle='music'|'effects';
const key='vocaquest-audio-v4';
const clamp=(v:number)=>Number.isFinite(v)?Math.min(1,Math.max(0,v)):1;
type Preferences={levels:Record<Channel,number>;music:boolean;effects:boolean};
let preferences:Preferences={levels:{master:.75,music:.60,effects:.6},music:true,effects:true};
try{
  const value=JSON.parse(localStorage.getItem(key)??'null') as Partial<Preferences>|null;
  const legacyMusic=localStorage.getItem('rpg-music');
  const legacyEffects=localStorage.getItem('rpg-effects')??localStorage.getItem('vocaquest-sound');
  preferences={
    music:value?.music??legacyMusic!=='0',effects:value?.effects??legacyEffects!=='0',
    levels:Object.fromEntries(Object.entries(preferences.levels).map(([name,level])=>[name,clamp(value?.levels?.[name as Channel]??level)])) as Preferences['levels']
  };
}catch{/* Browser storage is optional. */}
type Voice={track:Track;bus:GainNode;step:number;next:number;retireAt?:number};
export class AudioManager{
  private ctx?:AudioContext;
  private buses?:Record<Channel,GainNode>;
  private voices:Voice[]=[];
  private current:Track='title';
  private cueTimer?:number;
  private enabled=false;
  get music(){return preferences.music;}
  get effects(){return preferences.effects;}
  get track(){return this.current;}
  set track(track:Track){
    this.current=track;
    if(this.cueTimer===undefined)this.switchTrack(track);
  }
  cue(track:Track){
    if(this.cueTimer!==undefined)clearTimeout(this.cueTimer);
    this.switchTrack(track);
    this.cueTimer=window.setTimeout(()=>{this.cueTimer=undefined;this.switchTrack(this.current);},2400);
  }
  enable(){
    try{
      if(!this.ctx){
        const ctx=new AudioContext();
        this.ctx=ctx;
        const master=ctx.createGain(),music=ctx.createGain(),effects=ctx.createGain();
        master.connect(ctx.destination);music.connect(master);effects.connect(master);
        this.buses={master,music,effects};
        this.apply(false);
      }
      if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{});
      if(!this.enabled){
        this.enabled=true;
        window.setInterval(()=>this.schedule(),65);
        document.addEventListener('visibilitychange',()=>this.apply());
      }
    }catch{/* Audio is optional when unsupported. */}
  }
  getVolume(channel:Channel){return preferences.levels[channel];}
  setVolume(channel:Channel,value:number){
    preferences.levels[channel]=clamp(value);this.persist();this.apply();
  }
  toggle(kind:Toggle){preferences[kind]=!preferences[kind];this.persist();this.apply();}
  private persist(){try{localStorage.setItem(key,JSON.stringify(preferences));}catch{/* Session only. */}}
  private apply(ramp=true){
    if(!this.ctx||!this.buses)return;
    for(const name of ['master','music','effects'] as const){
      const value=(name==='master'?document.hidden:!preferences[name])?0:preferences.levels[name];
      const gain=this.buses[name].gain;
      if(ramp)gain.setTargetAtTime(value,this.ctx.currentTime,.045);else gain.value=value;
    }
  }
  private switchTrack(track:Track){
    const ctx=this.ctx,buses=this.buses;
    if(!ctx||!buses||ctx.state!=='running')return;
    if(this.voices.some(v=>v.track===track&&v.retireAt===undefined))return;
    const now=ctx.currentTime;
    for(const voice of this.voices)if(voice.retireAt===undefined){
      voice.retireAt=now+.52;
      voice.bus.gain.cancelScheduledValues(now);voice.bus.gain.setValueAtTime(voice.bus.gain.value,now);
      voice.bus.gain.linearRampToValueAtTime(0,voice.retireAt);
    }
    if(this.voices.length>=2)this.voices.shift()?.bus.disconnect();
    const bus=ctx.createGain();
    bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(1,now+.52);bus.connect(buses.music);
    this.voices.push({track,bus,step:0,next:now+.02});
  }
  private schedule(){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running')return;
    if(!this.voices.length)this.switchTrack(this.current);
    const now=ctx.currentTime;
    this.voices=this.voices.filter(v=>{
      if(v.retireAt===undefined||v.retireAt>now)return true;
      v.bus.disconnect();return false;
    });
    for(const voice of this.voices){
      const [ms,melody,bass]=scores[voice.track];
      const beat=ms/1000;
      if(voice.next<now)voice.next=now+.015;
      while(voice.next<now+.145&&(voice.retireAt===undefined||voice.next<voice.retireAt)){
        const step=voice.step++;
        if(this.music&&!document.hidden){
          const phrase=Math.floor(step/melody.length)%4;
          const shift=[0,5,0,7][phrase];
          const tone=melody[step%melody.length]+shift;
          this.note(tone,beat*1.3,.105,'triangle',voice.next,voice.bus);
          if(step%2===0)this.note(bass+shift+(step%8===6?7:0),beat*1.65,.07,'sine',voice.next,voice.bus);
          if(step%4===2)this.note(tone+12,beat*.38,.022,'square',voice.next,voice.bus);
        }
        voice.next+=beat;
      }
    }
  }
  private note(midi:number,length:number,volume:number,type:OscillatorType,start:number,to:AudioNode){
    const ctx=this.ctx!;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain();
    oscillator.frequency.value=440*2**((midi-69)/12);oscillator.type=type;
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    oscillator.connect(gain);gain.connect(to);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start(start);oscillator.stop(start+length+.014);
  }
  play(effect:Effect){
    if(!this.effects||!this.ctx||!this.buses||this.ctx.state!=='running'||document.hidden)return;
    const now=this.ctx.currentTime;
    effects[effect].forEach((midi,i)=>this.note(midi,effect==='step'||effect==='type'?.035:.115,
      effect==='type'?.018:.092,'triangle',now+i*.06,this.buses!.effects));
  }
}
export const audioManager=new AudioManager();
