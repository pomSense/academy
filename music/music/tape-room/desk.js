import {readInstrument} from './device-sound.js';
import {tempoClock} from '../tempo-map.js';
import {padPerformance} from './performance.js';
import {
  blankEdit,
  blankTape,
  evaluateTake,
  goodCuts,
  reels,
  sourceOf, lengthOf, originalSpec,
  tapeReceipt,
} from './model.js';
import { playCut, sourcePCM, tapeClip } from './sound.js';
import { wav, renderSong } from '../audio.js';
import { beatsIn } from '../meter.js';

const base = new URL('./', import.meta.url);
export function tapeDesk(host, { score, current, soundShelf, save, mutate, record, download, stopOther, quiet = () => false }) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('style.css', base);
  host.insertAdjacentHTML(
    'beforeend',
    `<div class="tape-controls">
    <figure class="tape-scene"><img alt="A mallet instrument and reel-to-reel recorder in a lamplit glasshouse by the lake." src="${new URL('glasshouse.webp', base)}"><div class="tape-mechanism" aria-hidden="true"><i><b></b></i><i><b></b></i></div><button class="tape-scene-play" data-scene-play aria-label="Play the instrument on the workbench">▶</button><figcaption><span>Source reel</span><strong data-reel-title></strong></figcaption></figure>
    <label>Source reel <select aria-label="Source reel" data-reel><option value="glass">Under glass</option><option value="rain">After the shower</option></select></label>
    <div class="tape-original"><h3>Make your own instrument</h3>
    <p>Bring a short recording with four different sounds. Your audio stays on this device. Keep the WAV alongside your editable score for use on another device.</p>
    <small>Mono or stereo PCM WAV · 0.32–12 seconds · up to 10 MB</small>
    <div class="tape-tools"><label class="tape-file-button">Choose a local WAV<input type="file" accept=".wav,.wave,audio/wav,audio/wave" data-original-file></label>
    <button data-forget-sound hidden>Remove local sound</button></div>
    <div data-replace-instrument hidden><p>Replace this bar’s original instrument and start with fresh slices and an empty part?</p>
    <button data-keep-instrument>Keep current instrument</button> <button data-use-instrument>Use new instrument</button></div>
    <div data-forget-confirm hidden><p>Remove this sound from this device? Its slices and recorded timing stay in the score.</p>
    <button data-keep-sound>Keep audio</button> <button data-delete-sound>Remove audio from this device</button></div>
    <p role="status" data-original-status></p>
    <details data-device-library><summary>Recordings on this device</summary><p data-sound-count></p>
    <button data-purge-sounds>Remove all saved recordings for this project from this device</button>
    <div data-purge-confirm hidden><p>This removes the audio for every version, including replaced recordings. Your splice positions, timing and score stay editable.</p>
    <button data-keep-project>Keep recordings</button> <button data-delete-project-audio>Remove all project audio</button></div>
    </details></div>
    <p>Listen for four strikes. Drag a line on the waveform into the quiet just before a strike to keep its attack.</p>
    <div class="tape-tools"><button data-source>Hear the source reel</button><button data-stop disabled>Stop tape</button></div>
    <div class="tape-wave"><canvas role="img" aria-label="Source waveform and four cut regions"></canvas><i data-head hidden></i></div>
    <div class="tape-trims"><label>Splice marker <select aria-label="Splice marker" data-marker><option value="1">1 · between A and B</option><option value="2">2 · between B and C</option><option value="3">3 · between C and D</option></select></label>
    <input aria-label="Drag splice marker" type="range" min="80" max="2320" step="5" data-range>
    <label>Marker position in milliseconds <input type="number" min="80" max="2320" step="5" data-ms></label><button data-set>Set marker</button></div>
    <div class="tape-pads" role="group" aria-label="Audition slices"></div>
    <section class="tape-performance" aria-label="Live sample performance"></section>
    <h3>Build a loop</h3><p data-meter></p><div class="tape-steps" role="group" aria-label="Tape sequence"></div>
    <div class="tape-tools"><button data-play>Play my tape loop</button><button data-mix>Hear my full arrangement</button><button data-wave-export data-academy-export="wav">Export tape loop WAV</button></div>
    <p>The active reel plays through this section’s drums in your song and its WAV mix. MIDI carries your written notes.</p>
    <h3>Producer brief</h3><p data-brief></p><div class="tape-tools"><button data-check>Check the producer brief</button><button data-clue>Show a cutting clue</button></div>
    <p data-hint></p><p role="status" data-tape-status></p><ol data-checks aria-label="Producer checks"></ol></div>`,
  );
  host.append(css);
  const el = (k) => host.querySelector('[data-' + k + ']'),
    wave = host.querySelector('canvas'),
    pads = host.querySelector('.tape-pads'),
    slots = host.querySelector('.tape-steps');
  const count = beatsIn(score),
    fresh = blankTape(count);
  let ticket = 0,
    frame = 0,
    ctx,
    activeSound,
    disposed = false,
    saving = false,
    previousSection,
    drag,
    previewMs, performer, padBus;
  const padNodes=new Set(), emptyWave=new Float32Array(0);
  let importTicket=0, shownReference, finishReplacement;
  function resolveReplacement(decision=false){
    if(!finishReplacement)return;
    el('replace-instrument').hidden=true;
    finishReplacement(decision);finishReplacement=undefined;
  }
  function askToReplace(){
    el('replace-instrument').hidden=false;
    el('keep-instrument').focus();
    return new Promise(resolve=>{finishReplacement=resolve;});
  }
  const originalReady=()=>Boolean(soundShelf.get(tape().original));
  const source=()=>sourceOf(tape());
  const duration=()=>lengthOf(source());
  const setOriginalStatus=message=>{el('original-status').textContent=message;};
  function resumeOriginal(){
    const ref=tape().original;
    if(shownReference===ref?.id)return;
    shownReference=ref?.id;
    if(!ref){setOriginalStatus('');return;}
    if(originalReady()){setOriginalStatus('Original sound ready on this device.');return;}
    setOriginalStatus('Opening the sound on this device…');
    soundShelf.load(ref).then(()=>{
      if(disposed || tape().original?.id!==ref.id)return;
      setOriginalStatus(originalReady() ? 'Original sound ready on this device.' :
        'Choose the original WAV to hear these slices. Your timing and splice positions are saved.');
      refresh();
    }).catch(()=>{if(!disposed && tape().original?.id===ref.id)setOriginalStatus('Local sound storage is unavailable. Reopen this desk and try again.');});
  }
  const barBeat=()=>Math.max(0,score.song.indexOf(current().id))*count;
  function endPads() {
    if (!padBus)return;
    const old=padBus, now=ctx.currentTime, end=now+.009;
    padBus=null; old.gain.cancelScheduledValues(now);old.gain.setTargetAtTime(0,now,.002);
    for(const node of padNodes)node.stop(end);
    padNodes.clear();
    setTimeout(()=>old.disconnect(),24);
  }
  async function monitorPad(slice,velocity,backing=false) {
    if (quiet())return;
    const id=ticket;
    try {
      if(tape().reel==='original')await soundShelf.load(tape().original);
      if(id!==ticket || (tape().reel==='original' && !originalReady()))return;
      ctx ??= new AudioContext();
      if(ctx.state!=='running')await ctx.resume();
      if(disposed || !host.open || id!==ticket || quiet())return;
      padBus ??= ctx.createGain();
      padBus.connect(ctx.destination);
      const now=ctx.currentTime;
      function hit(part,when,limit,level){
        const n=playCut(ctx,padBus,source(),edit().cuts,part,when,limit,level);
        if(n){padNodes.add(n);n.addEventListener('ended',()=>padNodes.delete(n),{once:true});}
      }
      if(backing){
        const clock=tempoClock(score,barBeat());
        edit().pattern.forEach((part,i)=>{
          const at=clock.seconds(i/2);hit(part,now+at,clock.seconds((i+1)/2)-at,.84);
        });
      }
      hit(slice,now,duration()/1000,.84*velocity/100);
    } catch {status('The speakers are unavailable. Pad timing and editing still work.');}
  }
  const tape = () => current().tape || fresh,
    edit = () => tape().reels[tape().reel],
    spec = () => tape().reel==='original' ? originalSpec : reels[tape().reel];
  const status = (text) => {
    el('tape-status').textContent = text;
  };
  function change(fn) {
    if (saving) return;
    stop();
    mutate(() => {
      if (!current().tape) current().tape = structuredClone(fresh);
      fn(current().tape);
    });
    status('');
    refresh();
  }
  function stop() {
    ticket++;
    performer?.cancel();
    endPads();
    cancelAnimationFrame(frame);
    if (activeSound) {
      // A stopped or replaced audition may be midway through a loud waveform.
      // Release the output briefly rather than cutting that sample to silence.
      const { node, gain } = activeSound;
      activeSound = null;
      const now = ctx.currentTime,
        end = now + 0.01;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, end);
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
      };
      node.stop(end);
    }
    host.dataset.playing = 'false';
    el('stop').disabled = true;
    el('head').hidden = true;
    for (const slot of slots.children) delete slot.dataset.sounding;
  }
  function selectMarker(which) {
    if (which === edit().marker) return;
    if (!current().tape) current().tape = structuredClone(fresh);
    edit().marker = which;
    // A selection follows the reel on this score but adds no musical undo step.
    void save();
  }
  function range() {
    const marker = edit().marker;
    const cuts = edit().cuts,
      bounds = [0, ...cuts, duration()];
    return [bounds[marker - 1] + 80, bounds[marker + 1] - 80];
  }
  function setCut(ms) {
    const marker = edit().marker;
    const cuts = [...edit().cuts];
    cuts[marker - 1] = ms;
    if (!goodCuts(cuts,duration())) {
      const [a, b] = range();
      el('ms').value = String(edit().cuts[marker - 1]);
      status('This splice must stay between ' + a + ' and ' + b + ' ms, in steps of 5.');
      return;
    }
    if (cuts[marker - 1] !== edit().cuts[marker - 1])
      change(() => {
        edit().cuts = cuts;
      });
  }
  const colors = ['#9be5cf', '#81c1ed', '#f1c47f', '#df9ec6'];
  function draw() {
    const marker = edit().marker;
    if (!host.open) return;
    const width = Math.round(wave.getBoundingClientRect().width * devicePixelRatio);
    if (width < 1) return;
    const h = Math.round(105 * devicePixelRatio);
    wave.width = width;
    wave.height = h;
    const painter = wave.getContext('2d'),
      reelLength=duration(),
      data = sourcePCM(source())?.[0] || emptyWave,
      edges = [0, ...edit().cuts, reelLength];
    if (previewMs != null) edges[marker] = previewMs;
    painter.fillStyle = '#112a35';
    painter.fillRect(0, 0, width, h);
    for (let x = 0; x < width; x++) {
      const first = Math.floor((x * data.length) / width),
        last = Math.ceil(((x + 1) * data.length) / width);
      let lo = 0,
        hi = 0;
      for (let i = first; i < last; i++) {
        lo = Math.min(lo, data[i]);
        hi = Math.max(hi, data[i]);
      }
      const k = edges.findIndex((t) => t > (x * reelLength) / width) - 1;
      painter.fillStyle = colors[Math.max(0, k)];
      painter.fillRect(x, h * 0.53 - hi * h * 0.84, 1, Math.max(1, (hi - lo) * h * 0.84));
    }
    for (let i = 0; i < 4; i++) {
      const x = (edges[i] * width) / reelLength;
      painter.fillStyle = '#112a35';
      painter.fillRect(x+2, h*.045, h*.21, h*.22);
      painter.fillStyle = colors[i];
      painter.font = 'bold ' + Math.round(h * 0.14) + 'px system-ui';
      painter.fillText('ABCD'[i], x + 5, h * 0.22);
      if (i) {
        painter.fillStyle = i === marker ? '#fff' : '#729098';
        painter.fillRect(x - 1, 0, i === marker ? 3 : 1, h);
      }
    }
    wave.setAttribute(
      'aria-label',
      'Four source slices. ' + (spec().attacks ? 'Attacks at '+spec().attacks.join(', ')+' milliseconds. ' : '') +
        'Splices at ' +
        edges.slice(1, -1).join(', ') +
        ' milliseconds.',
    );
  }
  function refresh() {
    if (disposed) return;
    if (previousSection !== current()) {
      stop();
      resolveReplacement();
      previousSection = current();
    }
    const sheet = edit(),
      marker = sheet.marker,
      id = tape().reel;
    resumeOriginal();
    const select=el('reel'), option=select.querySelector('option[value="original"]');
    if(tape().original && !option)select.add(new Option(originalSpec.title,'original'));
    else if(!tape().original && option)option.remove();
    const local=id==='original', missing=local && !originalReady();
    el('forget-sound').hidden=!local || missing;
    if(!local || missing)el('forget-confirm').hidden=true;
    el('reel').value = id;
    el('reel-title').textContent = spec().title;
    el('marker').value = String(marker);
    const [low, high] = range();
    Object.assign(el('range'), { min: low, max: high, value: sheet.cuts[marker - 1] });
    Object.assign(el('ms'),{min:low,max:high,value:sheet.cuts[marker-1]});
    el('brief').textContent = local ? 'Move a splice to the start of a sound. Play each pad separately, then record how you want the four sounds to answer one another.' : spec().brief;
    el('check').hidden=el('clue').hidden=local;
    el('source').disabled=el('scene-play').disabled=el('mix').disabled=missing;
    for(const button of pads.children)button.disabled=missing;
    el('hint').textContent = sheet.hint ? spec().clue : '';
    el('meter').textContent =
      current().name +
      ' · ' +
      score.tempo +
      ' BPM · two pulses per beat. Choose any slice forward, in reverse, or at rest.';
    Array.from(pads.children).forEach((pad, i) => {
      pad.textContent = 'ABCD'[i] + ' · ' + spec().colors[i];
      pad.setAttribute('aria-label', 'Hear ' + pad.textContent);
    });
    Array.from(slots.querySelectorAll('select')).forEach(
      (s, i) => (s.value = String(sheet.pattern[i])),
    );
    performer?.refresh();
    host.querySelector('.tape-performance').inert=saving || missing;
    const empty = !sheet.pattern.some(Boolean) && !sheet.hits?.length;
    el('play').disabled = el('wave-export').disabled = empty || missing;
    el('check').disabled = !sheet.pattern.some(Boolean) || saving;
    el('clue').disabled = sheet.hint || saving;
    for (const control of host.querySelectorAll('select,input,[data-set]'))
      if(!control.closest('.tape-performance'))control.disabled = saving;
    el('original-file').disabled=saving || soundShelf.retired;
    el('purge-sounds').disabled=soundShelf.retired;
    el('checks').replaceChildren(
      ...sheet.checks.map((c, i) => {
        const li = document.createElement('li');
        const feedback = evaluateTake(id, c.take);
        li.textContent =
          (c.hint ? 'With a clue' : i ? 'Revision' : 'First try') +
          ' · ' +
          (feedback ? 'Try again. ' + feedback : 'Matched the brief.') +
          (c.sent ? '' : ' Waiting to save.');
        return li;
      }),
    );
    draw();
  }
  async function audition(mode, which = 1) {
    stopOther();
    stop();
    if(quiet()){status('Quiet mode is on. Your sequence and waveform are available.');return;}
    const run = ticket,
      sheet = structuredClone(edit()),
      reel = source();
    try {
      ctx ??= new AudioContext();
      await ctx.resume();
      if(typeof reel==='object')await soundShelf.load(reel);
      if(disposed || run!==ticket)return;
      const clip =
        mode === 'song'
          ? await renderSong(structuredClone(score))
          : await tapeClip(reel, sheet, mode, score, which, barBeat());
      if (disposed || run !== ticket || !host.open) return;
      const node = ctx.createBufferSource(),
        gain = ctx.createGain();
      node.buffer = clip;
      node.connect(gain).connect(ctx.destination);
      activeSound = { node, gain };
      const start = ctx.currentTime,
        reelLength=lengthOf(reel), edges = [0, ...sheet.cuts, reelLength],
        clock = tempoClock(score, barBeat());
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
        if (run === ticket) {
          activeSound = null;
          stop();
          status('Playback finished.');
        }
      };
      node.start();
      host.dataset.playing = 'true';
      el('stop').disabled = false;
      status(
        mode === 'song'
          ? 'Playing your whole arrangement.'
          : mode === 'source'
            ? 'Playing the original reel.'
            : mode === 'slice'
              ? 'Playing ' + 'ABCD'[which - 1] + ' · ' + spec().colors[which - 1] + '.'
              : 'Playing your sequence.',
      );
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function follow() {
        if (run !== ticket) return;
        const time = ctx.currentTime - start,
          pulse = Math.min(sheet.pattern.length - 1, Math.floor(clock.beatAt(time) * 2)),
          slice = sheet.pattern[pulse];
        let ms =
          mode === 'source'
            ? time * 1000
            : mode === 'slice'
              ? edges[which - 1] + time * 1000
              : null;
        if (mode === 'loop') {
          Array.from(slots.children).forEach((cell, i) => {
            if (i === pulse) cell.dataset.sounding = 'true';
            else delete cell.dataset.sounding;
          });
          if (slice) {
            const i = Math.abs(slice) - 1,
              offset = Math.min((time - clock.seconds(pulse / 2)) * 1000, edges[i + 1] - edges[i]);
            ms = slice < 0 ? edges[i + 1] - offset : edges[i] + offset;
          }
        }
        el('head').hidden = ms === null || reduced;
        if (ms !== null) el('head').style.left = 100 * Math.min(1, ms / reelLength) + '%';
        frame = requestAnimationFrame(follow);
      }
      follow();
    } catch {
      if (run === ticket) {
        stop();
        status('Audio could not start. Your waveform and edits are available.');
      }
    }
  }
  async function check() {
    if (saving) return;
    if(!record){
      stop();status(evaluateTake(tape().reel, edit()) || 'Both the attack and the reply match. Try the other reel.');
      return;
    }
    stop();
    const sheet = edit(),
      id = tape().reel;
    let last = sheet.checks.at(-1);
    const snapshot = { cuts: [...sheet.cuts], pattern: [...sheet.pattern] };
    if (
      !last ||
      JSON.stringify(last.take) !== JSON.stringify(snapshot) ||
      last.hint !== sheet.hint
    ) {
      if (sheet.checks.length >= 12) {
        status('Your twelve checks are saved. You can keep composing.');
        return;
      }
      last = { id: crypto.randomUUID(), take: snapshot, hint: sheet.hint, sent: false };
      sheet.checks.push(last);
    }
    saving = true;
    refresh();
    try {
      if (!(await save())) throw Error();
      for (const entry of sheet.checks.filter((c) => !c.sent)) {
        const receipt = tapeReceipt(score, 'tape-room', entry.id);
        if (!receipt) throw Error();
        await record({
          id: entry.id,
          skill: receipt.skill,
          outcome: receipt.outcome,
          itemId: 'tape-room',
        });
        entry.sent = true;
      }
      await save();
      if (!disposed)
        status(
          evaluateTake(id, snapshot) || 'Both the attack and the reply match. Try the other reel.',
        );
    } catch {
      if (!disposed) status('Your journal update is waiting. Check again to retry.');
    } finally {
      saving = false;
      refresh();
    }
  }
  performer=padPerformance(host.querySelector('.tape-performance'),{
    edit,spec,count,length:duration,samples:()=>sourcePCM(source())?.[0] || emptyWave,clock:()=>tempoClock(score,barBeat()),change,
    prepare(){stopOther();stop();},preview(slice,velocity,backing){stopOther();void monitorPad(slice,velocity,backing);},stopSound:endPads,
  });
  for (let i = 1; i <= 4; i++) {
    const b = document.createElement('button');
    b.onclick = () => audition('slice', i);
    pads.append(b);
  }
  for (let i = 0; i < count * 2; i++) {
    const cell = document.createElement('label'),
      name = document.createElement('span');
    name.textContent = i % 2 ? '&' : String(1 + Math.floor(i / 2));
    const s = document.createElement('select');
    s.setAttribute('aria-label', 'Cut on pulse ' + (i + 1));
    s.add(new Option('Rest', '0'));
    for (let k = 1; k <= 4; k++)
      for (const sign of [1, -1]) {
        const label = 'ABCD'[k - 1],
          option = new Option(label + (sign === -1 ? ' ↶' : ' →'), String(k * sign));
        option.setAttribute('aria-label', label + (sign === -1 ? ' reversed' : ' forward'));
        s.add(option);
      }
    s.onchange = () =>
      change(() => {
        edit().pattern[i] = Number(s.value);
      });
    cell.append(name, s);
    slots.append(cell);
  }
  el('reel').onchange = () => {
    const key = el('reel').value;
    resolveReplacement();importTicket++;el('forget-confirm').hidden=true;
    change((t) => {
      t.reels[key] ??= blankEdit(key, count);
      t.reel = key;
    });
  };
  el('original-file').onchange=async()=>{
    const input=el('original-file'), file=input.files[0];
    input.value='';
    if(!file)return;
    resolveReplacement();
    const turn=++importTicket, section=current(), initial=tape().original;
    const recovering=initial && tape().reel==='original' && !originalReady();
    const currentImport=()=>!disposed && turn===importTicket && current()===section && host.open;
    stopOther();stop();setOriginalStatus('Reading your sound on this device…');
    try {
      const stamp=await soundShelf.stamp();
      const {channels,lengthMs,reference}=await readInstrument(file);
      if(!currentImport())return;
      if(recovering && lengthMs!==initial.lengthMs)throw Error('This sound’s length does not match. Choose the original WAV to keep your slices.');
      const previousId=initial ? await reference(initial.id.split('.')[0]) : null;
      if(!currentImport())return;
      if(recovering && previousId!==initial.id)throw Error('This is a different recording. Choose the original WAV for these saved slices.');
      const sameSource=Boolean(initial && previousId===initial.id);
      if(initial && !sameSource){
        const approved=await askToReplace();
        if(!currentImport())return;
        if(!approved){
          setOriginalStatus(originalReady() ? 'Original sound ready on this device.' : 'Your existing slices are saved.');
          el('original-file').focus();return;
        }
      }
      const ref=sameSource ? initial : {id:await reference(),lengthMs};
      if(!currentImport())return;
      await soundShelf.remember(ref,channels,stamp);
      if(!currentImport())return;
      change(t=>{
        t.original=ref;
        if(!sameSource)t.reels.original=blankEdit('original',count,lengthMs);
        t.reel='original';
      });
      setOriginalStatus('Original sound ready on this device.');void showCount();
    } catch(error) {
      if(currentImport())setOriginalStatus(error instanceof Error && error.name==='Error' ?
        error.message : 'This browser could not save the sound. Your previous instrument is still here.');
    }
  };
  async function showCount(){
    if(!el('device-library').open)return;
    try{const n=await soundShelf.count();if(!disposed)el('sound-count').textContent=n+' saved '+(n===1?'recording':'recordings')+' for this project on this device.';}
    catch{if(!disposed)el('sound-count').textContent='The number of saved recordings is unavailable.';}
  }
  el('device-library').addEventListener('toggle',showCount);
  el('purge-sounds').onclick=()=>{
    resolveReplacement();stopOther();stop();el('purge-confirm').hidden=false;el('keep-project').focus();
  };
  el('keep-project').onclick=()=>{el('purge-confirm').hidden=true;el('purge-sounds').focus();};
  el('delete-project-audio').onclick=async()=>{
    try {
      await soundShelf.clear();
      if(disposed)return;
      el('purge-confirm').hidden=true;el('purge-sounds').focus();await showCount();
    }catch{if(!disposed)setOriginalStatus('Could not remove the project audio. Please try again.');}
  };
  const unsubscribe=soundShelf.subscribe(change=>{
    if(disposed)return;
    const relevant=!change.id || change.id===tape().original?.id;
    importTicket++;resolveReplacement();
    if(relevant) {
      stop();el('forget-confirm').hidden=true;
      if(change.retired)setOriginalStatus('This learner or composition was removed. Choose another composition to add a recording.');
      else if(tape().original)setOriginalStatus('Choose the original WAV to hear these slices. Your timing and splice positions are saved.');
      else setOriginalStatus('Project audio removed from this device.');
    }
    refresh();void showCount();
  });
  el('keep-instrument').onclick=()=>resolveReplacement(false);
  el('use-instrument').onclick=()=>resolveReplacement(true);
  el('forget-sound').onclick=()=>{
    resolveReplacement();
    stopOther();stop();el('forget-confirm').hidden=false;el('keep-sound').focus();
  };
  el('keep-sound').onclick=()=>{el('forget-confirm').hidden=true;el('forget-sound').focus();};
  el('delete-sound').onclick=async()=>{
    const ref=tape().original;
    stopOther();stop();importTicket++;
    try{
      await soundShelf.forget(ref);
      if(disposed || tape().original?.id!==ref.id)return;
      refresh();setOriginalStatus('Choose the original WAV to hear these slices. Your timing and splice positions are saved.');
      el('original-file').focus();
    }catch{if(!disposed)setOriginalStatus('This browser could not remove the sound. Try again.');}
  };
  el('marker').onchange = () => {
    selectMarker(Number(el('marker').value));
    refresh();
  };
  function preview(ms) {
    previewMs = ms;
    el('ms').value = String(ms);
    el('range').value = String(ms);
    draw();
  }
  function moveMarker(e) {
    const box = wave.getBoundingClientRect(),
      raw = ((e.clientX - box.left) * duration()) / box.width;
    const [lo, hi] = range();
    preview(Math.max(lo, Math.min(hi, Math.round(raw / 5) * 5)));
  }
  wave.onpointerdown = (e) => {
    if (saving || !e.isPrimary || e.button !== 0) return;
    const box = wave.getBoundingClientRect(),
      ms = ((e.clientX - box.left) * duration()) / box.width;
    selectMarker(
      edit().cuts.reduce(
        (nearest, cut, i, all) => (Math.abs(cut - ms) < Math.abs(all[nearest] - ms) ? i : nearest),
        0,
      ) + 1,
    );
    stop();
    refresh();
    drag = e.pointerId;
    wave.setPointerCapture(drag);
    moveMarker(e);
  };
  wave.onpointermove = (e) => {
    if (e.pointerId === drag) moveMarker(e);
  };
  wave.onpointerup = (e) => {
    if (e.pointerId !== drag) return;
    moveMarker(e);
    const final = previewMs;
    drag = null;
    previewMs = null;
    setCut(final);
    refresh();
  };
  wave.onlostpointercapture = () => {
    if (drag != null) {
      drag = null;
      previewMs = null;
      refresh();
    }
  };
  el('range').oninput = () => preview(Number(el('range').value));
  el('range').onchange = () => {
    previewMs = null;
    setCut(Number(el('range').value));
  };
  el('set').onclick = () => setCut(el('ms').valueAsNumber);
  el('scene-play').onclick = el('source').onclick = () => audition('source');
  el('mix').onclick = () => audition('song');
  el('play').onclick = () => audition('loop');
  el('stop').onclick = () => {
    stop();
    status('Tape stopped.');
  };
  el('wave-export').onclick = async () => {
    const sheet = structuredClone(edit()),
      reel = source();
    try {
      const run=ticket;
      if(typeof reel==='object')await soundShelf.load(reel);
      if(disposed || run!==ticket)return;
      const clip = await tapeClip(reel, sheet, 'loop', score, 1, barBeat());
      if (!disposed && run===ticket) {
        download(wav(clip), score.title + ' — ' + (typeof reel==='object' ? originalSpec.title : reels[reel].title), 'wav');
        status('Exported the current tape loop in stereo.');
      }
    } catch {
      status('The audio export could not finish. Your edits are saved.');
    }
  };
  el('check').onclick = check;
  el('clue').onclick = () =>
    change(() => {
      edit().hint = true;
    });
  for (const b of host.querySelectorAll('button,select,input')) b.tabIndex = 0;
  host.firstElementChild.addEventListener('click', () => {
    if (host.open) stop();
  });
  host.addEventListener('toggle', () => {
    if (host.open) refresh();
    else {importTicket++;resolveReplacement();stop();}
  });
  const observer = new ResizeObserver(draw);
  observer.observe(wave);
  const hide = () => {
    if (document.hidden) stop();
  };
  document.addEventListener('visibilitychange', hide);
  refresh();
  return {
    refresh,
    stop,
    close() {
      disposed = true;unsubscribe();
      resolveReplacement();stop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', hide);
      if (ctx) setTimeout(() => void ctx.close().catch(() => {}), 25);
    },
  };
}
