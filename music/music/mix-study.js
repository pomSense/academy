import { beatsIn } from './meter.js';
import { mixPages, mixStudyForSkill } from '../music-study-pages.js';
import { levelAt } from './automation.js';

const pages = Object.values(mixPages);
export const mixStudies = {
  [mixPages.guided]: {
    title: 'Guided crescendo',
    track: 'melody',
    goal: 'Bring the melody in gradually over the first two bars. Keep the same drum beat at a steady level.',
    hint: 'Try Melody at 15% on bar 1, beat 1 and 90% on the last beat of bar 2. Listen for the melody getting closer while the drums stay in place.',
  },
  [mixPages.changed]: {
    title: 'Independent fade',
    track: 'bass',
    goal: 'Give the bass a different job. Let it start strong and fade across the first two bars, with a steady drum beat underneath.',
    hint: 'Select Bass. Put a high point near the beginning and a low point near the end of the second bar. Leave the drum level steady.',
  },
};
export function restoreMixStudy(raw) {
  const study = { stage: pages.includes(raw?.stage) ? raw.stage : '', pending: null };
  for (const page of pages) {
    const old = raw?.[page],
      last = old?.last;
    study[page] = {
      attempts: Number.isSafeInteger(old?.attempts) ? Math.max(0, old.attempts) : 0,
      hinted: old?.hinted === true,
      last:
        /^[0-9a-f]{64}$/.test(last?.fingerprint || '') &&
        typeof last?.message === 'string'
          ? {
              fingerprint: last.fingerprint,
              message: last.message.slice(0, 900),
              passed: last.passed === true,
            }
          : null,
    };
  }
  const r = raw?.pending;
  if (
    r &&
    /^[0-9a-f-]{36}$/.test(r.id) &&
    mixStudyForSkill(r.skill)?.sheet === r.itemId &&
    ['correct', 'incorrect'].includes(r.outcome)
  )
    study.pending = { id: r.id, skill: r.skill, outcome: r.outcome, itemId: r.itemId };
  return study;
}
export async function mixFingerprint(p) {
  const parts = p.song.slice(0, 2).map((id) => {
    const s = p.sections.find((s) => s.id === id);
    return [s.melody, s.performance, s.bass, s.chords, s.drums];
  });
  const tracks = Object.keys(p.mix).map((t) => [
    p.mix[t].mute,
    p.mix[t].level,
    p.automation[t] || [],
  ]);
  const signature = [p.tempo, p.swing, p.voice, parts, tracks];
  // Keep the original digest for signed observations on existing four-beat projects.
  if (beatsIn(p) === 3) signature.push(3);
  if (p.leadEnvelope) signature.push(p.leadEnvelope);
  const bytes = new TextEncoder().encode(JSON.stringify(signature));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((n) => n.toString(16).padStart(2, '0')).join('');
}
function windows(buffer, tempo, beats) {
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1),
    beat = (buffer.sampleRate * 60) / tempo;
  return [
    [0, 1.8],
    [3, 4.9],
    [6, 7.95],
  ].map(([a, b]) => {
    const first = Math.ceil(beat * a * beats / 4),
      end = Math.floor(beat * b * beats / 4);
    let total = 0;
    for (let i = first; i < end; i++) total += (left[i]*left[i] + right[i]*right[i])/2;
    return Math.sqrt(total / (end - first));
  });
}
// Compare rendered wet/dry stems in three windows so instrument articulation,
// pitch changes and note velocity cannot masquerade as a fader movement.
export async function judgeMix(p, page) {
  const rise = page === mixPages.guided,
    track = mixStudies[page].track;
  const fail = (message) => ({ passed: false, message });
  if (p.song.length < 2)
    return fail('Arrange at least two bars so the change has time to unfold.');
  const bars = p.song.slice(0, 2).map((id) => p.sections.find((s) => s.id === id));
  const drums = p.automation.drums, span = beatsIn(p) * 2;
  if (
    p.mix.drums.mute ||
    p.mix.drums.level === 0 ||
    !bars[0].drums.some((row) => row.length) ||
    JSON.stringify(bars[0].drums) !== JSON.stringify(bars[1].drums) ||
    [...Array(span).keys()].some((b) => Math.abs(levelAt(drums, b) - levelAt(drums, 0)) > 2)
  )
    return fail(
      'Keep the same audible drum pattern through both bars. Let the other track do the moving.',
    );
  if (p.mix[track].mute || !p.mix[track].level)
    return fail(
      'Unmute ' + track + ' and raise its mixer level so your change can be heard.',
    );
  const levels = Array.from({ length: span }, (_, i) => levelAt(p.automation[track], i));
  const start = levels[0],
    end = levels.at(-1),
    delta = end - start,
    mid = levelAt(p.automation[track], (span - 1) / 2);
  if (
    !p.automation[track]?.length ||
    (rise ? start > 35 || end < 75 : start < 75 || end > 35) ||
    levels
      .slice(1)
      .some(
        (v, i) => (rise ? v < levels[i] : v > levels[i]) || Math.abs(v - levels[i]) > 38,
      ) ||
    (mid - start) / delta < 0.25 ||
    (mid - start) / delta > 0.75
  )
    return fail(
      rise
        ? 'Start the melody quiet and raise it gradually into the second bar.'
        : 'Start the bass strong and fade it gradually into the second bar.',
    );
  const { renderSong } = await import('./audio.js');
  async function stem(which, withCurve) {
    const score = {
      ...p,
      song: p.song.slice(0, 2),
      mix: {},
      automation: withCurve ? p.automation : {},
    };
    for (const [id, m] of Object.entries(p.mix))
      score.mix[id] = { ...m, mute: id !== which || m.mute };
    return windows(await renderSong(score), p.tempo, beatsIn(p));
  }
  const [wet, dry, beat] = await Promise.all([
    stem(track, true),
    stem(track, false),
    stem('drums', true),
  ]);
  if (dry.some((v) => v < 0.002))
    return fail(
      'Put audible ' +
        track +
        ' notes near the beginning, middle and end. A curve over silence cannot demonstrate the change.',
    );
  if (beat.some((v) => v < 0.001)) return fail('Give both bars an audible backing beat.');
  const ratio = wet.map((v, i) => v / dry[i]);
  const [quiet, middle, loud] = rise ? ratio : [...ratio].reverse();
  if (quiet > 0.58 || loud < 0.64 || middle <= quiet + 0.04 || loud <= middle + 0.04)
    return fail(
      'Listen to the first, middle and last notes. Spread the volume change so all three parts sound different.',
    );
  return {
    passed: true,
    message:
      'Rendered ' +
      track +
      ' level compared with the same notes at full expression: ' +
      ratio.map((v) => Math.round(v * 100) + '%').join(' → ') +
      '. The drum pattern and its level stayed steady.',
  };
}
