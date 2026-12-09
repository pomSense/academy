import { holds, lengthOK, restorePipe, restorePhrase } from './notes.js';
import { restoreDuet } from './ferry-duet/model.js';
export { restorePhrase } from './notes.js';
import { tuning } from './audio.js';

export const assignments = {
  'headland-home': {
    name: 'The missing last pipe',
    reference: { length: 36, end: 'stopped' },
    end: 'open',
    start: 54,
  },
  'headland-return': {
    name: 'The answering pipe',
    reference: { length: 96, end: 'open' },
    end: 'stopped',
    start: 62,
  },
};
export const organPage = (id) =>
  id === 'headland-organ' || Object.hasOwn(assignments, id);
const validId = (id) =>
  typeof id === 'string' &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
function restoreCase(id, raw) {
  const attempts = [],
    seen = new Set();
  for (const a of (Array.isArray(raw?.attempts) ? raw.attempts : []).slice(
    0,
    48,
  )) {
    if (!validId(a?.id) || !lengthOK(a.length) || seen.has(a.id)) continue;
    attempts.push({
      id: a.id,
      length: a.length,
      hint: a.hint === true,
      sent: a.sent === true,
    });
    seen.add(a.id);
  }
  return {
    length: lengthOK(raw?.length) ? raw.length : assignments[id].start,
    hint: raw?.hint === true,
    attempts,
  };
}
export function newOrgan() {
  return {
    version: 1,
    desk: 'organ',
    pipes: [65, 52, 43].map((length) => ({
      length,
      end: 'open',
      accent: 'soft',
    })),
    pipe: 0,
    score: [],
    beats: 1,
    assignment: 'headland-home',
    repairs: Object.fromEntries(
      Object.keys(assignments).map((id) => [id, restoreCase(id)]),
    ),
  };
}
export function restoreOrgan(raw) {
  if (raw?.version !== 1) return null;
  const r = newOrgan();
  const p = Array.isArray(raw.pipes) && raw.pipes.map(restorePipe);
  if (p?.length === 3 && p.every(Boolean)) r.pipes = p;
  if ([0, 1, 2].includes(raw.pipe)) r.pipe = raw.pipe;
  r.desk = raw.desk === 'score' ? 'score' : 'organ';
  r.score = restorePhrase(raw.score);
  const duet = restoreDuet(raw.duet);
  if (duet) r.duet = duet;
  r.beats = holds.includes(raw.beats) ? raw.beats : 1;
  if (Object.hasOwn(assignments, raw.assignment)) r.assignment = raw.assignment;
  for (const site of Object.keys(assignments))
    r.repairs[site] = restoreCase(site, raw.repairs?.[site]);
  return r;
}
export function studyForSkill(skill, itemId) {
  if (typeof skill !== 'string') return null;
  const match = /^music-(headland-(?:home|return))-(first|revised|hint)$/.exec(
    skill,
  );
  return match && (itemId === undefined || itemId === match[1])
    ? { sheet: match[1], phase: match[2] }
    : null;
}
export function evaluateRepair(id, length) {
  const spec = assignments[id],
    reference = tuning(spec.reference),
    replacement = tuning({ length, end: spec.end });
  return {
    reference,
    replacement,
    match: Math.abs(reference - replacement) < 0.001,
  };
}
// The case, its fixed reference and every earlier saved attempt determine this
// observation. Titles, editable phrase notes and the current slider never do.
export function receiptFor(project, itemId, id) {
  if (!Object.hasOwn(assignments, itemId) || !validId(id)) return null;
  const raw = project?.windOrgan;
  if (raw?.version !== 1) return null;
  const matches = [];
  for (const sheet of Object.keys(assignments)) {
    const list = raw.repairs?.[sheet]?.attempts;
    if (!Array.isArray(list) || list.length > 48) continue;
    for (const [index, trial] of list.entries()) {
      if (trial?.id !== id) continue;
      if (!lengthOK(trial.length) || typeof trial.hint !== 'boolean')
        return null;
      const phase = trial.hint ? 'hint' : index ? 'revised' : 'first';
      matches.push({
        id,
        itemId: sheet,
        skill: 'music-' + sheet + '-' + phase,
        outcome: evaluateRepair(sheet, trial.length).match
          ? 'correct'
          : 'incorrect',
      });
    }
  }
  return matches.length === 1 && matches[0].itemId === itemId
    ? matches[0]
    : null;
}
