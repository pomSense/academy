import { academyTypingSize } from './typing-size.js';
import {
  acceptActivity,
  setMode,
  advanceLesson,
  addNextLetter,
  setPracticeKey,
  restartLesson,
  breakActivity,
  getStats,
  firstTryAccuracy,
  courseKeys,
  nextTarget,
  recordKey,
  updateSettings,
} from './engine.js';
import {
  kidsView,
  recordKidsKey,
  answerKidsFinger,
  advanceKids,
  startKidsLesson,
} from './kids.js';
import { drawKids, drawKidsMap, drawKidsProgress } from './kids-ui.js';
import { createLearningView } from './learn-ui.js';
import { renderKeyboard } from './keyboard.js';
import { track } from './product-events.js';
import { fillIcons } from './icons.js';
import { createProfileStore } from './profile.js';

const $ = (id) => document.getElementById(id);
const modal = $('modal');
const input = $('typing-input');
const browserEdition = document.documentElement.dataset.edition === 'public-practice';
const offlineEdition = Boolean(document.querySelector('meta[name="gold-offline"]'));
let profile, store;
const practiceSizeOverride = () => academyTypingSize(new URL(location.href));
function viewAtUrl() {
  if (location.hash === '#learn' || location.hash.startsWith('#learn/'))
    return 'learn';
  return location.hash === '#progress' ? 'progress' : 'practice';
}
let view = viewAtUrl();
let feedback = '';
let wrong = false;
let pressedKey = '';
let betweenExercises = null;

function showDialog(title, html) {
  if (profile) breakActivity(profile);
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = html;
  if (!modal.open) modal.showModal();
}
function closeDialog() {
  if (modal.open) modal.close();
}

function setIdentity(identity) {
  $('account').querySelector('span').textContent = identity
    ? 'My account'
    : browserEdition ? 'This browser' : offlineEdition ? 'Saved on this Mac' : 'Sign in';
}
// A fresh guest already has the store’s initial identity, so it emits no change.
setIdentity(null);
store = createProfileStore({
  // The public desk uses only the existing guest record, even when this origin
  // already has account data from another application.
  accountApi: browserEdition ? { currentUser: () => null } : undefined,
  onChange(next) {
    profile = next;
    feedback = '';
    wrong = false;
    render();
  },
  onStatus(message) {
    $('sync-status').textContent = message;
  },
  onIdentity: setIdentity,
  showDialog,
  closeDialog,
});
profile = store.profile;
fillIcons();

