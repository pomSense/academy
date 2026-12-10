import { mountSize } from './size.js';
import { contacts } from './academy/studios/mail/contacts.js';
import {
  addChoice,
  gardenBriefs,
  gardenLines,
  matchesGardenRequest,
  openGardenPicker,
  pictures,
  restoreGarden,
} from './academy/studios/mail/garden-finder.js';
import { recordedVoice } from './academy/shared/recorded-voice.js';

const $ = (id) => document.getElementById(id);
const relative = contacts.find((contact) => contact.relation === 'Grandchild');
const storageKey = 'gold-academy.guest-mail.v1';
const picture = (id) => pictures.find((photo) => photo.id === id);
const contact = (address) =>
  contacts.find((person) => person.address === address.trim().toLowerCase());
function newDraft(target) {
  const { subject, body } = gardenBriefs[target];
  return {
    stage: 'draft',
    to: '',
    subject,
    body,
    attachment: null,
    garden: restoreGarden({ target }),
  };
}
function read() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    const garden = restoreGarden(saved?.garden);
    if (
      garden &&
      ['draft', 'review', 'sent'].includes(saved.stage) &&
      typeof saved.to === 'string' &&
      typeof saved.subject === 'string' &&
      typeof saved.body === 'string'
    ) {
      const draft = {
        ...newDraft(garden.target),
        garden,
        stage: saved.stage,
        to: saved.to.slice(0, 100),
        subject: saved.subject.slice(0, 100),
        body: saved.body.slice(0, 600),
        attachment: picture(saved.attachment)?.id || null,
      };
      if (
        draft.stage !== 'draft' &&
        !(
          draft.attachment &&
          contact(draft.to) &&
          draft.subject.trim() &&
          draft.body.trim()
        )
      )
        draft.stage = 'draft';
      if (
        draft.stage === 'sent' &&
        (contact(draft.to)?.address !== relative.address ||
          !matchesGardenRequest(garden.target, draft.attachment))
      )
        draft.stage = 'draft';
      return draft;
    }
  } catch {
    /* A new draft remains usable if storage is restricted. */
  }
  return newDraft('flower');
}
let draft = read();
function store() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(draft));
  } catch {
    $('storage').textContent =
      'Your draft is available until you leave this page.';
  }
}
function element(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function showAttachment(host) {
  const photo = picture(draft.attachment);
  if (!photo) {
    host.replaceChildren(element('p', 'No picture attached.'));
    return;
  }
  const group = element('div', '');
  group.className = 'attachment';
  const img = document.createElement('img');
  img.src = photo.url;
  img.alt = photo.alt;
  const caption = element('div', '');
  caption.append(element('strong', photo.name), element('small', photo.alt));
  group.append(img, caption);
  host.replaceChildren(group);
}
function summary(host) {
  const fields = element('dl', '');
  for (const [label, value] of [
    ['To', contact(draft.to).address],
    ['Subject', draft.subject],
    ['Message', draft.body],
  ]) {
    fields.append(element('dt', label), element('dd', value));
  }
  const image = element('div', '');
  showAttachment(image);
  host.replaceChildren(fields, element('h3', 'Attachment'), image);
}
function redraw(focus = false) {
  const review = draft.stage === 'review',
    sent = draft.stage === 'sent';
  $('request').textContent = gardenLines['request-' + draft.garden.target];
  $('request-photo').src = picture(draft.garden.target).url;
  $('remove').hidden = !draft.attachment;
  $('draft').hidden = review || sent;
  $('review-pane').hidden = !review;
  $('sent').hidden = !sent;
  for (const field of ['to', 'subject', 'body']) $(field).value = draft[field];
  showAttachment($('attachment'));
  if (review) summary($('review-content'));
  else $('review-content').replaceChildren();
  if (sent) {
    summary($('receipt'));
    const first = draft.garden.choices.length === 1 && !draft.garden.earlier;
    $('result').textContent =
      'Your practice email has the photo Ari requested. ' +
      (draft.garden.hinted
        ? 'You used a hint to find the picture.'
        : first
          ? 'Your first picture choice matched the request.'
          : 'You revised your picture choice before sending.');
  } else $('receipt').replaceChildren();
  if (focus)
    $(sent ? 'sent' : review ? 'review-pane' : 'draft')
      .querySelector('h2')
      .focus();
}
function changeStage(stage) {
  draft.stage = stage;
  $('feedback').textContent = '';
  store();
  redraw(true);
}
for (const person of contacts.filter((c) => c.relation !== 'Academy')) {
  const b = element('button', person.name + ' · ' + person.relation);
  b.onclick = () => {
    draft.to = person.address;
    $('to').value = person.address;
    $('feedback').textContent = '';
    store();
  };
  $('contacts').append(b);
}
for (const field of ['to', 'subject', 'body'])
  $(field).addEventListener('input', () => {
    draft[field] = $(field).value;
    $('feedback').textContent = '';
    store();
  });
function fail(message, field) {
  $('feedback').textContent = message;
  if (field) $(field).focus();
}
$('review').onclick = () => {
  if (!contact(draft.to))
    return fail(
      'Choose a practice contact in To. You can select Ari or Mina.',
      'to',
    );
  if (!draft.attachment)
    return fail('Attach a picture before reviewing your message.', 'attach');
  if (!draft.subject.trim())
    return fail('Give your message a short subject.', 'subject');
  if (!draft.body.trim())
    return fail('Write a short note for your reader.', 'body');
  changeStage('review');
};
$('edit').onclick = () => changeStage('draft');
$('send').onclick = () => {
  if (draft.stage !== 'review') return;
  if (contact(draft.to)?.address !== relative.address)
    return fail(
      'Ari asked for this picture. Edit your message and choose Ari in To.',
    );
  if (!matchesGardenRequest(draft.garden.target, draft.attachment)) {
    const copy = gardenBriefs[draft.garden.target];
    const issue =
      (draft.attachment === 'bud' && copy.wrongBud) ||
      (draft.attachment === 'flower' && copy.wrongFlower) ||
      'This picture does not show the requested flower.';
    return fail(
      issue + ' Choose Edit message, then Attach a picture to replace it.',
    );
  }
  changeStage('sent');
};
$('another').onclick = () => {
  stopVoice();
  draft = newDraft(draft.garden.target === 'flower' ? 'bud' : 'flower');
  changeStage('draft');
  $('to').focus();
};
$('remove').onclick = () => {
  draft.attachment = null;
  store();
  redraw();
  $('feedback').textContent = 'Picture removed. Your message is still here.';
  $('attach').focus();
};
$('attach').onclick = () => {
  stopVoice();
  openGardenPicker({
    host: document.body,
    files: pictures.map((p) => p.id),
    garden: draft.garden,
    hint() {
      draft.garden.hinted = true;
      store();
    },
    attach(id) {
      draft.attachment = id;
      draft.garden = addChoice(draft.garden, id);
      $('feedback').textContent = '';
      store();
      redraw();
      $('review').focus();
    },
    back() {
      $('attach').focus();
    },
  });
};
let talking = false;
const voice = recordedVoice((state) => {
  if (state === 'recording') return;
  idle();
  if (state === 'caption')
    $('sound').textContent =
      'The recording is unavailable. Ari’s request is written above.';
});
function idle() {
  talking = false;
  $('hear').textContent = 'Hear the request';
  $('hear').setAttribute('aria-pressed', 'false');
}
function stopVoice() {
  voice.stop();
  idle();
  $('sound').textContent = '';
}
$('hear').onclick = () => {
  if (talking) {
    stopVoice();
    return;
  }
  talking = true;
  $('hear').setAttribute('aria-pressed', 'true');
  $('hear').textContent = 'Stop reading';
  $('sound').textContent = '';
  voice.play(
    gardenLines['request-' + draft.garden.target],
    'garden-request-' + draft.garden.target,
    $('hear'),
  );
};
window.addEventListener('pagehide', stopVoice);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopVoice();
});
mountSize();
// Safari's default keyboard settings require explicit normal tab stops, including freshly drawn finder rows.
function tabStops() {
  for (const control of document.querySelectorAll(
    'button:not([tabindex]),a[href]:not([tabindex])',
  ))
    control.tabIndex = 0;
}
tabStops();
document.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Tab') tabStops();
  },
  { capture: true },
);
redraw();
if ('serviceWorker' in navigator) {
  function offlineStatus() {
    if (navigator.serviceWorker.controller)
      $('offline').textContent = 'Ready to reopen offline in this browser.';
  }
  navigator.serviceWorker.addEventListener('controllerchange', offlineStatus);
  offlineStatus();
  navigator.serviceWorker.register('./offline.js').catch(() => {
    $('offline').textContent =
      'Offline reopening is unavailable in this browser.';
  });
}
