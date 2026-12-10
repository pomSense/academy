import { PPQ } from './meter.js';

export const validTempo = (n) => Number.isInteger(n) && n >= 45 && n <= 200;
export const validMark = (p, lastBeat) =>
  Number.isInteger(p?.beat) && p.beat > 0 && p.beat <= lastBeat && validTempo(p.bpm);

export function restoreTempos(raw, lastBeat) {
  const byBeat = new Map();
  for (const p of Array.isArray(raw) ? raw : []) {
    if (validMark(p, lastBeat)) byBeat.set(p.beat, { beat: p.beat, bpm: p.bpm });
  }
  return [...byBeat.values()].sort((a, b) => a.beat - b.beat);
}

// MIDI expresses tempo as a held integer number of microseconds per quarter.
// Sample a linear BPM gesture 24 times per beat, then integrate those exact
// same periods for the speakers, offline render, timeline and conductor track.
export function tempoClock(score, fromBeat = 0) {
  const events = [
    { beat: 0, bpm: score.tempo, us: Math.round(60000000 / score.tempo), seconds: 0 },
  ];
  let anchor = events[0];
  for (const end of score.tempoPoints || []) {
    const span = end.beat - anchor.beat;
    if (span <= 0) continue;
    for (let i = 1; i <= span * 24; i++) {
      const beat = anchor.beat + i / 24,
        bpm = anchor.bpm + ((end.bpm - anchor.bpm) * i) / (span * 24);
      const us = Math.round(60000000 / bpm),
        prev = events.at(-1);
      if (us !== prev.us)
        events.push({
          beat,
          bpm,
          us,
          seconds: prev.seconds + ((beat - prev.beat) * prev.us) / 1e6,
        });
    }
    anchor = end;
  }
  function preceding(value, field) {
    let lo = 0,
      hi = events.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (events[mid][field] <= value) lo = mid;
      else hi = mid;
    }
    return events[lo];
  }
  // Preserve the existing exact sample boundaries of single-tempo projects.
  function seconds(beat) {
    if (events.length === 1) return (beat * 60) / score.tempo;
    const p = preceding(beat, 'beat');
    return p.seconds + ((beat - p.beat) * p.us) / 1e6;
  }
  function beatAt(seconds) {
    if (events.length === 1) return (seconds * score.tempo) / 60;
    const p = preceding(seconds, 'seconds');
    return p.beat + ((seconds - p.seconds) * 1e6) / p.us;
  }
  const opening = seconds(fromBeat);
  const elapsed = (beat) => seconds(beat + fromBeat) - opening;
  return {
    events,
    seconds: elapsed,
    beatAt: (time) => beatAt(time + opening) - fromBeat,
    atTick: (tick) => elapsed(tick / PPQ),
  };
}
