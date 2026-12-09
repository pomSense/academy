export const WORKSHOPS = {
  computers: { id: 'file-desk', title: 'File desk' },
  math: { id: 'number-builder', title: 'Number builder' },
};

const taskCount = 3;
function count(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}
function savedRecord(input) {
  const completions = count(input?.completions);
  return {
    completions,
    best: completions ? Math.min(taskCount, count(input?.best)) : 0,
  };
}
export function workshopSummary(input) {
  const { completions, best } = savedRecord(input);
  return completions
    ? `${completions} completion${completions === 1 ? '' : 's'} · Best ${best}/3`
    : 'No completed games yet';
}

const fileThemes = {
  adult: {
    target: 'Train ticket.pdf',
    source: 'Downloads',
    parent: 'Documents',
    destination: 'Travel',
    preview: 'Rail ticket · Central Station to Harbor Square · Seat 12A',
    other: 'Reading list.txt',
    otherFolder: 'Recipes',
    loose: 'Weekly plan.txt',
  },
  kids: {
    target: 'Moon sketch.png',
    source: 'Downloads',
    parent: 'Pictures',
    destination: 'Space gallery',
    preview: 'A drawing of the moon and three small stars.',
    other: 'Reading list.txt',
    otherFolder: 'Class projects',
    loose: 'Rocket notes.txt',
  },
};
const makeNode = (tag, value, className) => {
  const element = document.createElement(tag);
  if (value !== null && value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
};
function artwork(name) {
  const art = makeNode('span', null, 'wk-icon wk-' + name);
  art.setAttribute('aria-hidden', 'true');
  return art;
}
function restoreFocus(parent, key) {
  if (!key) return;
  const target = [...parent.querySelectorAll('[data-focus]')].find(
    (el) => el.dataset.focus === key && !el.disabled,
  );
  (target || parent.querySelector('.wk-task')).focus({ preventScroll: true });
}

/** Mount an isolated practice scene. Only earned totals are passed to the profile. */
export function drawWorkshop(
  parent,
  {
    subject,
    mode = 'adult',
    record,
    complete,
    start,
    beforeAct = () => true,
    editGoal,
  } = {},
) {
  if (!Object.hasOwn(WORKSHOPS, subject))
    throw new RangeError('Unknown workshop subject');
  const isMath = subject === 'math';
  const kids = mode === 'kids';
  const theme = fileThemes[kids ? 'kids' : 'adult'];
  const mathTargets = kids ? [14, 32, 50] : [36, 24, 70];
  let saved = savedRecord(record),
    task = 0,
    firstWins = 0,
    hasMistake = false;
  let started = false;
  let done = false,
    finished = false,
    blocked = false,
    destroyed = false;
  let tens = 0,
    ones = 0,
    folder = 'Documents',
    selected = '',
    clipboard = null,
    savedCopy = false,
    preview = '';
  const root = makeNode('section', null, 'workshop wk-' + subject);
  root.setAttribute('aria-label', WORKSHOPS[subject].title);
  const content = makeNode('div');
  const status = makeNode('p', '', 'wk-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  root.append(content, status);
  parent.replaceChildren(root);

  function control(text, action, options = {}) {
    const b = makeNode('button', text, options.className || 'wk-button');
    b.type = 'button';
    b.dataset.focus = options.focus || options.label || text;
    if (options.label) b.setAttribute('aria-label', options.label);
    b.disabled = Boolean(options.disabled);
    b.onclick = () => {
      if (destroyed || b.disabled || !root.isConnected) return;
      if (!beforeAct()) {
        blocked = true;
        render('limit-heading');
        return;
      }
      if (!started && !finished && !blocked) {
        started = true;
        start?.();
      }
      const focus = action();
      // A parent callback can synchronously navigate away or replace this scene.
      if (!destroyed && root.isConnected) render(focus || b.dataset.focus);
    };
    return b;
  }
  function feedback(message, mistake = false) {
    status.textContent = message;
    status.dataset.kind = mistake ? 'retry' : '';
    if (mistake) hasMistake = true;
  }
  function win(message) {
    if (done || finished) return;
    done = true;
    if (!hasMistake) firstWins++;
    if (task === taskCount - 1) {
      finished = true;
      saved = {
        completions: Math.min(Number.MAX_SAFE_INTEGER, saved.completions + 1),
        best: Math.max(saved.best, firstWins),
      };
      complete?.({ ...saved });
    }
    feedback(message);
    return finished ? 'finished-title' : 'Next task';
  }
  function resetStep() {
    hasMistake = false;
    done = false;
    selected = '';
    clipboard = null;
    preview = '';
    folder = 'Documents';
    // The second build begins with blocks to adjust, including a subtraction.
    tens = isMath && task === 1 ? 2 : 0;
    ones = isMath && task === 1 ? 5 : 0;
    feedback('');
    return 'task-heading';
  }

  function filesHere() {
    if (folder === theme.source) return [theme.target, theme.other];
    if (folder === theme.destination) return savedCopy ? [theme.target] : [];
    if (folder === theme.parent) return [theme.loose];
    return [];
  }
  function openFolder(next) {
    folder = next;
    selected = '';
    preview = '';
    feedback(
      clipboard
        ? `Holding a copy of ${clipboard.name}. Current folder: ${folder}.`
        : `Opened ${folder}.`,
    );
    return 'folder-heading';
  }
  function openSelected() {
    preview = selected;
    if (task === 0 && selected === theme.target && folder === theme.source)
      return win(`You opened ${theme.target} in Downloads.`);
    if (
      task === 2 &&
      selected === theme.target &&
      folder === theme.destination &&
      savedCopy
    )
      return win('You found the saved copy in its new folder.');
    // Looking at a file while arranging a copy is an ordinary exploratory action.
    if (task === 1) {
      feedback(
        'Preview open. Use Copy file to keep this document while you navigate.',
      );
      return;
    }
    feedback(
      task === 2
        ? `Look for the saved copy of ${theme.target} inside ${theme.parent} / ${theme.destination}.`
        : `This file is ${selected}. Find ${theme.target} in Downloads.`,
      true,
    );
  }
  function saveCopy() {
    if (!clipboard) return;
    if (clipboard.name !== theme.target || clipboard.from !== theme.source) {
      feedback(`Select ${theme.target} in Downloads, then copy it.`, true);
      return;
    }
    if (folder !== theme.destination) {
      feedback(
        `Your copy is still ready. Open ${theme.parent} / ${theme.destination} before saving it.`,
        true,
      );
      return;
    }
    savedCopy = true;
    selected = theme.target;
    clipboard = null;
    return win(
      `A copy of ${theme.target} is now in ${theme.destination}. The original stays in Downloads.`,
    );
  }
  function fileTask() {
    const item = theme.target;
    if (task === 0) return `Find and open ${item} in Downloads.`;
    if (task === 1)
      return `Save a copy of ${item} in ${theme.parent} / ${theme.destination}.`;
    return `Find and open your saved copy of ${item} in ${theme.destination}.`;
  }
  function fileGame() {
    const winEl = makeNode('div', null, 'wk-finder');
    const nav = makeNode('nav', null, 'wk-places');
    nav.setAttribute('aria-label', 'Practice folders');
    nav.append(makeNode('p', 'Places', 'wk-nav-title'));
    for (const location of ['Documents', 'Downloads', 'Pictures']) {
      const go = control(location, () => openFolder(location), {
        className: 'wk-place',
        label: 'Open ' + location,
        disabled: done,
      });
      go.prepend(artwork('folder'));
      if (location === folder) go.setAttribute('aria-current', 'location');
      nav.append(go);
    }
    const workspace = makeNode('div', null, 'wk-files');
    const top = makeNode('div', null, 'wk-location');
    const isNested = [theme.destination, theme.otherFolder].includes(folder);
    if (isNested)
      top.append(
        control('‹', () => openFolder(theme.parent), {
          label: 'Up one folder',
          className: 'wk-back',
          disabled: done,
        }),
      );
    const heading = makeNode('h4', folder);
    heading.tabIndex = -1;
    heading.dataset.focus = 'folder-heading';
    if (isNested)
      top.append(makeNode('span', theme.parent + ' / ', 'wk-crumb'));
    top.append(heading);
    workspace.append(top);
    const list = makeNode('div', null, 'wk-file-list');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Items in ' + folder);
    if (folder === theme.parent) {
      for (const child of [theme.destination, theme.otherFolder]) {
        const entry = control(child, () => openFolder(child), {
          className: 'wk-entry',
          label: 'Open ' + child,
          disabled: done,
        });
        entry.prepend(artwork('folder'));
        list.append(entry);
      }
    }
    for (const name of filesHere()) {
      const entry = control(
        name,
        () => {
          selected = name;
          preview = '';
          feedback(`Selected ${name}.`);
        },
        { label: 'Select ' + name, className: 'wk-entry', disabled: done },
      );
      entry.setAttribute('aria-pressed', String(name === selected));
      const icon = artwork('file');
      icon.dataset.format = name.split('.').pop().toUpperCase();
      entry.prepend(icon);
      list.append(entry);
    }
    if (!list.children.length)
      list.append(makeNode('p', 'This folder is empty.', 'wk-empty'));
    // Native Tab and Enter work throughout. Arrows also step between nearby files.
    list.onkeydown = (event) => {
      const direction = {
        ArrowRight: 1,
        ArrowDown: 1,
        ArrowLeft: -1,
        ArrowUp: -1,
      }[event.key];
      if (!direction || done) return;
      const entries = [...list.querySelectorAll('button')],
        at = entries.indexOf(document.activeElement);
      if (at < 0) return;
      event.preventDefault();
      entries[
        Math.min(entries.length - 1, Math.max(0, at + direction))
      ].focus();
    };
    workspace.append(list);
    if (preview) {
      const sheet = makeNode('div', null, 'wk-preview');
      sheet.append(
        makeNode('strong', preview),
        makeNode(
          'p',
          preview === theme.target
            ? theme.preview
            : 'Notes and reading for the week.',
        ),
      );
      workspace.append(sheet);
    }
    const toolbar = makeNode('div', null, 'wk-file-actions');
    toolbar.append(
      control('Open file', openSelected, { disabled: !selected || done }),
    );
    if (task === 1) {
      toolbar.append(
        control(
          'Copy file',
          () => {
            clipboard = { name: selected, from: folder };
            feedback(`Copied ${selected}. Choose the destination folder.`);
          },
          { disabled: !selected || done },
        ),
        control('Save copy here', saveCopy, {
          className: 'wk-button wk-primary',
          disabled: !clipboard || done,
        }),
      );
    }
    workspace.append(toolbar);
    winEl.append(nav, workspace);
    return winEl;
  }

  function blockCount() {
    return `${tens} ${tens === 1 ? 'ten' : 'tens'} and ${ones} ${ones === 1 ? 'one' : 'ones'}`;
  }
  function mathGame() {
    const board = makeNode('div', null, 'wk-block-board');
    const target = mathTargets[task];
    for (const unit of ['ten', 'one']) {
      const isTen = unit === 'ten',
        value = isTen ? tens : ones;
      const tray = makeNode('div', null, 'wk-tray');
      const h = makeNode('h4', isTen ? 'Tens' : 'Ones');
      const counter = makeNode('span', String(value), 'wk-counter');
      counter.dataset.counter = isTen ? 'tens' : 'ones';
      h.append(counter);
      const blocks = makeNode(
        'div',
        null,
        'wk-blocks ' + (isTen ? 'wk-tens' : 'wk-ones'),
      );
      blocks.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < value; i++) blocks.append(makeNode('span'));
      const shelf = makeNode('div', null, 'wk-shelf');
      for (const [caption, delta] of [
        ['Remove', -1],
        ['Add', 1],
      ]) {
        const label = caption + ' ' + unit;
        const action = () => {
          if (isTen) tens += delta;
          else ones += delta;
          feedback(`${blockCount()}. Total ${10 * tens + ones}.`);
        };
        shelf.append(
          control(delta === 1 ? '＋' : '−', action, {
            className: 'wk-stepper',
            label,
            disabled: done || (delta === 1 ? value >= 9 : value <= 0),
          }),
        );
      }
      tray.append(h, blocks, shelf);
      board.append(tray);
    }
    const bottom = makeNode('div', null, 'wk-build-check');
    const total = makeNode('p', 'Your number ');
    total.append(makeNode('strong', String(tens * 10 + ones)));
    bottom.append(
      total,
      control(
        'Check number',
        () => {
          const sum = tens * 10 + ones;
          if (sum === target) return win(`${blockCount()} make ${target}.`);
          const adjustment = Math.floor(target / 10) !== tens ? 'tens' : 'ones';
          feedback(
            `You built ${sum}. Adjust the ${adjustment} to make ${target}.`,
            true,
          );
          return 'Check number';
        },
        { className: 'wk-button wk-primary', disabled: done },
      ),
    );
    const fragment = document.createDocumentFragment();
    fragment.append(board, bottom);
    return fragment;
  }

  function render(focus) {
    content.replaceChildren();
    const head = makeNode('div', null, 'wk-intro');
    const heading = makeNode('h2', WORKSHOPS[subject].title);
    head.append(
      heading,
      makeNode('p', workshopSummary(saved), 'wk-achievement'),
    );
    content.append(head);
    if (blocked) {
      const title = makeNode('h3', 'Daily limit reached', 'wk-task');
      title.tabIndex = -1;
      title.dataset.focus = 'limit-heading';
      content.append(
        title,
        makeNode(
          'p',
          'Your completed games are saved. Continue tomorrow or change your limit.',
        ),
      );
      content.append(
        control(
          'Resume game',
          () => {
            blocked = false;
            return 'task-heading';
          },
          { className: 'wk-button' },
        ),
      );
      if (editGoal) {
        const edit = makeNode('button', 'Edit daily goal', 'wk-button');
        edit.type = 'button';
        // Settings must remain reachable while the activity guard is closed.
        edit.onclick = editGoal;
        content.append(edit);
      }
      feedback('');
      restoreFocus(content, focus);
      return;
    }
    if (finished) {
      const title = makeNode('h3', 'All three tasks complete', 'wk-task');
      title.tabIndex = -1;
      title.dataset.focus = 'finished-title';
      content.append(
        title,
        makeNode('p', `${firstWins} of 3 on your first try.`),
        control(
          'Play again',
          () => {
            task = 0;
            finished = false;
            started = false;
            firstWins = 0;
            savedCopy = false;
            return resetStep();
          },
          { className: 'wk-button wk-primary' },
        ),
      );
      restoreFocus(content, focus);
      return;
    }
    const taskPanel = makeNode('div', null, 'wk-brief');
    taskPanel.append(makeNode('span', `Task ${task + 1} of 3`, 'wk-progress'));
    const title = makeNode(
      'h3',
      isMath ? 'Build the number ' : fileTask(),
      'wk-task',
    );
    title.tabIndex = -1;
    title.dataset.focus = 'task-heading';
    if (isMath)
      title.append(
        makeNode('strong', String(mathTargets[task]), 'wk-goal-number'),
      );
    taskPanel.append(title);
    if (isMath)
      taskPanel.append(makeNode('p', 'A long rod is 10. A single tile is 1.'));
    else
      taskPanel.append(
        makeNode(
          'p',
          task === 1
            ? 'Select the file, choose Copy file, then open the destination folder.'
            : 'Select a file, then choose Open file.',
        ),
      );
    content.append(taskPanel, isMath ? mathGame() : fileGame());
    if (done)
      content.append(
        control(
          'Next task',
          () => {
            task++;
            return resetStep();
          },
          { className: 'wk-button wk-primary wk-next' },
        ),
      );
    restoreFocus(content, focus);
  }
  render();
  return {
    destroy() {
      destroyed = true;
      root.remove();
    },
  };
}
