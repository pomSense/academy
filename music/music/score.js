import {restoreTempos} from './tempo-map.js';
import {restoreTape,soundEdit} from './tape-room/model.js';
import {restoreOrgan} from './wind-organ/model.js';
import {restoreCue} from './picture-cue/model.js';
import { restoreTake, takeEvents } from './drum-room/take.js';
import { restorePedal } from './pedal.js';
import { restoreVoicingStudy } from './voicing-study.js';
import { CHORDS } from './harmony.js';
import { PPQ, beatsIn, stepsIn, ticksIn } from './meter.js';
import { restoreEnvelope } from './envelope.js';
import { restoreAutomation } from './automation.js';
import { restoreStereoStudy } from './stereo-study.js';
import { restoreMixStudy } from './mix-study.js';
export const TRACKS = ['melody', 'chords', 'bass', 'drums'];
// Earlier projects used these fixed positions in the synthesizer.
const initialPan = {melody:-18,chords:19,bass:0,drums:0};
export const trackPan = (track,value) => Number.isFinite(value)
  ? Math.max(-100,Math.min(100,Math.round(value))) : initialPan[track];
// General MIDI program numbers are zero-based on the wire.
export function midiProgram(track, voice) {
  return { melody: { keys: 0, bell: 10, reed: 71 }[voice], chords: 48, bass: 33, drums: 0 }[track];
}
export { PPQ } from './meter.js';
export const BAR_TICKS = 4 * PPQ;
export const MAX_PERFORMANCE_NOTES = 256;
export const gridTick = (score, step) =>
  Math.round(((step + (step % 2 ? score.swing / 100 : 0)) * PPQ) / 4);
export const DRUMS = ['Kick', 'Snare', 'Hat', 'Clap'];
export {CHORDS} from './harmony.js';
const clamp = (n, lo, hi, fallback) =>
  Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback;
export const noteName = (n) =>
  ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][n % 12] +
  (Math.floor(n / 12) - 1);
export function emptySection(id, name, beats = 4) {
  return {
    id,
    name,
    melody: [],
    performance: [],
    bassPerformance: [],
    pedal: [],
    bass: [],
    chords: Array(beats).fill(''),
    drums: [[], [], [], []],
    drumTake: {hits:[], snap:0},
  };
}
export function newScore(beats = 4) {
  beats = beats === 3 ? 3 : 4;
  const a = emptySection('a', 'Opening', beats);
  const b = emptySection('b', 'Answer', beats);
  if (beats === 3) {
    a.melody = [[0, 60, 4], [4, 64, 4], [8, 67, 4]];
    b.melody = [[0, 67, 4], [4, 65, 4], [8, 64, 4]];
    a.bass = [[0, 36, 4]];
    b.bass = [[0, 43, 4]];
    a.chords = ['', 'C', 'C'];
    b.chords = ['', 'G', 'G'];
    a.drums = [[0], [], [4, 8], []];
  } else {
    a.melody = [[0, 60, 2], [4, 64, 2], [8, 67, 3], [12, 64, 2]];
    b.melody = [[0, 69, 2], [3, 67, 1], [4, 65, 2], [8, 62, 2], [12, 67, 3]];
    a.bass = [[0, 36, 5], [8, 33, 5]];
    b.bass = [[0, 41, 5], [8, 43, 5]];
    a.chords = ['C', '', 'Am', ''];
    b.chords = ['F', '', 'G', ''];
    a.drums = [[0, 8], [12], [0, 2, 4, 6, 8, 10, 12, 14], []];
  }
  b.drums = structuredClone(a.drums);
  return {
    version: 1,
    beatsPerBar: beats,
    title: beats === 3 ? 'Lantern waltz' : 'Window light',
    tempo: 100,
    tempoPoints: [],
    swing: 0,
    voice: 'keys',
    leadEnvelope: null,
    sections: [a, b],
    song: ['a', 'b'],
    mix: {
      melody: { pan: initialPan.melody, level: 78, mute: false },
      chords: { pan: initialPan.chords, level: 56, mute: false },
      bass: { pan: initialPan.bass, level: 70, mute: false },
      drums: { pan: initialPan.drums, level: 72, mute: false },
    },
    automation: {},
    automationCursor: null,
    automationStudy: restoreMixStudy(),
    stereoStudy: restoreStereoStudy(),
    voicingStudy: restoreVoicingStudy(),
    lessons: [],
  };
}
const text = (s, limit, backup) =>
  typeof s === 'string' && s.trim() ? s.trim().slice(0, limit) : backup;
