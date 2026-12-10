function a(r,s){const t=Math.max(0,r-s),e=Math.sqrt(2*9.81*t);return{head:t,pressure:9.81*t,speed:e,rate:.1*e}}export{a as flowAt};
