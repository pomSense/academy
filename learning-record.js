import { courseCheckIn, latestCourseStage } from './curriculum/study-check.js';
import { guestSnapshot } from './curriculum/guest.js';
import { findLesson } from './curriculum/catalog.js';

// A shared browser cannot establish who did the work. The record describes
// saved attempts on this device and is opened only for an explicit recall request.
export async function guestRecord(study) {
  const library = [{ title: 'Browse the course library', href: './library/' }];
  let snapshot;
  try {
    snapshot = await guestSnapshot();
  } catch {
    return {
      reply: 'I couldn’t read this browser’s lesson history. You can still choose a lesson.',
      links: library,
    };
  }
  if (study) {
    const result = courseCheckIn(snapshot, study);
    return {
      reply: 'From the course attempts saved in this browser: ' + result.reply,
      links: result.items.map(item => ({
        title:item.title, href:'./library/#' + item.path, note:item.note,
      })),
    };
  }
  const key = snapshot.last;
  const entry = snapshot.lessons[key];
  const found = key && findLesson(...key.split('/'));
  if (!found || !entry)
    return {
      reply:
        'This browser has no saved course attempts yet. Choose a lesson and try its first example.',
      links: library,
    };
  const latest = latestCourseStage(entry);
  if (latest?.phase.startsWith('recall-')) {
    const visit = Number(latest.phase.slice(-1));
    const stage = latest.stage;
    const outcome = stage.correct
      ? (stage.helped ? 'completed after opening the explanation.' : stage.tried.length > 1 ? 'completed after a retry.' : 'completed on the first try without a hint.')
      : (stage.helped ? 'still open after a learner requested the explanation.' : 'still open after an attempt.');
    return {
      reply: 'The latest work saved in this browser was a delayed review of “' + found.lesson.title + '”. The review is ' + outcome,
      links:[{title:'Reopen review ' + visit, href:'./library/#course/' + key + '/review/' + visit}],
    };
  }
  const stage =
    entry.transfer.correct || entry.transfer.tried.length || entry.transfer.helped
      ? 'transfer'
      : 'practice';
  const evidence = entry[stage];
  const sample = stage === 'transfer' ? 'a new example' : 'the practice example';
  const finding = evidence.correct
    ? 'completed ' +
      sample +
      (evidence.helped
        ? ' with a hint.'
        : evidence.tried.length > 1
          ? ' after another try.'
          : ' on the first try without a hint.')
    : 'worked on ' +
      sample +
      (evidence.helped
        ? ' with a hint. The solution is still open.'
        : '. The solution is still open.');
  const links = [{ title: 'Reopen ' + found.lesson.title, href: './library/#course/' + key }];
  if (entry.transfer.correct) {
    const sequence = found.course.units.flatMap((unit) =>
      unit.lessons.map((lesson) => ({
        key: [found.course.id, unit.id, lesson.id].join('/'),
        title: lesson.title,
      })),
    );
    const next = sequence
      .slice(sequence.findIndex((row) => row.key === key) + 1)
      .find((row) => !snapshot.lessons[row.key]?.transfer.correct);
    if (next) links.unshift({ title: 'Try ' + next.title, href: './library/#course/' + next.key });
  }
  return {
    reply:
      'The latest work saved in this browser was “' +
      found.lesson.title +
      '”. A learner ' +
      finding,
    links,
  };
}
