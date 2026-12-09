// The key centers are shared by the drawing and finger guide, including wide
// keys such as Shift and Space. Coordinates describe a US ANSI keyboard.
const UNIT = 58;
const ROW_HEIGHT = 44;
const TOP = 12;
const LEFT = 15;
const WIDTH = 900;
const HEIGHT = 350;
const rows = [
  [
    '`',
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '0',
    '-',
    '=',
    ['Backspace', 2],
  ],
  [
    ['Tab', 1.5],
    'q',
    'w',
    'e',
    'r',
    't',
    'y',
    'u',
    'i',
    'o',
    'p',
    '[',
    ']',
    ['\\', 1.5],
  ],
  [
    ['CapsLock', 1.75],
    'a',
    's',
    'd',
    'f',
    'g',
    'h',
    'j',
    'k',
    'l',
    ';',
    "'",
    ['Enter', 2.25],
  ],
  [
    ['ShiftLeft', 2.25],
    'z',
    'x',
    'c',
    'v',
    'b',
    'n',
    'm',
    ',',
    '.',
    '/',
    ['ShiftRight', 2.75],
  ],
  [
    ['ControlLeft', 1.5],
    ['MetaLeft', 1.25],
    ['AltLeft', 1.25],
    ['Space', 7],
    ['AltRight', 1.25],
    ['MetaRight', 1.25],
    ['ControlRight', 1.5],
  ],
];
const names = {
  Backspace: 'Backspace',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Enter: 'Enter',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  Space: 'Space',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  MetaLeft: 'Meta',
  MetaRight: 'Meta',
  AltLeft: 'Alt',
  AltRight: 'Alt',
};
const shiftedKeys = Object.fromEntries(
  [...'~!@#$%^&*()_+{}|:"<>?'].map((key, i) => [
    key,
    [..."`1234567890-=[]\\;',./"][i],
  ]),
);
const keys = new Map();
rows.forEach((row, index) => {
  let x = LEFT;
  for (const item of row) {
    const [id, units] = Array.isArray(item) ? item : [item, 1];
    const width = units * UNIT;
    const y = TOP + index * ROW_HEIGHT;
    keys.set(id, {
      id,
      x,
      y,
      width,
      center: { x: x + width / 2, y: y + ROW_HEIGHT / 2 },
    });
    x += width;
  }
});

const fingers = {};
for (const [finger, members] of Object.entries({
  'left little': '`1qaz',
  'left ring': '2wsx',
  'left middle': '3edc',
  'left index': '45rtfgvb',
  'right index': '67yuhjnm',
  'right middle': '8ik,',
  'right ring': '9ol.',
  'right little': "0-=p[]\\;'/",
})) {
  for (const key of members) fingers[key] = finger;
}
Object.assign(fingers, {
  Tab: 'left little',
  Enter: 'right little',
  Backspace: 'right little',
  Space: 'right thumb',
});

const characterKeys = { ' ': 'Space', '\n': 'Enter', '\t': 'Tab' };
const shiftSide = { ShiftLeft: 'left', ShiftRight: 'right' };

export function describeKey(target) {
  const isCapital = typeof target === 'string' && /^[A-Z]$/.test(target);
  let key = null;
  if (typeof target === 'string' && target.length === 1) {
    key = characterKeys[target] ?? shiftedKeys[target] ?? target.toLowerCase();
  }
  if (!key || !Object.hasOwn(fingers, key)) {
    return {
      key: null,
      finger: null,
      shift: null,
      instruction: 'Rest your fingers on A, S, D, F and J, K, L, ;.',
    };
  }
  const finger = fingers[key];
  const needsShift = isCapital || Object.hasOwn(shiftedKeys, target);
  const shift = needsShift
    ? finger.startsWith('left')
      ? 'ShiftRight'
      : 'ShiftLeft'
    : null;
  const label = names[key] || key.toUpperCase();
  const fingerLabel = finger.endsWith('thumb') ? finger : finger + ' finger';
  const instruction = shift
    ? 'Hold ' +
      shiftSide[shift] +
      ' Shift with your ' +
      shiftSide[shift] +
      ' little finger and press ' +
      label +
      ' with your ' +
      fingerLabel +
      '.'
    : 'Press ' + label + ' with your ' + fingerLabel + '.';
  return { key, finger, shift, instruction };
}

