import { fresh, load, persist } from '../game/state.ts';
import type { StudentProfile } from './model.ts';

export const missionRegistry:Readonly<Record<string,{chapter:string;story:string}>>={C21:{chapter:'El expediente perdido',story:'expediente-027'}};
export const inQuest=()=>new URLSearchParams(location.search).has('mision');
export function launchMission(id:string,profile:StudentProfile,recommended:string[],demo=false,original=false){
  if(!missionRegistry[id])return;
  const url=new URL(location.href);
  url.search='';
  url.searchParams.set('juego','1');url.searchParams.set('mision',id);
  if(original)url.searchParams.set('caso','original');
  const story=original?'original':missionRegistry[id].story;
  if(demo)url.searchParams.set('demo','1');
  const previous=load(demo,story);
  persist({
    ...(previous??{...fresh(profile.avatar),map:'street' as const,x:384,y:273}),
    avatar:profile.avatar,alias:profile.apodo,careerId:id,recommendationIds:recommended
  },demo,story);
  location.assign(url);
}
export function returnToQuest(){
  const url=new URL(location.href);
  url.search='';url.hash='';url.searchParams.set('regreso','1');
  location.assign(url);
}
