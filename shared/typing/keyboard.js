const K=58,N=44,P=12,Y=15,J=900,Q=350,j=[["`","1","2","3","4","5","6","7","8","9","0","-","=",["Backspace",2]],[["Tab",1.5],"q","w","e","r","t","y","u","i","o","p","[","]",["\\",1.5]],[["CapsLock",1.75],"a","s","d","f","g","h","j","k","l",";","'",["Enter",2.25]],[["ShiftLeft",2.25],"z","x","c","v","b","n","m",",",".","/",["ShiftRight",2.75]],[["ControlLeft",1.5],["MetaLeft",1.25],["AltLeft",1.25],["Space",7],["AltRight",1.25],["MetaRight",1.25],["ControlRight",1.5]]],m={Backspace:"Backspace",Tab:"Tab",CapsLock:"Caps",Enter:"Enter",ShiftLeft:"Shift",ShiftRight:"Shift",Space:"Space",ControlLeft:"Ctrl",ControlRight:"Ctrl",MetaLeft:"Meta",MetaRight:"Meta",AltLeft:"Alt",AltRight:"Alt"},T=Object.fromEntries([...'~!@#$%^&*()_+{}|:"<>?'].map((t,e)=>[t,[..."`1234567890-=[]\\;',./"][e]])),p=new Map;j.forEach((t,e)=>{let i=15;for(const n of t){const[s,a]=Array.isArray(n)?n:[n,1],o=a*58,l=12+e*44;p.set(s,{id:s,x:i,y:l,width:o,center:{x:i+o/2,y:l+44/2}}),i+=o}});const y={};for(const[t,e]of Object.entries({"left little":"`1qaz","left ring":"2wsx","left middle":"3edc","left index":"45rtfgvb","right index":"67yuhjnm","right middle":"8ik,","right ring":"9ol.","right little":"0-=p[]\\;'/"}))for(const i of e)y[i]=t;Object.assign(y,{Tab:"left little",Enter:"right little",Backspace:"right little",Space:"right thumb"});const W={" ":"Space","\n":"Enter","	":"Tab"},w={ShiftLeft:"left",ShiftRight:"right"};function U(t){const e=typeof t=="string"&&/^[A-Z]$/.test(t);let i=null;if(typeof t=="string"&&t.length===1&&(i=W[t]??T[t]??t.toLowerCase()),!i||!Object.hasOwn(y,i))return{key:null,finger:null,shift:null,instruction:"Rest your fingers on A, S, D, F and J, K, L, ;."};const n=y[i],a=e||Object.hasOwn(T,t)?n.startsWith("left")?"ShiftRight":"ShiftLeft":null,o=m[i]||i.toUpperCase(),l=n.endsWith("thumb")?n:n+" finger",h=a?"Hold "+w[a]+" Shift with your "+w[a]+" little finger and press "+o+" with your "+l+".":"Press "+o+" with your "+l+".";return{key:i,finger:n,shift:a,instruction:h}}function x(t){return String(t).replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e])}const v=({x:t,y:e})=>t+","+e,q=t=>Math.round(t*1e4)/1e4,k={home:{url:new URL("./assets/typing-hand-home.webp",import.meta.url).pathname,width:750,height:819,nails:{little:[175,82],ring:[310,41],middle:[445,23],index:[571,45],thumb:[700,389]}},lowIndex:{url:new URL("./assets/typing-hand-index-low.webp",import.meta.url).pathname,width:750,height:819,nails:{index:[578,102]}},highIndex:{url:new URL("./assets/typing-hand-index-high.webp",import.meta.url).pathname,width:750,height:961,nails:{index:[590,42]}},highMiddle:{url:new URL("./assets/typing-hand-middle-high.webp",import.meta.url).pathname,width:750,height:819,nails:{middle:[447,25]}}},$=k.home.nails.index[0]-k.home.nails.little[0],I=k.home.nails.index[1]-k.home.nails.little[1],H=$*$+I*I,S=2.54*58,L=S*$/H,z=-S*I/H,G={v:"lowIndex",b:"lowIndex",n:"lowIndex",m:"lowIndex",r:"highIndex",t:"highIndex",y:"highIndex",u:"highIndex",4:"highIndex",5:"highIndex",6:"highIndex",7:"highIndex",e:"highMiddle",i:"highMiddle",3:"highMiddle",8:"highMiddle"};function M(t,e){const i=t==="left"?1:-1,n=e.finger?.startsWith(t),s=w[e.shift]===t,a=n?e.finger.split(" ")[1]:s?"little":"index",o=n?e.key:s?e.shift:t==="left"?"f":"j",l=n&&G[o]||"home",h={...p.get(o).center};!n&&!s&&(h.x-=i*(174-S)/2,h.y+=7);const[b,g]=k[l].nails[a],u=i*L,r=z,c=-i*z,f=L,d=h.x-u*b-c*g,O=h.y-r*b-f*g;return{art:l,finger:n||s?t+" "+a:"",tip:v(h),transform:"matrix("+[u,r,c,f,d,O].map(q).join(" ")+")"}}const D=`<style>
  .kb-figure{container:kb-layout / inline-size;margin:0;width:100%;color:#273047}
  .kb-figure svg{display:block;width:100%;height:auto;overflow:hidden}
  .kb-deck{fill:#e6e8ec;stroke:#c8ccd3;stroke-width:1.5}
  .kb-key-foot{fill:#c7cbd2}
  .kb-key{fill:#fffefc;stroke:#c5cad2;stroke-width:1}
  .kb-cap.mod .kb-key{fill:#f1f2f4}
  .kb-cap[data-active] .kb-key-foot{fill:#1f3288}
  .kb-cap[data-active] .kb-key{fill:#304fbb;stroke:#243e9a;stroke-width:1.6}
  .kb-letter{font:540 19px "DM Sans",system-ui,sans-serif;fill:#252f40;stroke:#ffffffe0;stroke-width:1.25;stroke-linejoin:round;paint-order:stroke fill;text-anchor:middle;dominant-baseline:central}
  .kb-letter.mod{font-size:13px}
  .kb-letter.on{fill:white;font-weight:700;stroke:#193184;stroke-width:3.3;stroke-linejoin:round;paint-order:stroke fill}
  .kb-home{stroke:#9098a4;stroke-width:2;stroke-linecap:round}
  .kb-hand{opacity:.51;transition:transform 115ms cubic-bezier(.2,.7,.3,1),opacity 115ms}
  .kb-hand[data-guiding]{opacity:.67}
  .kb-hand image{opacity:0}
  .kb-hand image[data-selected]{opacity:1}
  .kb-figure[data-size="large"] .kb-letter{font-size:24px}
  .kb-figure[data-size="large"] .kb-letter.mod{font-size:17px}
  .kb-figure[data-size="small"] .kb-letter{font-size:17px}
  .kb-figure[data-size="small"] .kb-letter.mod{font-size:12px}
  .kb-instruction{font:inherit;text-align:center;margin:.45em auto 0;line-height:1.55;text-wrap:balance}
  @container kb-layout (max-width:480px){
    .kb-figure[data-size] .kb-letter{font-size:31px}
    .kb-figure[data-size] .kb-letter.mod{font-size:18px}
    .kb-figure[data-size] .kb-letter.on{font-size:36px}
    .kb-figure[data-size] .kb-letter.mod.on{font-size:24px}
  }
  @media(prefers-reduced-motion:reduce){.kb-hand{transition:none}}
  @media(forced-colors:active){.kb-key,.kb-cap.mod .kb-key,.kb-deck{fill:Canvas;stroke:CanvasText}.kb-letter{fill:CanvasText}.kb-cap[data-active] .kb-key{fill:Highlight;stroke:Highlight}.kb-letter.on{fill:HighlightText;stroke:Highlight}}
</style>`;function B(){const t=globalThis.navigator?.userAgentData?.platform||globalThis.navigator?.platform||"";if(/mac|iphone|ipad/i.test(t))return{MetaLeft:"Option",AltLeft:"\u2318",AltRight:"\u2318",MetaRight:"Option",Backspace:"Delete"};const e=/win/i.test(t)?"Win":"Super";return{MetaLeft:e,MetaRight:e}}function R(t,e,i=!1){const{x:n,y:s}=p.get(t).center;return`<text class="${"kb-letter"+(m[t]?" mod":"")+(i?" on":"")}" x="${n}" y="${s-1}">${x(e[t]||m[t]||t.toUpperCase())}</text>`}function _({id:t,center:e,x:i,y:n,width:s},a){const o=a.key===t||a.shift===t,l=`x="${i+2.5}" width="${s-5}" rx="6"`,h=t==="f"||t==="j"?`<path class="kb-home" d="M${e.x-4} ${e.y+12}h8"/>`:"";return`<g data-key="${x(t)}" data-center="${v(e)}" class="kb-cap${m[t]?" mod":""}"${o?' data-active="true"':""}>
    <rect class="kb-key-foot" ${l} y="${n+3}" height="40"/>
    <rect class="kb-key" ${l} y="${n+2}" height="38"/>
    ${h}</g>`}function A(t,e){const i=e.finger?` data-finger="${e.finger}" data-tip="${e.tip}" data-guiding="true"`:"",n=Object.entries(k).map(([s,a])=>`<image data-pose="${s}"${s===e.art?' data-selected="true"':""} href="${a.url}" width="${a.width}" height="${a.height}"/>`).join("");return`<g class="kb-hand" data-hand="${t}"${i} transform="${e.transform}">${n}</g>`}function C(t,e){t.setAttribute("transform",e.transform);for(const i of t.children)i.dataset.pose===e.art?i.setAttribute("data-selected","true"):i.removeAttribute("data-selected");if(e.finger)t.setAttribute("data-finger",e.finger),t.setAttribute("data-tip",e.tip),t.setAttribute("data-guiding","true");else for(const i of["data-finger","data-tip","data-guiding"])t.removeAttribute(i)}const E=new WeakMap;let F=0;function X(t,e,i={}){const n=U(e),s=["small","large"].includes(i.size)?i.size:"medium",a=i.showInstruction!==!1,o=E.get(t);if(o&&o.target===e&&o.size===s&&o.showInstruction===a&&t.firstElementChild)return n;const l=o?.labels??B(),h=[n.key,n.shift].filter(Boolean),b=h.map(c=>R(c,l,!0)).join(""),g={left:M("left",n),right:M("right",n)},u="Finger placement on a US QWERTY keyboard. "+n.instruction;let r=o?.view;if(r&&t.contains(r.figure)){r.figure.dataset.size=s,r.title.textContent=u,r.caption.hidden=!a,r.caption.textContent=n.instruction;for(const c of o.active)r.keys.get(c).removeAttribute("data-active");for(const c of h)r.keys.get(c).setAttribute("data-active","true");C(r.left,g.left),C(r.right,g.right),r.labels.innerHTML=b}else{const c="typing-guide-"+ ++F;t.innerHTML=`${D}
      <figure class="kb-figure" data-size="${s}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 350" role="img" aria-labelledby="${c}-title">
          <title id="${c}-title">${x(u)}</title>
          <defs>
            <linearGradient id="${c}-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset=".80" stop-color="white"/><stop offset=".92" stop-color="#ccc"/><stop offset="1" stop-color="black"/>
            </linearGradient>
            <mask id="${c}-wrists" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="350">
              <rect width="900" height="350" fill="url(#${c}-fade)"/>
            </mask>
          </defs>
          <rect class="kb-deck" x="1" y="1" width="898" height="242" rx="14"/>
          ${[...p.values()].map(d=>_(d,n)).join("")}
          <g mask="url(#${c}-wrists)">${A("left",g.left)}${A("right",g.right)}</g>
          <g>${[...p.keys()].map(d=>R(d,l)).join("")}</g>
          <g class="kb-active-labels">${b}</g>
        </svg>
        <figcaption class="kb-instruction"${a?"":" hidden"}>${x(n.instruction)}</figcaption>
      </figure>`;const f=t.querySelector?.(".kb-figure");f&&(r={figure:f,title:f.querySelector("title"),caption:f.querySelector("figcaption"),keys:new Map([...f.querySelectorAll("[data-key]")].map(d=>[d.dataset.key,d])),left:f.querySelector('[data-hand="left"]'),right:f.querySelector('[data-hand="right"]'),labels:f.querySelector(".kb-active-labels")})}return E.set(t,{target:e,size:s,showInstruction:a,labels:l,active:h,view:r}),n}export{U as describeKey,X as renderKeyboard};