// Reuse the word spans as the cursor moves, so a full passage stays responsive.
let promptText, promptCells, promptIndex, promptMisses;
const noMisses = [];
function renderPrompt({ text, index }, misses = noMisses) {
  const prompt = $('prompt');
  const newText = promptText !== text;
  if (newText) {
    const fragment = document.createDocumentFragment();
    let word;
    promptCells = [...text].map((char) => {
      const cell = document.createElement('span');
      if (char === ' ') {
        word = null;
        fragment.append(cell);
      } else {
        if (!word) {
          word = document.createElement('span');
          word.className = 'word';
          fragment.append(word);
        }
        word.append(cell);
      }
      cell.textContent = char;
      return cell;
    });
    prompt.replaceChildren(fragment);
    promptText = text;
  }
  const redraw = newText || promptMisses !== misses || Math.abs(promptIndex - index) > 1;
  const start = redraw ? 0 : Math.min(index, promptIndex);
  const end = redraw ? text.length : Math.min(text.length, Math.max(index, promptIndex) + 1);
  for (let i = start; i < end; i++) {
    const cell = promptCells[i], space = text[i] === ' ', missed = misses.includes(i);
    cell.className = [
      i < index && 'typed', i === index && 'current', missed && 'missed',
      i === index && (wrong || missed) && 'wrong', space && 'space',
    ].filter(Boolean).join(' ');
    if (i === index && missed && wrong && pressedKey)
      cell.dataset.pressed = pressedKey === ' ' ? '␣' : pressedKey;
    else delete cell.dataset.pressed;
    if (space) cell.textContent = i === index ? '␣' : ' ';
  }
  promptMisses = misses;
  promptIndex = index;
  const current = promptCells[index];
  if (current && prompt.scrollHeight > prompt.clientHeight) {
    const offset = current.getBoundingClientRect().top - prompt.getBoundingClientRect().top;
    const row = parseFloat(getComputedStyle(prompt).lineHeight);
    if (offset < row * .25 || offset + row > prompt.clientHeight)
      prompt.scrollTop += offset - row * .42;
  }
}
function elapsed(ms) {
  const seconds = Math.floor(ms / 1000);
  return seconds < 60 ? seconds + ' sec' : Math.floor(seconds / 60) + ' min';
}
function renderHand(target, text) {
  const guide = renderKeyboard($('keyboard'), target, {
    showInstruction: false,
    size: document.documentElement.dataset.size,
  });
  const finger = guide.finger
    ? guide.finger + (guide.finger.endsWith('thumb') ? '' : ' finger')
    : '';
  const displayKey = target === ' ' ? 'Space' : target.toUpperCase();
  $('target-key').hidden = !target;
  $('target-key').textContent = displayKey;
  $('finger-name').textContent = !target
    ? 'Home position'
    : guide.shift
      ? guide.instruction
      : finger[0].toUpperCase() + finger.slice(1);
  $('accessible-target').textContent =
    guide.instruction + ' Practice words: ' + text;
}
function renderLetterPicker(stats, paused) {
  const picker = $('letter-tiles');
  const selection = [stats.stage, paused.join(','), profile.pace.ready].join('|');
  if (picker.dataset.selection === selection) return;
  const focused = picker.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const available = stats.letters.length + Number(stats.stage === stats.stageCount - 1);
  const enabled = courseKeys.slice(0, available).filter((key) => !paused.includes(key));
  const locked = courseKeys.slice(available + Number(profile.pace.ready));
  const onlyLetter = enabled.filter((key) => key !== 'shift');
  const groups = [
    ['Enabled', enabled],
    ['Paused', courseKeys.filter((key) => paused.includes(key))],
    ['Locked', locked],
  ];
  const fragment = document.createDocumentFragment();
  for (const [label, keys] of groups) {
    const section = document.createElement('div');
    section.className = 'letter-state';
    section.dataset.state = label.toLowerCase();
    section.setAttribute('role', 'group');
    const heading = document.createElement('h3');
    heading.textContent = label;
    heading.id = 'letters-' + section.dataset.state;
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading);
    if (keys.length) {
      const list = document.createElement('ul');
      list.className = 'key-options';
      for (const key of keys) {
        const item = document.createElement('li');
        const name = key === 'shift' ? 'Shift' : key.toUpperCase();
        if (label === 'Locked') {
          item.textContent = name;
        } else {
          const on = label === 'Enabled';
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.key = key;
          button.textContent = name;
          button.setAttribute('aria-label', 'Practice ' + name);
          button.setAttribute('aria-pressed', String(on));
          button.disabled = on && onlyLetter.length === 1 && onlyLetter[0] === key;
          button.title = button.disabled ? 'Keep at least one letter enabled' : (on ? 'Pause ' : 'Enable ') + name;
          item.append(button);
        }
        list.append(item);
      }
      section.append(list);
    } else {
      const empty = document.createElement('span');
      empty.className = 'letter-state-empty';
      empty.textContent = 'None';
      section.append(empty);
    }
    fragment.append(section);
  }
  picker.replaceChildren(fragment);
  picker.dataset.selection = selection;
  if (focused) picker.querySelector('button[data-key="' + focused + '"]')?.focus({ preventScroll: true });
}

