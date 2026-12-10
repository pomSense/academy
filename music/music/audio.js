import { tempoClock } from './tempo-map.js';
import {prepareOriginals} from './tape-room/device-sound.js';
import {soundEdit, sourceOf} from './tape-room/model.js';
import {playCut} from './tape-room/sound.js';
import { soundingNotes } from './pedal.js';
import { applyEnvelope } from './envelope.js';
import { beatsIn, stepsIn } from './meter.js';
import { levelAt } from './automation.js';
import { CHORDS, PPQ, TRACKS, trackPan, gridTick, pitchedEvents, drumEvents } from './score.js';
const noiseBuffers = new WeakMap();
function offset(p, step) {
  return (gridTick(p, step) * 60) / (p.tempo * PPQ);
}
function noise(ctx) {
  if (noiseBuffers.has(ctx)) return noiseBuffers.get(ctx);
  const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.4),
      ctx.sampleRate,
    ),
    data = buffer.getChannelData(0);
  let seed = 137;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  noiseBuffers.set(ctx, buffer);
  return buffer;
}
function output(ctx, destination = ctx.destination) {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.ratio.value = 6;
  compressor.connect(destination);
  return compressor;
}
export function voice(
  ctx, bus, pitch, start, duration, level, timbre, pan,
  shape = null, fingerDuration = duration,
) {
  if (level <= 0) return;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
  osc.type =
    {
      keys: 'triangle',
      bell: 'sine',
      reed: 'sawtooth',
      pad: 'triangle',
      bass: 'sine',
    }[timbre] || 'triangle';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = timbre === 'reed' ? 1000 : 3600;
  osc.connect(filter).connect(gain);
  if (pan == null) gain.connect(bus);
  else {
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    gain.connect(stereo).connect(bus);
  }
  osc.start(start);
  if (shape) {
    const lift = applyEnvelope(gain.gain, start, duration, level, shape);
    const release = (at) => osc.stop(lift(at) + 0.005);
    if (duration != null) release(start + duration);
    return () => release(ctx.currentTime);
  }
  const attack = timbre === 'pad' ? 0.045 : 0.008;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, level),
    start + (fingerDuration == null ? attack : Math.min(attack, fingerDuration / 2)),
  );
  const keyEnd = start + (fingerDuration ?? 0.24);
  const end = start + (duration ?? 0.24);
  const heldLevel = Math.max(0.00015, level * (timbre === 'bell' ? 0.12 : 0.62));
  gain.gain.exponentialRampToValueAtTime(heldLevel, keyEnd);
  // Changing the pedal cannot change the attack or decay before the finger lifts.
  if (end > keyEnd) {
    const pedalTail = heldLevel * Math.exp(-(end - keyEnd) / 1.8);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.00015, pedalTail), end);
  }
  function release(at) {
    if (duration == null) {
      if (typeof gain.gain.cancelAndHoldAtTime === 'function')
        gain.gain.cancelAndHoldAtTime(at);
      else {
        gain.gain.cancelScheduledValues(at);
        gain.gain.setValueAtTime(Math.max(0.0002, gain.gain.value), at);
      }
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    osc.stop(at + 0.13);
  }
  if (duration != null) release(end);
  return () => release(ctx.currentTime);
}
function countBeat(ctx, bus, step, at) {
  if (step % 4 !== 0) return;
  // Short, damped wood resonances keep the reference below a hand clap. Beat
  // one changes register as well as strength, so the bar survives quiet mixing.
  const downbeat = step === 0;
  const fundamental = downbeat ? 650 : 480;
  const level = downbeat ? 0.043 : 0.032;
  for (const [ratio, weight, decay] of [[1, 1, 0.065], [2.38, 0.31, 0.033]]) {
    const mode = ctx.createOscillator(), gain = ctx.createGain();
    mode.frequency.value = fundamental * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * weight, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.00001, at + decay);
    gain.gain.linearRampToValueAtTime(0, at + decay + 0.002);
    mode.connect(gain).connect(bus);
    mode.onended = () => { mode.disconnect(); gain.disconnect(); };
    mode.start(at);
    mode.stop(at + decay + 0.002);
  }
}

