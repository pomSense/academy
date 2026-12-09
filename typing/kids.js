import { describeKey } from './keyboard.js';

// Lesson IDs and step order are part of the saved course version. Each pair
// lets a learner use the keys, then recall the finger without a speed test.
function lesson(id, title, objective, pairs) {
  const steps = pairs.flatMap(([text, target, part]) => [
    { kind: 'type', text },
    { kind: 'finger', target, part: part || 'key' },
  ]);
  const characters = pairs.reduce((sum, [text]) => sum + text.length, 0);
  return {
    id,
    title,
    objective,
    steps,
    characters,
    questions: pairs.length,
    possiblePoints: characters + 3 * pairs.length,
  };
}

export const KIDS_LESSONS = [
  lesson(
    'home-base',
    'Home base',
    'Feel the bumps on F and J with your index fingers. Use a thumb for the space bar.',
    [
      ['fj', 'f'],
      ['jf', 'j'],
      ['f j', ' '],
    ],
  ),
  lesson(
    'home-row-crew',
    'Home-row crew',
    'Rest your left fingers on A S D F and your right fingers on J K L and semicolon.',
    [
      ['asdf', 'a'],
      ['jkl;', 'k'],
      ['dad adds', 'l'],
    ],
  ),
  lesson(
    'center-keys',
    'Meet in the middle',
    'Reach in to G and H with your index fingers, then come back home.',
    [
      ['fg jh', 'g'],
      ['glad lads', 'h'],
      ['dad had a salad', 'd'],
    ],
  ),
  lesson(
    'upper-left',
    'Climb the left side',
    'Reach up with your left hand for Q W E R T. Return to home row after each reach.',
    [
      ['qwert', 'w'],
      ['we read', 'e'],
      ['a red raft', 't'],
    ],
  ),
  lesson(
    'upper-right',
    'Climb the right side',
    'Find Y U I O P with your right hand and use both hands to make words.',
    [
      ['yuiop', 'i'],
      ['quiet otter', 'o'],
      ['a yellow kite', 'p'],
    ],
  ),
  lesson(
    'lower-left',
    'Follow the lower trail',
    'Reach down to Z X C V B with your left hand. Your index finger can reach V and B.',
    [
      ['zxcvb', 'x'],
      ['cozy cave', 'c'],
      ['a brave zebra', 'b'],
    ],
  ),
  lesson(
    'lower-right',
    'Meet N and M',
    'Use your right index finger for N and M. Keep it close to its home on J.',
    [
      ['jn jm', 'n'],
      ['moon jam', 'm'],
      ['many tiny animals', 'y'],
    ],
  ),
  lesson(
    'both-hands',
    'Space between words',
    'Move between the rows with both hands and tap one space between words.',
    [
      ['fox and owl', ' '],
      ['jump like a frog', 'u'],
      ['six happy zebras', 's'],
    ],
  ),
  lesson(
    'capitals',
    'Capital launch',
    'For a big letter, hold Shift with the other hand’s little finger and tap the letter.',
    [
      ['F J', 'F', 'shift'],
      ['Mia and Pip', 'P', 'shift'],
      ['Ben and June', 'J'],
    ],
  ),
  lesson(
    'punctuation',
    'Say it with a mark',
    'Add a pause with a comma, stop with a period, or use Shift for a question mark or exclamation mark.',
    [
      ['Hi, Pip.', ','],
      ['Ready?', '?'],
      ['Yes!', '!', 'shift'],
    ],
  ),
  lesson(
    'apostrophes',
    'Little word signals',
    'Use the apostrophe in short words such as “I’m” and “let’s.” On the keyboard it is the straight mark beside Enter.',
    [
      ["I'm here.", "'"],
      ["Let's go!", '.'],
      ["It's our turn.", '!'],
    ],
  ),
  lesson(
    'story-flight',
    'Story flight',
    'Put it all together. Give each sentence a capital, spaces and an ending mark.',
    [
      ['The fox can hop.', 'T', 'shift'],
      ['A red kite flies.', '.'],
      ['Can we fly? Yes!', '?', 'shift'],
    ],
  ),
];

