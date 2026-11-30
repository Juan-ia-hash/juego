import type Phaser from 'phaser';
import type { Person } from './derecho.ts';
import { sprite } from './sprites.ts';

export const street={width:768,height:352,entry:{x:384,y:212},spawn:{x:384,y:273}};
export const streetBlocks=[
  {x:0,y:0,w:768,h:205},{x:88,y:214,w:23,h:19},{x:639,y:216,w:24,h:22},
  {x:158,y:236,w:45,h:13},{x:551,y:235,w:45,h:13},{x:54,y:289,w:83,h:33},{x:605,y:290,w:88,h:33}
];
const colors=[0xe2b59e,0xe9c29b,0xcc786b,0xd4a779,0x9dafaa];
export function city(scene:Phaser.Scene,layer:Phaser.GameObjects.Container,title=false) {
  const g=scene.add.graphics();
  layer.add(g);
  const r=(x:number,y:number,w:number,h:number,c:number)=>g.fillStyle(c).fillRect(x,y,w,h);
  r(0,0,768,352,0x8496b9);
  r(0,90,768,120,0xa79ab1);
  for(let i=0;i<23;i++){
    const h=18+(i*23)%52;
    r(i*35,106-h,31,h, i%2?0x7383a3:0x69799d);
    for(let j=0;j<3;j++) r(i*35+5+j*8,99-h,3,3,0xa3a4bd);
  }
  r(24,30,22,4,0xe7c6ac);r(16,34,55,6,0xe7c6ac);r(532,27,64,5,0xd8bfba);
  r(0,201,768,80,0xc6aaa2);
  for(let y=208;y<281;y+=16) for(let x=0;x<768;x+=32){
    r(x+(y%32===16?8:0),y,30,14,(x+y)%5===0?0xd2b6a8:0xcdb4a8);
  }
  r(0,276,768,6,0x826d79);r(0,283,768,69,0x55556c);r(0,283,768,3,0x6e697e);
  for(let x=4;x<768;x+=44) r(x,330,26,2,0xc6a783);
  for(let i=0;i<5;i++){
    const x=8+i*151, y=92+(i*13)%31;
    r(x,y,146,114,0x50485d);r(x+4,y+5,138,105,colors[i]);r(x,y,146,8,0xa76469);
    r(x+2,y+10,140,4,0xf0c294);r(x+5,193,137,13,0x655161);
    for(let j=0;j<4;j++){
      const a=x+10+j*34;
      r(a,y+22,23,28,0x54465e);r(a+3,y+25,17,21,0x789397);r(a+3,y+25,17,7,0xb7b5a7);
      r(a+10,y+25,2,21,0x54465e);r(a-2,y+48,27,3,0xe4b995);
      if(i!==2){r(a,165,23,24,0x8f686b);r(a+3,168,17,18,0x6c7181);}
    }
  }
  r(322,153,124,24,0x49445a);r(325,156,118,18,0x686081);
  const sign=scene.add.text(384,165,'ESTUDIO JURÍDICO',{fontFamily:'monospace',fontStyle:'bold',fontSize:'10px',color:'#fff0c4'}).setOrigin(.5);
  layer.add(sign);
  r(359,179,50,28,0x51445b);r(362,182,44,24,0x748d94);r(383,182,3,24,0xd7a992);
  r(354,207,60,5,0x765d6b);r(350,212,68,4,0xa98885);
  for(const x of [99,660,258,505]){
    r(x-2,199,5,29,0x694459);r(x-13,192,26,9,0x3f666b);r(x-18,178,36,17,0x447e75);
    r(x-12,173,24,16,0x589681);r(x-11,177,17,5,0x79a38a);r(x-17,187,9,6,0x609485);
  }
  for(const x of [158,551]) {r(x+3,239,39,4,0x504258);r(x,233,45,7,0x825b65);r(x+2,232,41,2,0xc39071);r(x+4,242,4,7,0x585064);r(x+36,242,4,7,0x585064);}
  for(const [x,c] of [[54,0xba6574],[605,0x70938b]]){
    r(x,304,83,13,0x3a354f);r(x+5,298,73,16,c);r(x+18,290,48,12,c);
    r(x+24,292,34,7,0x464b66);r(x+24,292,34,2,0x9c9ab1);
    r(x+12,314,13,8,0x2f2b42);r(x+57,314,13,8,0x2f2b42);r(x+6,305,6,3,0xefc98c);
  }
  const walkers=([['iris',244,120,1],['nico',256,390,-1],['sol',237,723,-1]] as [Person,number,number,number][]).map(([id,y,x,d])=>({person:sprite(scene,layer,x,y,id,.67),x,d}));
  const lights=scene.add.graphics();layer.add(lights);
  return (time:number)=>{
    walkers.forEach(({person,x,d},i)=>{
      person.body.x=((x+d*time*.021)%768+768)%768;
      person.pose(d>0?'right':'left',Math.floor(time/150+i)%3-1);
    });
    if(title){
      lights.clear().fillStyle(0xffe7ae,.35);
      for(let i=0;i<14;i++) lights.fillRect((i*59+time*.005)%480,30+(i*31)%110,1+(i%2),1);
    }
  };
}
