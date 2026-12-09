import { beatsIn } from './meter.js';
import { stereoPages, stereoStudyForSkill } from '../music-study-pages.js';
import { levelAt } from './automation.js';
import { CHORDS, PPQ, pitchedEvents } from './score.js';

export const stageCues = {
  opening: { parts: ['melody', 'chords'], sides: [-70, 70] },
  'bass-left': { parts: ['bass', 'chords'], sides: [-70, 70] },
  'bass-right': { parts: ['bass', 'chords'], sides: [70, -70] },
};
export const stereoTitles = {
  [stereoPages.guided]: 'First stage mix',
  [stereoPages.changed]: 'Changed stage cue',
};
export function restoreStereoStudy(raw) {
  const study = {
    page: Object.hasOwn(stereoTitles, raw?.page) ? raw.page : '',
    pendingObservation: null,
  };
  for (const page of Object.values(stereoPages)) {
    const r = raw?.[page],
      changed = page === stereoPages.changed;
    study[page] = {
      cue: changed
        ? ['bass-left', 'bass-right'].includes(r?.cue)
          ? r.cue
          : ''
        : 'opening',
      inspected: r?.inspected === true,
      hinted: r?.hinted === true,
      prediction: ['center', 'silence', 'separate'].includes(r?.prediction)
        ? r.prediction
        : '',
      attempts: Number.isSafeInteger(r?.attempts) ? Math.max(0, r.attempts) : 0,
      complete: r?.complete === true,
      last:
        typeof r?.last?.signature === 'string' &&
        r.last.signature.length < 600 &&
        typeof r.last.message === 'string'
          ? {
              signature: r.last.signature,
              message: r.last.message.slice(0, 500),
            }
          : null,
    };
  }
  if (study.page === stereoPages.changed && !study[stereoPages.changed].cue)
    study.page = stereoPages.guided;
  const receipt = raw?.pendingObservation;
  if (
    receipt &&
    /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(receipt.id) &&
    stereoStudyForSkill(receipt.skill)?.sheet === receipt.itemId &&
    ['correct', 'incorrect'].includes(receipt.outcome)
  )
    study.pendingObservation = {
      id: receipt.id,
      itemId: receipt.itemId,
      skill: receipt.skill,
      outcome: receipt.outcome,
    };
  return study;
}
function hasSound(score, track) {
  if (score.mix[track].mute || !score.mix[track].level) return false;
  return score.song.slice(0, 2).some((id, bar) => {
    const section = score.sections.find((part) => part.id === id);
    if (!section) return false;
    const onsets =
      track === 'chords'
        ? section.chords.flatMap((chord, beat) =>
            CHORDS[chord]?.length
              ? [{ tick: beat * PPQ, length: PPQ * 0.9 }]
              : [],
          )
        : pitchedEvents(score, section, track);
    return onsets.some((n) =>
      [0, 0.5, 0.95].some(
        (f) =>
          levelAt(
            score.automation?.[track],
            bar * beatsIn(score) + (n.tick + f * n.length) / PPQ,
          ) > 1,
      ),
    );
  });
}
export function assessStereo(score, page) {
  const state = score.stereoStudy[page],
    cue = stageCues[state?.cue];
  if (!cue) return null;
  const tracks =
    page === stereoPages.changed ? [...cue.parts, 'melody'] : cue.parts;
  const mix = tracks.map((t) => ({
    track: t,
    pan: score.mix[t].pan,
    sound: hasSound(score, t),
  }));
  const signature = JSON.stringify([
    state.cue,
    state.inspected,
    state.hinted,
    state.prediction,
    ...mix,
  ]);
  const result = (passed, message) => ({ passed, message, signature });
  if (!state.inspected)
    return result(
      false,
      'Play the reference or view its two channel meters before placing the instruments.',
    );
  for (const part of mix)
    if (!part.sound)
      return result(
        false,
        'The opening two bars need an audible ' +
          part.track +
          ' part. Add notes and check its mute, level and volume automation.',
      );
  const wrong = cue.parts.findIndex(
    (t, i) => score.mix[t].pan * Math.sign(cue.sides[i]) < 40,
  );
  if (wrong >= 0)
    return result(
      false,
      'Compare the ' +
        cue.parts[wrong] +
        ' with its reference again. Move that track at least 40 points away from center on the matching side.',
    );
  if (page === stereoPages.changed && Math.abs(score.mix.melody.pan) > 10)
    return result(
      false,
      'The melody is the center reference. Place it within 10 points of center, keeping bass and chords apart.',
    );
  if (state.prediction !== 'center')
    return result(
      false,
      'When stereo channels are combined, both parts can still be heard. What happens to their left–right separation?',
    );
  return result(
    true,
    'The audible parts match the requested sides. Folding these instruments to mono keeps their notes and removes the left–right separation.',
  );
}
export function stereoReceiptMatches(score, receipt) {
  if (score.stereoStudy.page !== receipt.itemId) return false;
  const state = score.stereoStudy[receipt.itemId],
    result = assessStereo(score, receipt.itemId);
  if (
    !state ||
    !result ||
    !state.last ||
    state.last.signature !== result.signature ||
    state.attempts < 1
  )
    return false;
  const expected =
    receipt.itemId === stereoPages.guided
      ? 'music-stereo-guided'
      : result.passed && !state.hinted && state.attempts === 1
        ? 'music-stereo-first'
        : 'music-stereo-revised';
  return (
    receipt.skill === expected &&
    receipt.outcome === (result.passed ? 'correct' : 'incorrect') &&
    state.complete === result.passed
  );
}
