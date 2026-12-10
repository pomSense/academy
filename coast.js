// The guest entrance and field notebook observe the very same colonies.
import { surveyScene } from './curriculum/anemone-watch/scene.js';
import { countMarks, observe, tags } from './curriculum/anemone-watch/model.js';

const canvas = document.getElementById('coast-scene');
const tide = document.getElementById('coast-tide');
const play = document.getElementById('coast-play');
const reading = document.getElementById('coast-reading');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const coast = document.getElementById('coast');
const sites = {
  shelf: document.getElementById('kelp-step'),
  basin: document.getElementById('sheltered-bowl'),
};
let site = 'shelf';
let painter;
let ebb = 0;
let visible = true;
const state = () => ({
  position: Number(tide.value),
  still: motion.matches || !visible || document.hidden,
});

function readWater() {
  const position = Number(tide.value);
  const { depth, mask } = observe(site, position);
  const water = depth ? depth + ' cm of water' : 'Exposed rock';
  const crowns = countMarks(mask) + ' of ' + tags.length + ' crowns open';
  reading.firstElementChild.textContent = water;
  reading.lastElementChild.textContent = crowns;
  tide.setAttribute(
    'aria-valuetext',
    (position === 0 ? 'High tide' : position === 100 ? 'Low tide' : position + '% of the ebb') +
      ', ' +
      water +
      ', ' +
      crowns,
  );
  if (!ebb) play.textContent = position === 100 ? 'Replay the ebb' : 'Watch the ebb';
}
function stop() {
  cancelAnimationFrame(ebb);
  ebb = 0;
  readWater();
}
function setLookout(which) {
  painter?.close();
  stop();
  site = which;
  for (const [key, button] of Object.entries(sites))
    button.setAttribute('aria-pressed', String(key === site));
  painter = surveyScene(canvas, site, state);
  painter.draw();
  readWater();
}
for (const [id, button] of Object.entries(sites)) button.addEventListener('click', () => setLookout(id));
tide.addEventListener('input', () => {
  stop();
  painter.draw();
});
play.addEventListener('click', () => {
  if (ebb) {
    stop();
    return;
  }
  const start = Number(tide.value) === 100 ? 0 : Number(tide.value);
  const since = performance.now();
  play.textContent = 'Pause the ebb';
  function tick(now) {
    const position = Math.min(100, start + Math.floor((now - since) / 88));
    if (Number(tide.value) !== position) {
      tide.value = position;
      readWater();
      painter.draw();
    }
    if (position === 100) {
      stop();
      return;
    }
    ebb = requestAnimationFrame(tick);
  }
  ebb = requestAnimationFrame(tick);
});
function updateMotion() {
  stop();
  play.hidden = motion.matches;
  painter?.draw();
  painter?.wake();
}
if (canvas.getContext('2d')) {
  document.getElementById('coast-controls').hidden = false;
  setLookout(site);
  updateMotion();
  motion.addEventListener('change', updateMotion);
  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) stop();
    painter.wake();
  });
  onScreen.observe(coast);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    painter.wake();
  });
  // Safari can restore the same page instance and its controls from the back/forward cache.
  window.addEventListener('pagehide', () => {
    stop();
    painter.close();
    onScreen.disconnect();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      setLookout(site);
      onScreen.observe(coast);
    }
  });
}
