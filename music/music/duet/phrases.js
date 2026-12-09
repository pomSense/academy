import {emptySection} from '../score.js';
import {PPQ,ticksIn} from '../meter.js';
import {kit,maxStrikes} from '../drum-room/take.js';

export const duetNames=['Your call I','Your call II','Mara’s answer I','Mara’s answer II'];
export function parts(score) {
  if (score.duetParts?.length !== 4) return null;
  const found=score.duetParts.map(id=>score.sections.find(s=>s.id===id));
  return found.every(Boolean)?found:null;
}
export function roomForDuet(score) {
  return Boolean(parts(score)) || (score.sections.length<=4 && score.song.length<=28);
}
// Allocate ordinary arrangement sections only when the musician writes a note.
// The four identifiers link the workshop to the same editable/exportable song.
export function ensureParts(score) {
  const existing=parts(score);
  if(existing)return existing;
  if(!roomForDuet(score))return null;
  const prefix='duet-'+crypto.randomUUID().slice(0,8);
  const sections=duetNames.map((title,i)=>emptySection(prefix+'-'+i,title,score.beatsPerBar));
  score.duetParts=sections.map(s=>s.id);
  score.sections.push(...sections);score.song.push(...score.duetParts);
  return sections;
}
export function accent(hits) {
  return hits.reduce((best,h)=>!best || h.velocity>best.velocity ||
    (h.velocity===best.velocity && h.tick>=best.tick) ? h : best,null);
}
export function answerBar(hits,barTicks,closing) {
  const emphasis=accent(hits);
  if(!emphasis)return [];
  // Mara keeps the timing of the strongest stroke, then gives it a pitched
  // landing. Optional low pickup and cadence leave space around that accent.
  const notes=[];
  const note=(tick,pitch,length,velocity)=>notes.push({tick,pitch,length:Math.min(length,barTicks-tick),velocity});
  const root=closing?36:41;
  const first=Math.min(...hits.map(h=>h.tick));
  if(emphasis.tick-first>=PPQ/2)note(first,root,Math.min(Math.round(PPQ*.55),emphasis.tick-first-10),62);
  note(emphasis.tick,[43,46,45,48][emphasis.drum]-(closing?2:0),Math.round(PPQ*.68),Math.max(90,emphasis.velocity));
  const ending=barTicks-PPQ/2;
  if(ending-emphasis.tick>=PPQ*.85)note(ending,closing?36:43,Math.round(PPQ*.40),closing?77:67);
  return notes;
}
export function refreshAnswers(score) {
  const sections=parts(score);if(!sections)return false;
  const ready=sections.slice(0,2).every(s=>s.drumTake.hits.length);
  for(const i of [0,1])sections[i+2].bassPerformance=ready ?
    answerBar(sections[i].drumTake.hits,ticksIn(score),Boolean(i)):[];
  return Boolean(ready);
}
export function place(score,bar,hit) {
  if(!roomForDuet(score))return 'This song needs room for four sections. Make space in Arrangement or start a new composition in My projects.';
  const existing=parts(score)?.[bar].drumTake.hits || [];
  if(existing.some(h=>h.tick===hit.tick && h.drum===hit.drum))return 'That drum already plays there.';
  if(existing.length>=maxStrikes)return 'This bar is full. Choose a different bar.';
  return '';
}
export function checkMove(score,bar,direction) {
  const hits=parts(score)?.[bar]?.drumTake.hits||[];
  const h=accent(hits);if(!h)return {error:'Place a strike in this bar first.'};
  const next=h.tick+direction*PPQ/2;
  if(next<0||next>=ticksIn(score))return {error:'That move goes beyond this bar. Try the other direction.'};
  if(hits.some(other=>other!==h&&other.drum===h.drum&&other.tick===next))return {error:'This drum already plays at that time. Choose another move.'};
  return {h,next};
}
export const byTime=(a,b)=>a.tick-b.tick || a.drum-b.drum;
export function onBeat(tick) {
  const beat=1+tick/PPQ, whole=Math.floor(beat);
  return Number.isInteger(beat)?String(beat):beat-whole===.5?whole+' &':String(Number(beat.toFixed(2)));
}
export function describe(section,isBass) {
  const notes=isBass?section?.bassPerformance:section?.drumTake.hits;
  return (notes||[]).map(h=> (isBass?['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][h.pitch%12]:kit[h.drum].name)+' on '+onBeat(h.tick)).join(' · ');
}