function escape(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  );
}
const pair = ({ x, y }) => x + ',' + y;
const rounded = (n) => Math.round(n * 10000) / 10000;
const photos = {
  home: {
    url: new URL('./assets/typing-hand-home.webp', import.meta.url).pathname,
    width: 750,
    height: 819,
    nails: {
      little: [175, 82],
      ring: [310, 41],
      middle: [445, 23],
      index: [571, 45],
      thumb: [700, 389],
    },
  },
  lowIndex: {
    url: new URL('./assets/typing-hand-index-low.webp', import.meta.url).pathname,
    width: 750,
    height: 819,
    nails: { index: [578, 102] },
  },
  highIndex: {
    url: new URL('./assets/typing-hand-index-high.webp', import.meta.url).pathname,
    width: 750,
    height: 961,
    nails: { index: [590, 42] },
  },
  highMiddle: {
    url: new URL('./assets/typing-hand-middle-high.webp', import.meta.url).pathname,
    width: 750,
    height: 819,
    nails: { middle: [447, 25] },
  },
};

// The images share one scale and camera angle. These measured contact points
// move a whole photographed hand, without stretching any single finger.
const spanX = photos.home.nails.index[0] - photos.home.nails.little[0];
const spanY = photos.home.nails.index[1] - photos.home.nails.little[1];
const denominator = spanX * spanX + spanY * spanY;
const relaxedSpan = 2.54 * UNIT;
const scaleCos = (relaxedSpan * spanX) / denominator;
const scaleSin = (-relaxedSpan * spanY) / denominator;
const reachPhotos = {
  v: 'lowIndex',
  b: 'lowIndex',
  n: 'lowIndex',
  m: 'lowIndex',
  r: 'highIndex',
  t: 'highIndex',
  y: 'highIndex',
  u: 'highIndex',
  4: 'highIndex',
  5: 'highIndex',
  6: 'highIndex',
  7: 'highIndex',
  e: 'highMiddle',
  i: 'highMiddle',
  3: 'highMiddle',
  8: 'highMiddle',
};
function poseFor(side, guide) {
  const sign = side === 'left' ? 1 : -1;
  const playing = guide.finger?.startsWith(side);
  const shift = shiftSide[guide.shift] === side;
  const digit = playing
    ? guide.finger.split(' ')[1]
    : shift
      ? 'little'
      : 'index';
  const key = playing
    ? guide.key
    : shift
      ? guide.shift
      : side === 'left'
        ? 'f'
        : 'j';
  const art = playing ? reachPhotos[key] || 'home' : 'home';
  const tip = { ...keys.get(key).center };
  if (!playing && !shift) {
    // Center the relaxed four-finger span over the four home keys.
    tip.x -= (sign * (3 * UNIT - relaxedSpan)) / 2;
    tip.y += 7;
  }
  const [x, y] = photos[art].nails[digit];
  const a = sign * scaleCos,
    b = scaleSin,
    c = -sign * scaleSin,
    d = scaleCos;
  const e = tip.x - a * x - c * y,
    f = tip.y - b * x - d * y;
  return {
    art,
    finger: playing || shift ? side + ' ' + digit : '',
    tip: pair(tip),
    transform: 'matrix(' + [a, b, c, d, e, f].map(rounded).join(' ') + ')',
  };
}

