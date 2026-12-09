import { validDisplaySize } from './typing-size.js';
import { createAcademy, restoreAcademy } from './academy.js';
import { createKids, restoreKids } from './kids.js';

// Words in each group introduce one new letter and keep the previous letters in play.
const groups = [
  ['eniarl', 'near rain air earn nine area arena rare inner ear line lean rail lane linen alien linear learn real nearer eerie earlier'],
  ['t', 'train trail title tent late neat talent little letter'],
  ['o', 'tone note loan alone into oil onion root tool'],
  ['s', 'star seat rose nest stone toast sister season'],
  ['u', 'tune sun nurse rust lunar usual unit nature turn'],
  ['d', 'dear idea door under salad seed sand tired road'],
  ['y', 'year yarn story sunny tidy ready early daily stay'],
  ['c', 'care rice cloud ocean cedar circle cousin dance lace'],
  ['g', 'garden green grain song gate ring gentle geese grace'],
  ['h', 'hand honey chair heart shade share high light shore'],
  ['p', 'paper pine pearl path porch plain apple open spoon'],
  ['m', 'mint moon time smile maple steam summer morning room'],
  ['k', 'kind kite silk lake knee market oak take skill'],
  ['b', 'bird blue book bake bulb bench board bloom cabin'],
  ['w', 'warm water wind willow window world wheel wheat brown'],
  ['f', 'fern soft leaf field flower fresh family fine gift'],
  ['z', 'zebra lazy cozy zero gaze dozen size prize zest'],
  ['v', 'vine vivid velvet olive voice cover valley even brave'],
  ['x', 'fox box six extra exam wax mix exact next'],
  ['q', 'quiet quilt quick equal queen quill quest quote square'],
  ['j', 'joy jar join jump major just jolly jewel enjoy'],
  ['shift', 'I June Robin April May Jules Emma Alex Sam River'],
].map(([keys, words]) => ({ keys, words: words.split(' ') }));

const defaultSettings = Object.freeze({
  size: 'medium',
  targetWpm: 10,
  goalMinutes: 30,
  limitMinutes: 0,
});
const recentAttempts = 10;
const sampleMinimum = 8;
const accuracyThreshold = 0.9;
const idleGapMs = 15_000;
const lastKeystroke = new WeakMap();
const minuteMs = 60_000;
const lettersForStage = (stage) =>
  groups
    .slice(0, Math.min(stage + 1, groups.length - 1))
    .map((g) => g.keys)
    .join('');
const unlockedKeys = (stage) => [
  ...lettersForStage(stage),
  ...(stage === groups.length - 1 ? ['shift'] : []),
];
export const courseKeys = Object.freeze(unlockedKeys(groups.length - 1));
const freshLine = (focus = 'e') => ({ focus, misses: [], earlierErrors: 0, elapsed: 0, timed: 0, eligible: true });
const freshPace = () => ({ paused: [], steady: 0, ready: false, queued: false, line: freshLine() });
const newDay = () => ({ activeMs: 0, attempts: 0, correct: 0, wrongRetries: 0, correctRetries: 0, lessons: 0 });
const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const nonnegative = (value) =>
  Number.isSafeInteger(value) && value >= 0 ? value : 0;

