// Milliseconds are stored in the score. Audio rendering uses seconds.
export const bounds = { attackMs: [5, 800], releaseMs: [10, 1300], sustain: [0, 100] };
export const shapes = {
  pluck: { attackMs: 5, releaseMs: 65, sustain: 12 },
  swell: { attackMs: 420, releaseMs: 840, sustain: 92 },
};
export function restoreEnvelope(value) {
  if (!value || Object.keys(bounds).some((key) => !Number.isFinite(value[key]))) return null;
  return Object.fromEntries(
    Object.entries(bounds).map(([key, [min, max]]) => [
      key,
      Math.max(min, Math.min(max, Math.round(value[key]))),
    ]),
  );
}
export const examples = {
  drops: {
    title: 'Raindrop rhythm',
    notes: [
      [0, 76, 0.14],
      [0.38, 79, 0.14],
    ],
    marker: 0.33,
    task: 'Two drops strike the roof. Can you leave a clear gap before the second drop?',
  },
  horn: {
    title: 'Foghorn answer',
    notes: [[0, 55, 0.64]],
    marker: 1.05,
    task: 'The boat answers on a lower, held note. Can its tail still ring at the marker after the key lifts?',
  },
};
// Fixed decay gives the learner a third control for the held level without
// changing the meaning of attack and release between study, live keys and WAV.
const decaySeconds = 0.18;
function heldLevel(attack, sustain, age) {
  if (age <= attack) return Math.max(0, age / attack);
  return 1 + (sustain - 1) * Math.min(1, (age - attack) / decaySeconds);
}
export function applyEnvelope(gain, start, duration, level, shape) {
  const attack = shape.attackMs / 1000,
    sustain = shape.sustain / 100,
    decayEnd = attack + decaySeconds,
    release = shape.releaseMs / 1000;
  const hold = duration ?? Infinity;
  gain.setValueAtTime(0, start);
  if (attack < hold) gain.linearRampToValueAtTime(level, start + attack);
  if (decayEnd < hold)
    gain.linearRampToValueAtTime(level * sustain, start + decayEnd);
  return function lift(at) {
    const age = Math.max(0, at - start);
    // Scheduling the shortened ramp also preserves its slope on engines that
    // lack cancelAndHoldAtTime, including release partway through the attack.
    if (duration == null) gain.cancelScheduledValues(at);
    gain.linearRampToValueAtTime(level * heldLevel(attack, sustain, age), at);
    gain.linearRampToValueAtTime(0, at + release);
    return at + release;
  };
}
