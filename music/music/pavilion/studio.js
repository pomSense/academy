import {openSoundShelf,missingSoundMessage} from '../tape-room/device-sound.js';
import { tapeDesk } from '../tape-room/desk.js';
import { soundEdit } from '../tape-room/model.js';
import {mountTempoDesk} from '../tempo-desk.js';
import {createPlayer,renderSong,wav} from '../audio.js';
import {midi} from '../midi.js';
import {mountKeyboard} from './keyboard.js';
import {noteName} from '../score.js';
import {PPQ} from '../meter.js';
import {parts,onBeat} from '../duet/phrases.js';
import {mountDuet} from '../duet/desk.js';
import {downloadFile,takeStudioDisplaySize} from '../../workbench-tools.js';
import {decodePiece,editableLimit,emptyPiece,encodePiece,openingPiece,pitches} from './project.js';

const $=id=>document.getElementById(id);
const shelf='academy.pavilion.v1';
let soundShelf;
const status=document.querySelector('[data-file-status]');
const player=createPlayer(()=>{},()=>{});
let score,desk,conductor,tape,lastStored=null,editNumber=0,busy=false;
function preference(key,fallback){
  try{return localStorage.getItem(shelf+'.'+key)??fallback;}catch{return fallback;}
}
function remember(key,value){try{localStorage.setItem(shelf+'.'+key,value);}catch{}}
function display(size){
  document.documentElement.dataset.size=size;
  for(const button of document.querySelectorAll('button[data-size]'))
    button.setAttribute('aria-pressed',String(button.dataset.size===size));
}
const entranceSize=takeStudioDisplaySize();
if(entranceSize)remember('size',entranceSize);
display(entranceSize || preference('size','medium'));
for(const button of document.querySelectorAll('button[data-size]'))button.onclick=()=>{
  remember('size',button.dataset.size);display(button.dataset.size);
};

