import { tempoClock } from './tempo-map.js';
import {kit} from './drum-room/take.js';
import { beatsIn, stepsIn, ticksIn } from './meter.js';
import { levelAt } from './automation.js';
import {
  CHORDS,
  TRACKS, trackPan,
  PPQ as ppq,
  gridTick,
  pitchedEvents, drumEvents,
  midiProgram,
} from './score.js';

const bytes = (text) => [...new TextEncoder().encode(text)];
function variable(number) {
  const result = [number & 127];
  while ((number = Math.floor(number / 128)))
    result.unshift(128 + (number & 127));
  return result;
}
function chunk(label, data) {
  const n = data.length;
  return [
    ...bytes(label),
    n >>> 24,
    (n >>> 16) & 255,
    (n >>> 8) & 255,
    n & 255,
    ...data,
  ];
}
const textEvent = (text) => [
  255,
  3,
  ...variable(bytes(text).length),
  ...bytes(text),
];
function track(events, end) {
  let previous = 0;
  const body = [];
  events.sort((a, b) => a.time - b.time || a.order - b.order);
  for (const event of events) {
    body.push(...variable(event.time - previous), ...event.data);
    previous = event.time;
  }
  body.push(...variable(Math.max(0, end - previous)), 255, 47, 0);
  return chunk('MTrk', body);
}
export function midi(p) {
  const end = ticksIn(p) * p.song.length;
  const clock = tempoClock(p);
  const data = [
    chunk('MThd', [0, 1, 0, 5, ppq >> 8, ppq & 255]),
    track(
      [
        { time: 0, order: 0, data: textEvent(p.title) },
        ...clock.events.map(({beat,us}) => ({
          time: Math.round(beat * ppq), order: 1,
          data: [255, 81, 3, us >> 16, (us >> 8) & 255, us & 255],
        })),
        { time: 0, order: 2, data: [255, 88, 4, beatsIn(p), 2, 24, 8] },
      ],
      end,
    ),
  ];
  for (const [i, t] of TRACKS.entries()) {
    const channel = t === 'drums' ? 9 : i;
    const program = midiProgram(t, p.voice);
    const events = [
      { time: 0, order: 0, data: textEvent(t) },
      { time: 0, order: 1, data: [192 + channel, program] },
      {
        time: 0,
        order: 2,
        data: [176 + channel, 7, Math.round(p.mix[t].level * 1.27)],
      },
    ];
    const pan = trackPan(t,p.mix[t].pan);
    events.push({time:0, order:2, data:[176+channel, 10, 64 + Math.round(pan * (pan < 0 ? 64 : 63) / 100)]});
    const points = p.automation?.[t];
    if (points?.length) {
      // Expression (CC11) multiplies the static channel volume (CC7). MIDI
      // controllers are 7-bit; sample the same continuous curve on a 1/64-note grid.
      let prior=-1;
      for (let time=0; time<=end; time+=ppq/16) {
        const value=Math.round(127*levelAt(points,time/ppq)/100);
        if (value!==prior) events.push({time,order:2,data:[176+channel,11,value]});
        prior=value;
      }
    }
    const lastOff = new Map();
    function note(at, duration, pitch, velocity) {
      // MIDI has one note-off per pitch/channel. End a held note before retriggering it.
      const off = lastOff.get(pitch);
      if (off && off.time > at) off.time = at;
      const release = {
        time: Math.min(end, at + duration),
        order: 5,
        data: [128 + channel, pitch, 0],
      };
      events.push(
        { time: at, order: 6, data: [144 + channel, pitch, velocity] },
        release,
      );
      lastOff.set(pitch, release);
    }
    if (!p.mix[t].mute && p.mix[t].level) {
      let bassProgram=midiProgram('bass');
      for (const [bar, id] of p.song.entries()) {
        const s = p.sections.find((s) => s.id === id);
        if(t==='bass') {
          const program=s.bassPerformance?.length ? 32 : midiProgram('bass');
          if(program!==bassProgram)events.push({time:bar*ticksIn(p),order:2,data:[192+channel,program]});
          bassProgram=program;
        }
        const pos = (x) => bar * ticksIn(p) + gridTick(p, x);
        if (t === 'melody') {
          const start = bar * ticksIn(p);
          // At a shared tick lift the old pedal, press the new one, then release/strike keys.
          for (const [down, up] of s.pedal || []) {
            events.push(
              { time: start + down, order: 4, data: [176 + channel, 64, 127] },
              { time: start + up, order: 3, data: [176 + channel, 64, 0] },
            );
          }
        }
        if (t === 'melody' || t === 'bass') {
          for (const event of pitchedEvents(p, s, t))
            note(
              bar * ticksIn(p) + event.tick,
              event.length,
              event.pitch,
              event.velocity,
            );
          continue;
        }
        if (t === 'drums') {
          for (const hit of drumEvents(p,s))
            note(bar*ticksIn(p)+hit.tick,45,kit[hit.drum].pitch,hit.velocity);
          continue;
        }
        for (let st = 0; st < stepsIn(p); st++) {
          if (t === 'chords') {
            if (st % 4 === 0)
              for (const pitch of CHORDS[s.chords[st / 4]] || [])
                note(pos(st), Math.round(ppq * 0.9), pitch, 82);
          }
        }
      }
    }
    data.push(track(events, end));
  }
  return new Blob(
    data.map((d) => new Uint8Array(d)),
    { type: 'audio/midi' },
  );
}