function renderPractice(stats) {
  // Older saved profiles can open exactly on a completed exercise.
  if (!nextTarget(profile) && !stats.limitReached && advanceLesson(profile)) {
    betweenExercises = profile.lesson;
    store.save();
    stats = getStats(profile);
  }
  const target = nextTarget(profile);
  $('lesson-label').textContent =
    'Lesson ' + String(stats.stage + 1).padStart(2, '0') + ' · Focus ' + profile.pace.line.focus.toUpperCase();
  $('headline').textContent =
    stats.stage === 0
      ? 'First letters'
      : stats.stage === stats.stageCount - 1
        ? 'Capital letters'
        : 'Learning ' + stats.letters.at(-1);
  renderPrompt(profile.lesson, profile.pace.line.misses);
  renderHand(target, profile.lesson.text);
  // The live finger cue names each key. Announce feedback for errors and endings.
  $('feedback').setAttribute(
    'aria-live',
    target && !wrong && !stats.limitReached && betweenExercises !== profile.lesson ? 'off' : 'polite',
  );
  $('feedback').textContent = stats.limitReached
    ? 'Daily limit reached. Come back tomorrow or edit your limit.'
    : feedback ||
      (!target
        ? 'Exercise complete.'
        : profile.lesson.index
          ? profile.lesson.index +
            ' of ' +
            profile.lesson.text.length +
            ' characters'
          : 'Type the highlighted letter to begin.');
  $('feedback').parentNode.dataset.wrong = String(wrong);
  $('continue').hidden = true;
  $('restart').disabled =
    !target || profile.lesson.index === 0 || stats.limitReached;
  input.disabled = stats.limitReached || !target;
  $('speed').textContent = stats.wpm ?? '—';
  $('accuracy').textContent =
    stats.accuracy === null ? '—' : stats.accuracy + '%';
  const paused = profile.pace.paused;
  renderLetterPicker(stats, paused);
  let nextLabel = 'Next letter';
  if (profile.pace.ready) nextLabel = paused.length ? 'Earned letter' : 'Ready to add';
  if (profile.pace.queued) nextLabel = 'Joining next exercise';
  $('next-letter').textContent = stats.nextKey ? nextLabel + ' · ' + stats.nextKey : 'All letters unlocked';
  if (!$('pace-target')) return;
  $('pace-target').value = String(profile.settings.targetWpm);
  $('pace-progress').textContent = paused.length
    ? profile.pace.ready
      ? 'Turn on your paused letters to add ' + stats.nextKey + '.'
      : 'Practicing your selection.' + (stats.nextKey ? ' Turn on all letters to work toward ' + stats.nextKey + '.' : '')
    : !stats.nextKey ? 'Choose any letters to keep practicing.'
    : profile.pace.ready ? profile.pace.queued ? stats.nextKey + ' joins your next exercise.' : stats.nextKey + ' is ready whenever you are.'
    : profile.pace.steady === 2 && stats.practiceFocus
      ? 'Two steady lines. Keep practicing ' + stats.practiceFocus.toUpperCase() + ' to build consistency.'
    : profile.pace.steady + ' of 2 steady lines toward ' + stats.nextKey + '.';
  $('add-letter').hidden = !profile.pace.ready || paused.length > 0 || stats.limitReached;
  $('add-letter').textContent = (profile.pace.queued ? 'Cancel adding ' : 'Add ') + (stats.nextKey || 'letter');

}
function renderDaily(stats) {
  $('active-minutes').textContent = Math.floor(stats.activeMs / 60000);
  $('goal-total').textContent = ' / ' + stats.goalMinutes + ' min';
  $('goal-bar').value = Math.min(
    100,
    (100 * stats.activeMs) / (stats.goalMinutes * 60000),
  );
  $('goal-note').textContent = stats.limitReached
    ? 'Daily limit reached'
    : stats.goalReached
      ? 'Daily goal reached'
      : stats.activeMs > 0 && stats.activeMs < 60000
        ? elapsed(stats.activeMs) + ' of active practice today'
        : 'Active practice today';
}
function renderProgress(stats) {
  const previousDays = Object.entries(profile.days)
    .filter(([, day]) => day.attempts > 0)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 7);
  const panel = $('progress-view');
  panel.innerHTML =
    '<div class="progress-summary"></div><section class="panel history"><h2 class="progress-title">Recent practice</h2></section>';
  const cards = [
    ['Day streak', stats.streak],
    ['Lines completed', stats.lessons],
    ['Letters available', stats.letters.length + ' / 26'],
  ];
  for (const [label, value] of cards) {
    const card = document.createElement('div');
    card.className = 'panel progress-stat';
    const name = document.createElement('span'),
      number = document.createElement('strong');
    name.textContent = label;
    number.textContent = value;
    card.append(name, number);
    panel.firstChild.append(card);
  }
  const history = panel.querySelector('.history');
  if (!previousDays.length) {
    const empty = document.createElement('p');
    empty.className = 'small-note';
    empty.textContent = 'Your first practice session will appear here.';
    history.append(empty);
  } else {
    const list = document.createElement('ol');
    for (const [date, day] of previousDays) {
      const row = document.createElement('li'),
        time = document.createElement('strong'),
        detail = document.createElement('span');
      time.textContent = new Date(date + 'T12:00:00').toLocaleDateString(
        undefined,
        { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
      );
      const accuracy = firstTryAccuracy(day);
      detail.textContent =
        elapsed(day.activeMs) +
        ' · ' +
        (accuracy === null ? 'No first tries yet' : accuracy + '% accuracy') +
        ' · ' +
        day.lessons +
        (day.lessons === 1 ? ' line' : ' lines');
      row.append(time, detail);
      list.append(row);
    }
    history.append(list);
  }
}
function render() {
  if (!profile) return;
  const stats = getStats(profile);
  const size = practiceSizeOverride() || profile.settings.size;
  document.documentElement.dataset.size = size;
  for (const btn of document.querySelectorAll('[data-scale]'))
    btn.setAttribute(
      'aria-pressed',
      String(btn.dataset.scale === size),
    );
  const kids = profile.mode === 'kids';
  document.documentElement.dataset.mode = profile.mode;
  for (const button of document.querySelectorAll('button[data-mode]'))
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.mode === profile.mode),
    );
  $('learn-view').hidden = view !== 'learn';
  $('practice-view').hidden = view !== 'practice';
  $('progress-view').hidden = view !== 'progress';
  for (const page of ['practice', 'progress', 'learn']) {
    const btn = $('nav-' + page);
    btn.classList.toggle('active', page === view);
    if (page === view) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  $('lesson-label').hidden = view !== 'practice';
  if (view === 'learn') {
    learning.render(profile);
  } else if (view === 'practice') {
    renderDaily(stats);
    for (const id of ['adult-metrics', 'adult-path', 'restart'])
      $(id).hidden = kids;
    for (const id of ['kids-mission', 'kids-metrics', 'kids-map'])
      $(id).hidden = !kids;
    if (kids) {
      const state = kidsView(profile.kids);
      drawKids(state, { stats, feedback, wrong, renderPrompt, renderHand });
    } else {
      $('line-title').textContent = 'Practice line';
      $('worksheet').hidden = false;
      $('kids-question').hidden = true;
      $('kids-result').hidden = true;
      renderPractice(stats);
    }
  } else {
    $('headline').textContent = 'Your progress';
    if (kids) drawKidsProgress(kidsView(profile.kids), openMap);
    else renderProgress(stats);
    learning.appendProgress(profile, $('progress-view'));
  }
}
function handleChar(char) {
  if (
    view !== 'practice' ||
    modal.open ||
    !char ||
    getStats(profile).limitReached
  )
    return;
  if (profile.mode === 'kids') {
    if (kidsView(profile.kids).kind === 'type')
      kidsInput(() => recordKidsKey(profile.kids, char));
    return;
  }
  if (betweenExercises === profile.lesson && profile.lesson.index === 0 && char === ' ') {
    betweenExercises = null;
    return;
  }
  betweenExercises = null;
  const { status } = recordKey(profile, char);
  if (status === 'ignored') return;
  if ((status === 'correct' || status === 'complete') && profile.lesson.index === 1)
    track('lesson_started', 'typing');
  if (status === 'complete') track('lesson_finished', 'typing');
  wrong = status === 'wrong';
  pressedKey = wrong ? char : '';
  const name = (key) => key === ' ' ? 'Space' : key;
  feedback = wrong ? 'You typed ' + name(char) + '. Try ' + name(nextTarget(profile)) + '.' : '';
  if (status === 'complete') {
    const missed = [...new Set(profile.pace.line.misses.map((i) => name(profile.lesson.text[i])))];
    advanceLesson(profile);
    betweenExercises = profile.lesson;
    feedback = missed.length ? 'Last exercise · Practice ' + missed.join(', ') + '.'
      : 'Exercise complete. Keep typing.';
  }
  store.save();
  render();
}
document.addEventListener('keydown', (event) => {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    modal.open ||
    view !== 'practice'
  )
    return;
  // A focused button or link keeps its native keyboard controls. Tab always navigates.
  const el = event.target;
  if (el !== input && el !== document.body && el !== document.documentElement)
    return;
  if (event.key.length !== 1 || event.key === 'Dead') return;
  event.preventDefault();
  if (!event.repeat) handleChar(event.key);
});
input.addEventListener('input', (event) => {
  const value = input.value;
  input.value = '';
  if (
    !event.isComposing &&
    value.length === 1 &&
    !['insertFromPaste', 'insertFromDrop', 'insertReplacementText'].includes(
      event.inputType,
    )
  )
    handleChar(value);
});
for (const event of ['paste', 'drop'])
  input.addEventListener(event, (e) => e.preventDefault());
