import { recordedVoice } from './academy/shared/recorded-voice.js';
import { approvedVoices } from './academy/shared/approved-voices.js';

const cue = 'aristotle-plan-typing';
const panel = document.getElementById('public-hand-guide');
const button = panel.querySelector('button');
const status = panel.querySelector('[role="status"]');
const caption = approvedVoices[cue].text;
panel.querySelector('[data-caption]').textContent = caption;
let requested = false;

function idle() {
  requested = false;
  button.textContent = 'Hear Aristotle';
  button.setAttribute('aria-pressed', 'false');
}
const voice = recordedVoice((state) => {
  if (state === 'recording') return;
  idle();
  if (state === 'caption')
    status.textContent =
      'The recording is unavailable. You can follow the written guide.';
});
function stop() {
  voice.stop();
  idle();
}
button.addEventListener('click', () => {
  if (requested) {
    stop();
    return;
  }
  requested = true;
  status.textContent = '';
  button.textContent = 'Stop Aristotle';
  button.setAttribute('aria-pressed', 'true');
  voice.play(caption, cue, panel);
});
// The original studio switches tabs with replaceState, so no hashchange is
// emitted by its nav buttons. Stop while they navigate, even on a pending fetch.
document.querySelector('.nav-inner nav').addEventListener('click', stop);
window.addEventListener('hashchange', stop);
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});

// Safari's standard Tab setting skips implicitly focusable buttons and links.
// Refresh before Tab's default action so rebuilt task controls participate too.
function includePracticeControls() {
  for (const control of document.querySelectorAll(
    'button:not([tabindex]), a[href]:not([tabindex])',
  )) {
    control.tabIndex = 0;
  }
}
includePracticeControls();
document.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Tab') includePracticeControls();
  },
  { capture: true },
);