function notes(raw, steps) {
  const result = [],
    seen = new Set();
  for (const tuple of (Array.isArray(raw) ? raw : []).slice(0, 1152)) {
    if (!Array.isArray(tuple)) continue;
    const [step, pitch, length] = tuple;
    if (
      !Number.isInteger(step) ||
      step < 0 ||
      step >= steps ||
      !Number.isInteger(pitch) ||
      pitch < 24 ||
      pitch > 95 ||
      seen.has(step + ':' + pitch)
    )
      continue;
    seen.add(step + ':' + pitch);
    result.push([step, pitch, clamp(length, 1, steps - step, 1)]);
  }
  return result;
}
export function performanceNotes(raw, barTicks = BAR_TICKS) {
  const byAttack = new Map();
  for (const event of Array.isArray(raw)
    ? raw.slice(0, MAX_PERFORMANCE_NOTES)
    : []) {
    if (
      !event ||
      !Number.isInteger(event.tick) ||
      event.tick < 0 ||
      event.tick >= barTicks ||
      !Number.isInteger(event.pitch) ||
      event.pitch < 24 ||
      event.pitch > 95 ||
      !Number.isFinite(event.length) ||
      !Number.isFinite(event.velocity)
    )
      continue;
    const { tick, pitch } = event;
    byAttack.set(tick + ':' + pitch, {
      tick,
      pitch,
      length: clamp(event.length, 1, barTicks - tick, 1),
      velocity: clamp(event.velocity, 1, 127, 96),
    });
  }
  return [...byAttack.values()].sort(
    (a, b) => a.tick - b.tick || a.pitch - b.pitch,
  );
}

