import { PPQ } from '../meter.js';
// Times are source milliseconds, independent of the composition's tempo.
export const reelLength = 2400;
export const reels = {
  glass: {
    title: 'Under glass',
    padCall:3, padReply:1,
    attacks: [50, 645, 1240, 1860],
    pitches: [60, 64, 72, 67],
    colors: ['walnut bar', 'copper bowl', 'glass bell', 'low chime'],
    marker: 1,
    defaultCuts: [730, 1190, 1800],
    brief:
      'Catch the copper bowl’s attack with marker 1. Start your loop with the glass bell, answer with the walnut bar, then leave a rest.',
    clue: 'Set marker 1 just before the sharp rise at 645 ms. Put C on beat 1 and A on the “and” of 1. Leave beat 2 empty.',
    assignment: [
      [0, 3],
      [1, 1],
      [2, 0],
    ],
  },
  rain: {
    title: 'After the shower',
    padCall:2, padReply:4,
    attacks: [70, 528, 1125, 1760],
    pitches: [62, 55, 69, 74],
    colors: ['water bell', 'low wood', 'reed rattle', 'bright chime'],
    marker: 2,
    defaultCuts: [480, 1210, 1710],
    brief:
      'Catch the reed rattle’s attack with marker 2. Open with low wood, leave a rest, then bring in the bright chime.',
    clue: 'Set marker 2 just before the rise at 1125 ms. Put B on beat 1, rest on the “and” of 1, and put D on beat 2.',
    assignment: [
      [0, 2],
      [1, 0],
      [2, 4],
    ],
  },
};
export const originalSpec = {
  title: 'My original sound', colors:['first slice','second slice','third slice','last slice'],
  padCall:1, padReply:4, marker:1,
};
export const validOriginal = ref => ref && typeof ref.id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[0-9a-f]{32}$/i.test(ref.id) &&
  Number.isInteger(ref.lengthMs) && ref.lengthMs >= 320 && ref.lengthMs <= 12000 && ref.lengthMs % 5 === 0;
export const sourceOf = tape => tape.reel === 'original' ? tape.original : tape.reel;
export const lengthOf = source => typeof source === 'object' ? source.lengthMs : reelLength;
export const maxPadStrikes = 48;
export function validPadHits(hits, beats) {
  return Array.isArray(hits) && hits.length <= maxPadStrikes &&
    hits.every((h, index) => Number.isInteger(h?.tick) && h.tick >= 0 && h.tick < beats * PPQ &&
      Number.isInteger(h.slice) && h.slice >= 1 && h.slice <= 4 && Number.isInteger(h.velocity) &&
      h.velocity >= 1 && h.velocity <= 127 && (index === 0 || h.tick >= hits[index - 1].tick));
}

export function blankEdit(reel, beats, length = reelLength) {
  return {
    marker: reel === 'original' ? 1 : reels[reel].marker,
    hits: [],
    cuts: reel === 'original' ? [1,2,3].map(n=>Math.round(n*length/20)*5) : [...reels[reel].defaultCuts],
    pattern: Array(beats * 2).fill(0),
    hint: false,
    checks: [],
  };
}
export function blankTape(beats) {
  return { reel: 'glass', reels: { glass: blankEdit('glass', beats) } };
}
export function goodCuts(cuts, length = reelLength) {
  return (
    Array.isArray(cuts) &&
    cuts.length === 3 &&
    cuts.every((n, i) => Number.isInteger(n) && n % 5 === 0 && n - (cuts[i - 1] ?? 0) >= 80) &&
    length - cuts[2] >= 80
  );
}
function take(raw, beats, length) {
  if (
    !goodCuts(raw?.cuts,length) ||
    !Array.isArray(raw.pattern) ||
    raw.pattern.length !== beats * 2 ||
    !raw.pattern.every((v) => Number.isInteger(v) && Math.abs(v) <= 4)
  )
    return null;
  return { cuts: [...raw.cuts], pattern: [...raw.pattern] };
}
const uuid = (id) =>
  typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
export function restoreTape(raw, beats) {
  if (!raw) return null;
  const original = validOriginal(raw.original) ? {id:raw.original.id,lengthMs:raw.original.lengthMs} : null;
  if (!Object.hasOwn(reels,raw.reel) && !(raw.reel === 'original' && original)) return null;
  const editions = {};
  for (const key of [...Object.keys(reels), ...(original ? ['original'] : [])]) {
    const sheet = raw.reels?.[key],
      content = take(sheet, beats, key === 'original' ? original.lengthMs : reelLength);
    if (!content) continue;
    const ids = new Set(),
      checks = [];
    for (const item of (Array.isArray(sheet.checks) ? sheet.checks : []).slice(0, 12)) {
      const cut = take(item?.take, beats);
      if (!cut || !uuid(item?.id) || ids.has(item.id)) continue;
      if(key === 'original') continue;
      ids.add(item.id);
      checks.push({ id: item.id, take: cut, hint: item.hint === true, sent: item.sent === true });
    }
    editions[key] = {
      ...content,
      hits: validPadHits(sheet.hits, beats) ? sheet.hits.map(({tick, slice, velocity}) => ({tick, slice, velocity})) : [],
      marker: [1, 2, 3].includes(sheet.marker) ? sheet.marker : (reels[key] || originalSpec).marker,
      hint: sheet.hint === true,
      checks,
    };
  }
  return editions[raw.reel] ? { reel: raw.reel, reels: editions, ...(original && editions.original && {original}) } : null;
}
export function soundEdit(tape) {
  const edit = tape?.reels?.[tape.reel];
  return edit && (edit.pattern.some(Boolean) || edit.hits?.length)
    ? { reel: tape.reel, cuts: [...edit.cuts], pattern: [...edit.pattern], ...(edit.hits?.length && {hits: edit.hits.map(h => ({...h}))}) }
    : null;
}
export function evaluateTake(reel, edit) {
  const brief = reels[reel],
    advance = brief.attacks[brief.marker] - edit.cuts[brief.marker - 1];
  if (advance < 0) return 'The marker cuts off the attack. Move it left to keep the first strike.';
  if (advance > 55)
    return 'There is a gap before the strike. Move the marker closer to its sharp rise.';
  if (!brief.assignment.every(([i, slice]) => edit.pattern[i] === slice))
    return 'Check the opening three pulses against the brief. Listen for the rest.';
  return '';
}
export function tapeReceipt(project, item, id) {
  if (item !== 'tape-room' || !uuid(id)) return null;
  const found = [],
    beats = project?.beatsPerBar === 3 ? 3 : 4;
  for (const section of (Array.isArray(project?.sections) ? project.sections : []).slice(0, 8)) {
    const tape = restoreTape(section?.tape, beats);
    if (!tape) continue;
    for (const [reel, edit] of Object.entries(tape.reels)) {
      const index = edit.checks.findIndex((c) => c.id === id);
      if (index < 0) continue;
      const c = edit.checks[index];
      found.push({
        id,
        itemId: item,
        route: reel,
        skill: 'music-tape-' + (c.hint ? 'hint' : index ? 'revised' : 'first'),
        outcome: evaluateTake(reel, c.take) ? 'incorrect' : 'correct',
      });
    }
  }
  return found.length === 1 ? found[0] : null;
}