const firstTryShare = 0.8;
const fingerShare = 2 / 3;
const digits = ['index', 'middle', 'ring', 'little'];
const freshRun = (reviewing = false) => ({
  step: 0,
  index: 0,
  missed: false,
  typedFirst: 0,
  fingerFirst: 0,
  reviewing,
});
const freshRecord = () => ({ best: 0, mastered: false, run: null });
const clampCount = (value, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0;
const score = (run) => run.typedFirst + 3 * run.fingerFirst;
const accuracy = (correct, attempts) =>
  attempts ? Math.round((100 * correct) / attempts) : null;
const passed = (run, item) =>
  run.step === item.steps.length &&
  run.typedFirst >= Math.ceil(firstTryShare * item.characters) &&
  run.fingerFirst >= Math.ceil(fingerShare * item.questions);

export function createKids() {
  const records = KIDS_LESSONS.map(freshRecord);
  records[0].run = freshRun();
  return {
    version: 1,
    entry: 0,
    selected: 0,
    records,
    totals: {
      typedAttempts: 0,
      typedCorrect: 0,
      fingerAttempts: 0,
      fingerCorrect: 0,
    },
  };
}

function furthest(records, entry = 0) {
  const firstOpen = records.findIndex(
    (record, i) => i >= entry && !record.mastered,
  );
  return firstOpen === -1 ? records.length - 1 : firstOpen;
}

function restoreRun(raw, item, mastered) {
  if (
    !raw ||
    !Number.isInteger(raw.step) ||
    raw.step < 0 ||
    raw.step > item.steps.length
  )
    return null;
  const current = item.steps[raw.step];
  // Completed positions advance to the next step at input time.
  const index =
    current?.kind === 'type'
      ? clampCount(raw.index, current.text.length - 1)
      : 0;
  const previous = item.steps.slice(0, raw.step);
  const typed = previous.reduce(
    (sum, step) => sum + (step.text?.length || 0),
    index,
  );
  const fingers = previous.filter((step) => step.kind === 'finger').length;
  return {
    step: raw.step,
    index,
    missed: Boolean(current && raw.missed === true),
    typedFirst: clampCount(raw.typedFirst, typed),
    fingerFirst: clampCount(raw.fingerFirst, fingers),
    reviewing: mastered && raw.reviewing === true,
  };
}

export function restoreKids(raw) {
  const state = createKids();
  if (!raw || raw.version !== 1 || !Array.isArray(raw.records)) return state;
  state.entry = [4, 8].includes(raw.entry) ? raw.entry : 0;
  let unlocked = true;
  KIDS_LESSONS.forEach((item, i) => {
    if (i <= state.entry) unlocked = true;
    const stored = raw.records[i];
    if (!unlocked || !stored || typeof stored !== 'object') {
      unlocked = false;
      return;
    }
    const best = clampCount(stored.best, item.possiblePoints);
    const minimumPoints =
      Math.ceil(firstTryShare * item.characters) +
      3 * Math.ceil(fingerShare * item.questions);
    const wasMastered = stored.mastered === true && best >= minimumPoints;
    const run = restoreRun(stored.run, item, wasMastered);
    const mastered = wasMastered || Boolean(run && passed(run, item));
    state.records[i] = {
      best: Math.max(best, run ? score(run) : 0),
      mastered,
      run,
    };
    unlocked = mastered;
  });
  state.selected = clampCount(
    raw.selected,
    furthest(state.records, state.entry),
  );
  state.records[state.selected].run ??= freshRun(
    state.records[state.selected].mastered,
  );
  const { totals } = state;
  for (const kind of ['typed', 'finger']) {
    const attempts = clampCount(raw.totals?.[kind + 'Attempts']);
    totals[kind + 'Attempts'] = attempts;
    totals[kind + 'Correct'] = clampCount(
      raw.totals?.[kind + 'Correct'],
      attempts,
    );
  }
  return state;
}

function keyLabel(target) {
  const labels = {
    ' ': 'the space bar',
    ',': 'a comma',
    '.': 'a period',
    '?': 'a question mark',
    '!': 'an exclamation mark',
    "'": 'an apostrophe',
  };
  if (labels[target]) return labels[target];
  return target !== target.toLowerCase()
    ? 'a capital ' + target
    : 'the ' + target.toUpperCase() + ' key';
}

function fingerCheck(step, lessonIndex, stepIndex) {
  const { finger, shift } = describeKey(step.target);
  const modifier = step.part === 'shift';
  const expected = modifier
    ? shift === 'ShiftLeft'
      ? 'left little'
      : 'right little'
    : finger;
  const [hand, digit] = expected.split(' ');
  const title = (text) => text[0].toUpperCase() + text.slice(1);
  let choices;
  if (digit === 'thumb') choices = ['Thumb', 'Left index', 'Right middle'];
  else {
    const otherHand = hand === 'left' ? 'right' : 'left';
    const otherDigit = digits[(digits.indexOf(digit) + 1) % digits.length];
    choices = [
      title(expected),
      title(otherHand + ' ' + digit),
      title(hand + ' ' + otherDigit),
    ];
  }
  const answer = choices[0];
  const rotate = (lessonIndex + Math.floor(stepIndex / 2) + 1) % choices.length;
  return {
    answer,
    choices: choices.slice(rotate).concat(choices.slice(0, rotate)),
    question: modifier
      ? 'Which finger should hold Shift while you type ' +
        keyLabel(step.target) +
        '?'
      : 'Which finger taps ' + keyLabel(step.target) + '?',
  };
}

export function kidsView(state) {
  const lessonIndex = state.selected;
  const item = KIDS_LESSONS[lessonIndex];
  const record = state.records[lessonIndex];
  const run = record.run;
  const step = item.steps[run.step];
  const check =
    step?.kind === 'finger' ? fingerCheck(step, lessonIndex, run.step) : null;
  const unlockedThrough = furthest(state.records, state.entry);
  const map = KIDS_LESSONS.map((entry, i) => ({
    id: entry.id,
    title: entry.title,
    objective: entry.objective,
    unlocked: i <= unlockedThrough,
    mastered: state.records[i].mastered,
    points: state.records[i].best,
    possiblePoints: entry.possiblePoints,
  }));
  const completed = state.records.filter((entry) => entry.mastered).length;
  return {
    lessonIndex,
    title: item.title,
    objective: item.objective,
    kind: step?.kind || 'result',
    text: step?.text || '',
    index: run.index,
    target: step?.target || step?.text[run.index] || '',
    question: check?.question || '',
    choices: check?.choices || [],
    points: map.reduce((sum, entry) => sum + entry.points, 0),
    lessonPoints: score(run),
    bestPoints: record.best,
    possiblePoints: item.possiblePoints,
    accuracy: accuracy(state.totals.typedCorrect, state.totals.typedAttempts),
    fingerAccuracy: accuracy(
      state.totals.fingerCorrect,
      state.totals.fingerAttempts,
    ),
    typedFirst: run.typedFirst,
    typedTotal: item.characters,
    fingerFirst: run.fingerFirst,
    fingerTotal: item.questions,
    completed,
    lessonCount: KIDS_LESSONS.length,
    graduated: completed === KIDS_LESSONS.length,
    passed: passed(run, item),
    reviewing: run.reviewing,
    map,
    step: run.step,
    stepCount: item.steps.length,
  };
}

export function startKidsLesson(state, index) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > furthest(state.records, state.entry)
  )
    return false;
  state.selected = index;
  const record = state.records[index];
  if (!record.run || record.run.step === KIDS_LESSONS[index].steps.length)
    record.run = freshRun(record.mastered);
  return true;
}

