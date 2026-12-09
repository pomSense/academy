export const holds = [0.5, 1, 2];
export const lengthOK = (n) => Number.isInteger(n) && n >= 20 && n <= 120;
export function restorePipe(raw) {
  if (
    !lengthOK(raw?.length) ||
    !['open', 'stopped'].includes(raw.end) ||
    !['soft', 'full'].includes(raw.accent)
  )
    return null;
  return { length: raw.length, end: raw.end, accent: raw.accent };
}
export function musicalNote(note) {
  if (!note || !holds.includes(note.beats)) return null;
  if (note.rest === true) return { rest: true, beats: note.beats };
  const pipe = restorePipe(note);
  if (!pipe || ![0, 1, 2].includes(note.pipe)) return null;
  return { ...pipe, pipe: note.pipe, beats: note.beats };
}
export function restorePhrase(raw) {
  return Array.isArray(raw)
    ? raw.slice(0, 24).map(musicalNote).filter(Boolean)
    : [];
}
