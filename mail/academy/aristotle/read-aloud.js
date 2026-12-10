import { approvedTake, recordedVoice, stopRecordedVoice } from '../shared/recorded-voice.js';

let currentReader;
const microphones = new Set();

export function attachReadAloud({ frame, button, replay, status, greeting, greetingCue, startLabel = 'Read aloud', stopLabel = 'Stop read-aloud' }) {
  const label = button.querySelector('span');
  let enabled = false, closed = false, last, state = '';
  const voice = recordedVoice((value) => { state = value; render(); });
  const observer = new MutationObserver(() => { if (enabled && !inView()) off(); });

  function inView() {
    if (closed || !frame.isConnected || document.hidden || frame.closest('dialog:not([open])')) return false;
    const dialog = document.querySelector('dialog[open]');
    return !dialog || dialog.contains(frame);
  }
  function render() {
    const title = enabled ? stopLabel : startLabel;
    if (label.textContent !== title) label.textContent = title;
    button.setAttribute('aria-pressed', String(enabled));
    button.disabled = microphones.size > 0;
    replay.hidden = !enabled || Boolean(last?.missingTake) || state === 'recording' || microphones.size > 0;
    const message = state === 'caption' ? 'Read the written words here. This line has no available recording.'
      : state === 'recording' ? 'Playing the recorded voice.'
      : enabled ? 'Read-aloud is on.' : 'Choose Read aloud to hear recorded lines.';
    if (status.textContent !== message) status.textContent = message;
  }
  function interrupt() {
    const playing = voice.stop();
    state = '';
    render();
    return playing;
  }
  function off() {
    enabled = false;
    if (currentReader === owner) currentReader = null;
    observer.disconnect();
    interrupt();
  }
  const owner = { off };
  function speak() {
    if (!enabled || !inView() || microphones.size) return;
    const line = last ?? (greetingCue ? greetingCue() : {text:greeting()});
    if (line.caption) {
      voice.stop();
      state = 'caption';
    } else if (line.text) {
      state = '';
      voice.play(line.text, line.id);
    }
    render();
  }
  function toggle() {
    if (enabled) return off();
    if (!inView() || microphones.size) return;
    currentReader?.off();
    currentReader = owner;
    enabled = true;
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    speak();
  }
  function hide() { if (document.hidden) off(); }
  const repeat = () => speak();
  button.addEventListener('click', toggle);
  replay.addEventListener('click', repeat);
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('pagehide', off);
  window.addEventListener('hashchange', off);
  render();
  return {
    say(text, id) {
      // The tutor passes an explicit cue for authored lines. Keep generated
      // replies, names and private plans out of the recording lookup entirely.
      last = greetingCue && !id ? {caption:true} : {text, id, missingTake:Boolean(id && !approvedTake(text, id))};
      speak();
    },
    interrupt,
    stop: off,
    beforeDictation() {
      const playing = stopRecordedVoice();
      interrupt();
      // Let the output buffer drain before the microphone starts.
      return playing ? new Promise((resolve) => setTimeout(() => resolve(inView()), 120)) : null;
    },
    microphone(value) {
      if (value) microphones.add(owner);
      else microphones.delete(owner);
      render();
    },
    close() {
      closed = true;
      microphones.delete(owner);
      off();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', off);
      window.removeEventListener('hashchange', off);
      button.removeEventListener('click', toggle);
      replay.removeEventListener('click', repeat);
    },
  };
}
