// MIDI CC64 is a switch on one channel. Store a complete down/up interval in
// section ticks so repeated sections, partial takes and exports always lift.
export const MAX_HOLDS = 128;
export function restorePedal(raw, end) {
  if (!Array.isArray(raw)) return [];
  const valid = raw
    .slice(0, MAX_HOLDS)
    .filter(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every(Number.isInteger) &&
        pair[0] >= 0 &&
        pair[0] < pair[1] &&
        pair[1] <= end,
    );
  const holds = [];
  for (const [start, lift] of valid.sort((a, b) => a[0] - b[0])) {
    if (!holds.length || start >= holds.at(-1)[1]) holds.push([start, lift]);
  }
  return holds;
}

// Finger lengths remain available for the roll, notation and MIDI note-offs.
// A lift clears previously released keys. Notes still held by a finger keep
// their original duration. Retrigger a repeated pitch with a new attack.
export function soundingNotes(notes, holds) {
  if (!holds?.length) return notes;
  const following = new Map();
  const sounding = notes.map((note) => ({ ...note }));
  for (let i = sounding.length - 1; i >= 0; i--) {
    const note = sounding[i],
      release = note.tick + note.length;
    const hold = holds.find(([down, up]) => down <= release && release < up);
    if (hold) {
      note.fingerLength = note.length;
      note.length =
        Math.min(hold[1], following.get(note.pitch) ?? Infinity) - note.tick;
    }
    following.set(note.pitch, note.tick);
  }
  return sounding;
}
