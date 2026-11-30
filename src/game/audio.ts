type Track='title'|'world'|'scene';
type Effect='step'|'select'|'type'|'transition'|'mission';
export class GameAudio {
  music=false;
  effects=true;
  track:Track='title';
  private context?:AudioContext;
  private bar=0;
  private next=0;
  constructor(){
    try {
      this.music=localStorage.getItem('rpg-music')==='1';
      this.effects=localStorage.getItem('rpg-effects')!=='0';
    } catch { /* Session settings remain available. */ }
  }
  enable(){
    try{
      this.context ??= new AudioContext();
      if(this.context.state==='suspended') void this.context.resume().catch(()=>{});
    } catch { /* Playing without audio is supported. */ }
  }
  toggle(kind:'music'|'effects'){
    this[kind]=!this[kind];
    try{localStorage.setItem('rpg-'+kind,this[kind]?'1':'0');}catch{/* Session only. */}
  }
  private note(f:number,length:number,volume:number,type:OscillatorType,delay=0){
    const ctx=this.context;
    if(!ctx||ctx.state!=='running') return;
    const start=ctx.currentTime+delay;
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;osc.frequency.value=f;
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.01);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.start(start);osc.stop(start+length+.02);
  }
  update(t:number){
    if(!this.music||t<this.next) return;
    const notes={title:[262,330,392,523,440,392,330,294],world:[220,262,330,392,330,294,262,196],scene:[196,233,294,349,330,294,233,174]}[this.track];
    const index=this.bar++%notes.length;
    this.note(notes[index],.31,.025,'triangle');
    if(index%2===0) this.note(notes[index]/2,.4,.017,'sine');
    this.next=t+(this.track==='scene'?350:270);
  }
  play(effect:Effect){
    if(!this.effects) return;
    const fx={step:[85],select:[560,740],type:[304],transition:[221,144],mission:[392,523,659]}[effect];
    fx.forEach((f,i)=>this.note(f,effect==='step'||effect==='type'?.045:.13,effect==='type'?.009:.024,'square',i*.065));
  }
}