// Choosing a starting band opens the earlier lessons for review without granting mastery.
export function chooseKidsBand(state, band) {
  const index = { beginner: 0, intermediate: 4, expert: 8 }[band];
  if (!Number.isInteger(index)) return false;
  state.entry = Math.max(state.entry || 0, index);
  return startKidsLesson(state, index);
}

export function advanceKids(state) {
  const item = KIDS_LESSONS[state.selected];
  const { run } = state.records[state.selected];
  if (run.step !== item.steps.length) return false;
  const next = passed(run, item)
    ? (state.selected + 1) % KIDS_LESSONS.length
    : state.selected;
  return startKidsLesson(state, next);
}

const ignored = () => ({ status: 'ignored', feedback: '' });
function attempt(state, value, kind) {
  const item = KIDS_LESSONS[state.selected];
  const record = state.records[state.selected];
  const run = record.run;
  const step = item.steps[run.step];
  if (!step || step.kind !== kind) return ignored();
  const typing = kind === 'type';
  const check = typing ? null : fingerCheck(step, state.selected, run.step);
  if (!typing && !check.choices.includes(value)) return ignored();
  const target = typing ? step.text[run.index] : step.target;
  const correct = value === (typing ? target : check.answer);
  const totals = state.totals;
  if (typing) totals.typedAttempts++;
  else totals.fingerAttempts++;
  if (!correct) {
    run.missed = true;
    return {
      status: 'wrong',
      feedback: typing
        ? 'Try again. ' + describeKey(target).instruction
        : 'Try again. ' +
          (check.answer === 'Thumb'
            ? 'Tap the space bar with either thumb.'
            : 'Use your ' + check.answer.toLowerCase() + ' finger.'),
    };
  }
  if (typing) {
    totals.typedCorrect++;
    if (!run.missed) run.typedFirst++;
  } else {
    totals.fingerCorrect++;
    if (!run.missed) run.fingerFirst++;
  }
  run.missed = false;
  // Only the best first-try score for a lesson counts toward the course total.
  record.best = Math.max(record.best, score(run));
  if (typing && ++run.index < step.text.length)
    return { status: 'correct', feedback: '' };
  run.index = 0;
  run.step++;
  if (run.step < item.steps.length)
    return { status: 'step', feedback: typing ? '' : 'You found it!' };
  const achieved = passed(run, item);
  if (achieved) record.mastered = true;
  return {
    status: 'result',
    feedback: achieved
      ? 'Lesson mastered!'
      : 'Try the lesson again to earn mastery.',
  };
}

export function recordKidsKey(state, key) {
  if (
    typeof key !== 'string' ||
    [...key].length !== 1 ||
    /[\u0000-\u001f\u007f]/.test(key)
  )
    return ignored();
  return attempt(state, key, 'type');
}

export function answerKidsFinger(state, choice) {
  return attempt(state, choice, 'finger');
}
