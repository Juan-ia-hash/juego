import type Phaser from 'phaser';
import { height, width, rooms, targets } from './floor.ts';

export type Block = {x:number;y:number;w:number;h:number};
export function officeArt(scene:Phaser.Scene,layer:Phaser.GameObjects.Container) {
    const blocks:Block[]=[];
    const gameArt = scene.add.graphics(); layer.add(gameArt);
    const fill = (x:number,y:number,w:number,h:number,c:number,a=1) =>
      gameArt.fillStyle(c,a).fillRect(x,y,w,h);
    const box = (x:number,y:number,w:number,h:number) => blocks.push({x,y,w,h});
    function table(x: number,y: number,w: number,h: number, computer = false) {
      fill(x+3,y+5,w,h+9,0x211911,.36); fill(x,y,w,h+7,0x4d3023);
      fill(x,y,w,h,0x75472c); fill(x+3,y+3,w-6,h-6,0x9b6844); fill(x+4,y+4,w-8,2,0xc18a57);
      for(let i=0;i<4;i++) fill(x+6,y+9+i*5,w-12,1,0x57361f,.23);
      box(x,y,w,h+6);
      if(computer) {
        fill(x+10,y+7,25,15,0x242e2d); fill(x+12,y+9,21,10,0x68867b);
        fill(x+21,y+22,5,3,0x30322d); fill(x+12,y+27,21,4,0xbaae8d);
        fill(x+w-27,y+10,15,12,0xe9d5a7); fill(x+w-24,y+13,9,1,0x917951);
      }
    }
    function shelf(x: number,y: number,w: number) {
      fill(x,y,w,43,0x503629); fill(x+3,y+3,w-6,33,0x693f2a); fill(x+3,y+19,w-6,3,0xb07c50); fill(x,y+37,w,5,0xa36943);
      const palette = [0x8d5147,0xd1aa65,0x638275,0x687e95,0xbe8e68];
      for(let row=0;row<2;row++) for(let i=0;i<(w-10)/8;i++) {
        const h = 8+(i*7+row)%5;
        fill(x+5+i*8,y+17+row*17-h,6,h,palette[(i+row*2)%palette.length]);
      }
      box(x,y,w,43);
    }
    function plant(x: number,y: number) {
      fill(x+3,y+14,14,10,0xa96345); fill(x+1,y+12,18,4,0xc28155);
      fill(x+5,y+3,10,11,0x345a46); fill(x,y+5,8,6,0x60845c); fill(x+11,y+2,9,7,0x4d7454); fill(x+7,y,6,7,0x79976a);
      box(x,y+8,20,17);
    }
    function seat(x:number,y:number,w=25) {
      fill(x+2,y+4,w,20,0x32291e,.35); fill(x,y,w,20,0x344d40);
      fill(x+3,y+3,w-6,11,0x647c62); fill(x+2,y+17,w-4,3,0x263b30); box(x,y,w,20);
    }


      fill(0,0,width,height,0x222822);
      fill(15,226,866,102,0x646b59);
      for(let x=15;x<881;x+=30) for(let y=226;y<328;y+=20) {
        fill(x,y,28,18,((x+y)%4===1)?0x717662:0x676e5a);
        fill(x,y,28,1,0x9c9b7e,.28);
      }
      fill(15,268,866,19,0x424b3e,.55);
      fill(15,267,866,1,0xc5b387,.35); fill(15,287,866,1,0xc5b387,.35);
      for(const room of rooms) {
        const {x,y,top,type} = room;
        const wallY = top ? y+202 : y;
        fill(x,y,210,210,room.color);
        for(let row=0;row<26;row++) {
          fill(x+4,y+row*8,202,1,0x38281c,.17);
          for(let col=0;col<4;col++) fill(x+8+col*49+(row%2)*11,y+row*8+1,1,7,0x31251a,.16);
        }
        fill(x,y,6,210,0x382f25); fill(x+204,y,6,210,0x382f25);
        box(x,y,6,210); box(x+204,y,6,210);
        const opposite = top ? y : y+202;
        fill(x,opposite,210,8,0x4e3f31); box(x,opposite,210,8);
        for(const [sx,sw] of [[x,81],[x+129,81]]) {
          fill(sx,wallY,sw,8,0x4e3f31); fill(sx,wallY,sw,2,0x8f7154); box(sx,wallY,sw,8);
        }
        fill(x+81,wallY,48,8,0xd2a878); fill(x+81,wallY,3,8,0x6b4732); fill(x+126,wallY,3,8,0x6b4732);
        const windowY=top ? y+8 : y+191;
        fill(x+64,windowY,82,10,0x4b4437); fill(x+67,windowY+2,76,6,0x99b8b3); fill(x+104,windowY+1,3,8,0xddca98);
        plant(x+172,top?y+30:y+50);
        const rugY = top ? y+143 : y+120;
        fill(x+51,rugY,108,40,0x4d5d4d,.8); fill(x+54,rugY+3,102,34,0x65705a,.8);
        if(type==='library') { shelf(x+21,y+29,136); shelf(x+18,y+68,68); table(x+51,y+119,75,22); }
        if(type==='archive') {
          shelf(x+18,y+30,139); table(x+20,y+91,166,28);
          for(const t of targets.filter(item=>item.doc)) {
            fill(t.x-7,y+99,14,12,0xead2a0); fill(t.x-4,y+102,8,1,0x8b7350); fill(t.x-4,y+105,7,1,0x8b7350);
          }
        }
        if(type==='junior'||type==='valeria') { shelf(x+18,y+32,63); table(x+52,y+84,108,35,true); seat(x+94,y+64); }
        if(type==='reception') { table(x+28,y+60,102,37,true); seat(x+154,y+141); }
        if(type==='waiting') { seat(x+22,y+54,104); seat(x+22,y+137,104); table(x+25,y+103,43,23); }
        if(type==='interview') { table(x+36,y+126,130,32); seat(x+133,y+73); }
        if(type==='negotiation') { table(x+47,y+124,116,37); seat(x+42,y+82); seat(x+128,y+82); }
        layer.add(scene.add.text(x+105,top?y+188:y+16,room.name,{fontFamily:'monospace',fontSize:'11px',color:'#fff0cc',backgroundColor:'#342b22',padding:{x:5,y:3}}).setOrigin(.5,0));
      }
      box(0,0,16,560); box(880,0,16,560);
    return blocks;
}