function localDay(now) {
  const date = new Date(now);
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function nextMidnight(now) {
  const date = new Date(now);
  date.setHours(24, 0, 0, 0);
  return date.getTime();
}

function keySkill(samples, key) {
  const sample = samples[key] || '';
  if (!sample.length) return 0;
  const hits = [...sample].filter((hit) => hit === '1').length;
  return Math.min(1, sample.length / sampleMinimum, hits / (sample.length * accuracyThreshold));
}

function exerciseFocus(stage, completed, paused, samples) {
  const keys = unlockedKeys(stage).filter((key) => !paused.includes(key));
  const preferred = stage ? groups[stage].keys : keys[completed % keys.length];
  const ranked = [preferred, ...keys].filter((key) => keys.includes(key));
  return ranked.sort((a, b) => keySkill(samples, a) - keySkill(samples, b))[0];
}

function buildLine(stage, completed, paused = [], focus = 'e') {
  if (!stage && !completed && !paused.length && focus === 'e')
    return 'near rain line arena lean ear linen nearer real air nine rail learn rare area inner lane eerie earn alien line earlier near linear';
  const active = unlockedKeys(stage).filter((key) => !paused.includes(key));
  const letters = active.filter((key) => key !== 'shift');
  const permitted = (word) => [...word.toLowerCase()].every((c) => letters.includes(c)) &&
    (word === word.toLowerCase() || active.includes('shift'));
  const words = groups.slice(0, stage + 1).flatMap((group) => group.words).filter(permitted);
  const focused = words.filter((word) => focus === 'shift' ? /[A-Z]/.test(word) : word.toLowerCase().includes(focus));
  const drill = focus === 'shift' ? letters[0].toUpperCase() : focus;
  const practice = focused.length ? focused : [drill];
  const review = words.length ? words : letters;
  let practiceIndex = completed * 3, reviewIndex = completed * 5;
  return Array.from({ length: 24 }, (_, i) => i % 3 === 2
    ? review[reviewIndex++ % review.length]
    : practice[practiceIndex++ % practice.length]).join(' ');
}

export function createProfile() {
  return {
    version: 1,
    typingCourseVersion: 2,
    mode: 'adult',
    kids: null,
    academy: createAcademy(),
    settings: { ...defaultSettings },
    typingBand: 'beginner',
    otherBands: {},
    stage: 0,
    lesson: { text: buildLine(0, 0), index: 0 },
    samples: {},
    pace: freshPace(),
    days: {},
  };
}

export function updateSettings(profile, changes = {}) {
  if (!isObject(changes)) return profile.settings;
  const settings = profile.settings;
  if (validDisplaySize(changes.size))
    settings.size = changes.size;
  if ([0, 10, 15, 20, 30].includes(changes.targetWpm) && changes.targetWpm !== settings.targetWpm) {
    settings.targetWpm = changes.targetWpm;
    for (const band of [profile, ...Object.values(profile.otherBands)]) {
      band.pace.steady = 0;
      band.pace.ready = false;
      band.pace.queued = false;
      if (band.lesson.index) band.pace.line.eligible = false;
    }
  }
  const validMinutes = (n, min) => Number.isInteger(n) && n >= min && n <= 1440;
  if (validMinutes(changes.goalMinutes, 1)) {
    settings.goalMinutes = changes.goalMinutes;
    if (settings.limitMinutes > 0)
      settings.limitMinutes = Math.max(
        settings.goalMinutes,
        settings.limitMinutes,
      );
  }
  if (validMinutes(changes.limitMinutes, 0)) {
    settings.limitMinutes = changes.limitMinutes;
    if (settings.limitMinutes > 0)
      settings.goalMinutes = Math.min(
        settings.goalMinutes,
        settings.limitMinutes,
      );
  }
  return settings;
}

export function restoreProfile(input) {
  const profile = createProfile();
  let raw = input;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return profile;
    }
  }
  if (!isObject(raw) || raw.version !== 1) return profile;
  updateSettings(profile, raw.settings);
  profile.academy = restoreAcademy(raw.academy);
  profile.mode = raw.mode === 'kids' ? 'kids' : 'adult';
  if (raw.kids || profile.mode === 'kids') profile.kids = restoreKids(raw.kids);
  // L used to be a separate stage immediately after the five starter letters.
  const previousCourse = raw.typingCourseVersion !== 2;
  const restoreStage = (stage) => Math.min(groups.length - 1,
    Math.max(0, nonnegative(stage) - Number(previousCourse)));
  profile.stage = restoreStage(raw.stage);
  if (isObject(raw.days)) {
    for (const [date, value] of Object.entries(raw.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isObject(value)) continue;
      const attempts = nonnegative(value.attempts);
      const correct = Math.min(nonnegative(value.correct), attempts);
      profile.days[date] = {
        activeMs: Math.min(nonnegative(value.activeMs), 25 * 60 * minuteMs),
        ...(value.otherPracticeMs
          ? {
              otherPracticeMs: Math.min(
                nonnegative(value.otherPracticeMs),
                nonnegative(value.activeMs),
                25 * 60 * minuteMs,
              ),
            }
          : {}),
        attempts,
        correct,
        // Older profiles contain only keystroke totals. Preserve their recorded baseline.
        wrongRetries: Math.min(nonnegative(value.wrongRetries), attempts - correct),
        correctRetries: Math.min(nonnegative(value.correctRetries), correct),
        lessons: nonnegative(value.lessons),
      };
    }
  }
  profile.typingBand = ['intermediate', 'expert'].includes(raw.typingBand)
    ? raw.typingBand
    : 'beginner';
  Object.assign(
    profile,
    readAdultLine(raw, profile.stage, completedLessons(profile), previousCourse),
  );
  for (const band of Object.keys(bandStart)) {
    const saved = raw.otherBands?.[band];
    if (band === profile.typingBand || !isObject(saved)) continue;
    const stage = restoreStage(saved.stage);
    profile.otherBands[band] = readAdultLine(
      saved,
      stage,
      completedLessons(profile),
      previousCourse,
    );
  }
  return profile;
}

