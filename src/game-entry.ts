import Phaser from 'phaser';
import { Rpg } from './game/Rpg.ts';
import { currentLayout, desktopSize } from './game/responsive.ts';
import './style.css';

const frame=document.querySelector<HTMLElement>('#frame')!;
const mode=currentLayout();
frame.dataset.layout=mode;
new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  width: mode==='desktop'?desktopSize.width:frame.clientWidth,
  height: mode==='desktop'?desktopSize.height:frame.clientHeight,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#17162b',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  banner: false,
  scene: [Rpg]
});