input.addEventListener('blur', () => breakActivity(profile));
window.addEventListener('blur', () => breakActivity(profile));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) breakActivity(profile);
  else render();
});
// Refresh the stop/goal display when a tab remains open across local midnight.
let displayedDate = new Date().toDateString();
setInterval(() => {
  const date = new Date().toDateString();
  if (date !== displayedDate) {
    displayedDate = date;
    render();
  }
}, 1000);
function beginPracticeLine(change) {
  if (getStats(profile).limitReached || !change()) return;
  feedback = '';
  wrong = false;
  store.save();
  render();
  input.focus({ preventScroll: true });
}
$('add-letter')?.addEventListener('click', () => beginPracticeLine(() => addNextLetter(profile)));
$('letter-tiles').onclick = (event) => {
  const tile = event.target.closest('button[data-key]');
  if (!tile || tile.disabled) return;
  if (!setPracticeKey(profile, tile.dataset.key, tile.getAttribute('aria-pressed') === 'false')) return;
  feedback = '';
  wrong = false;
  store.save();
  render();
  if (event.detail > 0 && matchMedia('(pointer:fine)').matches && !input.disabled)
    input.focus({ preventScroll: true });
};
$('pace-target')?.addEventListener('change', (event) => {
  updateSettings(profile, { targetWpm: Number(event.target.value) });
  store.save();
  render();
});
function navigate(page) {
  if (page === 'progress' && view !== page) track('progress_opened');
  breakActivity(profile);
  learning.route(null);
  view = page;
  history.replaceState(
    null,
    '',
    page === 'practice' ? location.pathname + (practiceSizeOverride() ? location.search : '') : '#' + page,
  );
  render();
  if (page === 'practice' && !input.disabled)
    input.focus({ preventScroll: true });
}
for (const page of ['practice', 'learn', 'progress'])
  $('nav-' + page).onclick = () => navigate(page);
