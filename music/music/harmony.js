// The original seven tokens keep their historic sounding octaves. A slash names the
// lowest chord member; an optional octave displacement moves the whole hand together.
const roots = {
  C: [48, 52, 55],
  Dm: [50, 53, 57],
  Em: [52, 55, 59],
  F: [53, 57, 60],
  G: [55, 59, 62],
  Am: [45, 48, 52],
  Bdim: [47, 50, 53],
};
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const chordRoots = Object.keys(roots);
export const positionNames = ['Root position', 'First inversion', 'Second inversion'];
export const chordChoices = Object.create(null);
export const CHORDS = Object.create(null);
export function chordCode(root, inversion = 0, register = 0) {
  if (
    !Object.hasOwn(roots, root) ||
    ![0, 1, 2].includes(inversion) ||
    ![-1, 0, 1].includes(register)
  )
    return '';
  const base = roots[root];
  const bass = names[base[inversion] % 12];
  return root + (inversion ? '/' + bass : '') + (register ? '@' + register : '');
}
for (const root of chordRoots) {
  const triad = roots[root];
  for (let inversion = 0; inversion < 3; inversion++) {
    const closed = [...triad.slice(inversion), ...triad.slice(0, inversion).map((n) => n + 12)];
    // Keep inverted triads near middle C's lower octave so adjacent diatonic chords
    // can actually share a voice. A musician can raise or lower any whole voicing.
    const center = inversion ? 12 * Math.round((48 - closed[0]) / 12) : 0;
    for (const register of [-1, 0, 1]) {
      const code = chordCode(root, inversion, register);
      const pitches = closed.map((n) => n + center + register * 12);
      CHORDS[code] = pitches;
      chordChoices[code] = {
        root,
        inversion,
        register,
        symbol: code.split('@')[0],
        bass: names[pitches[0] % 12],
        pitches,
      };
    }
  }
}
export function voiceMoves(first, second) {
  const a = chordChoices[first],
    b = chordChoices[second];
  return a && b ? a.pitches.map((n, i) => b.pitches[i] - n) : [];
}
