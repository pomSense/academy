const $ = (id) => document.getElementById(id);
const percent = (value) => (value == null ? '—' : value + '%');
function el(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
export function drawKids(
  view,
  { stats, feedback, wrong, renderPrompt, renderHand },
) {
  const typing = view.kind === 'type',
    question = view.kind === 'finger';
  $('lesson-label').textContent =
    'Typing flight · Lesson ' +
    (view.lessonIndex + 1) +
    ' of ' +
    view.lessonCount;
  $('headline').textContent = view.title;
  $('line-title').textContent = typing
    ? 'Practice line'
    : question
      ? 'Finger check'
      : 'Flight complete';
  $('kids-mission').textContent =
    view.objective +
    ' · Step ' +
    Math.min(view.step + 1, view.stepCount) +
    ' of ' +
    view.stepCount;
  $('worksheet').hidden = !typing;
  $('typing-input').disabled = !typing || stats.limitReached;
  $('continue').hidden = true;
  $('kids-question').hidden = !question;
  $('kids-result').hidden = view.kind !== 'result';
  if (typing) renderPrompt(view);
  renderHand(view.target, view.text);
  if (question) {
    $('finger-name').textContent = 'Find the finger';
    $('question-title').textContent = view.question;
    const choices = $('finger-choices');
    if (choices.dataset.question !== view.question) {
      choices.dataset.question = view.question;
      choices.replaceChildren(
        ...view.choices.map((label) => {
          const button = el('button', label);
          button.className = 'button';
          button.dataset.answer = label;
          return button;
        }),
      );
    }
    for (const button of choices.children) button.disabled = stats.limitReached;
  }
  if (view.kind === 'result') {
    $('result-title').textContent =
      view.graduated && view.passed
        ? 'You finished typing flight!'
        : view.passed
          ? 'Lesson mastered'
          : 'One more flight';
    $('result-detail').textContent =
      view.typedFirst +
      ' of ' +
      view.typedTotal +
      ' keys and ' +
      view.fingerFirst +
      ' of ' +
      view.fingerTotal +
      ' finger answers on the first try. ' +
      (view.passed
        ? 'Personal best · ' + view.bestPoints + ' points.'
        : 'Aim for 80% of the keys and two of the three finger answers on the first try.');
    $('kids-next').textContent = !view.passed
      ? 'Try again'
      : view.lessonIndex === view.lessonCount - 1
        ? 'Practice again'
        : 'Next lesson';
    $('kids-next').disabled = stats.limitReached;
  }
  $('feedback').setAttribute('aria-live', 'polite');
  $('feedback').textContent = stats.limitReached
    ? 'Daily limit reached. Come back tomorrow or edit your limit.'
    : feedback ||
      (typing
        ? 'Type the highlighted key. Take your time.'
        : question
          ? 'Choose the finger you would use.'
          : 'Your flight log is saved.');
  $('feedback').parentNode.dataset.wrong = String(wrong);
  $('kids-points').textContent = view.points;
  $('kids-accuracy').textContent = percent(view.accuracy);
  $('kids-fingers').textContent = percent(view.fingerAccuracy);
}
export function drawKidsMap(view, showDialog, choose) {
  showDialog('Lesson map', '<ol class="lesson-map"></ol>');
  const list = document.querySelector('#modal-body .lesson-map');
  view.map.forEach((item, i) => {
    const row = el('li', ''),
      button = el('button', '');
    button.append(
      el('strong', i + 1 + '. ' + item.title),
      el('small', item.objective),
      el(
        'span',
        item.mastered
          ? 'Mastered · ' + item.points + ' pts'
          : item.unlocked
            ? 'Open lesson'
            : 'Locked',
      ),
    );
    button.disabled = !item.unlocked;
    button.onclick = () => choose(i);
    row.append(button);
    list.append(row);
  });
}
export function drawKidsProgress(view, openMap) {
  const panel = $('progress-view');
  panel.replaceChildren();
  const grid = el('div', '');
  grid.className = 'progress-summary';
  for (const [label, value] of [
    ['Lessons mastered', view.completed + ' / ' + view.lessonCount],
    ['Typing points', view.points],
    ['Finger answers', percent(view.fingerAccuracy)],
  ]) {
    const card = el('div', '');
    card.className = 'panel progress-stat';
    card.append(el('span', label), el('strong', value));
    grid.append(card);
  }
  const details = el('section', '');
  details.className = 'panel history';
  details.append(
    el('h2', 'Typing flight'),
    el(
      'p',
      'Earn one point for a first-try key and three for a first-try finger answer. Replaying can improve your best score.',
    ),
  );
  const map = el('button', 'Lesson map');
  map.className = 'button';
  map.onclick = openMap;
  details.append(map);
  panel.append(grid, details);
}
