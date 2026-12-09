export const fps = 24;
export const rehearsalFrames = 120;
export const edits = {
  reveal: {name:'The Moon reveal', cut:48, shots:['Lake wide', 'Moon detail']},
  return: {name:'Return to the lake', cut:72, shots:['Moon detail', 'Lake wide']},
};
export const sounds = {bell:'Glass bell', keys:'Soft keys', reed:'Warm reed'};
const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const validId = id => typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
const validFrame = n => integer(n, 0, rehearsalFrames-1);
export function blankCue(scene='reveal') {
  return {version:1,scene,frame:0,sound:'bell',notes:[],checks:[],hint:false};
}
function soundTake(raw) {
  if (raw?.version !== 1 || !Object.hasOwn(edits,raw.scene) || !validFrame(raw.frame)
      || !Object.hasOwn(sounds,raw.sound) || !Array.isArray(raw.notes)) return null;
  const seen = new Set(), notes=[];
  for (const n of raw.notes.slice(0,16)) {
    if (!integer(n?.offset,0,rehearsalFrames-1) || !integer(n.pitch,48,84) ||
        !integer(n.length,1,48) || !integer(n.velocity,1,127)) continue;
    const key=n.offset+':'+n.pitch;
    if (seen.has(key)) continue;
    seen.add(key);notes.push({offset:n.offset,pitch:n.pitch,length:n.length,velocity:n.velocity});
  }
  notes.sort((a,b)=>a.offset-b.offset||a.pitch-b.pitch);
  if (notes.length && notes[0].offset !== 0) return null;
  return {version:1,scene:raw.scene,frame:raw.frame,sound:raw.sound,notes};
}
function studyTake(raw) {
  const take=soundTake(raw);
  if (!take) return null;
  const checks=[], ids=new Set();
  for (const c of (Array.isArray(raw.checks)?raw.checks:[]).slice(0,12)) {
    const scored=soundTake(c?.take);
    if (!validId(c?.id) || ids.has(c.id) || !scored?.notes.length || scored.scene!==take.scene) continue;
    ids.add(c.id);
    checks.push({id:c.id,take:scored,hint:c.hint===true,sent:c.sent===true});
  }
  const previous=soundTake(raw.previous);
  return {...take,checks,hint:raw.hint===true,...(previous?.scene===take.scene && previous.notes.length && {previous})};
}
export function restoreCue(raw) {
  const active=studyTake(raw);
  if (!active) return null;
  const other=studyTake(raw.other);
  if(other && other.scene!==active.scene)active.other=other;
  return active;
}
// Freeze only playable notes in a shared film. Rehearsal attempts, guidance,
// prior arrangements and the alternate edit stay in the learner’s studio.
export function cueForFilm(raw) {
  const take=soundTake(raw);
  return take?.notes.length ? take : null;
}
export const hasWrittenCue = cue => Boolean(cueForFilm(cue));
export function changeEdit(cue,scene) {
  if(scene===cue.scene || !Object.hasOwn(edits,scene))return cue;
  const {other,...current}=cue;
  return {...(other?.scene===scene ? other : blankCue(scene)),other:current};
}
export function timingText(frame,scene) {
  const distance=frame-edits[scene].cut;
  if(!distance)return 'on the cut';
  return Math.abs(distance)+' frame'+(Math.abs(distance)===1?'':'s')+(distance<0?' early':' late');
}
export function pictureCueReceipt(project,itemId,id) {
  if(itemId!=='picture-cue'||!validId(id))return null;
  const cue=restoreCue(project?.pictureCue);
  const matches=[];
  for(const take of [cue,cue?.other]) {
    if(!take)continue;
    const index=take.checks.findIndex(c=>c.id===id);
    if(index<0)continue;
    const c=take.checks[index];
    matches.push({id,itemId,skill:'music-picture-cue-'+(c.hint?'hint':index?'revised':'first'),
      outcome:c.take.frame===edits[take.scene].cut?'correct':'incorrect',scene:take.scene});
  }
  return matches.length===1?matches[0]:null;
}