const style = `<style>
  .kb-figure{container:kb-layout / inline-size;margin:0;width:100%;color:#273047}
  .kb-figure svg{display:block;width:100%;height:auto;overflow:hidden}
  .kb-deck{fill:#e6e8ec;stroke:#c8ccd3;stroke-width:1.5}
  .kb-key-foot{fill:#c7cbd2}
  .kb-key{fill:#fffefc;stroke:#c5cad2;stroke-width:1}
  .kb-cap.mod .kb-key{fill:#f1f2f4}
  .kb-cap[data-active] .kb-key-foot{fill:#1f3288}
  .kb-cap[data-active] .kb-key{fill:#304fbb;stroke:#243e9a;stroke-width:1.6}
  .kb-letter{font:540 19px "DM Sans",system-ui,sans-serif;fill:#252f40;stroke:#ffffffe0;stroke-width:1.25;stroke-linejoin:round;paint-order:stroke fill;text-anchor:middle;dominant-baseline:central}
  .kb-letter.mod{font-size:13px}
  .kb-letter.on{fill:white;font-weight:700;stroke:#193184;stroke-width:3.3;stroke-linejoin:round;paint-order:stroke fill}
  .kb-home{stroke:#9098a4;stroke-width:2;stroke-linecap:round}
  .kb-hand{opacity:.51;transition:transform 115ms cubic-bezier(.2,.7,.3,1),opacity 115ms}
  .kb-hand[data-guiding]{opacity:.67}
  .kb-hand image{opacity:0}
  .kb-hand image[data-selected]{opacity:1}
  .kb-figure[data-size="large"] .kb-letter{font-size:24px}
  .kb-figure[data-size="large"] .kb-letter.mod{font-size:17px}
  .kb-figure[data-size="small"] .kb-letter{font-size:17px}
  .kb-figure[data-size="small"] .kb-letter.mod{font-size:12px}
  .kb-instruction{font:inherit;text-align:center;margin:.45em auto 0;line-height:1.55;text-wrap:balance}
  @container kb-layout (max-width:480px){
    .kb-figure[data-size] .kb-letter{font-size:31px}
    .kb-figure[data-size] .kb-letter.mod{font-size:18px}
    .kb-figure[data-size] .kb-letter.on{font-size:36px}
    .kb-figure[data-size] .kb-letter.mod.on{font-size:24px}
  }
  @media(prefers-reduced-motion:reduce){.kb-hand{transition:none}}
  @media(forced-colors:active){.kb-key,.kb-cap.mod .kb-key,.kb-deck{fill:Canvas;stroke:CanvasText}.kb-letter{fill:CanvasText}.kb-cap[data-active] .kb-key{fill:Highlight;stroke:Highlight}.kb-letter.on{fill:HighlightText;stroke:Highlight}}
</style>`;

function systemLabels() {
  const platform =
    globalThis.navigator?.userAgentData?.platform ||
    globalThis.navigator?.platform ||
    '';
  if (/mac|iphone|ipad/i.test(platform))
    return {
      MetaLeft: 'Option',
      AltLeft: '⌘',
      AltRight: '⌘',
      MetaRight: 'Option',
      Backspace: 'Delete',
    };
  const name = /win/i.test(platform) ? 'Win' : 'Super';
  return { MetaLeft: name, MetaRight: name };
}

function keyLabel(id, labels, active = false) {
  const { x, y } = keys.get(id).center;
  const classes =
    'kb-letter' + (names[id] ? ' mod' : '') + (active ? ' on' : '');
  return `<text class="${classes}" x="${x}" y="${y - 1}">${escape(labels[id] || names[id] || id.toUpperCase())}</text>`;
}

function keycap({ id, center, x, y, width }, guide) {
  const active = guide.key === id || guide.shift === id;
  const bounds = `x="${x + 2.5}" width="${width - 5}" rx="6"`;
  const homeMark =
    id === 'f' || id === 'j'
      ? `<path class="kb-home" d="M${center.x - 4} ${center.y + 12}h8"/>`
      : '';
  return `<g data-key="${escape(id)}" data-center="${pair(center)}" class="kb-cap${names[id] ? ' mod' : ''}"${active ? ' data-active="true"' : ''}>
    <rect class="kb-key-foot" ${bounds} y="${y + 3}" height="${ROW_HEIGHT - 4}"/>
    <rect class="kb-key" ${bounds} y="${y + 2}" height="${ROW_HEIGHT - 6}"/>
    ${homeMark}</g>`;
}

function handImage(side, pose) {
  const guiding = pose.finger
    ? ` data-finger="${pose.finger}" data-tip="${pose.tip}" data-guiding="true"`
    : '';
  // All poses stay mounted. Switching poses never removes a decoded hand image.
  const images = Object.entries(photos)
    .map(
      ([name, photo]) =>
        `<image data-pose="${name}"${name === pose.art ? ' data-selected="true"' : ''} href="${photo.url}" width="${photo.width}" height="${photo.height}"/>`,
    )
    .join('');
  return `<g class="kb-hand" data-hand="${side}"${guiding} transform="${pose.transform}">${images}</g>`;
}