const bandStart = { beginner: 0, intermediate: 8, expert: groups.length - 1 };
function readAdultLine(raw, stage, completed, previousCourse = false) {
  const profile = { stage, samples: {}, lesson: { text: '', index: 0 }, pace: freshPace() };
  const keys = unlockedKeys(stage);
  if (Array.isArray(raw.pace?.paused)) {
    const paused = keys.filter((key) => raw.pace.paused.includes(key));
    if (keys.some((key) => key !== 'shift' && !paused.includes(key))) profile.pace.paused = paused;
  }
  profile.pace.steady = Math.min(2, nonnegative(raw.pace?.steady));
  profile.pace.ready = raw.pace?.ready === true && stage < groups.length - 1;

  const gainedStarter = previousCourse && !nonnegative(raw.stage);
  if (gainedStarter) {
    // A learner reviewing a subset keeps exactly that subset on the new course.
    if (profile.pace.paused.length) {
      const selected = keys.filter((key) => key !== 'l' && !profile.pace.paused.includes(key));
      profile.pace.paused = selected.length ? keys.filter((key) => !selected.includes(key)) : [];
    }
    // An earned invitation for L cannot become an invitation for T.
    profile.pace.ready = false;
    profile.pace.steady = 0;
  }
  profile.pace.queued = profile.pace.ready && !profile.pace.paused.length && raw.pace?.queued === true;
  if (isObject(raw.samples)) {
    for (const key of keys) {
      const sample = raw.samples[key];
      if (typeof sample === 'string' && /^[01]{1,10}$/.test(sample))
        profile.samples[key] = sample;
    }
  }
  const lesson = raw.lesson;
  const letters = keys.filter((key) => !profile.pace.paused.includes(key));
  const savedFocus = raw.pace?.line?.focus;
  const focus = letters.includes(savedFocus) ? savedFocus :
    exerciseFocus(stage, completed, profile.pace.paused, profile.samples);
  if (
    isObject(lesson) &&
    (!previousCourse || nonnegative(lesson.index) > 0 || raw.pace?.line?.missed) &&
    typeof lesson.text === 'string' &&
    /^[a-zA-Z]+( [a-zA-Z]+)*$/.test(lesson.text) &&
    lesson.text.length <= 400 &&
    [...lesson.text.toLowerCase()].every(
      (c) => c === ' ' || letters.includes(c),
    ) &&
    (letters.includes('shift') ||
      lesson.text === lesson.text.toLowerCase())
  ) {
    profile.lesson = {
      text: lesson.text,
      index: Math.min(nonnegative(lesson.index), lesson.text.length),
    };
    const score = raw.pace?.line;
    const misses = Array.isArray(score?.misses) ? [...new Set(score.misses.filter((i) =>
      Number.isInteger(i) && i >= 0 && i <= profile.lesson.index && i < lesson.text.length))] : [];
    if (score?.missed && profile.lesson.index < lesson.text.length && !misses.includes(profile.lesson.index))
      misses.push(profile.lesson.index);
    profile.pace.line = {
      focus, misses,
      earlierErrors: Math.min(profile.lesson.index, Array.isArray(score?.misses)
        ? nonnegative(score.earlierErrors) : Math.max(0, nonnegative(score?.errors) - misses.length)),
      elapsed: nonnegative(score?.elapsed),
      timed: Math.min(nonnegative(score?.timed), profile.lesson.index),
      eligible: !(gainedStarter && profile.lesson.index) && (score ? score.eligible === true : profile.lesson.index === 0),
    };
  } else {
    profile.pace.line = freshLine(focus);
    profile.lesson.text = buildLine(stage, completed, profile.pace.paused, focus);
  }
  return profile;
}

