export const avatars = ['iris','leo','sol','nico'] as const;
export type Avatar = typeof avatars[number];
export type Ending = 'favorable' | 'pending' | 'unresolved';
export type Save = {
  avatar: Avatar; alias?: string; careerId?: string; recommendationIds?: string[]; map?: 'street' | 'office'; x: number; y: number; mission: number; evidence: string[];
  decisions: string[]; strategy: number; opening: number; ending?: Ending;
};
const key = 'primer-dia-derecho-v1';
const playingDemo = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');
export const fresh = (avatar: Avatar): Save => ({
  avatar, x: 177, y: 416, mission: 0, evidence: [], decisions: [], strategy: -1, opening: -1
});
export function load(demo = playingDemo()): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(demo ? key + '-demo' : key) ?? 'null') as Save | null;
    return s && avatars.includes(s.avatar) && Number.isInteger(s.mission) &&
      s.mission >= 0 && s.mission <= 7 && Number.isFinite(s.x) && Number.isFinite(s.y) &&
      Array.isArray(s.evidence) && Array.isArray(s.decisions) ? s : null;
  } catch { return null; }
}
export function persist(save: Save, demo = playingDemo()) {
  try { localStorage.setItem(demo ? key + '-demo' : key, JSON.stringify(save)); return true; }
  catch { return false; }
}
export function collect(save: Save, id: string): Save {
  const evidence = [...new Set([...save.evidence, id])];
  return { ...save, evidence, mission: save.mission === 3 && evidence.length >= 4 ? 4 : save.mission };
}
export function resolve(save: Save, choice: number): Ending {
  if (choice === 2 || (save.strategy === 2 && save.opening === 2)) return 'unresolved';
  if (save.evidence.length === 4 && save.strategy !== 2 && save.opening !== 2 &&
      (choice === 0 ? save.evidence.includes('chat') : save.opening === 1 && save.strategy === 1)) return 'favorable';
  return 'pending';
}

export function eraseSave(){try{localStorage.removeItem(key);localStorage.removeItem(key+'-demo');}catch{/* Storage unavailable. */}}