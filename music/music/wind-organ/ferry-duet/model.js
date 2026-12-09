import {beat, sampleRate, samples} from '../audio.js';

import {restorePhrase} from '../notes.js';
export const silences = [-1,0, 0.5, 1, 2, 4];
export const positions = ['pier', 'channel', 'ferry'];
export const newDuet = () => ({answer:[], gap:1, tempo:100, position:'channel'});

export function restoreDuet(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const state=newDuet();
  state.answer=restorePhrase(raw.answer);
  if (silences.includes(raw.gap)) state.gap=raw.gap;
  if (Number.isInteger(raw.tempo) && raw.tempo>=60 && raw.tempo<=144) state.tempo=raw.tempo;
  if (positions.includes(raw.position)) state.position=raw.position;
  return state;
}

const voice=(pipe,length,beats,accent='soft')=>({pipe,length,beats,end:'open',accent});
export const exampleCall=()=>[voice(0,72,1),voice(1,54,.5),{rest:true,beats:.5},voice(2,48,1,'full')];
export const exampleReply=()=>[voice(2,48,.5,'full'),voice(1,54,.5),voice(0,72,2)];
export const hasSound=phrase=>phrase.some(note=>!note.rest);

export function scoreCrossing(call,duet) {
  const cues=[];
  function line(part,notes,start) {
    for(const note of notes) {
      const end=start+note.beats;
      cues.push({part,note,start,end});
      start=end;
    }
    return start;
  }
  const shoreEnd=line('Shore',call,0);
  const replyBeat=Math.max(0,shoreEnd+duet.gap);
  if(replyBeat>shoreEnd) line('Waiting',[{rest:true,beats:replyBeat-shoreEnd}],shoreEnd);
  const answerEnd=line('Ferry',duet.answer,replyBeat);
  return {cues,beats:Math.max(shoreEnd,answerEnd),replyBeat,secondsPerBeat:60/duet.tempo};
}

export function voicesAt(score,position) {
  return score.cues.filter(cue=>position>=cue.start && position<cue.end);
}

// Keep the musicians on opposite sides of one stereo stage. Moving to a
// landing changes balance and level without changing tuning or the written gaps.
const perspective = {
  pier:{Shore:[.95,.42],Ferry:[.17,.40]},
  channel:{Shore:[.78,.35],Ferry:[.35,.78]},
  ferry:{Shore:[.40,.17],Ferry:[.42,.95]},
};
export function renderCrossing(score,position) {
  const length=Math.round(score.beats*score.secondsPerBeat*sampleRate);
  const channels=[new Float32Array(length),new Float32Array(length)];
  for (const cue of score.cues) {
    if (cue.note.rest) continue;
    const offset=Math.round(cue.start*score.secondsPerBeat*sampleRate);
    const mono=samples([{...cue.note,beats:cue.note.beats*score.secondsPerBeat/beat}]);
    const gains=perspective[position][cue.part];
    const count=Math.min(mono.length,length-offset);
    for (let i=0;i<count;i++) {
      channels[0][offset+i]+=mono[i]*gains[0];
      channels[1][offset+i]+=mono[i]*gains[1];
    }
  }
  return {length,sampleRate,getChannelData:index=>channels[index]};
}