// A MIDI channel can sound a pitch only once. Use the same attack, release and
// intensity for the live player, the offline renderer and the exported MIDI.
export function pitchedEvents(p, s, track) {
  const attacks = new Map();
  for (const [step, pitch, gridLength] of s[track]) {
    const tick = gridTick(p, step),
      length = Math.max(
        1,
        Math.round((gridTick(p, step + gridLength) - tick) * 0.88),
      );
    attacks.set(tick + ':' + pitch, { tick, pitch, length, velocity: 96 });
  }
  const played=track==='melody' ? s.performance : track==='bass' ? s.bassPerformance : [];
  for (const event of played || [])
    attacks.set(event.tick + ':' + event.pitch, { ...event });
  const timeline = [...attacks.values()].sort(
    (a, b) => a.tick - b.tick || a.pitch - b.pitch,
  );
  const previous = new Map();
  for (const event of timeline) {
    const prior = previous.get(event.pitch);
    if (prior) prior.length = Math.min(prior.length, event.tick - prior.tick);
    previous.set(event.pitch, event);
  }
  return timeline;
}
// Preserve the established step pattern underneath a performed take. A recorded
// strike on the same drum at the same instant supplies that attack's velocity.
export function drumEvents(p, section) {
  const attacks = new Map();
  function add(hit) { attacks.set(hit.tick + ':' + hit.drum,hit); }
  section.drums.forEach((steps,drum) => {
    for (const step of steps) add({tick:gridTick(p,step),drum,velocity:drum===2 ? 72 : 100});
  });
  for (const hit of takeEvents(section.drumTake,ticksIn(p))) add(hit);
  return [...attacks.values()].sort((a,b)=>a.tick-b.tick || a.drum-b.drum);
}
export function restoreScore(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.sections)) return newScore();
  const p = newScore(beatsIn(raw));
  const sections = [],
    ids = new Set();
  for (const item of raw.sections.slice(0, 8)) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !/^[a-z0-9-]{1,45}$/i.test(item.id) ||
      ids.has(item.id)
    )
      continue;
    ids.add(item.id);
    const s = emptySection(
      item.id,
      text(item.name, 24, 'Section ' + (sections.length + 1)),
      p.beatsPerBar,
    );
    s.melody = notes(item.melody, stepsIn(p));
    s.performance = performanceNotes(item.performance, ticksIn(p));
    s.bassPerformance = performanceNotes(item.bassPerformance,ticksIn(p));
    s.pedal = restorePedal(item.pedal, ticksIn(p));
    s.bass = notes(item.bass, stepsIn(p));
    s.chords = s.chords.map((_, i) => {
      const symbol = item.chords?.[i];
      return typeof symbol === 'string' && Object.hasOwn(CHORDS, symbol) ? symbol : '';
    });
    s.drums = s.drums.map((_, i) =>
      [
        ...new Set(
          (Array.isArray(item.drums?.[i]) ? item.drums[i] : []).filter(
            (n) => Number.isInteger(n) && n >= 0 && n < stepsIn(p),
          ),
        ),
      ].sort((a, b) => a - b),
    );
    const tape=restoreTape(item.tape,beatsIn(p));
    if(tape)s.tape=tape;
    s.drumTake = restoreTake(item.drumTake,ticksIn(p));
    sections.push(s);
  }
  if (!sections.length) return p;
  p.sections = sections;
  const organ=restoreOrgan(raw.windOrgan);
  if(organ)p.windOrgan=organ;
  const cue=restoreCue(raw.pictureCue);
  if(cue)p.pictureCue=cue;
  if(Array.isArray(raw.duetParts) && raw.duetParts.length===4 && new Set(raw.duetParts).size===4 && raw.duetParts.every(id=>ids.has(id)))
    p.duetParts=[...raw.duetParts];
  p.song = (Array.isArray(raw.song) ? raw.song : [])
    .filter((id) => ids.has(id))
    .slice(0, 32);
  if (!p.song.length) p.song = [sections[0].id];
  p.tempoPoints = restoreTempos(raw.tempoPoints, p.song.length * beatsIn(p));
  p.automation = restoreAutomation(raw.automation, p.song.length, TRACKS, p.beatsPerBar);
  p.automationStudy = restoreMixStudy(raw.automationStudy);
  p.stereoStudy = restoreStereoStudy(raw.stereoStudy);
  p.voicingStudy = restoreVoicingStudy(raw.voicingStudy);
  const cursor = raw.automationCursor;
  if (TRACKS.includes(cursor?.track) && Number.isInteger(cursor.beat))
    p.automationCursor = {
      track: cursor.track,
      beat: Math.max(0, Math.min(cursor.beat, p.song.length * p.beatsPerBar - 1)),
      open: cursor.open !== false,
    };
  p.leadEnvelope = restoreEnvelope(raw.leadEnvelope);
  p.title = text(raw.title, 60, p.title);
  p.tempo = clamp(raw.tempo, 45, 200, p.tempo);
  p.swing = clamp(raw.swing, 0, 60, 0);
  if (['keys', 'bell', 'reed'].includes(raw.voice)) p.voice = raw.voice;
  for (const t of TRACKS) {
    p.mix[t].level = clamp(raw.mix?.[t]?.level, 0, 100, p.mix[t].level);
    p.mix[t].mute = raw.mix?.[t]?.mute === true;
    p.mix[t].pan = trackPan(t,raw.mix?.[t]?.pan);
  }
  p.lessons = [
    ...new Set(
      (Array.isArray(raw.lessons) ? raw.lessons : []).filter((s) =>
        [
          'pulse',
          'backbeat',
          'melody',
          'harmony',
          'listening',
          'form',
          'production',
          'performance',
        ].includes(s),
      ),
    ),
  ];
  return p;
}
export function audibleSection(section, p) {
  return TRACKS.some(
    (t) =>
      !p.mix[t].mute &&
      p.mix[t].level > 0 &&
      (t === 'drums'
        ? section.drums.some((row) => row.length) || section.drumTake?.hits.length || Boolean(soundEdit(section.tape))
        : section[t].some(Boolean) ||
          (t === 'melody' && section.performance?.length) || (t==='bass' && section.bassPerformance?.length)),
  );
}
export function soundSignature(s, p) {
  return JSON.stringify(
    TRACKS.map((t) => {
      if (p.mix[t].mute || !p.mix[t].level) return null;
      if (t === 'melody' || t === 'bass') return pitchedEvents(p, s, t);
      if (t === 'drums') { const tape=soundEdit(s.tape); return tape ? [drumEvents(p,s),tape] : drumEvents(p,s); }
      return s[t];
    }),
  );
}
