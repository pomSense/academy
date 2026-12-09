const paths = {
  practice:
    '<rect x="2.5" y="5.5" width="19" height="13" rx="3"/><path d="M6 9h.1m3.2 0h.1m3.2 0h.1m3.2 0h.1M6 12h.1m3.2 0h.1m3.2 0h.1m3.2 0h.1M8 15h8"/>',
  progress: '<path d="M4 20V5m0 15h16M8 16v-4m5 4V8m5 8v-6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0114 0v2"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  reset: '<path d="M3.5 10a8 8 0 111.5 7M3 4v6h6"/>',
  leaf: '<path d="M4 18C2 8 9 3 20 4c0 10-4 16-14 14m0 0 9-9"/>',
  settings:
    '<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  hand: '<path d="M8 13V7a1.5 1.5 0 013 0v4-6a1.5 1.5 0 013 0v6-5a1.5 1.5 0 013 0v6-3a1.5 1.5 0 013 0v6c0 4-2 7-6 7h-1c-3 0-4-1-6-3l-4-5a1.7 1.7 0 012.5-2.2L8 14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  path: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M8 5h8a4 4 0 010 8H8a3 3 0 000 6h8"/>',
  check: '<path d="m4.5 12.5 5 5L20 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  book: '<path d="M4 4h6l2 2 2-2h6v15h-6l-2 1-2-1H4zM12 6v14"/>',
  login: '<path d="M14 4h5v16h-5m-4-13 5 5-5 5m4-5H3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
  text: '<path d="m2 18 5-12 5 12M4 14h6m4 4 3-8 3 8m-5-2h4"/>',
};
export function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || '') +
    '</svg>'
  );
}
export function fillIcons(root = document) {
  for (const node of root.querySelectorAll('[data-icon]'))
    node.innerHTML = icon(node.dataset.icon);
}
