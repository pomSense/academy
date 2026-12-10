// The exporter binds this edition to its exact assets. Other Academy activities
// share the host and must retain their own caches when this one is upgraded.
const build="e2ebbc2ab828282519a85b4b4b46d18110f350a8c25b0e72e89a2079baabea8e";
const files=["index.html","music-study-pages.js","music/audio.js","music/automation.js","music/drum-room/take.js","music/duet/desk.js","music/duet/lakeside-bassist.webp","music/duet/pavilion.css","music/duet/phrases.js","music/envelope.js","music/harmony.js","music/input-clock.js","music/meter.js","music/midi.js","music/mix-study.js","music/pavilion/keyboard.js","music/pavilion/project.js","music/pavilion/studio.css","music/pavilion/studio.js","music/pedal.js","music/picture-cue/model.js","music/score.js","music/stereo-study.js","music/tape-room/desk.js","music/tape-room/device-sound.js","music/tape-room/glasshouse.webp","music/tape-room/model.js","music/tape-room/performance.js","music/tape-room/sound.js","music/tape-room/spool-left.webp","music/tape-room/spool-right.webp","music/tape-room/style.css","music/tempo-desk.js","music/tempo-lane.css","music/tempo-map.js","music/voicing-study.js","music/wind-organ/audio.js","music/wind-organ/ferry-duet/model.js","music/wind-organ/model.js","music/wind-organ/notes.js","workbench-tools.js"];
const root=self.registration.scope;
const prefix='pavilion:'+root+':';
const bin=prefix+build;
const urls=new Set(files.map(path=>new URL(path,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(bin);
  await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==bin)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==new URL(root).origin)return;
  const isEntry=request.mode==='navigate' && (url.pathname===new URL(root).pathname||url.pathname===new URL('index.html',root).pathname);
  const key=isEntry?new URL('index.html',root).href:request.url;
  if(!urls.has(key))return;
  event.respondWith(caches.open(bin).then(async cache=>(await cache.match(key))||fetch(request)));
});
