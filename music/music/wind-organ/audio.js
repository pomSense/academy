export const sampleRate = 44100;
export const beat = 0.52;
export const tuning = (pipe) =>
  34300 / (pipe.length * (pipe.end === 'stopped' ? 4 : 2));
export function pressure(pipe, fraction, phase) {
  const end = pipe.end === 'stopped' ? Math.PI / 2 : Math.PI;
  return Math.sin(end * fraction) * Math.cos(phase * 2 * Math.PI);
}
export function samples(events) {
  const total = events.reduce((n, event) => n + event.beats, 0);
  const out = new Float32Array(Math.round(total * beat * sampleRate));
  let position = 0;
  for (const e of events) {
    const start = Math.round(position * beat * sampleRate);
    position += e.beats;
    if (e.rest) continue;
    const duration = e.beats * beat;
    const count = Math.min(
      Math.round(duration * sampleRate),
      out.length - start,
    );
    const freq = tuning(e);
    const gain = e.accent === 'full' ? 0.53 : 0.24;
    // Small fixed spectra distinguish cylindrical flue tones. Pitch is still
    // determined by the resonant column, independently of playing strength.
    const harmonics =
      e.end === 'stopped'
        ? [
            [1, 1],
            [3, 0.2],
            [5, 0.065],
            [7, 0.018],
          ]
        : [
            [1, 1],
            [2, 0.25],
            [3, 0.1],
            [4, 0.055],
            [5, 0.02],
          ];
    let air = 0;
    let noiseState = 12007;
    for (let i = 0; i < count; i++) {
      const time = i / sampleRate;
      const attack = Math.min(1, time / 0.045);
      const release = Math.min(1, Math.max(0, (duration - time) / 0.078));
      const envelope =
        Math.sin((attack * Math.PI) / 2) ** 2 *
        Math.sin((release * Math.PI) / 2) ** 2;
      const rad = 2 * Math.PI * freq * time;
      let tone = 0;
      for (const [partial, weight] of harmonics)
        tone += weight * Math.sin(rad * partial);
      noiseState = (1664525 * noiseState + 1013904223) >>> 0;
      air = 0.7 * air + 0.3 * (noiseState / 2147483648 - 1);
      out[start + i] =
        gain * envelope * (tone + 0.035 * air * Math.exp(-time / 0.07));
    }
  }
  return out;
}
export function wave(events) {
  const sample = samples(events),
    bytes = new ArrayBuffer(44 + sample.length * 2),
    v = new DataView(bytes);
  const tag = (at, text) => {
    for (let i = 0; i < text.length; i++)
      v.setUint8(at + i, text.charCodeAt(i));
  };
  tag(0, 'RIFF');
  v.setUint32(4, 36 + sample.length * 2, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, sample.length * 2, true);
  for (let i = 0; i < sample.length; i++)
    v.setInt16(44 + i * 2, Math.round(sample[i] * 32767), true);
  return new Blob([bytes], { type: 'audio/wav' });
}
