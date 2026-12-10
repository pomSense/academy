import { restoreTape, validPadHits, goodCuts, reels, validOriginal } from '../tape-room/model.js';
import {validMark} from '../tempo-map.js';
import {newScore} from '../score.js';
import {PPQ,ticksIn} from '../meter.js';
import {restoreTake,maxStrikes} from '../drum-room/take.js';
import {ensureParts,parts,refreshAnswers} from '../duet/phrases.js';

export const referenceTitle = 'After the last ferry';
export const editableLimit = 128 * 1024;
export const voices = ['keys','bell','reed'];
export const pitches = Array.from({length:13},(_,i)=>60+i);

export function emptyPiece() {
  const score = newScore();
  score.title = 'Untitled duet';
  score.deviceProject=crypto.randomUUID();
  score.sections = [];
  score.song = [];
  ensureParts(score);
  return score;
}

export function openingPiece() {
  const score = emptyPiece();
  score.title = referenceTitle;
  score.tempo = 112;
  const [first,second] = parts(score);
  // The spacious second half leaves Mara room to repeat the accent in her own voice.
  first.drumTake.hits = [[0,0,84],[1,2,63],[2,1,116],[3.5,2,63]].map(toHit);
  second.drumTake.hits = [[0,0,84],[1.5,3,116],[2.5,2,63],[3,0,76]].map(toHit);
  first.melody = [[0,60,2],[6,64,2]];
  second.melody = [[0,67,2],[10,65,2]];
  refreshAnswers(score);
  return score;
}
function toHit([beat,drum,velocity]) {return {tick:beat*PPQ,drum,velocity};}

// Only authored choices travel. Mara's two answers come from the same performance
// model that generated them on stage, for both editable files and local drafts.
function editableTape(tape){
  const entries=Object.entries(tape.reels).map(([id,edit])=>[id,{
    marker:edit.marker,cuts:edit.cuts,pattern:edit.pattern,hits:edit.hits||[],
  }]);
  return {reel:tape.reel,...(tape.original && {original:tape.original}),reels:Object.fromEntries(entries)};
}
export function encodePiece(score) {
  return JSON.stringify({
    format:'pavilion-sessions',version:1,deviceProject:score.deviceProject,title:score.title,tempo:score.tempo,instrument:score.voice,...(score.tempoPoints?.length && {tempoPoints:score.tempoPoints}),
    bars:parts(score).slice(0,2).map(section=>({hits:section.drumTake.hits,melody:section.melody,...(section.tape && {tape:editableTape(section.tape)})})),
  });
}

export function decodePiece(text) {
  const data=JSON.parse(text);
  if(data?.format!=='pavilion-sessions'||data.version!==1||typeof data.title!=='string'||
    data.title.length>60||!Number.isInteger(data.tempo)||data.tempo<45||data.tempo>200||
    !voices.includes(data.instrument)||!Array.isArray(data.bars)||data.bars.length!==2)
    throw Error('Unrecognized composition.');
  const score=emptyPiece();
  if(data.deviceProject!==undefined){
    if(typeof data.deviceProject!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.deviceProject))throw Error('Invalid piece reference.');
    score.deviceProject=data.deviceProject;
  }
  score.title=data.title;score.tempo=data.tempo;score.voice=data.instrument;
  if (data.tempoPoints !== undefined) {
    const marks=data.tempoPoints;
    if(!Array.isArray(marks) || marks.length>16 || marks.some((p,i)=>!validMark(p,16) || (i && p.beat<=marks[i-1].beat)))
      throw Error('Invalid tempo map.');
    score.tempoPoints=marks.map(({beat,bpm})=>({beat,bpm}));
  }
  const sections=parts(score);
  data.bars.forEach((bar,i)=>{
    if(!Array.isArray(bar?.hits)||bar.hits.length>maxStrikes||!Array.isArray(bar.melody)||bar.melody.length>8)
      throw Error('Invalid bar.');
    const take=restoreTake({hits:bar.hits},ticksIn(score));
    if(take.hits.length!==bar.hits.length||new Set(take.hits.map(h=>h.drum+'@'+h.tick)).size!==take.hits.length)
      throw Error('Invalid drum stroke.');
    const times=new Set();
    for(const note of bar.melody){
      if(!Array.isArray(note)||note.length!==3)throw Error('Invalid note.');
      const [step,pitch,length]=note;
      if(!Number.isInteger(step)||step%2||step<0||step>14||!pitches.includes(pitch)||
         !Number.isInteger(length)||length<1||length>4||step+length>16||times.has(step))
        throw Error('Invalid note.');
      times.add(step);
    }
    if(bar.tape!==undefined){
      const t=bar.tape;
      const known=key=>Object.hasOwn(reels,key) || (key==='original' && validOriginal(t.original));
      if(!t?.reels || !known(t.reel) || !Object.hasOwn(t.reels,t.reel) ||
         Object.entries(t.reels).some(([key,e])=>!known(key) || !goodCuts(e?.cuts,key==='original'?t.original.lengthMs:undefined) ||
           !Array.isArray(e.pattern) || e.pattern.length!==8 ||
           !e.pattern.every(n=>Number.isInteger(n) && Math.abs(n)<=4) ||
           (e.hits!==undefined && !validPadHits(e.hits,4))))throw Error('Invalid tape recording.');
      sections[i].tape=restoreTape(t,4);
    }
    sections[i].drumTake=take;
    sections[i].melody=bar.melody.map(note=>[...note]).sort((a,b)=>a[0]-b[0]);
  });
  refreshAnswers(score);
  return score;
}
