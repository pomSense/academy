export const pictures = [
  {
    id: 'pear',
    name: 'Pear study.jpg',
    folder: 'Garden',
    url: new URL('../studios/paint/pear-reference.jpg', import.meta.url).href,
    alt: 'Golden pear on green linen.',
  },
  {
    id: 'harbor',
    name: 'Harbor view.jpg',
    folder: 'Trips',
    url: new URL('../art/tide-observatory.jpg', import.meta.url).href,
    alt: 'Island harbor beneath a sunset sky.',
  },
  {
    id: 'bud',
    name: 'Garden 01.jpg',
    folder: 'Garden',
    url: new URL('../studios/mail/garden/bud.webp', import.meta.url).href,
    alt: 'A closed green bud with pointed leaves around it.',
  },
  {
    id: 'flower',
    name: 'Garden 02.jpg',
    folder: 'Garden',
    url: new URL('../studios/mail/garden/open-flower.webp', import.meta.url).href,
    alt: 'A sunflower with open yellow petals and a dark center.',
  },
];
