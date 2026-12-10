import { createInputClock } from '../input-clock.js';
import { PPQ } from '../meter.js';
import { maxPadStrikes } from './model.js';

// The keyboard records musical triggers only. The source reel stays the same PCM
// that the waveform, the mix and the WAV export use.
export function padPerformance(host, {edit, spec, count, clock, change, preview, prepare, stopSound, samples, length}) {
  host.innerHTML = `<h3>Play the cut tape</h3>
    <p data-live-brief></p>
    <label>Strike strength <select data-strength><option value="65">Soft</option><option value="100" selected>Firm</option><option value="120">Accent</option></select></label>
    <div class="tape-live-pads" role="group" aria-label="Performance pads"></div>
    <p>Use A, S, D and F with a pad focused, or tap the pads. The first strike starts one bar. The programmed loop stays underneath your take.</p>
    <div class="tape-tools"><button data-arm>Record a pad take</button><button data-keep disabled>Keep this take</button><button data-discard disabled>Discard take</button></div>
    <div class="tape-timeline" aria-hidden="true"></div>
    <p role="status" data-live-status></p><p data-replace hidden>Keeping a new take replaces the recorded strikes. Your programmed loop is preserved.</p>
    <div class="tape-tools"><label>Recorded strikes <select data-strikes></select></label><button data-earlier>Move earlier</button><button data-later>Move later</button><button data-remove>Remove strike</button></div><button data-study>Check my pad performance</button><p data-feedback role="status"></p>`;
  const get = name => host.querySelector('[data-'+name+']');
  const padRow = host.querySelector('.tape-live-pads'), line = host.querySelector('.tape-timeline');
  const timeOf = createInputClock();
  const keys='ASDF', labels='ABCD';
  let pending=null, began=null, timer=0, drawing=0, takeClock, selected=0, lastWave;
  const saved=()=>edit().hits || [];
  function show(message){get('live-status').textContent=message;}
  function redraw() {
    const hits=pending ?? saved();
    line.replaceChildren(...hits.map(h=>{
      const mark=document.createElement('i');
      mark.style.left=(100*h.tick/(count*PPQ))+'%';
      mark.dataset.pad=String(h.slice);mark.style.height=(25+h.velocity/2)+'%';
      return mark;
    }));
    host.dataset.recording=String(pending!==null);
    get('arm').disabled=pending!==null;
    get('keep').disabled=!pending?.length;
    get('discard').disabled=pending===null;
    selected=Math.min(selected,Math.max(0,saved().length-1));
    const options=saved().map((h,i)=>new Option(`${i+1} · ${spec().colors[h.slice-1]} · beat ${(1+h.tick/PPQ).toFixed(2)}`,String(i)));
    const select=get('strikes');
    select.replaceChildren(...options);
    select.value=String(selected);
    const h=saved()[selected];
    const rain=spec().padCall===2;
    get('live-brief').textContent=spec().padCall===1
      ? 'Make a call with the first slice. Answer one beat later with two softer taps on the last slice. Hold Shift to play softly.'
      : rain
      ? 'After the shower, start with the low wood, leave one beat of space, then play two soft bright chimes less than half a beat apart.'
      : 'Start with the glass bell, leave one beat of space, then answer with two soft walnut taps less than half a beat apart. Hold Shift with a pad key for a soft strike.';
    get('replace').hidden=!saved().length;
    get('study').disabled=pending!==null || !saved().length;
    select.disabled=get('remove').disabled=!h || pending!==null;
    get('earlier').disabled=select.disabled || h.tick<PPQ/4;
    get('later').disabled=select.disabled || h.tick+PPQ/4>=count*PPQ;
    const source=samples(), reelLength=length(), edges=[0,...edit().cuts,reelLength];
    const waveChanged=lastWave?.data!==source || lastWave.cuts!==edit().cuts.join('/');
    [...padRow.children].forEach((pad,i)=>{
      if(waveChanged){
        const canvas=pad.querySelector('canvas'), brush=canvas.getContext('2d');
        const start=Math.floor(source.length*edges[i]/reelLength);
        const end=Math.floor(source.length*edges[i+1]/reelLength);
        brush.clearRect(0,0,canvas.width,canvas.height);
        brush.fillStyle=['#167e79','#a24b23','#3066ad','#885294'][i];
        for(let x=0;x<canvas.width;x++){
          const a=start+Math.floor((end-start)*x/canvas.width);
          const b=start+Math.floor((end-start)*(x+1)/canvas.width);
          let lo=0,hi=0;
          for(let n=a;n<b;n++){lo=Math.min(lo,source[n]);hi=Math.max(hi,source[n]);}
          brush.fillRect(x,canvas.height*(.5-hi),1,Math.max(1,canvas.height*(hi-lo)));
        }
      }
      pad.lastChild.textContent=spec().colors[i];
      pad.setAttribute('aria-description','Slice '+labels[i]+', '+spec().colors[i]);
    });
    lastWave={data:source,cuts:edit().cuts.join('/')};
  }
  function tick() {
    if (began===null || !pending) return;
    const beat=Math.min(count,takeClock.beatAt((performance.now()-began)/1000));
    line.style.setProperty('--position', (100*beat/count)+'%');
    if (beat<count) drawing=requestAnimationFrame(tick);
  }
  function cancel(message='') {
    clearTimeout(timer);cancelAnimationFrame(drawing);
    const hadTake=pending!==null;
    pending=null;began=null;delete line.dataset.clock;line.style.removeProperty('--position');
    if(hadTake){redraw();show(message || 'Take discarded. Your saved part is here.');}
  }
  function hit(i,e) {
    const now=timeOf(e), velocity=e.shiftKey ? 65 : Number(get('strength').value);
    const first=pending!==null && began===null;
    get('feedback').textContent='';
    [...padRow.children].forEach((p,ix)=>p.toggleAttribute('data-last',ix===i));
    if(pending){
      if(began===null){
        began=now;line.dataset.clock='on';tick();
        timer=setTimeout(()=>{if(pending)show('The bar is complete. Keep your take or try another.');},takeClock.seconds(count)*1000);
      }
      const at=Math.max(0,Math.round(takeClock.beatAt(Math.max(0,now-began)/1000)*PPQ));
      if(at>=count*PPQ || pending.length>=maxPadStrikes){show('This bar is full. Keep your take or try another.');return;}
      pending.push({tick:at,slice:i+1,velocity});
      pending.sort((a,b)=>a.tick-b.tick);
      show(`${pending.length} recorded · ${spec().colors[i]} · beat ${(1+at/PPQ).toFixed(2)}`);
      redraw();
    }else show('Playing '+spec().colors[i]+'.');
    preview(i+1,velocity,first);
  }
  for(let i=0;i<4;i++){
    const pad=document.createElement('button'), key=document.createElement('kbd'), name=document.createElement('span');
    key.textContent=keys[i];pad.dataset.pad=String(i+1);pad.setAttribute('aria-label','Play pad '+keys[i]);
    pad.setAttribute('aria-description','Slice '+labels[i]);pad.setAttribute('aria-keyshortcuts',keys[i]);
    const canvas=document.createElement('canvas');
    canvas.width=240;canvas.height=42;canvas.setAttribute('aria-hidden','true');
    pad.append(key,canvas,name);
    pad.addEventListener('pointerdown',e=>{if(e.button===0){pad.focus();hit(i,e);}});
    pad.addEventListener('click',e=>{if(e.detail===0)hit(i,e);});
    padRow.append(pad);
  }
  padRow.onkeydown=e=>{
    const i=keys.indexOf(e.key.toUpperCase());
    if(e.key.length!==1 || i<0 || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)hit(i,e);
  };
  get('arm').onclick=()=>{
    prepare();pending=[];takeClock=clock();began=null;redraw();padRow.firstElementChild.focus();
    show('Ready. Play the first pad to start your bar.');
  };
  get('keep').onclick=()=>{
    if(!pending?.length)return;
    const take=pending;cancel();change(()=>{edit().hits=take;});selected=0;redraw();
    show(`Kept ${take.length} ${take.length===1?'strike':'strikes'}. Hear them in your loop or your full arrangement.`);
  };
  get('discard').onclick=()=>{cancel();stopSound();get('arm').focus();};
  get('strikes').onchange=e=>{selected=Number(e.target.value);redraw();};
  function move(delta){
    const hit=saved()[selected];
    if(!hit || pending || hit.tick+delta<0 || hit.tick+delta>=count*PPQ)return;
    change(()=>{hit.tick+=delta;saved().sort((a,b)=>a.tick-b.tick);});
    selected=saved().indexOf(hit);redraw();get('feedback').textContent='';show('Moved one sixteenth note.');
  }
  get('earlier').onclick=()=>move(-PPQ/4);
  get('later').onclick=()=>move(PPQ/4);
  get('remove').onclick=()=>{if(!pending && saved().length){change(()=>saved().splice(selected,1));get('feedback').textContent='';show('Strike removed.');}};
  get('study').onclick=()=>{
    const hits=saved(), {padCall:call,padReply:answer}=spec();
    const response=get('feedback');
    if (hits.length!==3 || hits[0].slice!==call || hits.slice(1).some(h=>h.slice!==answer)){
      response.textContent='Listen to the source names. Play '+spec().colors[call-1]+' once and '+spec().colors[answer-1]+' twice.';return;
    }
    const rest=(hits[1].tick-hits[0].tick)/PPQ, pair=(hits[2].tick-hits[1].tick)/PPQ;
    if(rest<.8 || rest>1.2){response.textContent='Your reply starts '+rest.toFixed(2)+' beats after the call. Aim for one beat.';return;}
    if(pair<=0 || pair>=.5){response.textContent='Your two answering taps are '+pair.toFixed(2)+' beats apart. Try two separate taps inside half a beat.';return;}
    if(hits.slice(1).some(h=>h.velocity>=hits[0].velocity)){response.textContent='Your timing fits. Hold Shift for the two keyboard replies, or choose Soft before tapping the answer.';return;}
    response.textContent='The reply entered after '+rest.toFixed(2)+' beats. Its two softer taps landed '+pair.toFixed(2)+' beats apart. Switch reels to try the other instruments.';
  };
  redraw();
  return {refresh(){redraw();get('feedback').textContent='';},cancel};
}
