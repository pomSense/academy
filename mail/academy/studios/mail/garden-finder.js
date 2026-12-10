import { attachReadAloud } from '../../aristotle/read-aloud.js';

import { pictures } from '../../shared/study-pictures.js';
export { pictures };

export const gardenLines = Object.freeze({
  'request-flower': 'Ari would like the sunflower with its yellow petals open.',
  'request-bud': 'Ari would like the green bud before the petals opened.',
  'no-match': 'This search found no pictures here. You can change where you look.',
  hint: 'Choose All Pictures, type Garden, then compare the two previews.',
  'preview-flower': pictures.find((photo) => photo.id === 'flower').alt,
  'preview-bud': pictures.find((photo) => photo.id === 'bud').alt,
});

export const gardenBriefs = {
  flower: {
    subject: 'The open sunflower',
    body: 'Hello Ari, here is our sunflower with its petals open.',
    wrongBud: 'The draft still has the closed bud. Ari asked for the open sunflower.',
  },
  bud: {
    subject: 'Before the sunflower opened',
    body: 'Hello Ari, here is the bud before the sunflower opened.',
    wrongFlower: 'The draft still has the open sunflower. Ari asked for the closed bud.',
  },
};

export function matchesGardenRequest(target, file) {
  return Object.hasOwn(gardenBriefs, target) && file === target;
}

export function restoreGarden(garden) {
  if (!garden || !Object.hasOwn(gardenBriefs, garden.target)) return undefined;
  const choices = (Array.isArray(garden.choices) ? garden.choices : [])
    .filter(
      (choice) =>
        choice &&
        pictures.some((pic) => pic.id === choice.file) &&
        typeof choice.hinted === 'boolean',
    )
    .slice(-30);
  const earlier = Number.isSafeInteger(garden.earlier) && garden.earlier > 0 ? garden.earlier : 0;
  return {
    target: garden.target,
    hinted: Boolean(garden.hinted),
    choices,
    earlier,
  };
}

