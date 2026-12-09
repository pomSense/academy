// Points belong to song time, so repeating a section does not repeat its envelope.
// Beat zero is the first quarter note. Hold the nearest endpoint outside the curve.
export function restoreAutomation(raw, bars, tracks, beats = 4) {
  const result = {};
  for (const track of tracks) {
    const points = new Map();
    for (const p of (Array.isArray(raw?.[track]) ? raw[track] : []).slice(0, 128)) {
      if (
        Number.isInteger(p?.beat) &&
        p.beat >= 0 &&
        p.beat < bars * beats &&
        Number.isInteger(p.level) &&
        p.level >= 0 &&
        p.level <= 100
      )
        points.set(p.beat, p.level);
    }
    if (points.size)
      result[track] = [...points]
        .sort((a, b) => a[0] - b[0])
        .map(([beat, level]) => ({ beat, level }));
  }
  return result;
}
export function levelAt(points, beat) {
  if (!points?.length) return 100;
  if (beat <= points[0].beat) return points[0].level;
  for (let i = 1; i < points.length; i++) {
    const right = points[i],
      left = points[i - 1];
    if (beat <= right.beat)
      return (
        left.level +
        ((right.level - left.level) * (beat - left.beat)) / (right.beat - left.beat)
      );
  }
  return points[points.length - 1].level;
}
export function writePoint(score, track, beat, level, previousBeat = beat) {
  const points = (score.automation[track] || []).filter(
    (p) => p.beat !== beat && p.beat !== previousBeat,
  );
  if (level !== null) points.push({ beat, level });
  if (points.length) score.automation[track] = points.sort((a, b) => a.beat - b.beat);
  else delete score.automation[track];
}
