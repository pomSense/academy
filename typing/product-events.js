// Only these combinations cross the analytics boundary. Learner state stays in the profile.
// Adding a subject to the learning catalog does not automatically opt it into collection.
const studioSubjects = ['typing','skyway','strata','premiere','postboat','waterworks','lanterns','fractions','mail','tides','paint','music','geometry','orbits','data','logic','story','maps'];
const workspaceSubjects = [...studioSubjects,
  'computer-first-steps','history-source-lab','civics-workshop','clear-writing','spanish-everyday',
  'everyday-computing','history-speed-and-judgment','debate-workshop','artist-eye',
  'math-foundations','math-ratios','math-algebra','math-geometry','math-statistics','math-calculus','math-everyday',
  'market-economics','life-science','earth-history','field-surveying','organ-acoustics','earth-and-sky','matter-investigations','motion-and-energy','household-physics',
];
export const productEventLabels = Object.freeze({
  studio_opened: 'Studio opens', progress_opened: 'Progress views',
  lesson_started: 'Lesson starts', lesson_finished: 'Lesson finishes',
  game_started: 'Game starts', game_finished: 'Game finishes',
  workspace_opened: 'Workspace opens', project_created: 'Projects created', exercise_checked: 'Exercises checked',
});
const subjectsByEvent = {
  // The textbook reader persists a reading position; opening a book does not create a project.
  workspace_opened: [...workspaceSubjects, 'books'],
  project_created: studioSubjects,
  exercise_checked: [...workspaceSubjects, 'books'],
  studio_opened: ['studio'],
  progress_opened: ['studio'],
  lesson_started: [
    'typing',
    'computers',
    'math',
    'flashlight',
    'rhythm-rover',
    'file-desk',
    'art-studio',
  ],
  lesson_finished: [
    'typing',
    'computers',
    'math',
    'flashlight',
    'rhythm-rover',
    'file-desk',
    'art-studio',
  ],
  game_started: ['computers', 'math'],
  game_finished: ['computers', 'math'],
};

export function isProductEvent(event, subject) {
  return (
    typeof event === 'string' &&
    Object.hasOwn(subjectsByEvent, event) &&
    subjectsByEvent[event].includes(subject)
  );
}

function disabledHere() {
  try {
    return (
      localStorage.getItem('gold.metrics.off') === '1' ||
      document.documentElement.dataset.analytics === 'off'
    );
  } catch {
    return true;
  }
}
export function activityBucket() {
  if (!document.querySelector('meta[name="keybloom-product-events"]') || disabledHere() || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return null;
  try {
    if (
      location.pathname.startsWith('/academy/') &&
      sessionStorage.getItem('gold.synthetic.check') === '1'
    )
      return 'checks';
  } catch {
    /* The public aggregate endpoint also omits all identifiers. */
  }
  return 'studio';
}

export function track(event, subject = 'studio') {
  const bucket = activityBucket();
  if (!bucket || !isProductEvent(event, subject)) return;
  // Best effort: never delay learning, persist a retry queue, or attach identity.
  void fetch(bucket === 'checks' ? '/api/product-events/checks' : '/api/product-events', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, subject }),
  }).catch(() => {});
}