function saveDraft(){
  editNumber++;
  try{
    if(localStorage.getItem(shelf)!==lastStored){
      status.textContent='Another tab changed the draft. Save an editable copy here, then reload to open the other version.';
      return false;
    }
    const serialized=encodePiece(score);
    localStorage.setItem(shelf,serialized);
    lastStored=serialized;status.textContent='Draft saved in this browser.';
    return true;
  }catch{
    status.textContent='This browser could not keep the draft. Save an editable copy to keep your piece.';
    return false;
  }
}
function edit(fn){fn();saveDraft();refresh();}
function assignedBar(){return parts(score)[Number($('bar').value)];}
function step(){return Number($('beat').value);}
function refresh(){
  conductor?.refresh();tape?.refresh();
  $('title').value=score.title;$('tempo').value=score.tempo;$('instrument').value=score.voice;
  const rows=parts(score),melody=assignedBar().melody;
  const audible=rows.some(bar=>bar.drumTake.hits.length||bar.melody.length);
  $('wave').disabled=busy||!(audible||rows.some(bar=>soundEdit(bar.tape)));$('midi').disabled=!audible;
  $('remove').disabled=!melody.some(note=>note[0]===step());
  const instrument=$('instrument').selectedOptions[0].textContent;
  const label=$('bar').selectedOptions[0].textContent;
  document.querySelector('[data-melody-line]').textContent=label+' · '+instrument+' · '+(melody.length?
    melody.map(([pos,pitch])=>noteName(pitch)+' on '+onBeat(pos*PPQ/4)).join(' · '):'Rest');
}
function stop(){tape?.stop();conductor?.stop();keyboard.stop();desk?.stop();player.stop();}
function open(scoreToOpen){
  tape?.close();tape=null;conductor?.stop();keyboard.stop();desk?.dispose();player.stop();score=scoreToOpen;
  soundShelf?.close();soundShelf=openSoundShelf('pavilion-guest',score.deviceProject);
  soundShelf.subscribe(()=>stop());
  const previous=$('tape-room'), room=document.createElement('details'), summary=document.createElement('summary');
  room.id=previous.id;room.className=previous.className;summary.textContent='Glasshouse Tape Room';room.append(summary);previous.replaceWith(room);
  const seat=$('stage');seat.replaceChildren();
  desk=mountDuet(seat,{score,player,commit:edit,stopOther(){tape?.stop();conductor?.stop();}});
  conductor=mountTempoDesk($('tempo-lane'),{getScore:()=>score,edit,player,stopOther(){tape?.stop();keyboard.stop();desk.stop();}});
  const quiet=seat.querySelector('[data-duet-quiet]'), tempoQuiet=$('tempo-lane').querySelector('[data-tempo-quiet]');
  const partLabel=document.createElement('label'),part=document.createElement('select');
  partLabel.append('Tape bar ',part);part.add(new Option('First bar','0'));part.add(new Option('Second bar','1'));
  room.append(partLabel);
  tape=tapeDesk(room,{score,soundShelf,current:()=>parts(score)[Number(part.value)],save:saveDraft,mutate:edit,download:downloadFile,
    quiet:()=>quiet.checked,stopOther(){conductor?.stop();keyboard.stop();desk.stop();player.stop();}});
  part.onchange=()=>{tape.stop();tape.refresh();};
  quiet.checked=tempoQuiet.checked=preference('quiet','false')==='true';
  for(const item of [quiet,tempoQuiet])item.addEventListener('change',()=>{
    tape?.stop();keyboard.stop();conductor.stop();desk.stop();
    quiet.checked=tempoQuiet.checked=item.checked;
    remember('quiet',String(item.checked));
  });
  seat.querySelector('[data-duet-status]').textContent=parts(score).slice(0,2).every(s=>s.drumTake.hits.length)?
    'Listen once. Move the first bar’s accent half a beat later, then listen for the bass note that follows it.':
    'Start on your first strike, or place a rhythm one beat at a time below.';
  refresh();
}
const keyboard=mountKeyboard($('keys'),{
  choose(pitch){$('pitch').value=String(pitch);},
  sound(pitch){
    tape?.stop();conductor?.stop();desk.stop();
    if(!$('stage').querySelector('[data-duet-quiet]').checked)
      return player.hold(pitch,score.voice,.15,()=>{status.textContent='Sound is unavailable. The keyboard still shows each note.';});
  },
});
for(let index=0;index<8;index++)$('beat').add(new Option(onBeat(index*PPQ/2),String(index*2)));
for(const pitch of pitches)$('pitch').add(new Option(noteName(pitch),String(pitch)));
$('bar').onchange=$('beat').onchange=refresh;
$('title').oninput=()=>{score.title=$('title').value;saveDraft();};
$('tempo').onchange=()=>{
  const tempo=$('tempo').valueAsNumber;
  if(!Number.isInteger(tempo)||tempo<45||tempo>200){
    $('tempo').value=score.tempo;status.textContent='Choose a tempo from 45 to 200 beats per minute.';return;
  }
  stop();edit(()=>{score.tempo=tempo;});
};
$('instrument').onchange=()=>{stop();edit(()=>{score.voice=$('instrument').value;});};
$('place').onclick=()=>{
  stop();const at=step(),pitch=Number($('pitch').value),length=Math.min(Number($('length').value),16-at);
  edit(()=>{const bar=assignedBar();bar.melody=bar.melody.filter(n=>n[0]!==at);bar.melody.push([at,pitch,length]);bar.melody.sort((a,b)=>a[0]-b[0]);});
  if(!$('stage').querySelector('[data-duet-quiet]').checked)
    void player.preview(pitch,score.voice).catch(()=>{status.textContent='Note placed. Sound is unavailable in this browser.';});
};
$('remove').onclick=()=>{stop();edit(()=>{const bar=assignedBar();bar.melody=bar.melody.filter(n=>n[0]!==step());});};
$('blank').onclick=()=>{
  if(!confirm('Start a blank piece? Save an editable copy first if you want to keep this draft.'))return;
  open(emptyPiece());saveDraft();
};
$('save').onclick=()=>downloadFile(new Blob([encodePiece(score)],{type:'application/json'}),score.title,'pavilion');
$('open').onclick=()=>$('file').click();
let pendingFile=0;
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if(!file)return;
  const ticket=++pendingFile,revision=editNumber;
  if(file.size>editableLimit){status.textContent='This file is too large for a Pavilion piece. Your current piece is still open.';return;}
  try{
    const next=decodePiece(await file.text());
    if(ticket!==pendingFile)return;
    if(editNumber!==revision){status.textContent='Your piece changed while the file was opening. Open the file again when you are ready.';return;}
    open(next);
    if(saveDraft())status.textContent='Opened '+(next.title||'untitled duet')+'.';
  }catch{
    if(ticket===pendingFile)status.textContent='Couldn’t open this piece. Choose an editable Pavilion file. Your current piece is still open.';
  }
};
$('midi').onclick=()=>downloadFile(new Blob([midi(score)],{type:'audio/midi'}),score.title,'mid');
$('wave').onclick=async()=>{
  const snapshot=structuredClone(score),shelfAtStart=soundShelf,revision=soundShelf.generation;busy=true;refresh();
  try{const bytes=wav(await renderSong(snapshot));if(shelfAtStart===soundShelf && soundShelf.generation===revision)downloadFile(bytes,snapshot.title,'wav');}
  catch(error){status.textContent=error.message===missingSoundMessage ? error.message : 'The audio export could not finish. Your editable piece is still here.';}
  finally{busy=false;refresh();}
};
try{
  lastStored=localStorage.getItem(shelf);
  open(lastStored?decodePiece(lastStored):openingPiece());
  status.textContent=lastStored?'Draft restored from this browser.':'The opening duet is yours to rearrange.';
}catch{
  open(openingPiece());
  status.textContent='The local draft could not be opened. You can still open an editable file.';
}
function openLinkedRoom(){
  if(location.hash !== '#tape-room')return;
  const room=$('tape-room');
  room.open=true;
  requestAnimationFrame(()=>room.scrollIntoView({block:'start'}));
}
window.addEventListener('hashchange',openLinkedRoom);
openLinkedRoom();
window.addEventListener('pagehide',stop);
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./offline.js').then(()=>navigator.serviceWorker.ready)
    .then(()=>new Promise(resolve=>{
      const expected=new URL('./offline.js',document.baseURI).href;
      function control(){
        if(navigator.serviceWorker.controller?.scriptURL!==expected)return;
        navigator.serviceWorker.removeEventListener('controllerchange',control);resolve();
      }
      navigator.serviceWorker.addEventListener('controllerchange',control);control();
    }))
    .then(()=>{$('offline').textContent='Ready for offline use.';})
    .catch(()=>{$('offline').textContent='Reopen this page online to load the studio.';});
}
