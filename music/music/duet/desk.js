import {tempoClock} from '../tempo-map.js';
import {beatsIn,ticksIn,PPQ} from '../meter.js';
import {kit,maxStrikes} from '../drum-room/take.js';
import {createInputClock} from '../input-clock.js';
import {renderSong} from '../audio.js';
import {accent,answerBar,byTime,checkMove,describe,duetNames,ensureParts,onBeat,parts,place,refreshAnswers,roomForDuet} from './phrases.js';

const scenery=new URL('./lakeside-bassist.webp',import.meta.url).href;
const styles=new URL('./pavilion.css',import.meta.url).href;
export function mountDuet(host,{score,commit,player,stopOther}) {
  let link=document.querySelector('link[data-bass-duet]');
  if(!link){link=document.createElement('link');link.rel='stylesheet';link.href=styles;link.dataset.bassDuet='';}
  const ready=link.sheet?Promise.resolve():new Promise(resolve=>{
    link.addEventListener('load',resolve,{once:true});link.addEventListener('error',resolve,{once:true});
  });
  if(!link.isConnected)document.head.append(link);
  const section=document.createElement('div');section.className='duet-body';host.append(section);
  section.innerHTML=`<p class="duet-prompt">Play two bars on drums. Mara will answer on upright bass, picking up the strongest stroke in each bar. Tap a drum in the scene or use the pads.</p>
    <div class="duet-stage" tabindex="0" role="group" aria-label="Lakeside duet instruments">
      <img alt="Mara stands beside the drum kit with her fingers on the upright bass strings." src="${scenery}">
      <i class="duet-hand" aria-hidden="true"></i><i class="duet-pluck" aria-hidden="true"></i><i class="duet-beacon" aria-hidden="true"></i>
      <output data-stage-label aria-live="off">Your call · Mara is listening</output>
    </div>
    <div class="duet-pads" role="group" aria-label="Play percussion">${[2,1,0,3].map(i=>`<button type="button" data-duet-pad="${i}" aria-keyshortcuts="${kit[i].key}" aria-label="Duet ${kit[i].name.toLowerCase()} (${kit[i].key})"><kbd>${kit[i].key}</kbd> ${kit[i].name}</button>`).join('')}</div>
    <div class="duet-controls"><button type="button" data-duet-record>Record two bars</button><button type="button" data-duet-play>Hear our duet</button><button type="button" data-duet-reply>Hear Mara alone</button><button type="button" data-duet-previous hidden>Hear the previous duet</button><button type="button" data-duet-stop hidden>Stop duet</button></div>
    <p data-duet-status role="status">Start on your first strike, or place the notes at your own pace below.</p>
    <div class="duet-controls"><label><input type="checkbox" data-duet-quiet> Quiet rehearsal</label><label><input type="checkbox" data-duet-click checked> Count the beat</label></div>
    <p class="duet-small">Shift adds an accent. The first stroke starts the clock. Escape cancels a new take.</p>
    <section class="duet-editor"><h3>Place a rhythm</h3><div class="duet-fields">
    <label>Call bar<select data-call-bar aria-label="Call bar"><option value="0">First bar</option><option value="1">Second bar</option></select></label>
    <label>Place on<select data-duet-beat aria-label="Place on"></select></label><label>Drum to place<select data-duet-part aria-label="Drum to place"></select></label>
    <label><input type="checkbox" data-duet-accent> Accent this strike</label>
    <button type="button" data-duet-add>Place strike</button><button type="button" data-duet-remove>Remove strike here</button></div></section>
    <section class="duet-phrases"><h3>Your call and Mara’s answer</h3>
    <ol data-duet-notes></ol>
    <div class="duet-controls"><button type="button" data-duet-earlier>Move accent half a beat earlier</button><button type="button" data-duet-later>Move accent half a beat later</button></div>
    <p class="duet-small" data-duet-explain></p></section>`;
  const find=q=>section.querySelector(q);
  const stage=find('.duet-stage'),bar=find('[data-call-bar]'),point=find('[data-duet-beat]'),part=find('[data-duet-part]');
  const accentBox=find('[data-duet-accent]'),quiet=find('[data-duet-quiet]'),arm=find('[data-duet-record]'),status=find('[data-duet-status]');
  stage.style.setProperty('--duet-plate','url("'+scenery+'")');
  const label=find('[data-stage-label]'),rows=find('[data-duet-notes]');
  const eventTime=createInputClock(), keyPart=e=>kit.findIndex(k=>e.code==='Key'+k.key);
  const beatCount=beatsIn(score),barTicks=ticksIn(score);
  for(let n=0;n<beatCount*2;n++)point.add(new Option('Beat '+onBeat(n*PPQ/2),String(n)));
  kit.forEach((k,i)=>part.add(new Option(k.name,String(i))));
  let take=null, audition=0,frame=null,stopAt=null,guides=[],timer=null,disposed=false,playing=false,flashTimer=null;
  let previous=null,voiceBefore=''; // Filled from the cells behind the player's last revision.
  function shine(role,n,velocity=90) {
    clearTimeout(flashTimer);
    stage.dataset.who=role;stage.dataset.hit=String(n);
    stage.style.setProperty('--strike-level',(velocity/127).toFixed(2));
    flashTimer=setTimeout(()=>{delete stage.dataset.who;delete stage.dataset.hit},155);
  }
  function statusOfCall() {
    const s=parts(score);
    if(!s)return 'Start on your first strike, or place the notes at your own pace below.';
    if(!s[0].drumTake.hits.length)return 'Place a strike in the first bar so Mara can answer both bars.';
    if(!s[1].drumTake.hits.length)return 'Place a strike in the second bar so Mara can answer both bars.';
    return 'Four bars are in your song. Play the duet or move an accent to hear Mara change her answer.';
  }
  function render() {
    const s=parts(score),ready=Boolean(s?.[2].bassPerformance.length && s?.[3].bassPerformance.length);
    rows.replaceChildren(...duetNames.map((name,i)=>{
      const li=document.createElement('li'),caption=document.createElement('strong'),content=document.createElement('span');
      const graph=document.createElement('div');caption.textContent=name;content.textContent=describe(s?.[i],i>=2)||'Rest';
      graph.className='duet-lane';graph.setAttribute('aria-hidden','true');graph.style.setProperty('--beats',String(beatCount));
      if(i===0)for(let beat=0;beat<beatCount;beat++){
        const count=document.createElement('b');count.textContent=String(beat+1);count.style.left=(beat/beatCount*100)+'%';graph.append(count);
      }
      for(const h of (i<2?s?.[i]?.drumTake.hits:s?.[i]?.bassPerformance)||[]){
        const n=document.createElement('i');n.style.left=(h.tick/barTicks*100)+'%';
        n.style.height=(24+h.velocity/127*70)+'%';graph.append(n);
      }
      li.dataset.phrase=String(i);li.append(caption,graph,content);return li;
    }));
    find('[data-duet-previous]').hidden=!previous;
    find('[data-duet-previous]').disabled=Boolean(take);
    const chosen=s?.[Number(bar.value)];
    const h=accent(chosen?.drumTake.hits||[]);
    const target=Number(point.value)*PPQ/2,targetPart=Number(part.value);
    find('[data-duet-remove]').disabled=Boolean(take)||!chosen?.drumTake.hits.some(k=>k.tick===target&&k.drum===targetPart);
    find('[data-duet-earlier]').disabled=find('[data-duet-later]').disabled=!h || Boolean(take);
    find('[data-duet-play]').disabled=find('[data-duet-reply]').disabled=!ready||Boolean(take);
    find('[data-duet-add]').disabled=Boolean(take);
    const explain=find('[data-duet-explain]');
    explain.textContent=h ? 'In call bar '+(Number(bar.value)+1)+', Mara follows the '+kit[h.drum].name.toLowerCase()+' on beat '+onBeat(h.tick)+'. If two strokes are equally strong, she follows the later one. An & is halfway to the next beat.' :
      'Choose a call bar to move its strongest stroke. A filled line shows each attack and its strength.';
    if(!take && !playing)label.textContent=ready?'Four-bar duet · ready to listen':'Your call · Mara is listening';
  }
  function silence() {
    ++audition;playing=false;cancelAnimationFrame(frame);frame=null;
    for (const end of guides) end?.();
    guides = [];
    clearTimeout(timer);timer=null;clearTimeout(stopAt);stopAt=null;
    player.stop();find('[data-duet-stop]').hidden=true;
    for(const li of rows.children)li.removeAttribute('aria-current');
    clearTimeout(flashTimer);delete stage.dataset.who;delete stage.dataset.hit;
  }
  function abandon(announce=true) {
    const wasTake=Boolean(take);take=null;silence();
    arm.textContent='Record two bars';host.removeAttribute('data-recording');
    render();
    if(announce&&wasTake)status.textContent='New take canceled. Your saved call is still in the song.';
  }
  function edit(fn) {commit(fn);render();}
  function add() {
    const index=Number(bar.value),h={drum:Number(part.value),tick:Number(point.value)*PPQ/2,velocity:accentBox.checked?116:76};
    const error=place(score,index,h);if(error){status.textContent=error;return;}
    abandon(false);
    edit(()=>{const s=ensureParts(score);s[index].drumTake.hits.push(h);s[index].drumTake.hits.sort(byTime);refreshAnswers(score);});
    previous=null;voiceBefore='';render();status.textContent=statusOfCall();
    if(!quiet.checked)void player.strike(h.drum,h.velocity,score.mix.drums).catch(()=>{status.textContent+=' Audio is unavailable.'});
    shine('drums',h.drum,h.velocity);
  }
  function remove() {
    const s=parts(score),i=Number(bar.value),h=s?.[i].drumTake.hits.find(h=>h.drum===Number(part.value)&&h.tick===Number(point.value)*PPQ/2);
    if(!h)return;
    abandon(false);
    edit(()=>{const hits=s[i].drumTake.hits;hits.splice(hits.indexOf(h),1);refreshAnswers(score);});
    previous=null;voiceBefore='';render();status.textContent=statusOfCall();
  }
  function adjust(dir) {
    const i=Number(bar.value),m=checkMove(score,i,dir);
    if(m.error){status.textContent=m.error;return;}
    previous=parts(score)[2].bassPerformance.length?structuredClone(parts(score)):null;
    const former=m.h.tick;abandon(false);
    edit(()=>{m.h.tick=m.next;parts(score)[i].drumTake.hits.sort(byTime);refreshAnswers(score);});
    voiceBefore='Call bar '+(i+1)+' moved from beat '+onBeat(former)+' to '+onBeat(m.next)+'.';
    status.textContent=voiceBefore+(parts(score)[i+2].bassPerformance.length?' Mara now accents beat '+onBeat(accent(parts(score)[i].drumTake.hits).tick)+' of her corresponding bar.':' Add a stroke in both bars to hear Mara.');
  }
  function showPlayback(active,elapsedTick) {
    const index=Math.floor(elapsedTick/barTicks), sectionIndex=active[index];
    if(sectionIndex===undefined)return;
    const row=rows.children[sectionIndex];
    if(!row.hasAttribute('aria-current')){
      for(const item of rows.children)item.removeAttribute('aria-current');
      row.setAttribute('aria-current','step');
    }
    const tick=elapsedTick%barTicks;
    label.textContent=(sectionIndex<2?'Your drums':'Mara’s bass')+' · bar '+(sectionIndex%2+1)+' · beat '+(1+Math.floor(tick/PPQ));
  }
  async function listen(onlyBass,earlier=false) {
    const s=earlier?previous:parts(score);if(!s||!s[2].bassPerformance.length||!s[3].bassPerformance.length)return;
    abandon(false);stopOther();playing=true;const id=audition;
    const active=onlyBass?[2,3]:[0,1,2,3];
    const startBeat=Math.max(0,score.song.indexOf(s[active[0]].id))*beatCount;
    const clock=tempoClock(score,startBeat);
    const marks=active.flatMap((i,n)=>(i<2?s[i].drumTake.hits:s[i].bassPerformance).map(h=>({
      tick:n*barTicks+h.tick,n:i<2?h.drum:h.pitch,velocity:h.velocity,role:i<2?'drums':'bass'}))).sort((a,b)=>a.tick-b.tick);
    const sub={...score,sections:s,song:active.map(i=>s[i].id),automation:{}};
    let cursor=0;
    find('[data-duet-stop]').hidden=false;
    status.textContent=(quiet.checked?'Quiet rehearsal. ':'')+(earlier?'Playing the earlier duet, before you moved the accent.':onlyBass?'Follow Mara’s two-bar reply.':'Your drums lead for two bars. Mara answers for two.');
    function follow(seconds){
      if(disposed||id!==audition)return;
      const tick=clock.beatAt(seconds)*PPQ;
      while(cursor<marks.length && marks[cursor].tick<=tick){const m=marks[cursor++];shine(m.role,m.n,m.velocity);}
      showPlayback(active,tick);
      if(earlier && !label.textContent.startsWith('Earlier · '))label.textContent='Earlier · '+label.textContent;
    }
    function finished(){
      if(disposed||id!==audition)return;playing=false;find('[data-duet-stop]').hidden=true;render();
      status.textContent=voiceBefore?voiceBefore+' Play it again to hear the reply.':'The duet has finished. Choose a call bar to try a different accent.';
    }
    if(!quiet.checked) {
      try{
        await player.warmup();
        const buffer=await renderSong(sub,{tempoStartBeat:startBeat});
        if(disposed||id!==audition)return;
        await player.reference(buffer,fraction=>follow(fraction*buffer.duration));
        if(id===audition)timer=setTimeout(finished,buffer.duration*1000+80);
        return;
      }catch{if(disposed||id!==audition)return;status.textContent='Audio is unavailable. The score will show both parts.';}
    }
    const start=performance.now(),length=clock.seconds(active.length*beatCount);
    function draw(){if(disposed||id!==audition)return;const sec=(performance.now()-start)/1000;follow(sec);if(sec<length)frame=requestAnimationFrame(draw);else finished();}
    draw();
  }
  function finish() {
    if(!take)return;
    const capture=take;take=null;silence();host.removeAttribute('data-recording');arm.textContent='Record two bars';
    if(!capture.hits.every(h=>h.length)) {
      render();status.textContent='Play at least one stroke in each of the two bars. Your previous call is safe.';return;
    }
    edit(()=>{const s=ensureParts(score);capture.hits.forEach((hits,i)=>{s[i].drumTake={hits:hits.sort(byTime),snap:0};});refreshAnswers(score);});
    bar.value='1';previous=null;voiceBefore='';render();void listen(true);
  }
  function begin() {
    if(take){finish();return;}
    if(!roomForDuet(score)){status.textContent=place(score,0,{tick:0,drum:0});return;}
    abandon(false);stopOther();take={first:null,hits:[[],[]],tempo:score.tempo};host.dataset.recording='true';
    arm.textContent='Finish the call';status.textContent='Ready. Play once to start, then add a stroke in the second bar.';
    stage.focus({preventScroll:true});render();
    if(!quiet.checked)void player.warmup().catch(()=>{if(take)status.textContent='Recording is available in quiet mode.'});
  }
  function strike(drum,e) {
    const time=eventTime(e),velocity=e.pointerType==='pen'&&e.pressure>0?Math.max(1,Math.round(e.pressure*127)):e.shiftKey||accentBox.checked?116:76;
    if(playing)abandon(false);
    if(take) {
      if(take.first===null){
        take.first=time;
        const period=beatCount*60000/take.tempo;
        stopAt=setTimeout(finish,Math.max(1,time+2*period-performance.now()));
        if (!quiet.checked) {
          const withCount = find('[data-duet-click]').checked;
          for (const barStart of [time, time + period])
            guides.push(player.guide(score, score.sections[0], barStart, false, true, () => {}, withCount));
        }
        const currentTake=take;
        function draw(){
          if(disposed||take!==currentTake)return;
          const beat=Math.min(2*beatCount-1,Math.max(0,Math.floor((performance.now()-time)*take.tempo/60000)));
          label.textContent='Recording · bar '+(1+Math.floor(beat/beatCount))+' · beat '+(1+beat%beatCount);
          const phrase=Math.floor(beat/beatCount);
          for(const [i,li] of [...rows.children].entries())i===phrase?li.setAttribute('aria-current','step'):li.removeAttribute('aria-current');
          frame=requestAnimationFrame(draw);
        }
        draw();
      }
      const tick=Math.max(0,Math.round((time-take.first)*take.tempo*PPQ/60000)),index=Math.floor(tick/barTicks);
      if(index>1){finish();return;}
      const hits=take.hits[index];if(hits.length>=maxStrikes){status.textContent='This bar is full.';return;}
      const h={tick:tick%barTicks,drum,velocity};if(!hits.some(k=>k.tick===h.tick&&k.drum===h.drum))hits.push(h);
      status.textContent='Recording · '+(take.hits[0].length+take.hits[1].length)+' strikes. Place a stroke in both bars.';
    }
    if(!quiet.checked)void player.strike(drum,velocity,score.mix.drums).catch(()=>{status.textContent='Audio is unavailable. Your rhythm is still visible.'});
    shine('drums',drum,velocity);
  }
  stage.onkeydown=section.querySelector('.duet-pads').onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();abandon();return;}
    const i=keyPart(e);if(i<0)return;e.preventDefault();if(!e.repeat)strike(i,e);
  };
  const drumSpots=[[.177,.805],[.235,.632],[.154,.543],[.099,.611]];
  function sceneTarget(e){
    const box=stage.getBoundingClientRect(),x=(e.clientX-box.x)/box.width,y=(e.clientY-box.y)/box.height;
    let nearest=-1,best=.065*box.width;
    drumSpots.forEach(([sx,sy],i)=>{const distance=Math.hypot((x-sx)*box.width,(y-sy)*box.height);
      if(distance<best){best=distance;nearest=i;}});
    if(nearest>=0)return nearest;
    return !take && x>.54 && x<.79 && y>.35 && y<.98 && parts(score)?.[2].bassPerformance.length?'bass':null;
  }
  stage.onpointermove=e=>{stage.style.cursor=sceneTarget(e)===null?'default':'pointer';};
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    const target=sceneTarget(e);if(target===null)return;
    e.preventDefault();stage.focus({preventScroll:true});
    if(target==='bass')void listen(true);else strike(target,e);
  };
  const pads=section.querySelector('.duet-pads');
  pads.onpointerdown=e=>{const b=e.target.closest('[data-duet-pad]');if(!b||e.button!==0)return;e.preventDefault();b.focus({preventScroll:true});strike(Number(b.dataset.duetPad),e);};
  pads.onclick=e=>{const b=e.target.closest('[data-duet-pad]');if(b&&e.detail===0)strike(Number(b.dataset.duetPad),e);};
  arm.onclick=begin;
  find('[data-duet-play]').onclick=()=>listen(false);find('[data-duet-reply]').onclick=()=>listen(true);
  find('[data-duet-previous]').onclick=()=>listen(false,true);
  find('[data-duet-stop]').onclick=()=>{abandon(false);status.textContent='Duet stopped.';};
  find('[data-duet-earlier]').onclick=()=>adjust(-1);find('[data-duet-later]').onclick=()=>adjust(1);
  find('[data-duet-add]').onclick=add;find('[data-duet-remove]').onclick=remove;
  for(const picker of [bar,point,part])picker.onchange=render;
  find('[data-duet-click]').onchange = event => {
    for (const guide of guides) guide.setAudible(event.target.checked);
  };
  quiet.onchange=()=>{abandon(false);status.textContent=quiet.checked?'Quiet rehearsal. Follow the two parts on the score.':statusOfCall();};
  const onHide=()=>{if(document.hidden)abandon();};
  const onBlur=()=>{if(take||playing)abandon();};
  host.addEventListener('toggle',()=>{if(!host.open)onBlur()});
  window.addEventListener('blur',onBlur);document.addEventListener('visibilitychange',onHide);
  render();
  return {ready,refresh:render,stop:onBlur,dispose(){abandon(false);disposed=true;window.removeEventListener('blur',onBlur);document.removeEventListener('visibilitychange',onHide);}};
}
