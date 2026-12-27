import * as THREE from './lib/three.module.js';
import {WORKS} from './data.js?v=2';
import {MOTION,SPRITES,SPRITE_MOTION,pack} from './motion.js?v=2';
const $=s=>document.querySelector(s),N=WORKS.length;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas=$('#gl'),fx=$('#fx'),fc=fx.getContext('2d');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true})}catch(e){$('#name').textContent='展厅打不开';$('#by').textContent='这个浏览器没有开启 WebGL，请换用新版 Chrome、Safari 或 Edge。';throw e}
renderer.outputColorSpace=THREE.LinearSRGBColorSpace; // paint pixels exactly as photographed
const loader=new THREE.TextureLoader();
const DPR=Math.min(devicePixelRatio||1,1.6);
let VW=1,VH=1,mode='hall',time=0,cur=0,target=0,vel=0,enterK=0;
const tex=(u,cb)=>{const t=loader.load(u,cb);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;return t};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,mod=(a,n)=>((a%n)+n)%n;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};

/* ---------- the hall ---------- */
const BG=new THREE.Color('#e9e5dc');
const hall=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,60);
const clothV=`uniform float t,ph,flat_,vel;uniform vec2 size;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
vec3 cloth(vec2 p){vec2 q=p/size*2.;float k=1.-flat_;
 float z=.13*sin(p.x*1.7+t*.85+ph)+.10*sin(p.y*2.1-t*.7+p.x*.9+ph*1.7)+.045*sin(p.x*4.3-p.y*2.6+t*1.5+ph);
 float edge=pow(abs(q.x),2.2);
 z+=edge*.17*sin(t*.62+ph*2.+q.y*1.6+sign(q.x)*1.3);
 float cr=pow(max(0.,q.x*q.y),2.)+pow(max(0.,-q.x*q.y),2.);
 z+=cr*.26*sin(t*.5+ph*3.+q.x*2.);
 z+=-vel*(.35*q.x*q.x+.12*sin(q.y*3.+t*2.))*1.1;
 vec3 r=vec3(p,z*k);
 r.x-=k*edge*.07*sign(q.x)*(1.+sin(t*.62+ph+q.y*2.));
 r.y+=k*(.05*sin(q.x*2.4+t*.6+ph)+.03*sin(q.x*5.+ph-t*.8));return r;}
void main(){vUv=uv;vec2 p=position.xy;vec3 a=cloth(p);float e=.02;vec3 b=cloth(p+vec2(e,0.)),c=cloth(p+vec2(0.,e));
 vN=normalize(mat3(modelMatrix)*normalize(cross(b-a,c-a)));vec4 w=modelMatrix*vec4(a,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const clothF=`precision highp float;uniform sampler2D map;uniform vec3 mount,bg;uniform vec2 size;uniform float fog,ready,op;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