function updateHand(group, pose) {
  group.setAttribute('transform', pose.transform);
  for (const photo of group.children) {
    if (photo.dataset.pose === pose.art)
      photo.setAttribute('data-selected', 'true');
    else photo.removeAttribute('data-selected');
  }
  if (pose.finger) {
    group.setAttribute('data-finger', pose.finger);
    group.setAttribute('data-tip', pose.tip);
    group.setAttribute('data-guiding', 'true');
  } else {
    for (const name of ['data-finger', 'data-tip', 'data-guiding'])
      group.removeAttribute(name);
  }
}

const cache = new WeakMap();
let sequence = 0;
/** Render a US keyboard, both hands, and the opposing little finger for Shift. */
export function renderKeyboard(container, target, options = {}) {
  const guide = describeKey(target);
  const size = ['small', 'large'].includes(options.size)
    ? options.size
    : 'medium';
  const showInstruction = options.showInstruction !== false;
  const previous = cache.get(container);
  if (
    previous &&
    previous.target === target &&
    previous.size === size &&
    previous.showInstruction === showInstruction &&
    container.firstElementChild
  )
    return guide;
  const labels = previous?.labels ?? systemLabels();
  const active = [guide.key, guide.shift].filter(Boolean);
  const labelMarkup = active.map((key) => keyLabel(key, labels, true)).join('');
  const poses = {
    left: poseFor('left', guide),
    right: poseFor('right', guide),
  };
  const title =
    'Finger placement on a US QWERTY keyboard. ' + guide.instruction;
  let view = previous?.view;
  if (view && container.contains(view.figure)) {
    // Keep the same decoded image nodes through typing, mistakes and size changes.
    // This also lets the browser animate each whole hand between contact points.
    view.figure.dataset.size = size;
    view.title.textContent = title;
    view.caption.hidden = !showInstruction;
    view.caption.textContent = guide.instruction;
    for (const key of previous.active)
      view.keys.get(key).removeAttribute('data-active');
    for (const key of active)
      view.keys.get(key).setAttribute('data-active', 'true');
    updateHand(view.left, poses.left);
    updateHand(view.right, poses.right);
    view.labels.innerHTML = labelMarkup;
  } else {
    const id = 'typing-guide-' + ++sequence;
    // Screen-space mask softly fades wrists below the bottom row for every pose.
    container.innerHTML = `${style}
      <figure class="kb-figure" data-size="${size}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${id}-title">
          <title id="${id}-title">${escape(title)}</title>
          <defs>
            <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset=".80" stop-color="white"/><stop offset=".92" stop-color="#ccc"/><stop offset="1" stop-color="black"/>
            </linearGradient>
            <mask id="${id}-wrists" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}">
              <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#${id}-fade)"/>
            </mask>
          </defs>
          <rect class="kb-deck" x="1" y="1" width="898" height="242" rx="14"/>
          ${[...keys.values()].map((key) => keycap(key, guide)).join('')}
          <g mask="url(#${id}-wrists)">${handImage('left', poses.left)}${handImage('right', poses.right)}</g>
          <g>${[...keys.keys()].map((key) => keyLabel(key, labels)).join('')}</g>
          <g class="kb-active-labels">${labelMarkup}</g>
        </svg>
        <figcaption class="kb-instruction"${showInstruction ? '' : ' hidden'}>${escape(guide.instruction)}</figcaption>
      </figure>`;
    const figure = container.querySelector?.('.kb-figure');
    if (figure) {
      view = {
        figure,
        title: figure.querySelector('title'),
        caption: figure.querySelector('figcaption'),
        keys: new Map(
          [...figure.querySelectorAll('[data-key]')].map((node) => [
            node.dataset.key,
            node,
          ]),
        ),
        left: figure.querySelector('[data-hand="left"]'),
        right: figure.querySelector('[data-hand="right"]'),
        labels: figure.querySelector('.kb-active-labels'),
      };
    }
  }
  cache.set(container, { target, size, showInstruction, labels, active, view });
  return guide;
}