// A finger-plucked string loses its upper partials first. Drive the existing
// bass mixer with a woody attack and a lingering fundamental on duet sections.
function pizzicato(ctx,bus,pitch,at,duration,level) {
  if(level<=0)return;
  const frequency=440*2**((pitch-69)/12);
  for(const [multiple,weight,decay] of [[1,.71,.62],[2,.34,.33],[3,.22,.17],[4,.13,.095],[6,.07,.055]]) {
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.setValueAtTime(frequency*multiple*1.006,at);
    osc.frequency.exponentialRampToValueAtTime(frequency*multiple,at+.04);
    const ring=Math.min(duration,decay),lift=at+Math.max(.009,ring);
    gain.gain.setValueAtTime(.00001,at);
    gain.gain.exponentialRampToValueAtTime(Math.max(.00002,level*weight),at+.005);
    gain.gain.exponentialRampToValueAtTime(Math.max(.00002,level*weight*.18),lift);
    gain.gain.exponentialRampToValueAtTime(.00001,lift+.055);
    osc.connect(gain).connect(bus);osc.start(at);osc.stop(lift+.06);
  }
}
function drum(ctx, bus, which, start, level) {
  if (level <= 0) return;
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  const decay = [0.22, 0.14, 0.07, 0.14][which],
    amp = [0.54, 0.29, 0.13, 0.59][which] * level;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), start + 0.003);
  if (which === 3) {
    // A clap has several close palm contacts. Give those contacts a body the
    // player can follow beside the kick without turning up the whole kit.
    for (const [time, strength] of [[0.009, 0.2], [0.014, 0.86], [0.020, 0.26], [0.026, 0.68]]) {
      gain.gain.linearRampToValueAtTime(amp * strength, start + time);
    }
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  pan.pan.value = [0, -0.13, 0.25, 0.12][which];
  gain.connect(pan).connect(bus);
  if (which === 0) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, start);
    o.frequency.exponentialRampToValueAtTime(43, start + 0.15);
    o.connect(gain);
    o.start(start);
    o.stop(start + decay);
  } else {
    const n = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    n.buffer = noise(ctx);
    filter.type = which === 2 ? 'highpass' : 'bandpass';
    filter.frequency.value = which === 2 ? 6900 : which === 1 ? 2050 : 1300;
    filter.Q.value = 0.7;
    n.connect(filter).connect(gain);
    n.start(start);
    n.stop(start + decay);
    if (which === 1)
      voice(ctx, bus, 51, start, 0.045, 0.06 * level, 'bass', -0.1);
  }
}
const lanesFor = (p, s) => ({
  melody: soundingNotes(pitchedEvents(p, s, 'melody'), s.pedal),
  bass: pitchedEvents(p, s, 'bass'),
  drums: drumEvents(p,s),
});
function trackBuses(ctx, bus, score, solo = null) {
  return Object.fromEntries(TRACKS.map(track => {
    const input = ctx.createGain(), position = ctx.createStereoPanner();
    const audition=ctx.createGain();
    audition.gain.value = !solo || solo===track ? 1 : 0;
    position.pan.value = trackPan(track,score.mix[track].pan) / 100;
    input.connect(position).connect(audition).connect(bus);
    return [track,{input,position,audition}];
  }));
}
// With speaker interpretation, Web Audio downmixes stereo to (L+R)/2 before
// duplicating that single channel at a stereo destination.
function monitorBus(ctx, mono) {
  const node = ctx.createGain();
  node.channelCountMode = 'explicit';
  node.channelCount = mono ? 1 : 2;
  node.channelInterpretation = 'speakers';
  node.connect(ctx.destination);
  return node;
}
// Scheduling each segment on a shared track gain also changes notes that are
// already ringing. Note velocity and articulation stay inside this gain stage.
function scheduleGains(buses,p,bar,step,start,clock) {
  const tick = gridTick(p,step)/PPQ, next=gridTick(p,step+1)/PPQ;
  const at = bar * beatsIn(p) + tick, end = bar * beatsIn(p) + next;
  for (const track of TRACKS) {
    const points=bar < 0 ? null : p.automation?.[track];
    if(!buses[track])continue;
    const gain=buses[track].input.gain;
    gain.setValueAtTime(levelAt(points,at)/100,start);
    gain.linearRampToValueAtTime(levelAt(points,end)/100,start+clock.seconds(end)-clock.seconds(at));
  }
}
function schedule(ctx, bus, p, s, step, start, lanes, buses, clock, bar) {
  const left = gridTick(p,step), right = gridTick(p,step+1);
  const origin = Math.max(0,bar) * beatsIn(p) * PPQ;
  const timeAt = tick => clock.atTick(origin+tick);
  const noteStart = tick => start + timeAt(tick) - timeAt(left);
  const span = (tick,length) => timeAt(tick+length)-timeAt(tick);
  const level = (t) => (p.mix[t].mute ? 0 : p.mix[t].level / 100);
  for (const t of ['melody', 'bass']) {
    for (const { tick, pitch, length, fingerLength = length, velocity } of lanes[t])
      if (tick >= left && tick < right) {
        if(t==='bass' && s.bassPerformance?.length) {
          pizzicato(ctx,buses.bass.input,pitch,noteStart(tick),span(tick,length),level(t)*.37*velocity/96);
          continue;
        }
        voice(
          ctx,
          buses[t].input,
          pitch,
          noteStart(tick),
          span(tick,length),
          (level(t) * (t === 'bass' ? 0.34 : 0.28) * velocity) / 96,
          t === 'bass' ? 'bass' : p.voice,
          null,
          t === 'melody' ? p.leadEnvelope : null,
          span(tick,fingerLength),
        );
      }
  }
  if (step % 4 === 0)
    for (const pitch of CHORDS[s.chords[step / 4]] || [])
      voice(
        ctx,
        buses.chords.input,
        pitch,
        start,
        span(left,PPQ*3.65/4),
        level('chords') * 0.107,
        'pad',
        null,
      );
  if(level('drums')>0){
    const reel = s.tape ? sourceOf(s.tape) : s.tapeAudio?.reel;
    const edit = s.tape ? s.tape.reels[s.tape.reel] : s.tapeAudio;
    if (edit && step % 2 === 0) playCut(ctx, buses.drums.input, reel, edit.cuts, edit.pattern[step / 2], start, span(left,PPQ/2), level('drums') * .84);
    for (const hit of edit?.hits || []) {
      if (hit.tick >= left && hit.tick < right)
        playCut(ctx, buses.drums.input, reel, edit.cuts, hit.slice, noteStart(hit.tick),
          span(hit.tick, beatsIn(p) * PPQ - hit.tick), level('drums') * .84 * hit.velocity / 100);
    }
  }
  for (const {tick,drum:part,velocity} of lanes.drums) {
    if (tick >= left && tick < right) {
      const at = noteStart(tick);
      drum(ctx,buses.drums.input,part,at,level('drums')*velocity/(part===2 ? 72 : 100));
    }
  }
}
// A custom lead can ring beyond the last bar. Muted leads add no frames.
function songTail(p, minimum) {
  return p.leadEnvelope && !p.mix.melody.mute && p.mix.melody.level
    ? Math.max(minimum, p.leadEnvelope.releaseMs / 1000 + 0.025)
    : minimum;
}
// Project only the scheduled notes and mix needed for the picture. Section names,
// projects, muted parts and notes after the last frame stay in the music studio.
export function songWindow(p, seconds) {
  const clock=tempoClock(p);
  const untilBeat=clock.beatAt(seconds);
  const audible=track=>!p.mix[track].mute && p.mix[track].level>0;
  const automation={};
  for (const track of TRACKS) {
    const points=p.automation?.[track];
    if (audible(track) && points?.length) {
      const end=Math.ceil(untilBeat);
      automation[track]=points.filter(point=>point.beat<end);
      automation[track].push({beat:end,level:levelAt(points,end)});
    }
  }
  const mix=Object.fromEntries(TRACKS.map(track=>[track, audible(track) ? p.mix[track] : {mute:true,level:0,pan:0}]));
  const bars=p.song.slice(0,Math.ceil(untilBeat/beatsIn(p))).map((id,bar)=>{
    const section=p.sections.find(s=>s.id===id);
    const cutoff=(untilBeat-bar*beatsIn(p))*PPQ;
    const lanes=lanesFor(p,section);
    for (const track of Object.keys(lanes))
      lanes[track]=audible(track) ? lanes[track].filter(note=>note.tick<cutoff) : [];
    // A picture soundtrack can be shared outside this learner's composition.
    // Device-only recordings stay in the music desk and its deliberate WAV export.
    const tape=audible('drums') && section.tape?.reel!=='original' ? soundEdit(section.tape) : null;
    if(tape)tape.pattern=tape.pattern.map((value,i)=>i*PPQ/2<cutoff?value:0);
    if (tape?.hits) tape.hits=tape.hits.filter(hit=>hit.tick<cutoff);
    return {lanes,...((tape?.pattern.some(Boolean) || tape?.hits?.length) && {tape}),chords:audible('chords') ? section.chords.filter((_,i)=>i*PPQ<cutoff) : [],
      plucked:lanes.bass.length>0 && Boolean(section.bassPerformance?.length)};
  });
  const frames=Math.ceil(32000*Math.min(seconds,clock.seconds(p.song.length*beatsIn(p))+songTail(p,.4)));
  return {kind:'song',frames,tempo:p.tempo,...(p.tempoPoints?.length && {tempoPoints:p.tempoPoints.filter((_,i,points)=>i===0 || points[i-1].beat<untilBeat)}),beatsPerBar:beatsIn(p),swing:p.swing,voice:p.voice,
    leadEnvelope:p.leadEnvelope,mix,automation,bars};
}
export async function renderSongWindow(p) {
  const rate=32000,ctx=new OfflineAudioContext(2,p.frames,rate),
    bus=output(ctx,monitorBus(ctx,false)),buses=trackBuses(ctx,bus,p);
  const clock=tempoClock(p);
  p.bars.forEach(({lanes,chords,plucked,tape},bar)=>{
    const section={chords,tapeAudio:tape,bassPerformance:plucked ? [true] : []};
    for(let step=0;step<stepsIn(p);step++) {
      const at=clock.seconds(bar*beatsIn(p)+gridTick(p,step)/PPQ);
      if(at>=p.frames/rate) break;
      scheduleGains(buses,p,bar,step,at,clock);
      schedule(ctx,bus,p,section,step,at,lanes,buses,clock,bar);
    }
  });
  return ctx.startRendering();
}
export async function renderSong(p, {mono = false, solo = null, tempoStartBeat = 0} = {}) {
  await prepareOriginals(p);
  const rate = 32000,
    clock = tempoClock(p,tempoStartBeat),
    frames = Math.ceil(rate * (clock.seconds(beatsIn(p) * p.song.length) + songTail(p, 0.4)));
  const ctx = new OfflineAudioContext(2, frames, rate),
    bus = output(ctx, monitorBus(ctx, mono)),
    buses = trackBuses(ctx, bus, p, solo);
  p.song.forEach((id, bar) => {
    const s = p.sections.find((s) => s.id === id);
    const lanes = lanesFor(p, s);
    for (let st = 0; st < stepsIn(p); st++) {
      const when=clock.seconds(bar*beatsIn(p)+gridTick(p,st)/PPQ);
      if (buses) scheduleGains(buses,p,bar,st,when,clock);
      schedule(ctx,bus,p,s,st,when,lanes,buses,clock,bar);
    }
  });
  return ctx.startRendering();
}
// The panel plots and plays the same short PCM buffer; no microphone or device
// output is needed to inspect a note's shape.
export async function renderLeadExample(score, example) {
  const rate = 32000, last = example.notes.at(-1);
  const release = (score.leadEnvelope?.releaseMs ?? 120) / 1000;
  const end = Math.max(example.marker + 0.12, last[0] + last[2] + release + 0.06);
  const ctx = new OfflineAudioContext(1, Math.ceil(end * rate), rate);
  for (const [at, pitch, hold] of example.notes)
    voice(ctx, ctx.destination, pitch, at, hold, 0.24, score.voice, null, score.leadEnvelope);
  return ctx.startRendering();
}
export function wav(buffer) {
  const n = buffer.length,
    raw = new ArrayBuffer(44 + 4 * n),
    v = new DataView(raw);
  const str = (at, s) => {
    for (const c of s) v.setUint8(at++, c.charCodeAt(0));
  };
  str(0, 'RIFF');
  v.setUint32(4, 36 + 4 * n, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, 4 * n, true);
  const l = buffer.getChannelData(0),
    r = buffer.getChannelData(1);
  for (let i = 0; i < n; i++) {
    v.setInt16(
      44 + i * 4,
      Math.round(32766 * Math.min(1, Math.max(-1, l[i]))),
      true,
    );
    v.setInt16(
      46 + i * 4,
      Math.round(32766 * Math.min(1, Math.max(-1, r[i]))),
      true,
    );
  }
  return new Blob([raw], { type: 'audio/wav' });
}
export function createPlayer(onStep, onEnd) {
  let ctx, monitor, liveTracks, mono = false, solo = null,
    bus,releaseGain,renderedSource,
    timer,
    animation,
    revision = 0;
  async function connect() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw Error('Audio playback is unavailable in this browser.');
    if (!ctx || ctx.state === 'closed') {
      ctx = new Audio();
      monitor = monitorBus(ctx, mono);
    }
    if (ctx.state !== 'running') await ctx.resume();
    return ctx;
  }
  function playbackBus(context, destination, compressed = true) {
    releaseGain=context.createGain();
    releaseGain.connect(destination);
    return compressed ? output(context,releaseGain) : releaseGain;
  }
  function stop() {
    revision++;
    clearInterval(timer);
    cancelAnimationFrame(animation);
    if (bus) {
      // Disconnection midway through a sample makes a hard edge at the speakers.
      // Every play owns its release so a fast replay cannot cancel the next take.
      const channel=bus, fader=releaseGain, source=renderedSource, context=ctx;
      bus=releaseGain=renderedSource=null;
      const t=ctx.currentTime, end=t+.014;
      fader.gain.setValueAtTime(1,t);
      fader.gain.linearRampToValueAtTime(.015,t+.008);
      fader.gain.linearRampToValueAtTime(0,end);
      if(source)source.stop(end);
      const finish=()=>{
        // A modal can suspend WebKit before the scheduled release completes.
        // Its audio clock has stopped, so remove this retired source before resume.
        if(context.state==='running' && context.currentTime<end){
          setTimeout(finish,16);return;
        }
        if(source && context.state!=='running')source.stop();
        source?.disconnect();
        channel.disconnect();
        if(channel!==fader)fader.disconnect();
      };
      setTimeout(finish,35);
    }
    liveTracks = null;
    onEnd();
  }
  async function play(p, { section, sectionBar, mode, loop, countOnly = false, auditionTrack, from = 0, through = stepsIn(p) }) {
    stop();
    const ticket = revision;
    const c = await connect();
    await prepareOriginals(p);
    if (ticket !== revision) return;
    bus = playbackBus(c, monitor);
    const buses = liveTracks = trackBuses(c,bus,p,auditionTrack || solo);
    let st = from,
      bar = 0,
      when = c.currentTime + 0.055,
      ending = false,
      lanes,
      laneSection,
      laneSwing;
    const clock = tempoClock(p);
    const queue = [];
    function pump() {
      while (!ending && when < c.currentTime + 0.12) {
        const id =
          mode() === 'section' ? section() : p.song[bar % p.song.length];
        const s = p.sections.find((item) => item.id === id);
        if (!s) {
          stop();
          return;
        }
        if (st === 0 || s !== laneSection || p.swing !== laneSwing) {
          lanes = lanesFor(p, s);
          laneSection = s;
          laneSwing = p.swing;
        }
        const position = mode() === 'section' ? (sectionBar?.() ?? p.song.indexOf(id)) : bar % p.song.length;
        if (countOnly) countBeat(c, bus, st, when);
        else {
          scheduleGains(buses,p,position,st,when,clock);
          schedule(c,bus,p,s,st,when,lanes,buses,clock,position);
        }
        queue.push({ time: when, step: st, songBar: mode() === 'song' ? position : null, id });
        const beat=Math.max(0,position)*beatsIn(p);
        when += clock.seconds(beat+gridTick(p,st+1)/PPQ) - clock.seconds(beat+gridTick(p,st)/PPQ);
        st++;
        if (st === through) {
          st = from;
          bar++;
          if (bar >= (mode() === 'section' ? 1 : p.song.length)) {
            if (loop()) bar = 0;
            else ending = true;
          }
        }
      }
      if (ending && c.currentTime >= when + (countOnly ? 0.15 : songTail(p, 0.15))) stop();
    }
    function draw() {
      if (ticket !== revision) return;
      let mark;
      while (queue[0]?.time <= c.currentTime) mark = queue.shift();
      if (mark) onStep(mark);
      animation = requestAnimationFrame(draw);
    }
    pump();
    timer = setInterval(pump, 25);
    draw();
    return true;
  }
  async function sample(pitches, done) {
    stop();
    const ticket = revision,
      c = await connect();
    if (ticket !== revision) return;
    bus = playbackBus(c, monitor);
    const start = c.currentTime + 0.04;
    pitches.forEach((pitch, i) =>
      voice(c, bus, pitch, start + i * 0.28, 0.2, 0.24, 'keys', 0),
    );
    timer = setInterval(() => {
      if (c.currentTime >= start + pitches.length * 0.28 + 0.12) {
        stop();
        done();
      }
    }, 35);
  }
  async function preview(pitch, timbre, pan = 0, shape = null) {
    const ticket = revision,
      c = await connect();
    if (ticket !== revision || bus) return;
    voice(
      c,
      monitor,
      pitch,
      c.currentTime + 0.005,
      0.14,
      0.11,
      timbre,
      pan / 100,
      shape,
    );
  }
  return {
    play,
    stop,
    sample,
    preview,
    warmup: connect,
    async strike(part,velocity,mix) {
      const c = await connect();
      if (c.state === 'closed' || mix.mute || !mix.level) return;
      const position = c.createStereoPanner();
      position.pan.value = trackPan('drums',mix.pan)/100;
      position.connect(monitor);
      drum(c,position,part,c.currentTime,mix.level*velocity/(100*(part===2 ? 72 : 100)));
      setTimeout(()=>position.disconnect(),500);
    },
    // Meter the post-solo signal from the real transport. Analyser taps are
    // created only when the visible stage requests them and never feed the mix.
    speakerLevels(track) {
      const lane = liveTracks?.[track];
      if (!lane || ctx.state !== 'running' || lane.audition.gain.value === 0) return null;
      if (!lane.meters) {
        const split = ctx.createChannelSplitter(2);
        lane.audition.connect(split);
        lane.meters = [0,1].map(side => {
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          split.connect(analyser, side);
          return analyser;
        });
        lane.samples = lane.meters.map(meter => new Float32Array(meter.fftSize));
      }
      lane.meters.forEach((meter, i) => meter.getFloatTimeDomainData(lane.samples[i]));
      const [l, r] = lane.samples;
      let left = 0, right = 0;
      for (let i = 0; i < l.length; i++) {
        const centre = (l[i] + r[i]) / 2;
        left += (mono ? centre : l[i]) ** 2;
        right += (mono ? centre : r[i]) ** 2;
      }
      return [Math.sqrt(left / l.length), Math.sqrt(right / r.length)];
    },
    setMono(value) {
      mono = Boolean(value);
      if (monitor) monitor.channelCount = mono ? 1 : 2;
    },
    setSolo(track) {
      solo = track;
      if(liveTracks)for(const id of TRACKS) liveTracks[id].audition.gain.setTargetAtTime(!solo || id===solo ? 1 : 0,ctx.currentTime,.008);
    },
    setPan(track, value) {
      liveTracks?.[track]?.position.pan.setTargetAtTime(value / 100, ctx.currentTime, 0.008);
    },
    async reference(buffer, onPosition) {
      stop();
      const ticket = revision, c = await connect();
      if (ticket !== revision) return false;
      // A directional reference must reach stereo speakers even during mono audition.
      bus = playbackBus(c, c.destination, false);
      const source = renderedSource = c.createBufferSource();
      source.buffer = buffer;
      source.connect(bus);
      source.onended = () => {
        if (ticket === revision) {
          renderedSource=null;
          source.disconnect();
          stop();
        }
      };
      const start = c.currentTime;
      source.start(start);
      if (onPosition) {
        const draw = () => {
          if (ticket !== revision) return;
          onPosition(Math.min(1, (c.currentTime - start) / buffer.duration));
          animation = requestAnimationFrame(draw);
        };
        draw();
      }
      return true;
    },
    guide(score, section, firstAttackMs, backing, click, unavailable, audible = true) {
      if (!backing && !click) return;
      const p = {
        beatsPerBar: beatsIn(score),
        tempo: score.tempo,
        swing: score.swing,
        mix: structuredClone(score.mix),
        voice: score.voice,
        leadEnvelope: score.leadEnvelope,
      };
      const s = structuredClone(section),
        lanes = lanesFor(p, s), clock=tempoClock(p);
      let monitoring = true, channel;
      const beatTimes = [];
      void connect()
        .then((c) => {
          if (!monitoring || c.state === 'closed') return;
          // The metronome must have the same level on the first and later beats.
          // A fresh compressor per monitored bar changes the first transient.
          channel = c.createGain();
          channel.gain.value = audible ? 1 : 0;
          channel.connect(monitor);
          const backingBus = backing ? output(c, channel) : null;
          const backingTracks = backing ? trackBuses(c, backingBus, p, solo) : null;
          const start =
            c.currentTime - (performance.now() - firstAttackMs) / 1000;
          for (let step = 0; step < stepsIn(p); step++) {
            const target = start + offset(p, step);
            if (target < c.currentTime - 0.09) continue;
            const at = Math.max(c.currentTime + 0.003, target);
            if (backing) schedule(c, backingBus, p, s, step, at, lanes, backingTracks,clock,0);
            if (click && step % 4 === 0) {
              beatTimes.push(at);
              countBeat(c, channel, step, at);
            }
          }
        })
        .catch(unavailable);
      function setAudible(value) {
        audible = value;
        if (!channel) return;
        const now = channel.context.currentTime, gain = channel.gain;
        const held = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(held, now);
        if (!value) gain.linearRampToValueAtTime(0, now + 0.008);
        else {
          // Join the original audio clock on its next stroke, never halfway
          // through a fading tick or on a newly guessed wall-clock downbeat.
          const next = beatTimes.find(time => time > now);
          if (next !== undefined) gain.setValueAtTime(1, next);
        }
      }
      function stopGuide() {
        monitoring = false;
        if (!channel) return;
        setAudible(false);
        const retiring = channel;
        channel = null;
        setTimeout(() => retiring.disconnect(), 35);
      }
      stopGuide.setAudible = setAudible;
      return stopGuide;
    },
    hold(pitch, timbre, level, unavailable, pan = -18, shape = null) {
      let released = false,
        releaseVoice;
      void connect()
        .then((c) => {
          if (!released && c.state !== 'closed')
            releaseVoice = voice(
              c,
              monitor,
              pitch,
              c.currentTime,
              null,
              level,
              timbre,
              pan / 100,
              shape,
            );
        })
        .catch(unavailable);
      return () => {
        if (!released) {
          released = true;
          releaseVoice?.();
        }
      };
    },
    dispose() {
      stop();
      const retiring=ctx;
      ctx=null;
      if(retiring && retiring.state!=='closed')setTimeout(()=>void retiring.close().catch(()=>{}),50);
    },
  };
}

// The visible reference meters are measured from the very same rendered stereo
// clip that the learner can play. They remain usable on mono speakers or in silence.
export async function referenceClip(cue) {
  const rate = 32000, ctx = new OfflineAudioContext(2,rate*2,rate);
  cue.parts.forEach((track,i)=>{
    const at=.08 + i;
    if(track==='chords')for(const pitch of [55,59,62])voice(ctx,ctx.destination,pitch,at,.46,.068,'pad',cue.sides[i]/100);
    else voice(ctx,ctx.destination,track==='bass'?43:76,at,.44,.18,track==='bass'?'bass':'bell',cue.sides[i]/100);
  });
  const buffer=await ctx.startRendering();
  const levels=cue.parts.map((_,i)=>{
    const power=[0,1].map(channel=>{
      const data=buffer.getChannelData(channel);let sum=0;
      for(let f=i*rate;f<(i+1)*rate;f++)sum+=data[f]*data[f];
      return sum;
    });
    return power.map(val=>Math.round(100*val/(power[0]+power[1])));
  });
  return {buffer,levels};
}
