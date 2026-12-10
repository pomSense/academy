import { tempoClock } from '../tempo-map.js';
import {localPCM} from './device-sound.js';
import { reels, reelLength, lengthOf } from './model.js';

const rate = 32000,
  cache = new Map(),
  buffers = new WeakMap();
const modes = [
  [
    [1, 1, 0.22],
    [2.99, 0.31, 0.12],
    [6.14, 0.13, 0.07],
    [9.4, 0.06, 0.04],
  ],
  [
    [1, 0.76, 0.53],
    [2.64, 0.28, 0.34],
    [4.2, 0.19, 0.16],
    [6.72, 0.09, 0.08],
  ],
  [
    [1, 0.69, 0.6],
    [2.42, 0.32, 0.38],
    [3.8, 0.17, 0.23],
    [5.73, 0.09, 0.14],
  ],
  [
    [1, 0.72, 0.52],
    [2.01, 0.24, 0.31],
    [4.01, 0.2, 0.14],
    [5.98, 0.07, 0.09],
  ],
];
// Freeze a small original instrumental performance into one PCM reel. Every edit
// reads this same source. Cutting into a transient really removes the attack.
export function sourcePCM(reel) {
  if(typeof reel==='object')return localPCM(reel);
  if (cache.has(reel)) return cache.get(reel);
  const size = Math.round((reelLength * rate) / 1000),
    dry = new Float32Array(size),
    spec = reels[reel];
  let seed = reel === 'glass' ? 1941 : 3011;
  for (const [hit, ms] of spec.attacks.entries()) {
    const start = Math.round((ms * rate) / 1000),
      f = 440 * 2 ** ((spec.pitches[hit] - 69) / 12);
    const voice = (reel === 'glass' ? [0, 1, 2, 3] : [2, 0, 1, 3])[hit];
    let previous = 0;
    for (let n = start; n < size; n++) {
      const t = (n - start) / rate;
      if (t > 1.5) break;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      let value =
        (noise - previous) * 0.075 * Math.exp(-t / (reel === 'rain' && hit === 2 ? 0.075 : 0.011));
      previous = noise;
      for (const [multiple, amp, decay] of modes[voice]) {
        const phase = 2 * Math.PI * f * multiple * t;
        value += amp * Math.exp(-t / decay) * (Math.sin(phase) + 0.12 * Math.sin(phase * 1.0019));
      }
      dry[n] += 0.31 * value * Math.min(1, t / 0.0025);
    }
  }
  const channels = [new Float32Array(size), new Float32Array(size)];
  for (let i = 0; i < size; i++)
    for (const [c, data] of channels.entries()) {
      const s =
        dry[i] +
        0.14 * (dry[i - (c ? 1019 : 687)] || 0) +
        0.073 * (dry[i - (c ? 1921 : 1549)] || 0);
      data[i] = s * Math.min(1, (size - i) / 480);
    }
  cache.set(reel, channels);
  return channels;
}
const originalOutputs=new WeakMap();
let headroomCurve;
function privateInstrumentBus(ctx,destination) {
  if(originalOutputs.has(destination))return originalOutputs.get(destination);
  // Keep one ordinary stroke linear. Simultaneous accented pads share some
  // headroom before reaching the speakers or the signed 16-bit WAV encoder.
  const input=ctx.createGain(), curve=ctx.createWaveShaper(), range=16;
  input.gain.value=1/range;
  headroomCurve??=Float32Array.from({length:16385},(_,i)=>{
    const x=(2*i/16384-1)*range, magnitude=Math.abs(x);
    return magnitude<=.62 ? x : Math.sign(x)*(.62+.23*Math.tanh((magnitude-.62)/.23));
  });
  curve.curve=headroomCurve;
  input.connect(curve).connect(destination);
  originalOutputs.set(destination,input);
  return input;
}

function source(ctx, reel, reverse) {
  let entries = buffers.get(ctx);
  if (!entries) {
    entries = new WeakMap();
    buffers.set(ctx, entries);
  }
  const stereo = sourcePCM(reel);
  if(!stereo)return null;
  let directions=entries.get(stereo);
  if(!directions){directions=new Map();entries.set(stereo,directions);}
  if(directions.has(reverse))return directions.get(reverse);
  const buf = ctx.createBuffer(2, stereo[0].length, rate);
  for (let c = 0; c < 2; c++)
    buf.copyToChannel(reverse ? stereo[c].slice().reverse() : stereo[c], c);
  directions.set(reverse,buf);
  return buf;
}
export function playCut(ctx, bus, reel, cuts, slice, at, limit = 3, level = 0.84) {
  if (!slice || !level) return;
  const reelLength = lengthOf(reel);
  const edges = [0, ...cuts, reelLength],
    i = Math.abs(slice) - 1;
  const from = edges[i] / 1000,
    to = edges[i + 1] / 1000,
    duration = Math.min(limit, to - from);
  if (duration <= 0) return;
  const buffer = source(ctx,reel,slice < 0);
  if(!buffer)return;
  const node = ctx.createBufferSource(),
    gain = ctx.createGain();
  node.buffer = buffer;
  node.connect(gain).connect(typeof reel==='object' ? privateInstrumentBus(ctx,bus) : bus);
  const edge = Math.min(0.005, duration / 5);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + edge);
  gain.gain.setValueAtTime(level, at + duration - edge);
  gain.gain.linearRampToValueAtTime(0, at + duration);
  node.onended = () => {
    node.disconnect();
    gain.disconnect();
  };
  node.start(at, slice < 0 ? reelLength / 1000 - to : from, duration);
  return node;
}
export async function tapeClip(reel, edit, mode, tempo, which = 1, fromBeat = 0) {
  const clock = tempoClock(typeof tempo === 'number' ? {tempo} : tempo, fromBeat);
  const loopEnd = clock.seconds(edit.pattern.length / 2);
  if(typeof reel==='object' && !localPCM(reel))throw Error('Choose the original WAV to hear these slices.');
  const reelLength=lengthOf(reel);
  const bounds = [0, ...edit.cuts, reelLength];
  const duration =
    mode === 'source'
      ? reelLength / 1000
      : mode === 'slice'
        ? (bounds[which] - bounds[which - 1]) / 1000
        : loopEnd;
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * duration), rate);
  if (mode === 'source') {
    const node = ctx.createBufferSource();
    node.buffer = source(ctx, reel, false);
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(0,0);gain.gain.linearRampToValueAtTime(1,.005);
    gain.gain.setValueAtTime(1,duration-.005);gain.gain.linearRampToValueAtTime(0,duration);
    node.connect(gain).connect(ctx.destination);
    node.start(0);
  } else if (mode === 'slice') playCut(ctx, ctx.destination, reel, edit.cuts, which, 0, duration);
  else {
    edit.pattern.forEach((slice, step) => {
      const start = clock.seconds(step / 2);
      playCut(ctx, ctx.destination, reel, edit.cuts, slice, start, clock.seconds((step+1)/2)-start);
    });
    for (const hit of edit.hits || []) {
      const start = clock.atTick(hit.tick);
      playCut(ctx, ctx.destination, reel, edit.cuts, hit.slice, start, loopEnd-start, .84*hit.velocity/100);
    }
  }
  return ctx.startRendering();
}
