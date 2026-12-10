import { approvedVoices } from './approved-voices.js';
import { playRecordedAudio, stopRecordedAudio } from './voice-bytes.js';

export { playRecordedAudio, stopRecordedAudio };

// Audio is selected only from the packaged, reviewed cast. A learner's words
// never become a URL, provider request, or synthesized utterance.
export function approvedTake(text, id) {
  const take = id
    ? Object.hasOwn(approvedVoices, id) && approvedVoices[id]
    : Object.values(approvedVoices).find((item) => item.text === text);
  if (!take || take.provider !== 'elevenlabs' || take.text !== text ||
      !/^[a-f0-9]{64}$/.test(take.sha256) || typeof take.file !== 'string' || !/^(?:(?:\.\.?\/)+)?[a-zA-Z0-9_/-]+\.mp3$/.test(take.file)) return null;
  const url = new URL(take.file, import.meta.url);
  const academy = new URL('../', import.meta.url);
  return url.href.startsWith(academy.href) ? { url: url.href, sha256: take.sha256 } : null;
}

let active;
export function stopRecordedVoice() {
  return active?.interrupt() || false;
}

export function recordedVoice(onStatus = () => {}) {
  let audio, observer, cue;
  function stop() {
    if (!audio) return false;
    const previous = audio;
    audio = null;
    if (active === controller) active = null;
    previous.onplaying = previous.onended = previous.onerror = null;
    stopRecordedAudio(previous);
    observer?.disconnect();
    observer = null;
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', stop);
    window.removeEventListener('hashchange', stop);
    return true;
  }
  function interrupt() {
    const playing = stop();
    if (playing) onStatus('interrupted', cue);
    return playing;
  }
  function hide() { if (document.hidden) interrupt(); }
  function play(text, id, frame) {
    if (active === controller) stop();
    else stopRecordedVoice();
    const take = approvedTake(text, id);
    if (document.hidden || (frame && !frame.isConnected) || !take) { onStatus('caption', id); return; }
    const current = new Audio();
    audio = current;
    cue = id;
    active = controller;
    if (frame) {
      observer = new MutationObserver(() => { if (!frame.isConnected) stop(); });
      observer.observe(document.body, {childList: true, subtree: true});
    }
    const end = (state) => {
      if (audio !== current) return;
      stop();
      onStatus(state, id);
    };
    current.onplaying = () => { if (audio === current) onStatus('recording', id); };
    current.onended = () => end('finished');
    current.onerror = () => end('caption');
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stop);
    window.addEventListener('hashchange', stop);
    playRecordedAudio(current, take).catch(() => end('caption'));
  }
  const controller = {play, stop, interrupt};
  return controller;
}
