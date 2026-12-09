import {PPQ} from '../meter.js';
export const maxStrikes = 96;
export const kit = [
  {name:'Kick', key:'F', pitch:36, x:60, y:61},
  {name:'Snare', key:'D', pitch:38, x:36, y:55},
  {name:'Hi-hat', key:'S', pitch:42, x:17, y:38},
  {name:'Clap pad', key:'J', pitch:39, x:83, y:48},
];
export function restoreTake(raw, barTicks) {
  const hits = (Array.isArray(raw?.hits) ? raw.hits : []).slice(0,maxStrikes).filter(h =>
    h && Number.isInteger(h.tick) && h.tick >= 0 && h.tick < barTicks &&
    Number.isInteger(h.drum) && h.drum >= 0 && h.drum < kit.length &&
    Number.isInteger(h.velocity) && h.velocity >= 1 && h.velocity <= 127
  ).map(({tick,drum,velocity}) => ({tick,drum,velocity})).sort((a,b) => a.tick-b.tick);
  return {hits, snap:[0,50,100].includes(raw?.snap) ? raw.snap : 0};
}
// The raw attack is the source of truth. Keep grace notes within their bar,
// including a strike close enough to the following downbeat to round past it.
export function revisedTick(tick, strength, barTicks) {
  const unit = PPQ/4;
  const nearest = Math.min(barTicks-unit,Math.round(tick/unit)*unit);
  return Math.round(tick+(nearest-tick)*strength/100);
}
export function takeEvents(take, barTicks, strength = take?.snap || 0) {
  return (take?.hits || []).map(h=>({...h,tick:revisedTick(h.tick,strength,barTicks)}));
}
