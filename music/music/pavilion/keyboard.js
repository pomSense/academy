import {noteName} from '../score.js';
import {pitches} from './project.js';

const keys='AWSEDFTGYHUJK';
// White keys occupy two columns each. The raised black keys straddle the seam.
const columns=[1,2,3,4,5,7,8,9,10,11,12,13,15];
export function mountKeyboard(host,{choose,sound}){
  const held=new Map();
  const buttons=pitches.map((pitch,i)=>{
    const label=noteName(pitch),button=document.createElement('button');
    button.type='button';button.dataset.pitch=pitch;button.className=label.includes('♯')?'sharp':'natural';
    button.style.gridColumn=columns[i]+' / span 2';
    button.setAttribute('aria-label',label+' ('+keys[i]+')');button.setAttribute('aria-keyshortcuts',keys[i]);
    button.append(document.createTextNode(label.replace('4','').replace('5','')));
    const key=document.createElement('kbd');key.textContent=keys[i];button.append(key);
    host.append(button);return button;
  });
  function release(id){
    const playing=held.get(id);if(!playing)return;
    held.delete(id);playing.lift?.();
    if(!Array.from(held.values()).some(entry=>entry.button===playing.button))delete playing.button.dataset.sounding;
  }
  function press(index,id){
    if(held.has(id))return;
    const button=buttons[index],pitch=pitches[index];
    choose(pitch);button.dataset.sounding='true';held.set(id,{button,lift:sound(pitch)});
  }
  for(const [i,button] of buttons.entries()){
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();button.focus({preventScroll:true});button.setPointerCapture(e.pointerId);press(i,e.pointerId);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId);
    // Assistive activation can synthesize a click without sending an input key sequence.
    button.onclick=e=>{if(e.detail===0){const id=Symbol();press(i,id);setTimeout(()=>release(id),160);}};
  }
  host.onkeydown=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    const ix=buttons.indexOf(e.target);if(ix===-1)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();buttons[Math.max(0,Math.min(12,ix+(e.key==='ArrowLeft'?-1:1)))].focus();return;
    }
    const keyIndex=e.code==='Space'||e.code==='Enter'?ix:keys.indexOf(e.key.toUpperCase());
    if(keyIndex<0||e.key.length>1&&e.code!=='Space'&&e.code!=='Enter')return;
    e.preventDefault();if(!e.repeat)press(keyIndex,e.code);
  };
  document.addEventListener('keyup',e=>{if(held.has(e.code)){e.preventDefault();release(e.code);}});
  function stop(){for(const id of [...held.keys()])release(id);}
  window.addEventListener('blur',stop);window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {stop};
}