for (const button of document.querySelectorAll('button[data-mode]'))
  button.onclick = () => {
    if (profile.mode === button.dataset.mode) return;
    setMode(profile, button.dataset.mode);
    feedback = '';
    wrong = false;
    learning.route(null);
    if (view === 'learn') history.replaceState(null, '', '#learn');
    store.save();
    render();
    if (view === 'practice' && !input.disabled)
      input.focus({ preventScroll: true });
  };
function kidsInput(act) {
  if (!acceptActivity(profile)) {
    store.save();
    render();
    return;
  }
  const result = act();
  wrong = result.status === 'wrong';
  feedback = result.feedback;
  store.save();
  render();
  const state = kidsView(profile.kids);
  if (result.status === 'correct' && state.step === 0 && state.index === 1)
    track('lesson_started', 'typing');
  if (result.status === 'result') track('lesson_finished', 'typing');
  if (state.kind === 'finger' && !wrong)
    $('finger-choices').firstElementChild?.focus({ preventScroll: true });
  if (state.kind === 'result') $('kids-next').focus({ preventScroll: true });
  if (state.kind === 'type' && !input.disabled)
    input.focus({ preventScroll: true });
}
$('finger-choices').onclick = (event) => {
  const button = event.target.closest('[data-answer]');
  if (button && !button.disabled)
    kidsInput(() => answerKidsFinger(profile.kids, button.dataset.answer));
};
function resumeKids() {
  feedback = '';
  wrong = false;
  store.save();
  navigate('practice');
}
$('kids-next').onclick = () => {
  if (advanceKids(profile.kids)) resumeKids();
};
function openMap() {
  drawKidsMap(kidsView(profile.kids), showDialog, (index) => {
    if (startKidsLesson(profile.kids, index)) {
      closeDialog();
      resumeKids();
    }
  });
}
$('kids-map').onclick = openMap;
for (const btn of document.querySelectorAll('[data-scale]'))
  btn.onclick = () => {
    const url = new URL(location.href);
    if (academyTypingSize(url)) {
      url.searchParams.set('academySize', btn.dataset.scale);
      history.replaceState(history.state, '', url);
    } else {
      updateSettings(profile, { size: btn.dataset.scale });
      store.save();
    }
    render();
    if (matchMedia('(pointer:fine)').matches)
      input.focus({ preventScroll: true });
  };
