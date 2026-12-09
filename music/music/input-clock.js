// Musical onsets, scheduled beats and the bar-end timer must share the page
// clock. Some WebKit pointer sources use a separate device time origin.
// Calibrate that origin once to preserve intervals between physical strikes.
export function createInputClock(clock = performance) {
  const anchors = new Map();
  return function inputTime(event) {
    const now = clock.now(), raw = event.timeStamp;
    if (!Number.isFinite(raw) || raw <= 0) return now;
    const relative = raw > 1e12 ? raw - clock.timeOrigin : raw;
    if (relative >= 0 && relative <= now + 5) return Math.min(now, relative);
    const source = event.type.startsWith('key') ? 'keyboard' : 'pointer';
    let anchor = anchors.get(source);
    if (!anchor || raw < anchor.raw) {
      anchor = { raw, now };
      anchors.set(source, anchor);
    }
    return Math.min(now, anchor.now + raw - anchor.raw);
  };
}