export function nextTarget(profile) {
  return profile.lesson.text[profile.lesson.index] || '';
}

export function breakActivity(profile) {
  // This clock belongs only to an uninterrupted visit. It never enters a saved profile.
  lastKeystroke.delete(profile);
}

export function setMode(profile, mode) {
  if (!['adult', 'kids'].includes(mode) || profile.mode === mode) return;
  breakActivity(profile);
  if (mode === 'kids' && !profile.kids) profile.kids = createKids();
  profile.mode = mode;
}

export function chooseAdultBand(profile, band) {
  if (!Object.hasOwn(bandStart, band) || profile.typingBand === band) return;
  breakActivity(profile);
  profile.otherBands[profile.typingBand] = {
    stage: profile.stage,
    samples: profile.samples,
    pace: profile.pace,
    lesson: profile.lesson,
  };
  const saved = profile.otherBands[band];
  const stage = bandStart[band];
  Object.assign(
    profile,
    saved || readAdultLine({}, stage, completedLessons(profile)),
  );
  delete profile.otherBands[band];
  profile.typingBand = band;
}

function bookTime(profile, now, subject) {
  const previous = lastKeystroke.get(profile);
  lastKeystroke.set(profile, now);
  if (previous === undefined || previous >= now || now - previous > idleGapMs)
    return;
  const limit = profile.settings.limitMinutes * minuteMs || Infinity;
  // Midnight and daylight-saving transitions follow the learner's local calendar.
  for (let cursor = previous; cursor < now;) {
    const end = Math.min(now, nextMidnight(cursor));
    const date = localDay(cursor);
    const day = (profile.days[date] ??= newDay());
    const remaining = Math.max(0, limit - day.activeMs);
    const elapsed = Math.min(remaining, end - cursor);
    day.activeMs += elapsed;
    if (profile.mode === 'kids' || subject !== 'typing')
      day.otherPracticeMs = (day.otherPracticeMs || 0) + elapsed;
    cursor = end;
  }
}

// Timed practice and its stop are shared across modes. Quiz answers count as
// activity; opening a lesson, checking the map or reading alone does not.
export function acceptActivity(profile, now = Date.now(), subject = 'typing') {
  bookTime(profile, now, subject);
  const elapsed = profile.days[localDay(now)]?.activeMs || 0;
  if (
    !profile.settings.limitMinutes ||
    elapsed < profile.settings.limitMinutes * minuteMs
  )
    return true;
  breakActivity(profile);
  return false;
}

function mastery(profile) {
  return Math.min(...unlockedKeys(profile.stage).map((key) => keySkill(profile.samples, key)));
}

export function recordKey(profile, key, now = Date.now()) {
  const outcome = (status, unlocked = null) => ({ status, unlocked });
  const expected = nextTarget(profile);
  if (
    !expected ||
    typeof key !== 'string' ||
    [...key].length !== 1 ||
    /[\u0000-\u001f\u007f]/.test(key)
  ) {
    return outcome('ignored');
  }
  now = Number(now);
  if (!Number.isSafeInteger(now) || !Number.isFinite(new Date(now).getTime()))
    return outcome('ignored');
  const gap = now - lastKeystroke.get(profile);
  if (!acceptActivity(profile, now)) return outcome('limit');
  const day = (profile.days[localDay(now)] ??= newDay());
  const correct = key === expected;
  const line = profile.pace.line;
  const timed = gap > 0 && gap <= idleGapMs;
  if (timed) line.elapsed += gap;
  day.attempts++;
  // One prompted position is one first-try observation, even after multiple retries.
  if (!line.misses.includes(profile.lesson.index)) {
    const keys = expected === ' ' ? [] : [expected.toLowerCase()];
    if (/[A-Z]/.test(expected)) keys.push('shift');
    for (const k of keys)
      profile.samples[k] = ((profile.samples[k] || '') + (correct ? '1' : '0')).slice(-recentAttempts);
    if (!correct) line.misses.push(profile.lesson.index);
  } else if (correct) {
    day.correctRetries++;
  } else {
    day.wrongRetries++;
  }
  if (!correct) return outcome('wrong');
  if (timed) line.timed++;
  day.correct++;
  profile.lesson.index++;
  if (nextTarget(profile)) return outcome('correct');
  day.lessons++;
  breakActivity(profile);
  if (!profile.pace.paused.length && profile.stage < groups.length - 1) {
    const length = profile.lesson.text.length;
    const pace = profile.settings.targetWpm;
    const meetsPace = !pace || (line.timed >= length / 2 && line.elapsed > 0 &&
      line.timed * 12000 >= pace * line.elapsed);
    const steady = line.eligible && (length - line.misses.length - line.earlierErrors) / length >= 0.95 && meetsPace;
    profile.pace.steady = steady ? Math.min(2, profile.pace.steady + 1) : 0;
    if (profile.pace.steady === 2 && mastery(profile) === 1) profile.pace.ready = true;
  }
  return outcome('complete');
}