void main(){vec2 p=vUv*size;vec2 d=min(p,size-p);float m=min(d.x,d.y);float B=.17,L=.052;
 vec3 col;vec2 uv=(p-(B+L))/(size-2.*(B+L));float wv=.5+.5*sin(p.x*420.)*sin(p.y*420.);
 float twill=.5+.5*sin((p.x+p.y)*52.)*sin((p.x-p.y)*52.);
 if(m<B)col=mount*(.93+.09*smoothstep(.45,.75,twill));
 else if(m<B+L)col=vec3(.955,.935,.885);
 else col=mix(mount*.8+.12,texture2D(map,uv).rgb,ready);
 if(abs(m-B)<.004)col*=.78;
 vec3 n=normalize(vN);float back=gl_FrontFacing?0.:1.;if(back>.5){n=-n;col=mix(mount*.85+.1,col,.18);}
 vec3 V=normalize(cameraPosition-vP);float dif=dot(n,normalize(vec3(-.35,.55,.85)));
 float li=.70+.44*max(dif,0.)+.06*wv;float sp=pow(max(dot(n,normalize(normalize(vec3(-.35,.55,.85))+V)),0.),26.)*.10;
 col=col*li+sp;col=mix(col,bg,fog);gl_FragColor=vec4(col,op);}`;
const HH=2.55,panels=[];
const shTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'rgba(60,48,34,.55)');r.addColorStop(.5,'rgba(60,48,34,.2)');r.addColorStop(1,'rgba(60,48,34,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
WORKS.forEach((w,i)=>{
 const ih=HH-.444,iw=ih*w.hall,W=iw+.444;
 const u={t:{value:0},ph:{value:i*1.9},flat_:{value:0},vel:{value:0},size:{value:new THREE.Vector2(W,HH)},map:{value:null},mount:{value:new THREE.Color().setStyle(w.pc,THREE.LinearSRGBColorSpace)},bg:{value:new THREE.Color().setStyle('#e9e5dc',THREE.LinearSRGBColorSpace)},fog:{value:0},ready:{value:0},op:{value:1}};
 u.map.value=tex(`img/${w.id}_hall.webp`,()=>u.ready.value=1);
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(W,HH,40,40),new THREE.ShaderMaterial({uniforms:u,vertexShader:clothV,fragmentShader:clothF,side:THREE.DoubleSide,transparent:true}));
 const sh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;
 mesh.userData.i=i;hall.add(sh,mesh);panels.push({mesh,sh,u,W});
});
const RING=5.1;
function drawHall(dt){
 const d=target-cur;const pv=cur;cur+=d*(1-Math.exp(-dt*4.2));vel=lerp(vel,dt>0?(cur-pv)/dt:0,.25);
 const nar=VW<700;cam.aspect=VW/VH;const dist=nar?11.6:9.4;cam.position.set(0,.18,lerp(dist,dist*.62,enterK));cam.lookAt(0,nar?-.05:-.02,0);cam.updateProjectionMatrix();
 const step=PIx2/N*(nar?1.12:1.18);
 panels.forEach((p,i)=>{let o=mod(i-cur+N/2,N)-N/2;const a=o*step;const ao=Math.abs(o);
  const spread=RING*1.02;p.mesh.position.set(Math.sin(a)*spread,.34+Math.sin(time*.55+i*1.3)*.045,(Math.cos(a)-1)*spread*.92);
  p.mesh.rotation.y=Math.sin(a)*.78;p.mesh.rotation.z=Math.sin(time*.4+i)*.012;
  const s=1-.0*ao;p.mesh.scale.setScalar(s);
  p.u.t.value=reduce?i:time;p.u.vel.value=clamp(vel*.45,-1,1);p.u.flat_.value=(ao<.5?enterK:0);
  p.u.fog.value=clamp((ao-1.3)*.2,0,.62);p.u.op.value=clamp((4.6-ao)*1.4,0,1)*(ao<.5?1:1-enterK);p.mesh.visible=ao<4.7;p.sh.visible=p.mesh.visible;
  p.mesh.renderOrder=100-ao*10;p.sh.position.set(p.mesh.position.x,-1.42,p.mesh.position.z+.05);p.sh.scale.set(p.W*1.35,1.15,1);p.sh.material.opacity=.62*p.u.op.value*(1-p.u.fog.value);
 });
 renderer.setViewport(0,0,VW,VH);renderer.setScissorTest(false);renderer.render(hall,cam);
}
const PIx2=Math.PI*2;

/* ---------- inside a painting ---------- */
const warpV=`precision highp float;precision highp int;uniform sampler2D defs;uniform int nd;uniform vec4 rect;uniform vec4 xf;uniform vec3 spr;uniform vec2 pivot;uniform vec4 outer;varying vec2 vUv;varying vec2 vR;
void main(){vUv=uv;vec2 p=vec2(rect.x+uv.x*rect.z,rect.y+(1.-uv.y)*rect.w);vR=p;vec2 D=vec2(0.);
 for(int i=0;i<nd;i++){vec4 a=texelFetch(defs,ivec2(0,i),0);vec4 b=texelFetch(defs,ivec2(1,i),0);vec2 q=p-a.xy;q=vec2(b.x*q.x+b.y*q.y,-b.y*q.x+b.x*q.y)/a.zw;if(b.w>.5&&b.w<1.5&&texelFetch(defs,ivec2(3,i),0).x>.5){q.y*=q.y;q.y*=q.y;}float e=dot(q,q);if(e>=1.)continue;
  float w=1.-smoothstep(b.z,1.,sqrt(e));vec4 c=texelFetch(defs,ivec2(2,i),0);
  if(b.w<.5){vec2 v=p-c.xy;D+=w*vec2(c.w*v.x-c.z*v.y,c.z*v.x+c.w*v.y);}
  else if(b.w<1.5)D+=w*c.xy;
  else{vec4 d=texelFetch(defs,ivec2(3,i),0);float g=d.w>0.?smoothstep(0.,d.w,distance(p,c.xy)):1.;D+=w*g*d.xy*sin(dot(c.zw,p)-d.z);}}
 if(outer.z>0.){float m=outer.w*.045;vec2 a=min(p-outer.xy,outer.xy+outer.zw-p);D*=smoothstep(vec2(0.),vec2(m),a);}
 p+=D;vec2 v=p-pivot;v.x*=spr.z;float s=sin(xf.w),k=cos(xf.w);p=pivot+vec2(k*v.x-s*v.y,s*v.x+k*v.y)+spr.xy;
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,-p.y,0.,1.);}`;
const warpF=`precision highp float;uniform sampler2D map;uniform float op;varying vec2 vUv;void main(){vec4 c=texture2D(map,vUv);if(c.a<.004)discard;gl_FragColor=vec4(c.rgb,c.a*op);}`;
const stage=new THREE.Scene(),ocam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10);
const mountM=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial()),paperM=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial());
let act=null,K=1,Kt=1,view={x:0,y:0,s:1},goal={x:0,y:0,s:1},drift=true,loadN=0;
const hits=(d,x0,y0,x1,y1)=>{const r=Math.max(d.rx,d.ry);return d.cx+r>x0&&d.cx-r<x1&&d.cy+r>y0&&d.cy-r<y1};
function part(url,rect,list,z,done,outer){
 const n=Math.max(1,list.length),arr=new Float32Array(n*16),dt=new THREE.DataTexture(arr,4,n,THREE.RGBAFormat,THREE.FloatType);dt.needsUpdate=true;
 const cell=z?1.6:Math.max(url.includes('/07_')?3.4:4.2,Math.sqrt(rect[2]*rect[3]/22000));
 const g=new THREE.PlaneGeometry(1,1,Math.min(260,Math.ceil(rect[2]/cell)),Math.min(260,Math.ceil(rect[3]/cell)));
 const u={defs:{value:dt},nd:{value:list.length},rect:{value:new THREE.Vector4(...rect)},xf:{value:new THREE.Vector4(0,0,0,0)},spr:{value:new THREE.Vector3(0,0,1)},pivot:{value:new THREE.Vector2(rect[0]+rect[2]/2,rect[1]+rect[3]/2)},outer:{value:new THREE.Vector4(...(outer||[0,0,0,0]))},map:{value:tex(url,done)},op:{value:1}};
 u.map.value.generateMipmaps=true;u.map.value.minFilter=THREE.LinearMipmapLinearFilter;
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:warpV,fragmentShader:warpF,transparent:!!z,depthTest:false,depthWrite:false}));m.frustumCulled=false;m.renderOrder=5+z;return{m,u,arr,dt,list,off:0};
}
function openWork(w){
 closeWork();const[x0,y0,x1,y1]=w.rect,W=x1-x0,H=y1-y0,list=MOTION[w.id]||[];
 act={w,x0,y0,W,H,parts:[],sprites:[],t0:time};loadN=w.tiles.length;$('#stage').classList.add('loading');
 const me=act,done=()=>{if(act===me&&--loadN<=0)$('#stage').classList.remove('loading')};
 w.tiles.forEach(([a,b],i)=>{const r=[x0+a*W,y0,(b-a)*W,H];act.parts.push(part(`img/${w.id}_t${i}.webp`,r,list.filter(d=>hits(d,r[0],r[1],r[0]+r[2],r[1]+r[3])),0,done,[x0,y0,W,H]))});
 w.sprites.forEach((s,i)=>{const[a,b,c,d]=s.r;const p=part(`img/${w.id}_${s.n}.webp`,[a,b,c-a,d-b],SPRITE_MOTION[s.n]||[],1+i);p.n=s.n;act.sprites.push(p)});
 mountM.material.color.setStyle(w.pc,THREE.LinearSRGBColorSpace);paperM.material.color.setStyle('#f4efe2',THREE.LinearSRGBColorSpace);
 mountM.material.depthTest=paperM.material.depthTest=false;mountM.renderOrder=1;paperM.renderOrder=2;
 const g1=H*.012,g2=H*.06;paperM.scale.set(W+g1*2,H+g1*2,1);mountM.scale.set(W+g2*2,H+g2*2,1);for(const m of[paperM,mountM])m.position.set(x0+W/2,-(y0+H/2),0);
 stage.add(mountM,paperM,...act.parts.map(p=>p.m),...act.sprites.map(p=>p.m));
 K=reduce?0:1;Kt=K;syncStill();fit(true);drift=!reduce&&W/H>2;seed(w);
 const mini=$('#mini');mini.hidden=!(W/H>2);$('#mini img').src=`img/${w.id}_mini.webp`;
}
function closeWork(){if(!act)return;for(const p of[...act.parts,...act.sprites]){stage.remove(p.m);p.m.geometry.dispose();p.m.material.dispose();p.u.map.value.dispose();p.dt.dispose()}act=null}
const box=()=>{const r=$('#stage').getBoundingClientRect();return{l:r.left,t:r.top,w:r.width,h:r.height}};
function fitScale(){const b=box(),a=act.W/act.H;return a>2?Math.min(b.h*.72/act.H,b.w*2.2/act.H):Math.min(b.w*.88/act.W,b.h*.84/act.H)}
function fit(now){if(!act)return;const s=fitScale(),b=box(),long=act.W/act.H>2;goal={s,x:act.x0+act.W/2,y:act.y0+act.H/2};if(long&&act.W*s>b.w)goal.x=act.x0+act.W-b.w/s/2+act.H*.08;if(now)view={...goal}}
function bound(g){const b=box(),px=act.H*.08,hw=b.w/g.s/2,hh=b.h/g.s/2;const cx=act.x0+act.W/2,cy=act.y0+act.H/2;
 g.x=act.W+2*px<=2*hw?cx:clamp(g.x,act.x0-px+hw,act.x0+act.W+px-hw);g.y=act.H+2*px<=2*hh?cy:clamp(g.y,act.y0-px+hh,act.y0+act.H+px-hh)}
function drawWork(dt){
 const b=box();K+=(Kt-K)*(1-Math.exp(-dt*5));if(Math.abs(Kt-K)<.002)K=Kt;
 if(drift&&Kt===1){const nx=goal.x-dt*act.H*.028;const before=goal.x;goal.x=nx;bound(goal);if(goal.x===before||goal.x>nx+.01)drift=false}
 bound(goal);const e=1-Math.exp(-dt*6);view.x=lerp(view.x,goal.x,e);view.y=lerp(view.y,goal.y,e);view.s=lerp(view.s,goal.s,e);
 const vw=b.w/view.s/2+act.H*.05;for(const p of act.parts){const r=p.u.rect.value;p.m.visible=r.x<view.x+vw&&r.x+r.z>view.x-vw;if(!p.m.visible)continue;pack(p.list,time,K,p.arr);p.dt.needsUpdate=true}
 for(const p of act.sprites){pack(p.list,time,K,p.arr);p.dt.needsUpdate=true;const s=SPRITES[p.n](time);p.u.spr.value.set(s.x*K,s.y*K,lerp(1,s.f,K));p.u.xf.value.w=s.r*K}
 const hw=b.w/view.s/2,hh=b.h/view.s/2;ocam.left=view.x-hw;ocam.right=view.x+hw;ocam.top=-view.y+hh;ocam.bottom=-view.y-hh;ocam.updateProjectionMatrix();
 renderer.setScissorTest(true);renderer.setScissor(b.l,VH-b.t-b.h,b.w,b.h);renderer.setViewport(b.l,VH-b.t-b.h,b.w,b.h);renderer.render(stage,ocam);
 effects(b,dt);
 const m=$('#mini');if(!m.hidden){const i=$('#mini i');const f=clamp((view.x-hw-act.x0)/act.W,0,1),g=clamp((view.x+hw-act.x0)/act.W,0,1);i.style.left=f*100+'%';i.style.width=(g-f)*100+'%'}
}

/* ---------- small things in the air ---------- */
let P=[];const rnd=(a,b)=>a+Math.random()*(b-a);
const FX={'06':{n:26,k:'ember'},'04':{n:34,k:'petal',c:['#f3d6c2','#e9b7a4','#d9efe2']},'08':{n:22,k:'petal',c:['#e6c36a','#59b893','#c97a5a']},'09':{n:12,k:'petal',c:['#e7b9a6','#d99a8c']},'10':{n:14,k:'petal',c:['#6b4a24','#8a6530','#40301a']},'03':{n:9,k:'mist'},'12':{n:9,k:'petal',c:['#6f6a3c','#8f8449']},'02':{n:60,k:'glint'}};
function spawn(p,first){const a=act,f=FX[a.w.id];p.k=f.k;p.a=0;p.life=0;
 if(f.k==='ember'){p.x=rnd(668,725);p.y=rnd(292,304);p.vx=rnd(-3,3);p.vy=rnd(-26,-12);p.r=rnd(.5,1.2);p.max=rnd(1.2,3)}
 else if(f.k==='petal'){const z=a.w.id;const sx=z==='10'?[530,1060]:z==='12'?[0,1800]:z==='09'?[150,420]:[a.x0,a.x0+a.W];p.x=rnd(...sx);p.y=first?rnd(a.y0,a.y0+a.H):a.y0+(z==='10'?rnd(30,190):z==='09'?rnd(40,200):-5);p.vx=rnd(2,9)*a.H/480;p.vy=rnd(9,20)*a.H/480;p.r=rnd(2.2,4)*a.H/480;p.max=rnd(10,22);p.c=f.c[Math.floor(rnd(0,f.c.length))];p.ph=rnd(0,6)}
 else if(f.k==='mist'){const q=[[210,300],[720,390],[560,320],[660,480],[1300,270],[1320,530],[1120,250],[1300,600],[1400,350]][P.indexOf(p)%9]||[700,400];p.hx=q[0];p.hy=q[1];p.r=rnd(90,150);p.ph=rnd(0,6);p.max=1e9}
 else if(f.k==='glint'){p.x=rnd(300,700);p.y=rnd(20,540);p.r=rnd(5,14);p.max=rnd(1.5,4);if(p.x<400&&p.y>150)p.x+=200}
 if(first)p.life=rnd(0,Math.min(p.max,10))}
function seed(w){const f=FX[w.id];P=[];if(f)for(let i=0;i<f.n;i++){const p={};P.push(p);spawn(p,true)}}
function effects(b,dt){
 fc.setTransform(DPR,0,0,DPR,0,0);fc.clearRect(0,0,VW,VH);if(!act||K<.01)return;fc.save();fc.beginPath();fc.rect(b.l,b.t,b.w,b.h);fc.clip();
 fc.translate(b.l+b.w/2,b.t+b.h/2);fc.scale(view.s,view.s);fc.translate(-view.x,-view.y);fc.beginPath();fc.rect(act.x0,act.y0,act.W,act.H);fc.clip();
 const glow=(x,y,r,c,a)=>{const g=fc.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c+a+')');g.addColorStop(1,c+'0)');fc.fillStyle=g;fc.fillRect(x-r,y-r,2*r,2*r)};
 if(act.w.id==='06'){fc.globalCompositeOperation='screen';glow(696,299,46,'rgba(255,120,40,',(.42+.14*Math.sin(time*7)+.08*Math.sin(time*17))*K);fc.globalCompositeOperation='source-over'}
 if(act.w.id==='04'){fc.globalCompositeOperation='screen';glow(846,370,170+12*Math.sin(time*1.2),'rgba(150,255,220,',(.20+.08*Math.sin(time*1.2))*K);fc.globalCompositeOperation='source-over'}
 for(const p of P){p.life+=dt;if(p.life>p.max||(p.k==='petal'&&p.y>act.y0+act.H+10)){spawn(p,false)}const q=p.life/p.max;
  if(p.k==='ember'){p.x+=(p.vx+Math.sin(time*5+p.r*9)*5)*dt;p.y+=p.vy*dt;fc.fillStyle=`rgba(255,${150-q*70|0},50,${Math.sin(q*Math.PI)*.95*K})`;fc.beginPath();fc.arc(p.x,p.y,p.r,0,7);fc.fill()}
  else if(p.k==='petal'){p.x+=(p.vx+Math.sin(time*1.3+p.ph)*p.vy*.9)*dt;p.y+=p.vy*(.7+.4*Math.sin(time*1.7+p.ph))*dt;fc.save();fc.translate(p.x,p.y);fc.rotate(time*.8+p.ph);fc.scale(1,.35+.45*Math.abs(Math.sin(time*1.6+p.ph)));fc.globalAlpha=Math.min(1,p.life*2,(p.max-p.life))*.85*K;fc.fillStyle=p.c;fc.beginPath();fc.moveTo(-p.r,0);fc.quadraticCurveTo(0,-p.r*.9,p.r,0);fc.quadraticCurveTo(0,p.r*.9,-p.r,0);fc.fill();fc.restore()}
  else if(p.k==='mist'){glow(p.hx+70*Math.sin(time*.11+p.ph),p.hy+10*Math.sin(time*.2+p.ph),p.r,'rgba(240,226,190,',(.10+.04*Math.sin(time*.3+p.ph))*K)}
  else if(p.k==='glint'){fc.strokeStyle=`rgba(255,240,205,${Math.sin(q*Math.PI)*.34*K})`;fc.lineWidth=.7;fc.beginPath();const y=p.y+Math.sin(time+p.r)*1;fc.moveTo(p.x-p.r,y);fc.quadraticCurveTo(p.x,y-1.6,p.x+p.r,y);fc.stroke()}}
 fc.restore()}

/* ---------- interface ---------- */
const eras=['初唐','盛唐','中唐','晚唐'];
$('#line').innerHTML=eras.map(e=>`<div class="era"><div class="dots">${WORKS.map((w,i)=>w.era===e?`<button data-i="${i}" aria-label="${w.zh}" title="${w.zh}"><i></i></button>`:'').join('')}</div><span>${e}</span></div>`).join('');
let shown=-1;
function label(){const i=mod(Math.round(target),N);if(i===shown)return;shown=i;const w=WORKS[i];
 $('#name').textContent=w.zh;$('#en').textContent=w.en;$('#by').textContent=`${w.by} · ${w.era} · ${w.yr}`;document.documentElement.style.setProperty('--pc',w.pc);
 document.querySelectorAll('#line button').forEach(b=>b.setAttribute('aria-current',b.dataset.i==i));
 const h=$('#plate');h.classList.remove('in');void h.offsetWidth;h.classList.add('in')}
const go=d=>{target=Math.round(target)+d;label()};
const goTo=i=>{const c=mod(Math.round(target),N);let d=i-c;if(d>N/2)d-=N;if(d<-N/2)d+=N;go(d)};
function info(w){const i=WORKS.indexOf(w);
 $('#info').innerHTML=`<p class="when"><b>${w.era}</b>${w.yr}</p><h2>${w.zh}</h2><p class="who">${w.by}</p>
 <div class="body">${w.txt.map(t=>`<p>${t}</p>`).join('')}</div>
 <h3>哪里在动</h3><ul class="spots">${w.spots.map((s,k)=>`<li><button data-k="${k}"><b>${s.n}</b><span>${s.d}</span></button></li>`).join('')}</ul>
 <h3>画家</h3><p>${w.bio}</p><h3>真迹还是摹本</h3><p>${w.note}</p>
 <p class="eng" lang="en"><b>${w.en}</b>${w.e}</p>
 <dl><dt>材质</dt><dd>${w.med}</dd><dt>现藏</dt><dd>${w.loc}</dd><dt>边框色</dt><dd><i style="background:${w.pc}"></i>${w.pn}</dd></dl>
 <p class="src">图片来自 Wikimedia Commons（<a href="credits.html">图片来源</a>），画面动态为本站制作，并非原作所有。</p>
 <div class="step"><button data-d="-1">← ${WORKS[mod(i-1,N)].zh}</button><button data-d="1">${WORKS[mod(i+1,N)].zh} →</button></div>`;
 $('#info').scrollTop=0}
let busy=false,byKey=false;addEventListener('keydown',()=>byKey=true,true);addEventListener('pointerdown',()=>byKey=false,true);
function enter(i,instant){if(busy)return;const w=WORKS[i];goTo(i);busy=true;const t0=performance.now();
 const fin=()=>{mode='work';document.body.className='work';info(w);resize();openWork(w);document.title=`${w.zh} · 入画`;if(location.hash!=='#'+w.slug)history.pushState(null,'','#'+w.slug);enterK=0;busy=false;document.documentElement.style.setProperty('--pc',w.pc);if(byKey)$('#back').focus({preventScroll:true})};
 if(instant||reduce)return fin();document.body.classList.add('leaving');
 const s=()=>{const q=(performance.now()-t0)/850;enterK=smooth(q);if(q<1)requestAnimationFrame(s);else fin()};s()}
function leave(push=true){if(mode!=='work')return;mode='hall';document.body.className='';closeWork();P=[];fc.setTransform(1,0,0,1,0,0);fc.clearRect(0,0,fx.width,fx.height);document.title='入画 · 十二幅会动的唐画';if(push)history.pushState(null,'',location.pathname);resize()}
function step(d){const i=mod(WORKS.indexOf(act.w)+d,N);target=cur=Math.round(target)+d;label();mode='hall';enter(i,true)}
$('#enter').onclick=()=>enter(mod(Math.round(target),N));$('#back').onclick=()=>leave();
$('#prev').onclick=()=>go(-1);$('#next').onclick=()=>go(1);
$('#line').onclick=e=>{const b=e.target.closest('button');if(b)goTo(+b.dataset.i)};
$('#info').onclick=e=>{const d=e.target.closest('[data-d]');if(d)return step(+d.dataset.d);const b=e.target.closest('[data-k]');if(!b)return;const s=act.w.spots[b.dataset.k];drift=false;goal.x=s.x;goal.y=s.y;const long=act.W/act.H>2;goal.s=fitScale()*(long?1.55:2.1);if(innerWidth<900)scrollTo({top:0,behavior:'smooth'})};
function syncStill(){const s=$('#still');s.setAttribute('aria-pressed',Kt===0);s.textContent=Kt===0?'让它动起来':'看原画'}
$('#still').onclick=()=>{Kt=Kt?0:1;if(!Kt)drift=false;syncStill()};
$('#zin').onclick=()=>zoom(1.4);$('#zout').onclick=()=>zoom(1/1.4);$('#zfit').onclick=()=>{drift=false;const s=fitScale();goal.s=s;goal.x=act.x0+act.W/2;goal.y=act.y0+act.H/2};
function zoom(f,px,py){if(!act)return;drift=false;const b=box(),s0=goal.s,mn=Math.min(fitScale(),b.w*.94/act.W),s=clamp(s0*f,mn,Math.max(5*b.h/act.H,mn*2)/1);if(px!=null){const wx=goal.x+(px-b.l-b.w/2)/s0,wy=goal.y+(py-b.t-b.h/2)/s0;goal.x=wx-(px-b.l-b.w/2)/s;goal.y=wy-(py-b.t-b.h/2)/s}goal.s=s;bound(goal)}
// pointer
const ray=new THREE.Raycaster();let ptr=new Map(),st=null,pinch=0;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);st={x:e.clientX,y:e.clientY,tg:target,gx:goal.x,gy:goal.y,moved:false};if(ptr.size===2){const[a,b]=[...ptr.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}});
canvas.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,[e.clientX,e.clientY]);const dx=e.clientX-st.x,dy=e.clientY-st.y;if(Math.hypot(dx,dy)>6)st.moved=true;
 if(mode==='hall'){target=st.tg-dx/(VW<700?190:300);label()}
 else if(act){drift=false;if(ptr.size===2){const[a,b]=[...ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d;st.gx=goal.x;st.gy=goal.y;st.x=e.clientX;st.y=e.clientY}else{goal.x=st.gx-dx/goal.s;goal.y=st.gy-dy/goal.s;bound(goal)}}});
const up=e=>{if(!ptr.delete(e.pointerId))return;if(ptr.size)return;pinch=0;if(mode==='hall'){if(st.moved){target=Math.round(target);label()}else if(e.type==='pointerup'){ray.setFromCamera(new THREE.Vector2(e.clientX/VW*2-1,1-e.clientY/VH*2),cam);const h=ray.intersectObjects(panels.filter(p=>p.mesh.visible).map(p=>p.mesh))[0];if(h){const i=h.object.userData.i;if(i===mod(Math.round(target),N))enter(i);else goTo(i)}}}};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
let wa=0,wt=0;canvas.addEventListener('wheel',e=>{e.preventDefault();if(mode==='hall'){const n=performance.now();if(n-wt>350)wa=0;wa+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY);if(Math.abs(wa)>45&&n-wt>260){go(Math.sign(wa));wa=0;wt=n}}
 else if(act){drift=false;if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*.01),e.clientX,e.clientY);else if(act.W*goal.s>box().w){goal.x+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:-e.deltaY)/goal.s;bound(goal)}else zoom(Math.exp(-e.deltaY*.0022),e.clientX,e.clientY)}},{passive:false});
const mini=$('#mini'),mv=e=>{const r=mini.getBoundingClientRect();drift=false;goal.x=act.x0+(e.clientX-r.left)/r.width*act.W;bound(goal)};mini.onpointerdown=e=>{mini.setPointerCapture(e.pointerId);mv(e)};mini.onpointermove=e=>{if(e.buttons)mv(e)};
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(mode==='hall'){if(e.key==='ArrowLeft')go(-1);else if(e.key==='ArrowRight')go(1);else if(e.key==='Enter'&&document.activeElement===document.body)enter(mod(Math.round(target),N))}else{if(e.key==='Escape')leave();else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){drift=false;goal.x+=(e.key==='ArrowLeft'?-1:1)*box().w*.3/goal.s;bound(goal)}}});
const route=()=>{const i=WORKS.findIndex(w=>'#'+w.slug===location.hash);if(i>=0){if(!act||act.w!==WORKS[i]){if(mode==='work')mode='hall';cur=target=i;label();enter(i,true)}}else leave(false)};
addEventListener('popstate',route);
function resize(){VW=innerWidth;VH=innerHeight;renderer.setPixelRatio(DPR);renderer.setSize(VW,VH,false);fx.width=VW*DPR;fx.height=VH*DPR;if(act){const long=goal.x;fit(false);if(act.W/act.H>2)goal.x=long;bound(goal)}}
addEventListener('resize',resize);
// loop
let last=0;function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;time+=dt;tick(dt);if(!window.__hold)requestAnimationFrame(frame)}
function tick(dt){renderer.setScissorTest(false);renderer.setClearColor(0,0);renderer.clear();if(mode==='hall')drawHall(dt);else if(act)drawWork(dt)}
window.__tang={at(t,k){time=t;if(k!=null)K=Kt=k;drift=false;tick(.0001)},settle(){view={...goal};cur=target},look(x,y,s){goal={x,y,s:fitScale()*s};view={...goal};drift=false}};
resize();label();document.fonts?.ready.then(()=>document.body.classList.add('ready'));setTimeout(()=>document.body.classList.add('ready'),1500);
if(!reduce&&!location.hash){cur=-2.6}
route();requestAnimationFrame(frame);
