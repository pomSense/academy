// Keep decoded PCM separate from the composition. A score can carry splice
// positions and an opaque reel reference across devices without sending audio.
const database = 'academy-glasshouse-device-sounds';
export const sampleRate = 32000;
const maxBytes = 10 * 1024 * 1024;
let active;

const channelName='academy-glasshouse-sound-removal';
const retiredMessage='This learner or composition was removed. Open another composition to add a recording.';
const changedMessage='Recordings changed in another window. Choose the WAV again if you want to add it.';
let bus;
const result=request=>new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
});
async function access(mode, operation) {
  const open=indexedDB.open(database,2);
  open.onupgradeneeded=()=>{
    const db=open.result;
    if(!db.objectStoreNames.contains('sounds')){
      const store=db.createObjectStore('sounds',{keyPath:['owner','project','id']});
      store.createIndex('byProject',['owner','project']);store.createIndex('byOwner','owner');
    }
    if(!db.objectStoreNames.contains('revisions'))db.createObjectStore('revisions');
  };
  const db=await result(open);
  try {
    const tx=db.transaction(['sounds','revisions'],mode);
    const complete=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Local sound storage is unavailable.'));
    });
    const work=operation(tx.objectStore('sounds'),tx.objectStore('revisions'));
    const [value]=await Promise.all([work,complete]);
    return value;
  } finally {db.close();}
}
function receive(change){active?.revoke(change);}
function listen(){
  if(bus)return;
  if(typeof BroadcastChannel==='function'){
    bus=new BroadcastChannel(channelName);
    bus.onmessage=e=>receive(e.data);
  }else{
    bus={postMessage(change){
      const text=JSON.stringify({...change,nonce:crypto.randomUUID()});
      localStorage.setItem(channelName,text);localStorage.removeItem(channelName);
    }};
    window.addEventListener('storage',e=>{if(e.key===channelName && e.newValue)receive(JSON.parse(e.newValue));});
  }
}
async function revision(store,owner,project){
  const [house,work]=await Promise.all([result(store.get([owner])),result(store.get([owner,project]))]);
  if(house?.retired || work?.retired)throw Error(retiredMessage);
  return work?.value || 0;
}
function deleteRows(store,owner,project,id){
  if(id)return result(store.delete([owner,project,id]));
  const key=project ? [owner,project] : owner;
  return new Promise((resolve,reject)=>{
    const req=store.index(project?'byProject':'byOwner').openKeyCursor(IDBKeyRange.only(key));
    req.onsuccess=()=>{const c=req.result;if(!c){resolve();return;}store.delete(c.primaryKey);c.continue();};
    req.onerror=()=>reject(req.error);
  });
}
async function remove({owner,project,id,retired=false}){
  const key=project ? [owner,project] : [owner];
  await access('readwrite',async(sounds,revisions)=>{
    const before=await result(revisions.get(key));
    await Promise.all([deleteRows(sounds,owner,project,id),
      result(revisions.put({value:(before?.value||0)+1,retired:retired||Boolean(before?.retired)},key))]);
  });
  const change={owner,project,id,retired};
  listen();receive(change);bus.postMessage(change);
}
export const removeProjectSounds=(owner,project)=>remove({owner,project,retired:true});
export const removeLearnerSounds=owner=>remove({owner,retired:true});

export function openSoundShelf(owner,project) {
  listen();
  const cache=new Map(), listeners=new Set();
  let generation=0,retired=false;
  const shelf={
    get retired(){return retired;},
    get generation(){return generation;},
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
    revoke(change){
      if(change.owner!==owner || (change.project && change.project!==project))return;
      generation++;retired ||= change.retired;
      if(change.id)cache.delete(change.id);else cache.clear();
      for(const fn of listeners)fn(change);
    },
    async stamp(){
      if(!owner || !project || active!==shelf || retired)throw Error(retiredMessage);
      return access('readonly',(_s,revisions)=>revision(revisions,owner,project));
    },
    async remember(ref,channels,stamp){
      if(active!==shelf || retired)throw Error(retiredMessage);
      const start=generation;
      await access('readwrite',async(sounds,revisions)=>{
        if(await revision(revisions,owner,project)!==stamp || start!==generation)throw Error(changedMessage);
        await result(sounds.put({owner,project,id:ref.id,channels}));
      });
      if(start!==generation || active!==shelf)throw Error(changedMessage);
      cache.set(ref.id,channels);
    },
    async load(ref){
      if(!owner || !project || !ref || retired)return;
      const start=generation,known=cache.has(ref.id);
      const found=await access('readonly',s=>result(known ? s.getKey([owner,project,ref.id]) : s.get([owner,project,ref.id])));
      if(active!==shelf || generation!==start)return;
      if(!found){if(known)shelf.revoke({owner,project,id:ref.id,retired:false});return;}
      if(!known)cache.set(ref.id,found.channels);
    },
    forget:ref=>remove({owner,project,id:ref.id}),
    clear:()=>remove({owner,project}),
    count:()=>access('readonly',s=>result(s.index('byProject').count([owner,project]))),
    get(ref){return cache.get(ref?.id);},
    close(){generation++;if(active===shelf)active=undefined;listeners.clear();cache.clear();}
  };
  active=shelf;
  return shelf;
}
export function localPCM(ref){return active?.get(ref);}
export const missingSoundMessage='Choose the original WAV in Glasshouse to hear the full mix.';
export async function prepareOriginals(score){
  if(score.mix?.drums?.mute || score.mix?.drums?.level===0)return;
  const shelf=active;
  for(const section of score.sections || []) {
    const tape=section.tape;
    if(tape?.reel!=='original' || !score.song?.includes(section.id))continue;
    const edit=tape.reels.original;
    if(!edit.pattern.some(Boolean) && !edit.hits?.length)continue;
    await shelf?.load(tape.original);
    if(!shelf?.get(tape.original))throw Error(missingSoundMessage);
  }
}