function completedLessons(profile) {
  return Object.values(profile.days).reduce(
    (total, day) => total + day.lessons,
    0,
  );
}

function startLine(profile) {
  breakActivity(profile);
  const completed = completedLessons(profile);
  const focus = exerciseFocus(profile.stage, completed, profile.pace.paused, profile.samples);
  profile.lesson = {
    text: buildLine(profile.stage, completed, profile.pace.paused, focus),
    index: 0,
  };
  profile.pace.line = freshLine(focus);
}

export function restartLesson(profile) {
  breakActivity(profile);
  profile.lesson.index = 0;
  profile.pace.line = freshLine(profile.pace.line.focus);
}

export function setPracticeKey(profile, key, enabled) {
  const keys = unlockedKeys(profile.stage);
  const paused = profile.pace.paused;
  if (!keys.includes(key) || enabled === !paused.includes(key)) return false;
  const next = enabled ? paused.filter((k) => k !== key) : [...paused, key];
  if (!keys.some((k) => k !== 'shift' && !next.includes(k))) return false;
  profile.pace.paused = next;
  profile.pace.queued = false;
  profile.pace.steady = 0;
  startLine(profile);
  return true;
}

export function addNextLetter(profile) {
  if (!profile.pace.ready || profile.pace.paused.length ||
      profile.stage + 1 >= groups.length) return false;
  if (profile.lesson.index > 0 && nextTarget(profile)) {
    profile.pace.queued = !profile.pace.queued;
    return true;
  }
  profile.stage++;
  profile.pace = freshPace();
  startLine(profile);
  return true;
}

export function advanceLesson(profile) {
  if (nextTarget(profile)) return false;
  if (profile.pace.queued) return addNextLetter(profile);
  startLine(profile);
  return true;
}

function practiceStreak(profile, now) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  if (!profile.days[localDay(date)]?.attempts) date.setDate(date.getDate() - 1);
  let streak = 0;
  while (profile.days[localDay(date)]?.attempts > 0) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

// Keystroke totals still measure activity and speed. Each prompted position gets one accuracy score.
export function firstTryAccuracy(day) {
  const positions = day.attempts - day.wrongRetries - day.correctRetries;
  if (!positions) return null;
  return Math.round(100 * (day.correct - day.correctRetries) / positions);
}

export function getStats(profile, now = Date.now()) {
  const day = profile.days[localDay(now)] || newDay();
  const { goalMinutes, limitMinutes } = profile.settings;
  const upcoming = groups[profile.stage + 1]?.keys;
  const adultMs = day.activeMs - (day.otherPracticeMs || 0);
  return {
    activeMs: day.activeMs,
    goalMinutes,
    limitMinutes,
    goalReached: day.activeMs >= goalMinutes * minuteMs,
    limitReached: limitMinutes > 0 && day.activeMs >= limitMinutes * minuteMs,
    streak: practiceStreak(profile, now),
    accuracy: firstTryAccuracy(day),
    wpm:
      adultMs >= 2000
        ? Math.round(day.correct / 5 / (adultMs / minuteMs))
        : null,
    lessons: completedLessons(profile),
    todayLessons: day.lessons,
    letters: lettersForStage(profile.stage).toUpperCase(),
    stage: profile.stage,
    stageCount: groups.length,
    nextKey: upcoming === 'shift' ? 'Shift' : upcoming?.toUpperCase() || null,
    stageProgress: mastery(profile),
    practiceFocus: unlockedKeys(profile.stage).filter((key) => keySkill(profile.samples, key) < 1)
      .sort((a, b) => keySkill(profile.samples, a) - keySkill(profile.samples, b))[0],
  };
}
