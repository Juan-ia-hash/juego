import { fresh, load, persist } from '../game/state.ts';
import type { StudentProfile } from './model.ts';

export const missionRegistry:Readonly<Record<string,{chapter:string}>>={C21:{chapter:'El contrato del influencer'}};
export const inQuest=()=>new URLSearchParams(location.search).has('mision');
export function launchMission(id:string,profile:StudentProfile,recommended:string[],demo=false){
  if(!missionRegistry[id])return;
  const url=new URL(location.href);
  url.search='';
  url.searchParams.set('juego','1');url.searchParams.set('mision',id);
  if(demo)url.searchParams.set('demo','1');
  const previous=load(demo);
  persist({
    ...(previous??{...fresh(profile.avatar),map:'street' as const,x:384,y:273}),
    avatar:profile.avatar,alias:profile.apodo,careerId:id,recommendationIds:recommended
  },demo);
  location.assign(url);
}
export function returnToQuest(){
  const url=new URL(location.href);
  url.search='';url.hash='';url.searchParams.set('regreso','1');
  location.assign(url);
}