// Check the declared chunk span, format, channels and duration before decoding.
// Album artwork, names and extra RIFF chunks never reach local storage.
export async function readInstrument(file) {
  if(file.size>maxBytes)throw Error('Choose a WAV file of 10 MB or less.');
  const bytes=await file.arrayBuffer(),view=new DataView(bytes);
  const tag=at=>String.fromCharCode(...new Uint8Array(bytes,at,4));
  if(bytes.byteLength<44 || tag(0)!=='RIFF' || tag(8)!=='WAVE')throw Error('Choose an uncompressed PCM WAV instrument recording.');
  const end=view.getUint32(4,true)+8;
  if(end>bytes.byteLength || end<44)throw Error('This WAV is incomplete. Export a new copy.');
  let format,rate,channels,bits,align,dataLength,dataOffset;
  for(let at=12;at+8<=end;){
    const key=tag(at),size=view.getUint32(at+4,true),start=at+8;
    if(start+size>end)throw Error('This WAV is truncated. Export a new copy.');
    if(key==='fmt ' && size>=16){
      if(format!==undefined)throw Error('Choose a WAV with a single audio format.');
      format=view.getUint16(start,true);channels=view.getUint16(start+2,true);rate=view.getUint32(start+4,true);
      align=view.getUint16(start+12,true);bits=view.getUint16(start+14,true);
    } else if(key==='data'){
      if(dataLength!==undefined)throw Error('Choose a WAV with a single audio track.');
      dataLength=size;dataOffset=start;
    }
    at=start+size+(size%2);
  }
  if(![1,2].includes(channels) || rate<8000 || rate>96000 ||
    !(format===1 && [8,16,24,32].includes(bits) || format===3 && bits===32) ||
    align!==channels*bits/8 || !dataLength || dataLength%align)throw Error('Choose a mono or stereo PCM WAV at 8–96 kHz.');
  const duration=dataLength/align/rate;
  if(duration<.32 || duration>12)throw Error('Choose a sound between 0.32 and 12 seconds long.');
  const contentHash=await crypto.subtle.digest('SHA-256',new Uint8Array(bytes,dataOffset,dataLength));
  async function reference(salt=crypto.randomUUID()){
    // A private per-import salt keeps the same sound in different households
    // unlinkable. This also prevents a same-length substitute on another Mac.
    const prefix=new TextEncoder().encode([salt,format,rate,channels,bits].join('/'));
    const input=new Uint8Array(prefix.length+contentHash.byteLength);
    input.set(prefix);input.set(new Uint8Array(contentHash),prefix.length);
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',input));
    return salt+'.'+Array.from(digest.slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const decoded=await new OfflineAudioContext(2,1,sampleRate).decodeAudioData(bytes).catch(()=>{throw Error('Could not decode this WAV. Export an uncompressed PCM copy.');});
  const lengthMs=Math.floor(duration*200+.00001)*5;
  const frames=Math.round(lengthMs/1000*sampleRate);
  const pcm=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i).slice(0,frames));
  let peak=0;
  for(const ch of pcm)for(const value of ch){
    if(!Number.isFinite(value))throw Error('This WAV contains invalid audio samples.');
    peak=Math.max(peak,Math.abs(value));
  }
  if(peak<.00001)throw Error('This WAV is silent. Choose a sound with an audible strike.');
  const gain=Math.min(1,.60/peak);
  for(const ch of pcm)for(let i=0;i<ch.length;i++)ch[i]*=gain;
  if(pcm.length===1)pcm.push(pcm[0]);
  return {lengthMs,channels:pcm,reference};
}