$('close-modal').onclick = closeDialog;
modal.addEventListener('click', (event) => {
  if (event.target === modal) {
    const box = modal.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      closeDialog();
  }
});
$('account').onclick = () => {
  if (browserEdition) {
    showDialog('Practice in this browser',
      '<p>Return in the same browser to continue your line and keep your settings. Anyone using this browser profile can see this progress. Clearing website data removes it.</p>');
  } else if (offlineEdition) {
    showDialog('Typing on this Mac',
      '<p>Your typing progress is saved under this macOS login. You can close the app and pick up here later.</p>' +
      '<p>To use your online typing account, <a href="https://paramvir.dev/typing/">open the online typing studio</a>.</p>');
  } else {
    store.openAccount();
  }
};
$('restart').onclick = () => {
  showDialog(
    'Restart this line?',
    '<p>You’ll start again at the first letter. Your practice time and progress so far are saved.</p><div class="actions"><button class="button" id="keep">Keep typing</button><button class="button primary" id="confirm-restart">Restart</button></div>',
  );
  $('keep').onclick = () => {
    closeDialog();
    input.focus({ preventScroll: true });
  };
  $('confirm-restart').onclick = () => {
    restartLesson(profile);
    wrong = false;
    feedback = '';
    store.save();
    closeDialog();
    render();
    input.focus({ preventScroll: true });
  };
};
$('goal-edit').onclick = () => {
  showDialog(
    'Daily practice',
    '<form id="goals"><label for="goal">Daily goal in minutes</label><input id="goal" type="number" min="1" max="1440" required><label for="limit">Daily limit in minutes</label><input id="limit" type="number" min="0" max="1440" required><p class="small-note">Practice pauses at your limit. Set it to 0 for no limit.</p><p class="error" role="alert" id="goal-error"></p><button class="button primary" type="submit">Save settings</button></form>',
  );
  $('goal').value = profile.settings.goalMinutes;
  $('limit').value = profile.settings.limitMinutes;
  $('goals').onsubmit = (event) => {
    event.preventDefault();
    const goalMinutes = $('goal').valueAsNumber,
      limitMinutes = $('limit').valueAsNumber;
    if (limitMinutes > 0 && limitMinutes < goalMinutes) {
      $('goal-error').textContent =
        'Set a daily limit at least as long as your goal, or use 0.';
      $('limit').focus();
      return;
    }
    updateSettings(profile, { goalMinutes, limitMinutes });
    store.save();
    closeDialog();
    render();
    if (!input.disabled && matchMedia('(pointer:fine)').matches)
      input.focus({ preventScroll: true });
  };
};
const learning = createLearningView({
  save: () => store.save(),
  redraw: render,
  practice: () => navigate('practice'),
  showDialog,
  closeDialog,
  goals: () => $('goal-edit').click(),
});
function restoreRoute() {
  breakActivity(profile);
  const next = viewAtUrl();
  if (next === 'progress' && next !== view) track('progress_opened');
  view = next;
  const [, subject, workshop] = location.hash.split('/');
  learning.route(subject, workshop);
  render();
}
window.addEventListener('hashchange', restoreRoute);
restoreRoute();
track('studio_opened');
if (view === 'progress') track('progress_opened');
