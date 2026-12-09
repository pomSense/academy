// This editor has a sixteenth-note grid and a quarter-note tempo in both meters.
// Scores written before meter selection always had four quarter beats per bar.
export const PPQ = 480;
export const beatsIn = (score) => (score?.beatsPerBar === 3 ? 3 : 4);
export const stepsIn = (score) => beatsIn(score) * 4;
export const ticksIn = (score) => beatsIn(score) * PPQ;