export function addChoice(garden, file) {
  const choices = [...garden.choices, { file, hinted: garden.hinted }];
  return {
    ...garden,
    earlier: garden.earlier + (choices.length > 30 ? 1 : 0),
    choices: choices.slice(-30),
  };
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function gardenNote(message) {
  const garden = message.garden;
  const panel = node('section', null, 'garden-note');
  panel.append(
    node('h3', 'Ari’s picture request'),
    node('p', gardenLines['request-' + garden.target]),
  );
  if (garden.choices.length) {
    const details = node('details'),
      list = node('ol');
    list.setAttribute('aria-label', 'Picture choices');
    details.open = true;
    details.append(node('summary', 'Picture choices'));
    for (const [i, choice] of garden.choices.entries()) {
      const pic = pictures.find((item) => item.id === choice.file);
      const number = garden.earlier + i + 1;
      const outcome = matchesGardenRequest(garden.target, choice.file) ? 'matches the request' : 'different picture';
      const label = number === 1 ? 'First choice' : 'Choice ' + number;
      list.append(
        node(
          'li',
          label + ' · ' + pic.name + ' · ' + outcome + (choice.hinted ? ' · hint used' : ''),
        ),
      );
    }
    details.append(list);
    panel.append(details);
  }
  return panel;
}

// File names and locations come from this practice mailbox only. Never pass what
// the learner types in Search to narration, analytics or project storage.
export function openGardenPicker({ host, files, garden, hint, attach, back, adult = false, mountCoach, cancelLabel = 'Back to draft' }) {
  const modal = node('dialog', null, 'garden-finder');
  modal.setAttribute('aria-label', 'Find a practice picture');
  modal.innerHTML = `<div class="gf-content"><header class="gf-head"><h2>Find a garden photo</h2><button type="button" data-back>Back to draft</button></header>
    <div class="gf-brief"><strong>Ari’s picture request</strong><p data-request></p></div>
    <section class="gf-coach" aria-label="Ask Aristotle"></section>
    <section class="gf-browser" aria-label="Practice files"><div class="gf-search"><label>Search file names<input type="search" autocomplete="off" maxlength="80" placeholder="Try part of a file name"></label>
    <fieldset><legend>Look in</legend><button data-scope="Trips" type="button">Trips</button><button data-scope="Pictures" type="button">All Pictures</button></fieldset></div>
    <div class="gf-panes"><section class="gf-list"><h3 data-count aria-live="polite"></h3><div data-results></div></section>
    <section class="gf-preview" aria-label="Picture preview"><h3 tabindex="-1">Preview</h3><div data-preview></div></section></div></section>
    <div class="gf-aids"><button type="button" data-help>Show a hint</button><p data-hint hidden></p><div class="gf-speech"><button type="button" data-read><span>Read aloud</span></button><button type="button" data-replay>Replay</button><small data-voice-status></small></div></div></div><div class="gf-confirm"><span data-choice>No picture selected</span><button type="button" class="ml-primary" data-attach disabled>Attach this picture</button></div>`;
  host.append(modal);
  const find = (selector) => modal.querySelector(selector);
  const search = find('input'),
    results = find('[data-results]'),
    preview = find('[data-preview]');
  find('[data-back]').textContent = cancelLabel;
  const request = gardenLines['request-' + garden.target];
  find('[data-request]').textContent = request;
  let scope = 'Trips',
    selected = null,
    visible = [],
    line = request,
    committed = false;
  const speech = attachReadAloud({
    frame: modal,
    button: find('[data-read]'),
    replay: find('[data-replay]'),
    status: find('[data-voice-status]'),
    greeting: () => line,
  });
  const say = (text) => {
    line = text;
    speech.say(text);
  };
  const coach = mountCoach?.({
    host: find('.gf-coach'), adult, reader: speech, hint, say,
    state: () => ({ scope, selected: selected?.id, target: garden.target, filtered: Boolean(search.value.trim()), visible }),
    returnFocus: () => (results.querySelector('[aria-pressed="true"]') || find('[data-scope][aria-pressed="true"]')).focus(),
  });
  find('.gf-coach').hidden = !coach;
  function showPreview(pic) {
    coach?.changed();
    selected = pic;
    preview.replaceChildren();
    results
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === pic?.id)));
    find('[data-attach]').disabled = !pic;
    find('[data-choice]').textContent = pic ? pic.name : 'No picture selected';
    if (!pic) {
      preview.append(node('p', 'Select a file to see its picture here.', 'gf-empty-preview'));
      return;
    }
    const image = node('img');
    image.src = pic.url;
    image.alt = pic.alt;
    preview.append(image, node('strong', pic.name), node('p', pic.alt));
    if (coach) {
      const ask = node('button', 'Ask about this preview');
      ask.type = 'button';
      ask.onclick = coach.open;
      preview.append(ask);
    }
    say(pic.alt);
    if (matchMedia('(max-width:650px)').matches) {
      const heading = find('.gf-preview h3');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    } else {
      preview.closest('.gf-preview').scrollIntoView({ block: 'nearest' });
    }
  }
  function showFiles() {
    const query = search.value.trim().toLowerCase();
    const matches = pictures.filter(
      (pic) =>
        files.includes(pic.id) &&
        (scope === 'Pictures' || pic.folder === scope) &&
        pic.name.toLowerCase().includes(query),
    );
    visible = matches.map(pic => pic.id);
    const place = scope === 'Pictures' ? 'All Pictures' : scope;
    for (const b of modal.querySelectorAll('[data-scope]'))
      b.setAttribute('aria-pressed', String(b.dataset.scope === scope));
    results.replaceChildren();
    find('[data-count]').textContent = matches.length
      ? matches.length + (matches.length === 1 ? ' file' : ' files') + ' in ' + place
      : 'No matching pictures in ' + place + '.';
    for (const pic of matches) {
      const b = node('button'),
        img = node('img'),
        copy = node('span');
      img.src = pic.url;
      img.alt = '';
      b.type = 'button';
      b.dataset.id = pic.id;
      b.setAttribute('aria-label', 'Preview ' + pic.name);
      copy.append(node('strong', pic.name), node('small', 'Pictures / ' + pic.folder));
      b.append(img, copy);
      b.onclick = () => showPreview(pic);
      results.append(b);
    }
    showPreview(null);
    if (!matches.length) {
      results.append(node('p', gardenLines['no-match']));
      if (line !== gardenLines['no-match']) say(gardenLines['no-match']);
    } else if (line !== request) {
      say(request);
    }
  }
  search.oninput = showFiles;
  for (const b of modal.querySelectorAll('[data-scope]'))
    b.onclick = () => {
      scope = b.dataset.scope;
      showFiles();
    };
  find('[data-help]').onclick = () => {
    const hintText = find('[data-hint]');
    hintText.textContent = gardenLines.hint;
    hintText.hidden = false;
    hint();
    say(gardenLines.hint);
  };
  // Native dialogs fire close on a later task. End capture as soon as the person leaves.
  function stopAudio() {
    coach?.close();
    speech.close();
  }
  function closePicker() {
    stopAudio();
    modal.close();
  }
  modal.addEventListener('cancel', stopAudio, {once:true});
  find('[data-back]').onclick = closePicker;
  find('[data-attach]').onclick = () => {
    if (!selected || committed) return;
    committed = true;
    const pic = selected;
    closePicker();
    attach(pic.id);
  };
  modal.addEventListener(
    'close',
    () => {
      stopAudio();
      modal.remove();
      if (!committed && host.isConnected) back();
    },
    { once: true },
  );
  showFiles();
  modal.showModal();
  search.focus();
  return { get open() { return modal.open; }, close: closePicker };
}
