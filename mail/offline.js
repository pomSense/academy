const PUBLIC_FILES=["index.html","room.js","mail.css","size.js","assets/dm-sans-latin.woff2","assets/DM-Sans-LICENSE.txt","assets/mark.svg","academy/shared/study-pictures.js","academy/shared/voice-bytes.js","academy/shared/recorded-voice.js","academy/aristotle/read-aloud.js","academy/studios/mail/contacts.js","academy/studios/mail/garden-finder.js","academy/studios/mail/garden.css","academy/studios/paint/pear-reference.jpg","academy/art/tide-observatory.jpg","academy/studios/mail/garden/bud.webp","academy/studios/mail/garden/open-flower.webp","assets/paramvir-palette.css","academy/shared/voices/garden-request-flower-5b55554bbf89.mp3","academy/shared/voices/garden-request-bud-11da36a1666e.mp3","academy/shared/voices/garden-no-match-ce5692e09219.mp3","academy/shared/voices/garden-hint-7057eff325a6.mp3","academy/shared/voices/garden-preview-flower-609dfd3361b1.mp3","academy/shared/voices/garden-preview-bud-923de84a029d.mp3","academy/shared/approved-voices.js"];
const PUBLIC_REVISION="8cab5550cb8d89bf37f4";
// Cache only the released public files. The mailbox draft stays in sessionStorage.
const files = new Set(
  PUBLIC_FILES.map((path) => new URL(path, self.registration.scope).href),
);
const prefix = 'academy-public-mail:' + self.registration.scope + ':';
const cacheName = prefix + PUBLIC_REVISION;
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll([...files]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const target =
    url.pathname === new URL(self.registration.scope).pathname
      ? new URL('index.html', self.registration.scope).href
      : url.href;
  if (!files.has(target)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(target)) || fetch(event.request);
    })(),
  );
});
