import{billows as U,mistTexture as I}from"./cloud-form.js";const L=`
attribute vec3 xyz;
attribute vec3 shade;
attribute vec2 uv;
attribute vec2 billboard;
attribute float material;
uniform vec3 camera;
uniform vec3 cloudOrigin;
uniform mediump float clock;
uniform vec2 yaw;
uniform vec3 projection;
varying vec3 color;
varying vec3 world;
varying vec2 tex;
varying float kind;
varying float depth;
void main(){
 vec3 d=xyz-camera;
 if(material>5.5){
   d+=cloudOrigin;
   d.x+=.58*(sin(clock*.29+xyz.z*.34)-sin(xyz.z*.34));
   d.y+=.34*(sin(clock*.19+xyz.x*.24)-sin(xyz.x*.24));
 }
 float side=d.x*yaw.y-d.z*yaw.x+billboard.x;
 depth=d.x*yaw.x+d.z*yaw.y;
 gl_Position=vec4(side*projection.x,(d.y+billboard.y)*projection.y+depth*projection.z,1.003*depth-1.402,depth);
 color=shade;world=xyz;tex=uv;kind=material;
}`,P=`
precision mediump float;
varying vec3 color;
varying vec3 world;
varying vec2 tex;
varying float kind;
varying float depth;
uniform sampler2D needles;
uniform sampler2D ground;
uniform sampler2D shadows;
uniform sampler2D cloudTexture;
uniform mediump float clock;
uniform float night;
void main(){
 if(kind>5.5){
  vec4 puff=texture2D(cloudTexture,tex);
  if(puff.a<.012)discard;
  gl_FragColor=vec4(puff.rgb*color,puff.a);
  return;
 }
 vec3 rgb=color;
 float alpha=1.;
 if(kind>4.5){
  rgb=mix(rgb,vec3(1.,.78,.43),night*.5);
 }else if(kind>3.5){
  float stripe=texture2D(ground,vec2(world.x*.36+world.z*.17,world.z*.035)).r; rgb+=vec3(.12,.085,.055)*(stripe-.5);
 }else if(kind>2.5){
  vec4 pixel=texture2D(needles,tex);if(pixel.a<.21)discard;
  rgb=pixel.rgb*mix(vec3(1.),vec3(.67,.78,1.03),night);alpha=pixel.a;
 }else if(kind>1.5){
  float swell=sin(world.x*.62+world.z*1.98+clock*.62)+.34*sin(world.x*.46-world.z*2.5-clock*.47);
  float ribbon=texture2D(ground,vec2(world.x*.024+clock*.001,world.z*.18+clock*.006)).r;
  float shine=smoothstep(.67,1.29,swell)*smoothstep(.20,.74,ribbon);
  rgb=mix(vec3(.28,.42,.50),vec3(.59,.64,.67),smoothstep(-1.30,.60,swell));
  rgb*=mix(vec3(1.),vec3(.55,.71,.95),night);
  rgb+=shine*mix(vec3(.30,.19,.12),vec3(.34,.36,.39),night);
  rgb*=1.-texture2D(shadows,(world.xz+200.)/400.).r*.42;
 }else if(kind>.5){
  float macro=texture2D(ground,world.xz*.018).r;
  vec3 grain=texture2D(ground,world.xz*.14).rgb-.5;
  rgb+=grain*vec3(.14,.14,.11)+(macro-.5)*vec3(.15,.11,.08);
  float shadow=texture2D(shadows,(world.xz+200.)/400.).r;
  rgb=mix(rgb,rgb*vec3(.53,.63,.79),shadow);
 }
 float mist=clamp((depth-29.)/270.,0.,.68);
 gl_FragColor=vec4(mix(rgb,mix(vec3(.44,.49,.58),vec3(.27,.34,.54),night),mist),alpha);
}`;let _,w=!1;function M(v){const d=document.createElement("canvas"),e=d.getContext("webgl",{alpha:!0,antialias:!0,premultipliedAlpha:!1,preserveDrawingBuffer:!0,powerPreference:"low-power"});if(!e)return null;const n=e.createProgram();for(const[o,i]of[[e.VERTEX_SHADER,L],[e.FRAGMENT_SHADER,P]]){const a=e.createShader(o);if(e.shaderSource(a,i),e.compileShader(a),!e.getShaderParameter(a,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(a));e.attachShader(n,a)}if(e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS))throw Error(e.getProgramInfoLog(n));e.useProgram(n);const u=(o,i,a,f)=>{e.activeTexture(e.TEXTURE0+i),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,o),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,f?e.REPEAT:e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,f?e.REPEAT:e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.generateMipmap(e.TEXTURE_2D),e.uniform1i(e.getUniformLocation(n,a),i)},h=document.createElement("canvas");h.width=1024,h.height=1024;const l=h.getContext("2d");for(let o=0;o<16;o++)l.drawImage(v(o),o%4*256+2,Math.floor(o/4)*256+1,252,254);u(h,0,"needles",!1);const m=document.createElement("canvas");m.width=m.height=256;const T=m.getContext("2d"),s=T.createImageData(256,256);let r=4419;for(let o=0;o<s.data.length;o+=4){r=Math.imul(r,1664525)+1013904223>>>0;const i=o/4%256,a=Math.floor(o/4/256),f=123+((r>>>24)-128)*.54+13*Math.sin(2*Math.PI*(i+2*a)/256)+12*Math.cos(2*Math.PI*(3*i-a)/256);s.data[o]=f,s.data[o+1]=f,s.data[o+2]=f,s.data[o+3]=255}T.putImageData(s,0,0),u(m,1,"ground",!0),e.uniform1i(e.getUniformLocation(n,"shadows"),2),u(I(),3,"cloudTexture",!1);const t=e.createBuffer(),c=Object.fromEntries(["camera","yaw","projection","clock","night","cloudOrigin"].map(o=>[o,e.getUniformLocation(n,o)])),g=[["xyz",3],["shade",3],["uv",2],["billboard",2],["material",1]].map(([o,i])=>({loc:e.getAttribLocation(n,o),size:i}));return d.addEventListener("webglcontextlost",()=>{w=!0}),{canvas:d,gl:e,uniforms:c,attributes:g,cloudBuffer:t,buffers:new WeakMap}}function S(v,d){const{gl:e}=v,n=[];for(const r of d)if(r.base){const t=r.seed%16,c=t%4,g=Math.floor(t/4),o=r.size,i=o*164/320;for(const[a,f,x,E]of[[-.5,0,0,1],[.5,0,1,1],[.5,1,1,0],[-.5,0,0,1],[.5,1,1,0],[-.5,1,0,0]])n.push(r.base.x,r.base.y,r.base.z,1,1,1,(c+(x*.988+.006))/4,(g+(E*.988+.006))/4,a*i,f*o,3)}else for(let t=1;t<r.pts.length-1;t++)for(const c of[r.pts[0],r.pts[t],r.pts[t+1]])n.push(c.x,c.y,c.z,r.shade[0]/255,r.shade[1]/255,r.shade[2]/255,0,0,0,0,r.material||0);const u=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,u),e.bufferData(e.ARRAY_BUFFER,new Float32Array(n),e.STATIC_DRAW);const h=document.createElement("canvas");h.width=h.height=512;const l=h.getContext("2d"),m=512/400;l.fillStyle="black",l.fillRect(0,0,512,512);function T(r,t,c,g,o,i){const a=o*.77,f=a*.72,x=a*.35;l.save(),l.translate((r+200+f)*m,(t+200+x)*m),l.rotate(.43),l.scale((c+a)*m,g*m);const E=l.createRadialGradient(0,0,0,0,0,1);E.addColorStop(0,"rgba(255,255,255,"+i+")"),E.addColorStop(.56,"rgba(255,255,255,"+i*.83+")"),E.addColorStop(1,"rgba(255,255,255,0)"),l.fillStyle=E,l.fillRect(-1,-1,2,2),l.restore()}for(const r of d)r.base&&T(r.base.x,r.base.z,r.size*.15,r.size*.19,r.size,.58);for(const r of d.shadows)T(r.x,r.z,r.rx,r.rz,r.height,r.opacity);e.activeTexture(e.TEXTURE2);const s=e.createTexture();return e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,h),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),{buffer:u,count:n.length/11,shadows:s}}function F(v,d,e,n,u,h,l,m,T,s=null){if(w)return!1;try{_??=M(e)}catch(x){return console.warn("Using the perspective canvas renderer.",x),w=!0,!1}if(!_)return w=!0,!1;const r=_,{gl:t,canvas:c,uniforms:g}=r,o=v.canvas.width,i=v.canvas.height;(c.width!==o||c.height!==i)&&(c.width=o,c.height=i),t.viewport(0,0,o,i);let a=r.buffers.get(d);a||(a=S(r,d),r.buffers.set(d,a)),t.activeTexture(t.TEXTURE2),t.bindTexture(t.TEXTURE_2D,a.shadows),t.bindBuffer(t.ARRAY_BUFFER,a.buffer);function f(){let x=0;for(const{loc:E,size:R}of r.attributes)t.enableVertexAttribArray(E),t.vertexAttribPointer(E,R,t.FLOAT,!1,44,x*4),x+=R}if(f(),t.uniform3f(g.camera,n.x,h,n.z),t.uniform2f(g.yaw,Math.sin(u),Math.cos(u)),t.uniform3f(g.projection,2*l/o,2*l/i,1-2*m/i),t.uniform1f(g.clock,T%1e3),t.uniform1f(g.night,d.moonlit?1:0),t.enable(t.DEPTH_TEST),t.depthFunc(t.LEQUAL),t.disable(t.CULL_FACE),t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT),t.drawArrays(t.TRIANGLES,0,a.count),s){const x=Math.sin(u),E=Math.cos(u),R=Math.round(u*180/Math.PI);if(t.bindBuffer(t.ARRAY_BUFFER,r.cloudBuffer),r.cloudBearing!==R){const z=[...U].sort((p,b)=>(b.x-p.x)*x+(b.z-p.z)*E),A=[];for(const p of z){const b=.94+p.variation*.08;for(const[y,D]of[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])A.push(p.x,p.y,p.z,b,b,b,y,D,(y-.5)*p.width,(.5-D)*p.height,6)}t.bufferData(t.ARRAY_BUFFER,new Float32Array(A),t.DYNAMIC_DRAW),r.cloudBearing=R}t.uniform3f(g.cloudOrigin,s.x,0,s.z),f(),t.depthMask(!1),t.enable(t.BLEND),t.blendFuncSeparate(t.SRC_ALPHA,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA),t.drawArrays(t.TRIANGLES,0,U.length*6),t.disable(t.BLEND),t.depthMask(!0)}return v.drawImage(c,0,0),!0}export{F as depthLayer};
