import { levelAt } from './automation.js';
import { chordChoices, voiceMoves } from './harmony.js';

export const voicingPages = { guided: 'voicing-common', changed: 'voicing-return' };
export const voicingOrders = {
  [voicingPages.guided]: {
    title: 'Keep a common voice',
    roots: ['C', 'F', 'Am'],
    name: 'Common voice',
  },
  [voicingPages.changed]: {
    title: 'Voice a different progression',
    roots: ['Dm', 'G', 'Em'],
    name: 'Changed progression',
  },
};
export function voicingForSkill(skill) {
  if (skill === 'music-voicing-guided') return { ...voicingPages, sheet: voicingPages.guided };
  if (['music-voicing-first', 'music-voicing-revised'].includes(skill))
    return { ...voicingPages, sheet: voicingPages.changed };
  return null;
}
export function restoreVoicingStudy(raw) {
  const state = {};
  for (const page of Object.keys(voicingOrders)) {
    const v = raw?.[page];
    state[page] = {
      section: typeof v?.section === 'string' ? v.section.slice(0, 45) : '',
      hinted: v?.hinted === true,
      attempts: Math.max(0, Math.min(999, Math.trunc(v?.attempts) || 0)),
      complete: v?.complete === true,
      last: typeof v?.last === 'string' ? v.last.slice(0, 180) : '',
    };
  }
  state.page = Object.hasOwn(voicingOrders, raw?.page) ? raw.page : voicingPages.guided;
  const pending = raw?.pending;
  state.pending =
    pending &&
    voicingForSkill(pending.skill)?.sheet === pending.itemId &&
    typeof pending.id === 'string' &&
    /^[a-f0-9-]{36}$/i.test(pending.id) &&
    ['correct', 'incorrect'].includes(pending.outcome)
      ? { id: pending.id, skill: pending.skill, itemId: pending.itemId, outcome: pending.outcome }
      : null;
  return state;
}
export function voicingResult(score, page) {
  const study = score.voicingStudy[page],
    order = voicingOrders[page],
    section = score.sections.find((s) => s.id === study.section);
  const tokens = section?.chords.slice(0, 3) || [];
  const start = score.song.indexOf(study.section) * score.beatsPerBar;
  const audible =
    !score.mix.chords.mute &&
    score.mix.chords.level > 0 &&
    [0, 1, 2].every(
      (beat) =>
        levelAt(score.automation.chords, start + beat) > 0 ||
        levelAt(score.automation.chords, start + beat + 0.9) > 0,
    );
  const arranged = Boolean(section && score.song.includes(section.id));
  const signature = JSON.stringify([study.section, tokens, arranged, audible]);
  const result = (passed, message) => ({ passed, message, signature });
  if (!arranged) return result(false, 'Put the study bar in the arrangement before checking.');
  if (!audible)
    return result(
      false,
      'Let all three harmony beats sound in the arrangement. Check the Chords mute, level and automation.',
    );
  if (!order.roots.every((root, i) => chordChoices[tokens[i]]?.root === root))
    return result(false, 'Use ' + order.roots.join(' → ') + ' for the first three beats.');
  for (let i = 1; i < 3; i++) {
    const steps = voiceMoves(tokens[i - 1], tokens[i]),
      label = 'Between beats ' + i + ' and ' + (i + 1) + ', ';
    if (!steps.includes(0))
      return result(
        false,
        label + 'keep one note at the same pitch in the same voice. Compare the two stacks.',
      );
    if (steps.some((n) => Math.abs(n) > 2))
      return result(
        false,
        label + 'a voice jumps more than two semitones. Try another inversion or register.',
      );
  }
  return result(
    true,
    'Both changes keep a note in the same voice. Each moving voice travels at most two semitones.',
  );
}
export function voicingReceiptMatches(score, receipt) {
  const page = receipt.itemId,
    state = score.voicingStudy[page];
  if (!state || !state.attempts) return false;
  const r = voicingResult(score, page),
    skill =
      'music-voicing-' +
      (page === voicingPages.guided
        ? 'guided'
        : r.passed && !state.hinted && state.attempts === 1
          ? 'first'
          : 'revised');
  return (
    r.signature === state.last &&
    r.passed === state.complete &&
    receipt.outcome === (r.passed ? 'correct' : 'incorrect') &&
    receipt.skill === skill
  );
}
