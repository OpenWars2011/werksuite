/* FotoWerk – Entwickeln über die Grafikkarte (WebGL2). Gleiche Regler und gleiche Formeln wie processCanvas, nur parallel auf der GPU.
   Fällt automatisch auf die Prozessor-Version zurück, wenn WebGL2 fehlt oder das Bild zu groß für die Grafikkarte ist. */
const processCanvasCPU=processCanvas;
const FWGPU=(()=>{
const cv=document.createElement('canvas');const gl=cv.getContext('webgl2',{preserveDrawingBuffer:true,premultipliedAlpha:false,antialias:false});if(!gl)return null;
const VS=`#version 300 es
in vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const FS1=`#version 300 es
precision highp float;
uniform sampler2D uSrc,uBC,uBT,uCurve;uniform vec3 uWB;uniform float uSh,uHi,uWh,uBl,uCla,uTex,uDeh,uCon,uSat,uVib,uBal;uniform bool uHasC,uHasT,uHsl,uGrade,uBW,uCurveOn;
uniform float uHH[8],uHS[8],uHL[8];uniform vec3 uGS,uGH;in vec2 v;out vec4 o;
const float HU[8]=float[8](0.,30.,60.,120.,180.,230.,275.,320.);
vec3 rgb2hsl(vec3 c){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),l=(mx+mn)/2.,h=0.,s=0.;if(mx!=mn){float d=mx-mn;s=l>.5?d/(2.-mx-mn):d/(mx+mn);
 if(mx==c.r)h=(c.g-c.b)/d+(c.g<c.b?6.:0.);else if(mx==c.g)h=(c.b-c.r)/d+2.;else h=(c.r-c.g)/d+4.;h/=6.;}return vec3(h,s,l);}
float hf(float p,float q,float t){t=fract(t);return t<1./6.?p+(q-p)*6.*t:t<.5?q:t<2./3.?p+(q-p)*(2./3.-t)*6.:p;}
vec3 hsl2rgb(vec3 c){if(c.y==0.)return vec3(c.z);float q=c.z<.5?c.z*(1.+c.y):c.z+c.y-c.z*c.y,p=2.*c.z-q;return vec3(hf(p,q,c.x+1./3.),hf(p,q,c.x),hf(p,q,c.x-1./3.));}
float cu(float x){return texelFetch(uCurve,ivec2(int(floor(clamp(x,0.,1.)*255.+.5)),0),0).r;}
void main(){vec2 t=vec2(v.x,1.-v.y);vec4 s=texture(uSrc,t);vec3 c=s.rgb*uWB;
 float L=dot(c,vec3(.2126,.7152,.0722)),Lc=clamp(L,0.,1.),add=(uSh*.55*pow(1.-Lc,2.)+uHi*.55*Lc*Lc+uWh*.35*pow(Lc,4.)+uBl*.35*pow(1.-Lc,4.))/100.;
 if(add!=0.&&L>1e-4){c*=max(0.,(L+add)/L);L+=add;}
 if(uHasC){float k2=uCla/100.*.9*(1.-abs(Lc-.5)*1.4);c+=(c-texture(uBC,t).rgb)*k2;}
 if(uHasT){c+=(c-texture(uBT,t).rgb)*(uTex/100.*.8);}
 if(uDeh!=0.){float a=uDeh*.12;c=(c-a)/(1.-a);}
 if(uCon!=1.)c=.5+(c-.5)*uCon;
 if(uVib!=0.||uSat!=0.||uDeh!=0.){float av=(c.r+c.g+c.b)/3.,mx=max(c.r,max(c.g,c.b)),amt=min(1.,(mx-av)*2.5),kk=uSat/100.+uVib/100.*(1.-amt)*1.3+uDeh*.3;c+=(c-av)*kk;}
 if(uHsl){vec3 h=rgb2hsl(clamp(c,0.,1.));float hd=h.x*360.,dH=0.,mS=0.,dL=0.;for(int j=0;j<8;j++){float dd=abs(hd-HU[j]);dd=min(dd,360.-dd);float w=max(0.,1.-dd/45.);if(w==0.)continue;dH+=uHH[j]*w*.3;mS+=uHS[j]/100.*w;dL+=uHL[j]/100.*w*.3*h.y;}
  c=hsl2rgb(vec3(fract((hd+dH)/360.+1.),clamp(h.y*(1.+mS),0.,1.),clamp(h.z+dL,0.,1.)));}
 if(uGrade){float ls=clamp(dot(c,vec3(.2126,.7152,.0722)),0.,1.),ws=(1.-ls)*(1.-ls)*(1.-uBal),wh=ls*ls*(1.+uBal);c+=uGS*ws+uGH*wh;}
 if(uBW)c=vec3(dot(c,vec3(.3,.59,.11)));
 c=clamp(c,0.,1.);if(uCurveOn)c=vec3(cu(c.r),cu(c.g),cu(c.b));o=vec4(c,s.a);}`;
const FS2=`#version 300 es
precision highp float;
uniform sampler2D uP,uB;uniform bool uHasB;uniform float uKs,uKn,uVig,uGrain,uSeed;uniform vec2 uWH;in vec2 v;out vec4 o;
float rnd(vec2 p){return fract(sin(dot(p+uSeed,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 s=texture(uP,v);vec3 c=s.rgb;if(uHasB){vec3 b=texture(uB,vec2(v.x,1.-v.y)).rgb;if(uKn>0.)c=c+(b-c)*uKn;if(uKs>0.)c=c+(c-b)*uKs*(1.-uKn);c=clamp(c,0.,1.);}
 if(uVig!=0.){vec2 px=vec2(v.x,1.-v.y)*uWH;float R=length(uWH)/2.,d=length(px-uWH/2.),a=clamp((d-R*.45)/(R*.55),0.,1.)*abs(uVig)/100.*.85;c=uVig<0.?c*(1.-a):c*(1.-a)+a;}
 if(uGrain!=0.){c+=(rnd(gl_FragCoord.xy)-.5)*uGrain/255.;c=clamp(c,0.,1.);}o=vec4(c,s.a);}`;
const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const u=gl.getActiveUniform(p,i),nm=u.name.replace(/\[0\]$/,'');U[nm]=gl.getUniformLocation(p,u.name)}return{p,U}};
let P1,P2;try{P1=prog(FS1);P2=prog(FS2)}catch(e){console.warn('FotoWerk GPU aus:',e.message);return null}
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
const T=[0,1,2,3].map(()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t});
const up=(unit,src)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,T[unit]);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)};
const blurC=(c,r)=>{const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const x=t.getContext('2d');x.filter=`blur(${r}px)`;x.drawImage(c,0,0);return t};
const MAX=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0],16384);
function run(src,s,noGeo){const c=noGeo?(()=>{const t=document.createElement('canvas');t.width=src.width;t.height=src.height;t.getContext('2d').drawImage(src,0,0);return t})():geometry(src,s);if(ident(s))return c;
  const W=c.width,H=c.height;if(W>MAX||H>MAX||gl.isContextLost())return null;const k=Math.max(W,H)/1200;cv.width=W;cv.height=H;gl.viewport(0,0,W,H);
  /* Durchgang 1: Farbe & Tonwerte */
  gl.useProgram(P1.p);const U=P1.U;up(0,c);gl.uniform1i(U.uSrc,0);
  if(s.cla){up(1,blurC(c,22*k));gl.uniform1i(U.uBC,1)}if(s.tex){up(2,blurC(c,3*k));gl.uniform1i(U.uBT,2)}
  const cu=curveLUT(s.curve),c8=new Uint8Array(256*4);for(let i=0;i<256;i++)c8[i*4]=Math.round(cu[i]*255);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,T[3]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,c8);gl.uniform1i(U.uCurve,3);
  const idC=s.curve.length===2&&s.curve[0][0]===0&&s.curve[0][1]===0&&s.curve[1][0]===255&&s.curve[1][1]===255,ex=Math.pow(2,s.exp);
  gl.uniform3f(U.uWB,(1+s.temp/220)*ex,(1-s.tint/260)*ex,(1-s.temp/220)*ex);[['uSh','sh'],['uHi','hi'],['uWh','wh'],['uBl','bl'],['uCla','cla'],['uTex','tex'],['uSat','sat'],['uVib','vib']].forEach(([u,f])=>gl.uniform1f(U[u],s[f]));
  gl.uniform1f(U.uDeh,s.deh/100);gl.uniform1f(U.uCon,1+s.con/100);gl.uniform1f(U.uBal,s.gBal/100);gl.uniform1i(U.uHasC,s.cla?1:0);gl.uniform1i(U.uHasT,s.tex?1:0);
  gl.uniform1i(U.uHsl,s.hh.some(v=>v)||s.hs.some(v=>v)||s.hl.some(v=>v)?1:0);gl.uniform1fv(U.uHH,s.hh);gl.uniform1fv(U.uHS,s.hs);gl.uniform1fv(U.uHL,s.hl);
  const gcol=(h,sat)=>hsl2rgb(h/360,1,.5).map(v=>(v/255-.5)*sat/100*.25);gl.uniform1i(U.uGrade,s.gSh[1]||s.gHi[1]?1:0);gl.uniform3fv(U.uGS,gcol(...s.gSh));gl.uniform3fv(U.uGH,gcol(...s.gHi));gl.uniform1i(U.uBW,s.bw?1:0);gl.uniform1i(U.uCurveOn,idC?0:1);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  /* Durchgang 2: Schärfen/Rauschen, Vignette, Körnung */
  if(s.sharp>0||s.nr>0||s.vig||s.grain){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T[0]);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,W,H,0);
   const hasB=s.sharp>0||s.nr>0;if(hasB)up(1,blurC(cv,Math.max(.6,(s.nr?1.4:.8)*k)));gl.useProgram(P2.p);const V=P2.U;gl.uniform1i(V.uP,0);gl.uniform1i(V.uB,1);gl.uniform1i(V.uHasB,hasB?1:0);
   gl.uniform1f(V.uKs,s.sharp/100*1.2);gl.uniform1f(V.uKn,s.nr/100);gl.uniform1f(V.uVig,s.vig);gl.uniform1f(V.uGrain,s.grain*.9);gl.uniform1f(V.uSeed,Math.random()*100);gl.uniform2f(V.uWH,W,H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  const x=c.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(cv,0,0);return c}
return{run,gl,max:MAX};
})();
let FW_GPU_ON=!!FWGPU&&localStorage.getItem('fw-gpu')!=='0';
processCanvas=function(src,s,noGeo){if(FW_GPU_ON){try{const r=FWGPU.run(src,s,noGeo);if(r)return r}catch(e){console.warn('GPU-Fehler, nutze Prozessor:',e);FW_GPU_ON=false}}return processCanvasCPU(src,s,noGeo)};
addEventListener('load',()=>{const st=document.querySelector('.status,#status,footer,.statusbar');if(st&&FWGPU){const b=document.createElement('span');b.style.cssText='margin-left:12px;cursor:pointer;opacity:.85';const upd=()=>b.textContent=FW_GPU_ON?'⚡ Grafikkarte':'🐢 Prozessor';upd();b.title='Klicken zum Umschalten: Bildberechnung über Grafikkarte (schnell) oder Prozessor';b.onclick=()=>{FW_GPU_ON=!FW_GPU_ON;localStorage.setItem('fw-gpu',FW_GPU_ON?'1':'0');upd();typeof redraw==='function'&&redraw()};st.append(b)}});
