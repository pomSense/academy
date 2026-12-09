import { track as trackEvent } from './product-events.js';
import { WORKSHOPS, drawWorkshop, workshopSummary } from './workshops.js';
import {
  academyTrack,
  academyView,
  answerAcademy,
  nextAcademy,
  selectLevel,
  startPlacement,
} from './academy.js';
import {
  acceptActivity,
  breakActivity,
  chooseAdultBand,
  getStats,
} from './engine.js';
import { chooseKidsBand } from './kids.js';

const titles = { typing: 'Typing', computers: 'Computer skills', math: 'Math' };
const levels = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  expert: 'Expert',
};
const subjects = {
  typing: 'Find each key and learn which finger to use.',
  computers: 'Get comfortable with a computer, from files to troubleshooting.',
  math: 'Work through numbers, patterns, and everyday problems.',
};
function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text != null) result.textContent = text;
  if (className) result.className = className;
  return result;
}
function btn(label, action, className = 'button') {
  const b = node('button', label, className);
  b.type = 'button';
  b.onclick = action;
  return b;
}
export function createLearningView({ save, redraw, practice, goals }) {
  const root = document.getElementById('learn-view');
  let subject = null,
    choosing = false,
    game = false,
    workshop = null,
    gameProfile = null;
  function leaveGame() {
    workshop?.destroy?.();
    workshop = null;
    gameProfile = null;
    game = false;
  }
  function route(key, activity) {
    leaveGame();
    subject = Object.hasOwn(subjects, key) ? key : null;
    game = Boolean(activity && WORKSHOPS[subject]?.id === activity);
    choosing = false;
  }
  function change(fn) {
    fn();
    save();
    redraw();
    const title = root.querySelector('.academy-card h2');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }
  function visit(p, key) {
    breakActivity(p);
    route(key);
    history.replaceState(null, '', '#learn/' + subject);
    redraw();
    root.querySelector('h2')?.focus({ preventScroll: true });
  }
  function drawChooser(profile) {
    const kids = profile.mode === 'kids';
    const card = node('section', null, 'academy-card level-picker');
    card.append(
      node('h2', 'Choose a starting level'),
      node(
        'p',
        subject === 'typing'
          ? 'Continue your current line or choose a new starting lesson.'
          : 'Choose a level yourself or try a short placement check.',
      ),
    );
    const options = node('div', null, 'level-options');
    for (const [key, title] of Object.entries(levels)) {
      options.append(
        btn(title, () => {
          if (subject === 'typing') {
            if (kids) chooseKidsBand(profile.kids, key);
            else chooseAdultBand(profile, key);
            save();
            practice();
            return;
          }
          change(() => {
            selectLevel(profile.academy, profile.mode, subject, key);
            choosing = false;
          });
        }),
      );
    }
    card.append(options);
    if (subject === 'typing')
      card.append(btn('Continue typing', practice, 'button primary'));
    else
      card.append(
        btn(
          'Find my level',
          () =>
            change(() => {
              startPlacement(profile.academy, profile.mode, subject);
              choosing = false;
            }),
          'button primary',
        ),
      );
    root.append(card);
  }
  function answer(p, id, view) {
    if (!acceptActivity(p, Date.now(), subject)) {
      save();
      redraw();
      return;
    }
    if (!answerAcademy(p.academy, p.mode, subject, id)) {
      const field = document.getElementById('academy-answer');
      if (field) {
        field.setCustomValidity('Enter a number, for example 3 or 2.5.');
        field.reportValidity();
      }
      return;
    }
    if (!view.placement && view.step === 0) trackEvent('lesson_started', subject);
    save();
    redraw();
    root.querySelector('.academy-feedback')?.focus({ preventScroll: true });
  }
  function drawCourse(p, v) {
    const card = node('section', null, 'academy-card academy-question');
    const next = () => change(() => {
      if (nextAcademy(p.academy, p.mode, subject) && !v.placement &&
          v.kind === 'feedback' && academyView(p.academy, p.mode, subject).kind === 'result')
        trackEvent('lesson_finished', subject);
    });
    if (v.kind === 'recommendation') {
      card.append(
        node('h2', 'Your starting level'),
        node(
          'p',
          v.correct +
            ' of ' +
            v.stepCount +
            ' questions correct. We recommend ' +
            levels[v.recommendation] +
            '. You can change your level at any time.',
        ),
        btn(
          'Start ' + levels[v.recommendation],
          () =>
            change(() =>
              selectLevel(p.academy, p.mode, subject, v.recommendation),
            ),
          'button primary',
        ),
      );
    } else if (v.kind === 'result') {
      card.append(
        node('h2', v.passed ? 'Lesson mastered' : 'Try the lesson again'),
        node(
          'p',
          v.correct +
            ' of ' +
            v.stepCount +
            ' correct. ' +
            (v.passed
              ? 'Your progress is saved.'
              : 'Answer two of the three questions correctly to move on.'),
        ),
        btn(
          v.passed
            ? v.level === 'expert' && v.lessonIndex === v.lessonCount - 1
              ? 'Review expert level'
              : 'Continue learning'
            : 'Try again',
          next,
          'button primary',
        ),
      );
    } else if (v.kind === 'feedback') {
      const title = node(
        'h2',
        v.feedback.correct ? 'That’s right' : 'Let’s work it out',
        'academy-feedback',
      );
      title.tabIndex = -1;
      card.append(
        title,
        node('p', v.feedback.explanation),
        btn('Continue', next, 'button primary'),
      );
    } else {
      const q = v.question;
      card.append(
        node(
          'p',
          'Question ' + (v.step + 1) + ' of ' + v.stepCount,
          'question-count',
        ),
      );
      card.append(
        node(
          'p',
          v.placement ? 'Placement check' : v.lessonTitle,
          'lesson-label',
        ),
      );
      if (!v.placement && v.lessonIntro)
        card.append(node('p', v.lessonIntro, 'lesson-intro'));
      card.append(node('h2', q.prompt));
      if (v.lessonHint && !v.placement) {
        const hint = node('details');
        hint.append(node('summary', 'Show a hint'), node('p', v.lessonHint));
        card.append(hint);
      }
      if (q.kind === 'input') {
        const form = node('form', null, 'answer-form'),
          label = node('label', 'Your answer'),
          input = node('input');
        input.oninput = () => input.setCustomValidity('');
        input.id = 'academy-answer';
        input.required = true;
        input.maxLength = 40;
        input.inputMode = q.inputMode || 'text';
        label.htmlFor = input.id;
        const submit = node('button', 'Check answer', 'button primary');
        submit.type = 'submit';
        form.append(label, input, submit);
        form.onsubmit = (event) => {
          event.preventDefault();
          if (input.value.trim()) answer(p, input.value.trim(), v);
        };
        card.append(form);
      } else {
        const choices = node('div', null, 'answer-options');
        for (const choice of q.choices)
          choices.append(btn(choice.label, () => answer(p, choice.id, v)));
        card.append(choices);
      }
    }
    root.append(card);
  }
  function render(p) {
    const headline = document.getElementById('headline');
    if (game && workshop && gameProfile === p) return;
    if (workshop) leaveGame();
    root.replaceChildren();
    if (!subject) {
      headline.textContent = 'What would you like to learn?';
      const grid = node('div', null, 'subject-grid');
      for (const [key, description] of Object.entries(subjects)) {
        const card = node('article', null, 'subject-card ' + key);
        const illustration = node('div', null, 'subject-art ' + key);
        illustration.setAttribute('aria-hidden', 'true');
        const content = node('div', null, 'subject-content');
        const label = btn(titles[key], () => visit(p, key), 'subject-title');
        const heading = node('h2');
        heading.append(label);
        content.append(heading, node('p', description));
        if (key !== 'typing') {
          const progress = academyView(p.academy, p.mode, key);
          const note = progress.completed
            ? progress.completed + ' of ' + progress.total + ' lessons mastered'
            : progress.level
              ? 'Continue ' + levels[progress.level].toLowerCase() + ' lessons'
              : progress.total + ' lessons';
          content.append(node('span', note, 'course-caption'));
        } else if (p.mode === 'kids')
          content.append(node('span', '12 flight lessons', 'course-caption'));
        card.append(illustration, content);
        grid.append(card);
      }
      root.append(grid);
      return;
    }
    headline.textContent = titles[subject];
    const bar = node('div', null, 'course-tools');
    bar.append(
      btn('All subjects', () => {
        breakActivity(p);
        route(null);
        history.replaceState(null, '', '#learn');
        redraw();
      }),
    );
    root.append(bar);
    if (subject === 'typing') {
      drawChooser(p);
      return;
    }
    const track = academyTrack(p.academy, p.mode, subject);
    if (game) {
      bar.append(
        btn('Return to course', () => {
          leaveGame();
          history.replaceState(null, '', '#learn/' + subject);
          breakActivity(p);
          redraw();
        }),
      );
      const box = node('div');
      root.append(box);
      gameProfile = p;
      workshop = drawWorkshop(box, {
        subject,
        mode: p.mode,
        record: track.workshops,
        beforeAct: () => {
          const allowed = acceptActivity(p, Date.now(), subject);
          save();
          return allowed;
        },
        start: () => trackEvent('game_started', subject),
        editGoal: goals,
        complete: (record) => {
          track.workshops = record;
          trackEvent('game_finished', subject);
          save();
        },
      });
      return;
    }
    bar.append(
      btn('Practice game', () => {
        breakActivity(p);
        game = true;
        redraw();
      }),
    );
    const v = academyView(p.academy, p.mode, subject);
    if (choosing || v.kind === 'welcome') {
      drawChooser(p);
      return;
    }
    bar.append(
      node(
        'span',
        v.placement
          ? 'Placement'
          : (levels[v.level] || 'Level') +
              ' · ' +
              (v.lessonTitle || titles[subject]),
      ),
      btn('Change level', () => {
        breakActivity(p);
        choosing = true;
        redraw();
      }),
    );
    if (getStats(p).limitReached) {
      const card = node('section', null, 'academy-card');
      card.append(
        node('h2', 'Daily limit reached'),
        node('p', 'Continue tomorrow or change your daily limit.'),
        btn('Edit daily goal', goals),
      );
      root.append(card);
      return;
    }
    drawCourse(p, v);
  }
  function appendProgress(p, panel) {
    const section = node('section', null, 'panel history subject-progress');
    section.append(node('h2', 'Course progress'));
    for (const key of ['computers', 'math']) {
      const v = academyView(p.academy, p.mode, key);
      const row = node('details'),
        sum = node('summary', titles[key]);
      const total = v.levels.reduce((count, l) => count + l.completed, 0);
      const possible = v.levels.reduce((count, l) => count + l.total, 0);
      sum.append(node('small', total + ' / ' + possible + ' mastered'));
      row.append(sum);
      row.append(
        node(
          'p',
          WORKSHOPS[key].title +
            ' · ' +
            workshopSummary(academyTrack(p.academy, p.mode, key).workshops),
        ),
      );
      for (const level of v.levels) {
        row.append(node('strong', level.title));
        const list = node('ul');
        for (const item of level.lessons)
          list.append(
            node(
              'li',
              item.title +
                ' · ' +
                (item.mastered
                  ? 'Mastered'
                  : item.best > 0
                    ? 'Practiced'
                    : 'Upcoming'),
            ),
          );
        row.append(list);
      }
      section.append(row);
    }
    panel.append(section);
  }
  return { render, route, appendProgress };
}
