/* gift3d.js — 3D-сцена упаковки подарка НЭН на three.js (прототип).
   Коробка, бумага, лента, наклейки, бирка и билет собраны кодом, чтобы двигаться.
   Банты и колокольчик — готовые модели со Sketchfab (список в 80_files/nen-new-year/3d-модели 2026-12-01). */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/RoomEnvironment.js';

const rad=d=>d*Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const modelURL=f=>(window.GIFT3D_MODELS&&window.GIFT3D_MODELS[f])||('models/'+f);
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
export const fontsReady=document.fonts?Promise.all(['800 40px "Fira Sans"','900 40px "Fira Sans"','500 20px Onest','400 20px Onest'].map(f=>document.fonts.load(f))).catch(()=>{}):Promise.resolve();

/* ---------- springs ---------- */
class Spring{
  constructor(v=0,f=2,z=.7){this.v=v;this.t=v;this.vel=0;this.f=f;this.z=z;this.wait=0}
  to(t,delay=0){if(t!==this.t){this.t=t;this.wait=delay}return this}
  snap(){this.v=this.t;this.vel=0;this.wait=0;return this}
  step(dt){if(this.wait>0){this.wait-=dt;return this.v}
    const w=6.2832*this.f;this.vel+=(w*w*(this.t-this.v)-2*this.z*w*this.vel)*dt;this.v+=this.vel*dt;return this.v}
}

/* ---------- paper patterns (drawn on canvas, tileable) ---------- */
const STAR=new Path2D('M0-6C.9-1.2 1.2-.9 6 0 1.2.9.9 1.2 0 6-.9 1.2-1.2.9-6 0-1.2-.9-.9-1.2 0-6Z');
const star=(x,X,Y,s,c)=>{x.save();x.translate(X,Y);x.scale(s,s);x.fillStyle=c;x.fill(STAR);x.restore()};
const dot=(x,X,Y,r,c)=>{x.fillStyle=c;x.beginPath();x.arc(X,Y,r,0,Math.PI*2);x.fill()};
const wrapDraw=(W,H,fn)=>{for(const dx of[-W,0,W])for(const dy of[-H,0,H])fn(dx,dy)};
function flower(x,X,Y,r,petal,center){for(let i=0;i<5;i++){const a=rad(i*72)-Math.PI/2;dot(x,X+Math.cos(a)*r,Y+Math.sin(a)*r,r*.78,petal)}dot(x,X,Y,r*.55,center)}
function fir(x,X,Y,c){x.fillStyle=c;for(let i=0;i<3;i++){const top=Y-13+i*5.5,half=4+i*2.6;x.beginPath();x.moveTo(X,top);x.lineTo(X+half,top+8);x.lineTo(X-half,top+8);x.closePath();x.fill()}x.fillRect(X-1.3,Y+3,2.6,3.5)}
function flake(x,X,Y,R,c,lw){x.save();x.translate(X,Y);x.strokeStyle=c;x.lineWidth=lw;x.lineCap='round';for(let i=0;i<6;i++){x.rotate(Math.PI/3);x.beginPath();x.moveTo(0,0);x.lineTo(0,-R);x.moveTo(0,-R*.55);x.lineTo(R*.3,-R*.82);x.moveTo(0,-R*.55);x.lineTo(-R*.3,-R*.82);x.stroke()}x.restore()}
function mandarin(x,X,Y,r){dot(x,X,Y,r,'#F39A4A');dot(x,X-r*.3,Y-r*.3,r*.32,'rgba(255,255,255,.2)');x.fillStyle='#BCD08E';x.beginPath();x.ellipse(X+r*.45,Y-r*.95,r*.48,r*.2,-.6,0,7);x.fill()}
const rnd=seed=>{let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647};

export const PAPERS={
  /* новогодние */
  harlequin:{name:'арлекин со звёздами',group:'ny',bg:'#3B2440',w:48,h:64,draw(x,W,H){x.fillStyle='#5A3FE0';x.beginPath();x.moveTo(24,0);x.lineTo(48,32);x.lineTo(24,64);x.lineTo(0,32);x.closePath();x.fill();x.strokeStyle='rgba(246,200,95,.65)';x.lineWidth=1;x.stroke();star(x,24,32,.95,'#F6C85F');wrapDraw(W,H,(dx,dy)=>dot(x,dx,dy,1.8,'#F6C85F'))}},
  firs:{name:'ёлочки',group:'ny',bg:'#FBF3E8',w:64,h:64,draw(x){fir(x,16,22,'#7457FF');fir(x,48,54,'#F28B76');dot(x,48,16,1.6,'#F6C85F');dot(x,14,52,1.6,'#9F8BE0')}},
  flakes:{name:'снежинки',group:'ny',bg:'#9F8BE0',w:80,h:80,draw(x){flake(x,22,24,12,'#FFF9F1',2);flake(x,60,60,8,'#FFF9F1',1.6);dot(x,62,18,1.6,'#FFF9F1');dot(x,16,62,2,'#DCD2F7')}},
  tartan:{name:'шотландка',group:'ny',bg:'#7E2A4B',w:48,h:48,draw(x){x.fillStyle='rgba(59,36,64,.5)';x.fillRect(0,8,48,12);x.fillRect(8,0,12,48);x.fillStyle='rgba(242,139,118,.75)';x.fillRect(0,31,48,2);x.fillRect(31,0,2,48);x.fillStyle='rgba(255,249,241,.4)';x.fillRect(0,40,48,1);x.fillRect(40,0,1,48)}},
  mandarins:{name:'мандарины',group:'ny',bg:'#3B2440',w:72,h:72,draw(x){mandarin(x,20,24,9);mandarin(x,56,56,7);star(x,56,18,.55,'#FFF9F1');star(x,16,58,.45,'#F6C85F')}},
  violet:{name:'звёздная ночь',group:'ny',bg:'#7457FF',w:120,h:120,draw(x){star(x,20,24,1.1,'#D4F55A');star(x,90,80,1.4,'#F6C85F');star(x,84,22,.6,'#FFF9F1');dot(x,40,96,2.4,'#FFF9F1');dot(x,104,50,1.6,'#FFF9F1')}},
  /* узоры */
  robe:{name:'халат Мамы',group:'pattern',bg:'#9F8BE0',w:56,h:56,draw(x){flower(x,14,14,4,'#F4B544','#F49AB8');flower(x,42,42,4,'#F4B544','#F49AB8')}},
  dots:{name:'горошек',group:'pattern',bg:'#F28B76',w:28,h:28,draw(x,W,H){wrapDraw(W,H,(dx,dy)=>dot(x,dx,dy,4.5,'#FFF9F1'));dot(x,14,14,4.5,'#FFF9F1')}},
  stars:{name:'звёзды',group:'pattern',bg:'#3B2440',w:70,h:70,draw(x){star(x,16,18,1.3,'#F6C85F');star(x,52,50,.9,'#F6C85F');star(x,50,14,.5,'#FFF9F1');dot(x,22,54,1.8,'#FFF9F1')}},
  gingham:{name:'клетка',group:'pattern',bg:'#BCD08E',w:26,h:26,draw(x){x.fillStyle='rgba(255,249,241,.38)';x.fillRect(0,0,13,26);x.fillRect(0,0,26,13)}},
  zigzag:{name:'зигзаг',group:'pattern',bg:'#F6C85F',w:40,h:24,draw(x){x.strokeStyle='#F28B76';x.lineWidth=4;x.lineJoin='round';x.beginPath();x.moveTo(-10,6);x.lineTo(0,16);x.lineTo(10,6);x.lineTo(20,16);x.lineTo(30,6);x.lineTo(40,16);x.lineTo(50,6);x.stroke()}},
  stripes:{name:'полоски',group:'pattern',bg:'#7E2A4B',w:26*Math.SQRT2,h:26*Math.SQRT2,draw(x){x.save();x.rotate(-Math.PI/4);x.fillStyle='rgba(248,210,190,.55)';for(let i=-4;i<=4;i++)x.fillRect(i*26,-120,9,240);x.restore()}},
  waves:{name:'волны',group:'pattern',bg:'#F8D2BE',w:48,h:22,draw(x){x.strokeStyle='#7457FF';x.lineWidth=3.5;x.lineCap='round';x.beginPath();x.moveTo(0,11);x.quadraticCurveTo(12,0,24,11);x.quadraticCurveTo(36,22,48,11);x.stroke()}},
  snow:{name:'снег',group:'pattern',bg:'#7457FF',w:68,h:68,draw(x,W,H){wrapDraw(W,H,(dx,dy)=>dot(x,dx,dy,3,'#FFF9F1'));dot(x,34,34,3,'#FFF9F1');[[11,17],[45,51],[45,17],[11,51]].forEach(([a,b])=>dot(x,a,b,2,'rgba(255,249,241,.6)'))}},
  lav:{name:'лавандовый горошек',group:'pattern',bg:'#DCD2F7',w:24,h:24,draw(x){dot(x,12,12,3.8,'#9F8BE0')}},
  /* однотонные */
  s_kraft:{name:'крафт',group:'solid',bg:'#CFA77D',w:64,h:64,draw(x,W,H){const r=rnd(11);for(let i=0;i<90;i++){const X=r()*W,Y=r()*H,a=r()*Math.PI,l=3+r()*8;x.strokeStyle=r()<.5?'rgba(110,70,35,.22)':'rgba(255,240,215,.25)';x.lineWidth=.6;wrapDraw(W,H,(dx,dy)=>{x.beginPath();x.moveTo(X+dx,Y+dy);x.lineTo(X+dx+Math.cos(a)*l,Y+dy+Math.sin(a)*l);x.stroke()})}}},
  s_milk:{name:'молочная',group:'solid',bg:'#FFF9F1',w:64,h:64},
  s_lav:{name:'лавандовая',group:'solid',bg:'#DCD2F7',w:64,h:64},
  s_violet:{name:'фиолетовая',group:'solid',bg:'#7457FF',w:64,h:64},
  s_plum:{name:'слива',group:'solid',bg:'#3B2440',w:64,h:64},
  s_berry:{name:'винная',group:'solid',bg:'#7E2A4B',w:64,h:64},
  s_sage:{name:'шалфей',group:'solid',bg:'#BCD08E',w:64,h:64},
  s_coral:{name:'коралл',group:'solid',bg:'#F28B76',w:64,h:64},
};
const tileCache={};
export function paperTile(key,R=2){const ck=key+'@'+R;if(tileCache[ck])return tileCache[ck];const p=PAPERS[key];
  const c=mk(p.w*R,p.h*R),x=c.getContext('2d',{willReadFrequently:true});x.scale(c.width/p.w,c.height/p.h);x.fillStyle=p.bg;x.fillRect(0,0,p.w,p.h);if(p.draw)p.draw(x,p.w,p.h);
  const im=x.getImageData(0,0,c.width,c.height),d=im.data,a=p.group==='solid'?12:7;
  for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*a;d[i]+=n;d[i+1]+=n;d[i+2]+=n}
  x.putImageData(im,0,0);return tileCache[ck]=c}
export const paperSwatch=key=>paperTile(key,2).toDataURL();

/* crumpled paper relief, tileable */
let _crumple=null;
function crumpleCanvas(){if(_crumple)return _crumple;const N=256,c=mk(N,N),x=c.getContext('2d'),im=x.createImageData(N,N),f=new Float32Array(N*N),r=rnd(7),W=[];
  for(let i=0;i<16;i++){const m=2+i*.9;W.push({kx:Math.round((r()*2-1)*m)||1,ky:Math.round((r()*2-1)*m),ph:r()*6.283,a:1/(1+i*.3),ridge:i%2===0})}
  let mn=1e9,mx=-1e9;
  for(let y=0;y<N;y++)for(let X=0;X<N;X++){let v=0;for(const w of W){const s=Math.sin(6.2832*(w.kx*X+w.ky*y)/N+w.ph);v+=(w.ridge?(1-2*Math.abs(s)):s)*w.a}f[y*N+X]=v;if(v<mn)mn=v;if(v>mx)mx=v}
  for(let i=0;i<N*N;i++){const g=(f[i]-mn)/(mx-mn)*255;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=g;im.data[i*4+3]=255}
  x.putImageData(im,0,0);return _crumple=c}

/* ---------- bows and decorations ---------- */
export const BOWS3D={
  lush:{name:'пышный',file:'gift_rofnay.glb',pick:(n,i)=>i>=6,size:.64},
  bead:{name:'с бусиной',file:'gift_pink.glb',pick:(n,i)=>i>=2,gold:[5],size:.82,finish:'satin'},
  star:{name:'звезда',file:'bow_star.glb',size:.6,finish:'satin'},
  rosette:{name:'розетка',file:'gift_zhixson.glb',pick:n=>/Ribbon/.test(n),cut:.69,size:.6},
  kraft:{name:'петельки',file:'gift_kraft.glb',pick:(n,i)=>i===1,cut:.585,size:.72},
  puffy:{name:'объёмный',file:'gift_max3dd.glb',cut:.8,size:.78,finish:'satin'},
  hair:{name:'бантик',file:'bow_hair.glb',size:.78,tilt:-8},
};
export const DECOS={spruce:'еловая веточка',bell:'колокольчик',cone:'шишка',orange:'долька апельсина',cinnamon:'корица'};
const TEAR=[[0,-60,220,-40,-18],[0,-70,230,-35,-14],[0,-80,200,-30,20],[0,-50,210,-50,12]]; // front, right, back, left

const loader=new GLTFLoader();
const gltfCache={};
const loadGLTF=f=>gltfCache[f]||(gltfCache[f]=loader.loadAsync(modelURL(f)));
const GET=[(a,i)=>a.getX(i),(a,i)=>a.getY(i),(a,i)=>a.getZ(i),(a,i)=>a.getW(i)];
function cutAbove(geo,thr){const pos=geo.attributes.position,n=pos.count/3,keep=[];
  for(let t=0;t<n;t++){if((pos.getY(3*t)+pos.getY(3*t+1)+pos.getY(3*t+2))/3>thr)keep.push(t)}
  const out=new THREE.BufferGeometry();
  for(const name in geo.attributes){const a=geo.attributes[name],sz=a.itemSize,arr=new Float32Array(keep.length*3*sz);
    keep.forEach((t,j)=>{for(let v=0;v<3;v++)for(let c=0;c<sz;c++)arr[(j*3+v)*sz+c]=GET[c](a,3*t+v)});out.setAttribute(name,new THREE.BufferAttribute(arr,sz))}
  return out}
const tplCache={};
function bowTemplate(k){if(tplCache[k])return tplCache[k];const sp=BOWS3D[k];
  return tplCache[k]=loadGLTF(sp.file).then(gl=>{const sc=gl.scene;sc.updateMatrixWorld(true);const parts=[];let i=0;
    sc.traverse(o=>{if(!o.isMesh)return;const idx=i++;if(sp.pick&&!sp.pick(o.name,idx))return;
      let geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);if(geo.index)geo=geo.toNonIndexed();
      for(const n of Object.keys(geo.attributes))if(!['position','normal','uv'].includes(n))geo.deleteAttribute(n);
      parts.push({geo,src:o.material,idx})});
    const bbox=()=>{const bb=new THREE.Box3();parts.forEach(p=>{p.geo.computeBoundingBox();bb.union(p.geo.boundingBox)});return bb};
    if(sp.cut!=null){const bb=bbox(),thr=bb.min.y+(bb.max.y-bb.min.y)*sp.cut;parts.forEach(p=>p.geo=cutAbove(p.geo,thr))}
    if(sp.tilt){const m=new THREE.Matrix4().makeRotationX(rad(sp.tilt));parts.forEach(p=>p.geo.applyMatrix4(m))}
    const bb=bbox(),s=1/Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),c=bb.getCenter(new THREE.Vector3());
    const m4=new THREE.Matrix4().makeScale(s,s,s).multiply(new THREE.Matrix4().makeTranslation(-c.x,-bb.min.y,-c.z));
    parts.forEach(p=>{p.geo.applyMatrix4(m4);if(!p.geo.attributes.normal)p.geo.computeVertexNormals();p.geo.computeBoundingBox()});
    return {parts,height:(bb.max.y-bb.min.y)*s,depth:(bb.max.z-bb.min.z)*s,width:(bb.max.x-bb.min.x)*s}})}
let bellTpl=null;
function bellTemplate(){return bellTpl||(bellTpl=loadGLTF('deco_bell.glb').then(gl=>{const g=gl.scene.clone(true);const bb=new THREE.Box3().setFromObject(g),s=1/(bb.max.y-bb.min.y),c=bb.getCenter(new THREE.Vector3());
  const piv=new THREE.Group();g.position.set(-c.x,-bb.max.y,-c.z);piv.add(g);piv.scale.setScalar(s);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material=new THREE.MeshStandardMaterial({color:'#E2AE45',metalness:.9,roughness:.26})}});return piv}))}

/* procedural decorations */
const woodMat=new THREE.MeshStandardMaterial({color:'#6B4A32',roughness:.85});
const needleMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7});
function makeBranch(L,depth,seed){const r=rnd(seed),g=new THREE.Group(),pts=[];
  for(let i=0;i<=6;i++){const t=i/6;pts.push(new THREE.Vector3(t*L,Math.sin(t*Math.PI)*L*.04,Math.sin(t*2.2+seed)*L*.05))}
  const curve=new THREE.CatmullRomCurve3(pts);
  const stem=new THREE.Mesh(new THREE.TubeGeometry(curve,16,depth?1.1:.7,5),woodMat);stem.castShadow=true;g.add(stem);
  const ng=new THREE.CylinderGeometry(.32,.7,1,4);ng.translate(0,.5,0);
  const N=Math.round(L*2.4),inst=new THREE.InstancedMesh(ng,needleMat,N);inst.castShadow=true;
  const Y=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),m=new THREE.Matrix4(),col=new THREE.Color(),side=new THREE.Vector3(),up=new THREE.Vector3(),dir=new THREE.Vector3();
  for(let i=0;i<N;i++){const t=.03+.95*i/N,p=curve.getPointAt(t),tan=curve.getTangentAt(t);const ang=i*2.39996;
    side.crossVectors(Y,tan).normalize();up.crossVectors(tan,side).normalize();
    dir.copy(side).multiplyScalar(Math.cos(ang)).addScaledVector(up,Math.sin(ang)*.55+.2).normalize().multiplyScalar(.85).addScaledVector(tan,.6).normalize();
    q.setFromUnitVectors(Y,dir);const len=(depth?10:7.5)*(1-.4*t)*(.85+r()*.3);
    m.compose(p,q,new THREE.Vector3(1,len,1));inst.setMatrixAt(i,m);inst.setColorAt(i,col.setHSL(.40+r()*.04,.42+r()*.12,.2+r()*.09))}
  g.add(inst);
  if(depth){[[.32,38],[.55,-34],[.75,30]].forEach(([t,a],j)=>{const b=makeBranch(L*.42,0,seed+j*13);b.position.copy(curve.getPointAt(t));b.rotation.y=rad(a);g.add(b)})}
  return g}
function makeCone(len){const g=new THREE.Group(),R=len*.36,N=74,sg=new THREE.SphereGeometry(1,8,6),inst=new THREE.InstancedMesh(sg,new THREE.MeshStandardMaterial({roughness:.8}),N);inst.castShadow=true;
  const core=new THREE.Mesh(new THREE.CylinderGeometry(R*.25,R*.4,len*.9,8),new THREE.MeshStandardMaterial({color:'#5B3A22',roughness:.9}));core.position.y=len*.45;g.add(core);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),col=new THREE.Color();
  for(let i=0;i<N;i++){const t=i/N,a=i*2.39996,r=R*Math.sin(Math.PI*(.12+.8*(1-t)))*(.55+.45*(1-t))+1.5;
    e.set(rad(-38),a,0,'YXZ');q.setFromEuler(e);const s=(2.2+4.2*Math.sin(Math.PI*(.15+.75*(1-t))));
    m.compose(new THREE.Vector3(Math.sin(a)*r,t*len,Math.cos(a)*r),q,new THREE.Vector3(s*1.1,s*.32,s*.85));inst.setMatrixAt(i,m);inst.setColorAt(i,col.setHSL(.065,.55,.13+.1*t))}
  g.add(inst);return g}
function makeOrange(r){const c=mk(256,256),x=c.getContext('2d');x.translate(128,128);
  dot(x,0,0,127,'#D9701F');dot(x,0,0,116,'#F7E6C8');dot(x,0,0,110,'#F3A54B');
  for(let i=0;i<10;i++){x.save();x.rotate(i*Math.PI/5);x.fillStyle='rgba(255,214,150,.55)';x.beginPath();x.moveTo(0,-12);x.quadraticCurveTo(28,-60,8,-100);x.quadraticCurveTo(0,-104,-8,-100);x.quadraticCurveTo(-28,-60,0,-12);x.fill();
    x.strokeStyle='#F7E6C8';x.lineWidth=3;x.beginPath();x.moveTo(0,-8);x.lineTo(0,-108);x.stroke();x.restore()}
  dot(x,0,0,10,'#F7E6C8');const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const cap=new THREE.MeshStandardMaterial({map:t,roughness:.55}),side=new THREE.MeshStandardMaterial({color:'#D9701F',roughness:.6});
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,2.6,40),[side,cap,cap]);m.castShadow=true;return m}
function makeCinnamon(){const g=new THREE.Group(),outer=new THREE.MeshStandardMaterial({color:'#8A5534',roughness:.85}),inner=new THREE.MeshStandardMaterial({color:'#5E3520',roughness:.9,side:THREE.DoubleSide});
  [[-3.2,0],[3.2,.6]].forEach(([z,y])=>{const s=new THREE.Group();const o=new THREE.Mesh(new THREE.CylinderGeometry(3.1,3.1,48,16,1,true),outer),i=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,48,12,1,true),inner);o.castShadow=true;s.add(o,i);s.rotation.z=Math.PI/2;s.position.set(0,y,z);g.add(s)});
  const tie=new THREE.Mesh(new THREE.TorusGeometry(6.6,.7,6,24),new THREE.MeshStandardMaterial({color:'#E9DCCB',roughness:.9}));tie.rotation.y=Math.PI/2;tie.scale.set(1,.62,1);tie.position.y=.3;g.add(tie);return g}

/* ---------- canvas art ---------- */
function wrapText(x,t,X,Y,maxW,lh,maxLines){const words=String(t||'').split(/\s+/).filter(Boolean);let line='',n=0;
  for(let i=0;i<words.length;i++){const test=line?line+' '+words[i]:words[i];
    if(x.measureText(test).width>maxW&&line){if(n===maxLines-1){x.fillText(line+'…',X,Y);return Y+lh}x.fillText(line,X,Y);Y+=lh;n++;line=words[i]}else line=test}
  if(line&&n<maxLines){x.fillText(line,X,Y);Y+=lh}return Y}
function drawTag(c,W,H,{to,msg,from}){const x=c.getContext('2d'),S=c.width/W;x.setTransform(S,0,0,S,0,0);x.clearRect(0,0,W,H);
  x.fillStyle='#FFF9F1';x.beginPath();x.roundRect(0,0,W,H,10);x.fill();
  x.fillStyle='#E9DCCB';x.beginPath();x.arc(W/2,8,4,0,7);x.fill();
  x.fillStyle='#3B2440';x.textBaseline='top';x.textAlign='left';
  x.font='800 14px "Fira Sans", sans-serif';let y=wrapText(x,to?'для '+to:'кому-то',10,19,W-20,15,2);
  x.font='400 10px Onest, sans-serif';y=wrapText(x,msg,10,y+3,W-20,13,3);
  if(from){x.globalAlpha=.6;x.font='400 9px Onest, sans-serif';wrapText(x,'— '+from,10,y+3,W-20,11,1);x.globalAlpha=1}}
function drawTicket(c,W,H,{gift,img}){const x=c.getContext('2d'),S=c.width/W;x.setTransform(S,0,0,S,0,0);
  x.fillStyle='#7457FF';x.fillRect(0,0,W,H);
  if(img){const p=10,aw=W-2*p,ah=H-2*p,k=Math.min(aw/img.naturalWidth,ah/img.naturalHeight),iw=img.naturalWidth*k,ih=img.naturalHeight*k;
    x.save();x.beginPath();x.roundRect((W-iw)/2,(H-ih)/2,iw,ih,6);x.clip();x.drawImage(img,(W-iw)/2,(H-ih)/2,iw,ih);x.restore();return}
  x.strokeStyle='rgba(255,249,241,.5)';x.lineWidth=2;x.setLineDash([6,5]);x.beginPath();x.roundRect(8,8,W-16,H-16,9);x.stroke();x.setLineDash([]);
  x.fillStyle='#FFF9F1';x.textAlign='center';x.textBaseline='top';x.font='800 17px "Fira Sans", sans-serif';
  const lines=[];const words=String(gift||'Сертификат').split(/\s+/);let line='';words.forEach(w=>{const t=line?line+' '+w:w;if(x.measureText(t).width>W-30&&line){lines.push(line);line=w}else line=t});lines.push(line);
  const L=lines.slice(0,4),top=H/2-(L.length*19+18)/2;L.forEach((l,i)=>x.fillText(l,W/2,top+i*19));
  x.globalAlpha=.8;x.font='400 12px Onest, sans-serif';x.fillText('сертификат',W/2,top+L.length*19+5);x.globalAlpha=1}
async function stickerCanvas(src){const im=await loadImg(src);const N=256,pad=16,ar=(im.naturalWidth||1)/(im.naturalHeight||1);
  const iw=ar>=1?N-2*pad:(N-2*pad)*ar,ih=ar>=1?(N-2*pad)/ar:N-2*pad,ix=(N-iw)/2,iy=(N-ih)/2;
  const sil=mk(N,N),sx=sil.getContext('2d');sx.drawImage(im,ix,iy,iw,ih);sx.globalCompositeOperation='source-in';sx.fillStyle='#fff';sx.fillRect(0,0,N,N);
  const c=mk(N,N),x=c.getContext('2d');for(let a=0;a<20;a++){const t=a/20*6.2832;x.drawImage(sil,Math.cos(t)*7,Math.sin(t)*7)}x.drawImage(im,ix,iy,iw,ih);return c}
function blobTexture(){const c=mk(128,128),x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(59,36,64,.55)');g.addColorStop(.55,'rgba(59,36,64,.22)');g.addColorStop(1,'rgba(59,36,64,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
const canvasTex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};

/* ---------- materials ---------- */
function velvet(color,side=THREE.FrontSide){return new THREE.MeshPhysicalMaterial({color,roughness:.78,sheen:1,sheenRoughness:.35,sheenColor:new THREE.Color(color).lerp(new THREE.Color('#ffffff'),.45),side})}
function satin(color){return new THREE.MeshPhysicalMaterial({color,roughness:.36,clearcoat:.25,clearcoatRoughness:.4,sheen:.5,sheenRoughness:.3,sheenColor:new THREE.Color('#ffffff'),side:THREE.DoubleSide})}
const goldMat=new THREE.MeshStandardMaterial({color:'#E2AE45',metalness:.9,roughness:.25});
function bowObject(tpl,sp,mats){const g=new THREE.Group();
  tpl.parts.forEach(p=>{let m;if(sp.gold&&sp.gold.includes(p.idx))m=goldMat;
    else{const base=sp.finish==='satin'?mats.satin:mats.velvetD;if(p.src&&p.src.normalMap){m=base.clone();m.normalMap=p.src.normalMap;mats.extra.push(m)}else m=base}
    const mesh=new THREE.Mesh(p.geo,m);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh)});return g}
function tintSet(color){const s={velvet:velvet(color),velvetD:velvet(color,THREE.DoubleSide),satin:satin(color),extra:[]};
  s.set=c=>{[s.velvet,s.velvetD,s.satin,...s.extra].forEach(m=>{m.color.set(c);m.sheenColor&&m.sheenColor.set(c).lerp(new THREE.Color('#ffffff'),.45)})};return s}

function envFor(renderer){const pm=new THREE.PMREMGenerator(renderer);const t=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();return t}
function addLights(scene){scene.add(new THREE.HemisphereLight('#FFF6EC','#B89A86',1.15));
  const key=new THREE.DirectionalLight('#FFF1E2',2.3);key.position.set(-320,640,420);scene.add(key);
  const fill=new THREE.DirectionalLight('#E6DEFF',.7);fill.position.set(520,200,300);scene.add(fill);return key}

/* ---------- thumbnails (bow and decoration pickers) ---------- */
let TH=null;
function thumbRig(){if(TH)return TH;const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(200,160,false);
  r.toneMapping=THREE.NeutralToneMapping;r.outputColorSpace=THREE.SRGBColorSpace;const s=new THREE.Scene();s.environment=envFor(r);s.environmentIntensity=.5;addLights(s);
  const cam=new THREE.PerspectiveCamera(26,200/160,.01,5000);return TH={r,s,cam}}
function snap(obj){const {r,s,cam}=thumbRig();s.add(obj);obj.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(obj),sph=bb.getBoundingSphere(new THREE.Sphere());
  const dist=sph.radius/Math.sin(rad(13))*.74,el=rad(32);cam.position.set(sph.center.x,sph.center.y+Math.sin(el)*dist,sph.center.z+Math.cos(el)*dist);cam.lookAt(sph.center);cam.near=dist/50;cam.far=dist*4;cam.updateProjectionMatrix();
  r.render(s,cam);const url=r.domElement.toDataURL();s.remove(obj);return url}
const thumbCache={};
export async function bowThumb(k,color){const ck=k+color;if(thumbCache[ck])return thumbCache[ck];const tpl=await bowTemplate(k);const mats=tintSet(color);const o=bowObject(tpl,BOWS3D[k],mats);o.rotation.y=rad(-18);return thumbCache[ck]=snap(o)}
export async function decoThumb(k){if(thumbCache['d'+k])return thumbCache['d'+k];let o;
  if(k==='bell'){o=(await bellTemplate()).clone();o.scale.setScalar(30)}
  else if(k==='spruce'){o=makeBranch(60,1,3)}
  else if(k==='cone'){o=makeCone(34);o.rotation.z=Math.PI/2.4}
  else if(k==='orange'){o=makeOrange(15);o.rotation.x=rad(60)}
  else {o=makeCinnamon();o.rotation.y=rad(20)}
  return thumbCache['d'+k]=snap(o)}

/* ================= main scene ================= */
export function createGiftScene(stage,{shapes,stickerSrc}){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.NeutralToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;canvas.className='gl';stage.prepend(canvas);
  const scene=new THREE.Scene();scene.environment=envFor(renderer);scene.environmentIntensity=.5;
  const key=addLights(scene);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-400,right:400,top:400,bottom:-400,near:200,far:1900});key.shadow.bias=-.0004;key.shadow.normalBias=.6;
  const camera=new THREE.PerspectiveCamera(22,1,20,8000);

  const ground=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),new THREE.ShadowMaterial({color:'#3B2440',opacity:.2}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const blob=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:blobTexture(),transparent:true,depthWrite:false,toneMapped:false}));blob.rotation.x=-Math.PI/2;scene.add(blob);
  const root=new THREE.Group(),spin=new THREE.Group();root.add(spin);scene.add(root);

  const mats=tintSet('#D4F55A');
  const boardTex=canvasTex(paperTile('s_kraft',3));boardTex.wrapS=boardTex.wrapT=THREE.RepeatWrapping;boardTex.repeat.set(3,3);
  const board=new THREE.MeshStandardMaterial({map:boardTex,color:'#F1D9B8',roughness:.92});
  const crumple=new THREE.CanvasTexture(crumpleCanvas());crumple.wrapS=crumple.wrapT=THREE.RepeatWrapping;
  const texCache={};
  const paperTex=k=>texCache[k]||(texCache[k]=(()=>{const t=canvasTex(paperTile(k,3));t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})());

  function paperMesh(geo,fw,fh,flat){const g=new THREE.Group();
    const front=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.8,bumpMap:crumple.clone(),bumpScale:1.6});front.bumpMap.repeat.set(fw/230,fh/230);
    const back=new THREE.MeshStandardMaterial({color:'#F1E6D6',roughness:.95,side:THREE.BackSide});
    const a=new THREE.Mesh(geo,front),b=new THREE.Mesh(geo,back);a.castShadow=true;a.receiveShadow=true;b.receiveShadow=true;g.add(a,b);
    return {g,mats:[front,back],set(k){const p=PAPERS[k],t=paperTex(k).clone();t.repeat.set(fw/p.w,fh/p.h);t.offset.set(Math.random(),Math.random());t.needsUpdate=true;front.map=t;front.needsUpdate=true}}}
  const setOp=(list,o)=>list.forEach(m=>{m.opacity=o;m.transparent=o<.999});

  let B=null,BOUND=null,LAST={},shakeT=0;
  const swayS=new Spring(1,.6,1);
  function add(geo,mat,parent,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}

  function buildBox(shape){
    if(B)spin.remove(B.g);
    const {w,h,d}=shapes[shape],T=3,g=new THREE.Group();spin.add(g);
    const P={shape,w,h,d,g,bowKey:'',bowDims:{height:.4,depth:.5}};LAST={};
    add(new THREE.BoxGeometry(w,T,d),board,g,0,-h/2+T/2,0);
    add(new THREE.BoxGeometry(w,h,T),board,g,0,0,d/2-T/2);add(new THREE.BoxGeometry(w,h,T),board,g,0,0,-d/2+T/2);
    add(new THREE.BoxGeometry(T,h,d-2*T),board,g,w/2-T/2,0,0);add(new THREE.BoxGeometry(T,h,d-2*T),board,g,-w/2+T/2,0,0);
    // lid on a hinge at the back top edge
    P.hinge=new THREE.Group();P.hinge.position.set(0,h/2,-d/2-1);g.add(P.hinge);
    add(new THREE.BoxGeometry(w+2,T,d+2),board,P.hinge,0,T/2,(d+2)/2);
    P.lidTear=new THREE.Group();P.lidTear.position.set(0,T+.25,(d+2)/2);P.hinge.add(P.lidTear);
    const lpg=new THREE.PlaneGeometry(w+6,d+6);lpg.rotateX(-Math.PI/2);P.lidPaper=paperMesh(lpg,w+6,d+6);P.lidTear.add(P.lidPaper.g);
    P.lidRib=new THREE.Group();P.lidRib.position.set(0,T+1,(d+2)/2);P.hinge.add(P.lidRib);
    P.ribX=add(new THREE.BoxGeometry(w+6.8,1.3,20),mats.velvet,P.lidRib);P.ribZ=add(new THREE.BoxGeometry(20,1.4,d+6.8),mats.velvet,P.lidRib);
    P.bowHold=new THREE.Group();P.bowHold.position.set(0,T+1.7,(d+2)/2);P.hinge.add(P.bowHold);
    P.bowPop=new THREE.Group();P.bowHold.add(P.bowPop);P.bowSlot=new THREE.Group();P.bowPop.add(P.bowSlot);
    // wrapping paper: each face folds up from the ground around its bottom edge
    const fh=h+T+.5;
    P.faces=[[0,w,d/2],[90,d,w/2],[180,w,d/2],[-90,d,w/2]].map(([yaw,fw0,off],i)=>{
      const base=new THREE.Group();base.rotation.y=rad(yaw);g.add(base);
      const tear=new THREE.Group();tear.position.set(0,-h/2,off+1.5);base.add(tear);
      const fold=new THREE.Group();tear.add(fold);
      const fw=fw0+3,geo=new THREE.PlaneGeometry(fw,fh);geo.translate(0,fh/2,0);const pm=paperMesh(geo,fw,fh);fold.add(pm.g);
      const rib=new THREE.Group();rib.position.set(0,h/2+T+.6,off+2.4);base.add(rib);
      const rg=new THREE.BoxGeometry(20,fh+1.2,1.3);rg.translate(0,-(fh+1.2)/2,0);add(rg,mats.velvet,rib);
      return {i,off,base,tear,fold,pm,rib,wrap:new Spring(0,2.1,.6),tearS:new Spring(0,1.05,.85),op:new Spring(0,3,1)}});
    P.lidDrop=new Spring(0,2,.6);P.lidOp=new Spring(0,3,1);P.lidTearS=new Spring(0,1.05,.85);
    P.lidS=new Spring(0,1.5,.5);P.ribS=new Spring(0,2,.78);P.bowS=new Spring(0,2.3,.42);
    // certificate
    P.tw=Math.round(w*.72);P.th=Math.round(h*.8);
    P.tkCanvas=mk(P.tw*3,P.th*3);P.tkTex=canvasTex(P.tkCanvas);
    const tkFace=new THREE.MeshStandardMaterial({map:P.tkTex,roughness:.55}),tkEdge=new THREE.MeshStandardMaterial({color:'#5A3FE0',roughness:.6});
    P.tkMats=[tkFace,tkEdge];P.ticket=add(new THREE.BoxGeometry(P.tw,P.th,2.5),[tkEdge,tkEdge,tkEdge,tkEdge,tkFace,tkEdge],g);
    P.tkY=new Spring(0,1.3,.55);P.tkOp=new Spring(0,3,1);
    P.yIn=-h/2+T+P.th/2+1;P.yAbove=h/2+P.th/2+130;P.yUp=h/2+P.th/2+36;
    // tag on a string
    const tagW=Math.round(Math.min(118,w*.58,(h-30)/.84)),tagH=Math.round(tagW*.84);
    P.tagW=tagW;P.tagH=tagH;P.tagCanvas=mk(tagW*4,tagH*4);P.tagTex=canvasTex(P.tagCanvas);
    const tagFace=new THREE.MeshStandardMaterial({map:P.tagTex,roughness:.85}),tagEdge=new THREE.MeshStandardMaterial({color:'#F3E8D8',roughness:.9});
    P.tagMats=[tagFace,tagEdge];
    P.tagPivot=new THREE.Group();P.tagBase=new THREE.Vector3(w/2-tagW/2-10,h/2-16,d/2+4.4);P.tagPivot.position.copy(P.tagBase);g.add(P.tagPivot);
    add(new THREE.BoxGeometry(tagW,tagH,1.2),[tagEdge,tagEdge,tagEdge,tagEdge,tagFace,tagEdge],P.tagPivot,0,-tagH/2+8,0);
    const a=new THREE.Vector3(0,h/2+T+.4,d/2+3.2),b=P.tagBase.clone(),len=a.distanceTo(b);
    P.string=add(new THREE.CylinderGeometry(.55,.55,len,5),new THREE.MeshStandardMaterial({color:'#3B2440',roughness:.8}),g);
    P.string.position.copy(a).add(b).multiplyScalar(.5);P.string.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
    P.tagS=new Spring(0,2.4,.5);P.tagDrop=new Spring(0,1.1,.8);
    // sticker slots: front, right side, left side
    const base=Math.min(w,h,d)*.36;
    P.stk=[[0,-w*.25,.26*h,9],[1,-d*.2,.38*h,-7],[3,d*.18,.62*h,6]].map(([fi,x,y,rz],i)=>{
      const mat=new THREE.MeshStandardMaterial({transparent:true,roughness:.5,alphaTest:.04,polygonOffset:true,polygonOffsetFactor:-2});
      const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);m.position.set(x,y,.6);m.rotation.z=rad(rz);m.visible=false;P.faces[fi].fold.add(m);
      return {m,mat,base,key:'',s:new Spring(0,3,.42),ar:1}});
    // decorations around the bow
    const mm=Math.min(w,d);P.deco={};
    const spr=new THREE.Group();[[200,1],[-22,2],[96,3]].forEach(([a,s])=>{const br=makeBranch(mm*.46,1,s);br.rotation.y=rad(a);spr.add(br)});spr.position.y=.6;P.deco.spruce=spr;
    const cone=makeCone(Math.min(36,mm*.2));const coneG=new THREE.Group();cone.rotation.z=Math.PI/2;cone.position.x=Math.min(36,mm*.2)/2;coneG.add(cone);coneG.position.set(mm*.3,Math.min(36,mm*.2)*.3,mm*.16);coneG.rotation.y=rad(-28);P.deco.cone=coneG;
    const orR=Math.min(16,mm*.09),org=makeOrange(orR),orG=new THREE.Group();org.rotation.x=rad(72);orG.add(org);orG.position.set(-mm*.3,orR*.95,mm*.14);orG.rotation.y=rad(18);P.deco.orange=orG;
    const cin=makeCinnamon();cin.position.set(mm*.04,3.2,mm*.34);cin.rotation.y=rad(12);cin.scale.setScalar(Math.min(1,mm/200));P.deco.cinnamon=cin;
    const bell=new THREE.Group();P.deco.bell=bell;bellTemplate().then(t=>{const c=t.clone();c.scale.setScalar(t.scale.x*Math.min(26,mm*.14));bell.add(c);P.bellObj=c});
    P.decoS={};for(const k in P.deco){P.deco[k].visible=false;P.bowPop.add(P.deco[k]);P.decoS[k]=new Spring(0,2.6,.45)}
    const ground=-h/2-30;P.groundY=ground;
    return B=P}

  function setBow(k){if(!B||B.bowKey===k)return;B.bowKey=k;const P=B;
    bowTemplate(k).then(tpl=>{if(P!==B||P.bowKey!==k)return;P.bowSlot.clear();const mm=Math.min(P.w,P.d),s=mm*BOWS3D[k].size;
      const o=bowObject(tpl,BOWS3D[k],mats);o.scale.setScalar(s);P.bowSlot.add(o);P.bowDims={height:tpl.height*s,depth:tpl.depth*s};
      P.deco.bell.position.set(0,Math.max(10,tpl.height*s*.42),tpl.depth*s*.5+4);if(LAST.ribbon)mats.set(LAST.ribbon)}).catch(e=>console.warn('bow model',k,e))}

  async function setSticker(slot,k){slot.key=k;if(!k)return;try{const c=await stickerCanvas(stickerSrc(k));if(slot.key!==k)return;
      if(slot.mat.map)slot.mat.map.dispose();slot.mat.map=canvasTex(c);slot.mat.needsUpdate=true;slot.ar=1}catch(e){console.warn('sticker',k,e)}}
  let tkImg=null,tkImgSrc='';
  function redrawTicket(st){const img=st.img&&tkImgSrc===st.img?tkImg:null;drawTicket(B.tkCanvas,B.tw,B.th,{gift:st.gift,img});B.tkTex.needsUpdate=true}

  function apply(st,ribbonHex,instant){
    let snapAll=!!instant;if(!B||B.shape!==st.shape){buildBox(st.shape);snapAll=true}
    const P=B,ps=st.paperState,on=ps==='wrapped'||ps==='torn';
    if(st.paper&&LAST.paper!==st.paper){[...P.faces.map(f=>f.pm),P.lidPaper].forEach(pm=>pm.set(st.paper));LAST.paper=st.paper}
    if(ribbonHex&&LAST.ribbon!==ribbonHex){mats.set(ribbonHex);LAST.ribbon=ribbonHex}
    setBow(st.bow);
    P.faces.forEach((f,i)=>{f.wrap.to(on?1:0,ps==='wrapped'?i*.11:0);f.op.to(ps==='none'?0:1);f.tearS.to(ps==='torn'?1:0,ps==='torn'?i*.05:0)});
    P.lidDrop.to(on?1:0,ps==='wrapped'?.48:0);P.lidOp.to(on?1:0,ps==='wrapped'?.48:0);P.lidTearS.to(ps==='torn'?1:0);
    P.lidS.to(st.lid==='open'?-112:0);P.ribS.to(st.ribbonOn?1:0);P.bowS.to(st.bowOn?1:0);
    const dec=st.deco||[];let j=0;for(const k in P.deco)P.decoS[k].to(dec.includes(k)?1:0,dec.includes(k)?.08*(j++):0);
    P.tkY.to(st.ticket==='in'?P.yIn:st.ticket==='up'?P.yUp:P.yAbove);P.tkOp.to(st.ticket==='hidden'?0:1);
    if(st.img&&st.img!==tkImgSrc){tkImgSrc=st.img;tkImg=null;loadImg(st.img).then(i=>{if(tkImgSrc===st.img){tkImg=i;LAST.tk=null;redrawTicket(st)}}).catch(()=>{})}
    if(!st.img){tkImgSrc='';tkImg=null}
    const tk=(st.gift||'')+'|'+(st.img?st.img.length:0)+'|'+!!tkImg;if(LAST.tk!==tk){LAST.tk=tk;fontsReady.then(()=>{if(P===B)redrawTicket(st)})}
    const tg=[st.to,st.msg,st.from].join('|');if(LAST.tag!==tg){LAST.tag=tg;const v={to:st.to,msg:st.msg,from:st.from};fontsReady.then(()=>{if(P!==B)return;drawTag(P.tagCanvas,P.tagW,P.tagH,v);P.tagTex.needsUpdate=true})}
    const showTag=!!st.tagOn&&on;P.tagS.to(showTag?1:0);P.tagDrop.to(ps==='torn'?1:0);
    P.stk.forEach((s,i)=>{const k=(st.stickers||[])[i]||'';if(k!==s.key)setSticker(s,k);s.s.to(k&&ps==='wrapped'?1:0,i*.08)});
    if(snapAll){P.faces.forEach(f=>{f.wrap.snap();f.op.snap();f.tearS.snap()});[P.lidDrop,P.lidOp,P.lidTearS,P.lidS,P.ribS,P.bowS,P.tkY,P.tkOp,P.tagS,P.tagDrop,...Object.values(P.decoS),...P.stk.map(s=>s.s)].forEach(s=>s.snap())}
  }

  function step(dt,t){
    const st=BOUND,P=B;if(!P||!st)return;
    const sw=swayS.to(st._drag?0:1).step(dt);
    spin.rotation.y=rad((st.ry||0)+Math.sin(t/1.7)*9*sw);
    let fy=(1-Math.cos(t*2*Math.PI/4.5))*5,rz=0;
    if(shakeT>0){shakeT=Math.max(0,shakeT-dt);const p=1-shakeT/.55,k=1-p;rz=Math.sin(p*Math.PI*5)*rad(4.5)*k;fy+=Math.abs(Math.sin(p*Math.PI*3))*7*k}
    root.position.y=fy;root.rotation.z=rz;
    P.hinge.rotation.x=rad(P.lidS.step(dt));
    P.faces.forEach(f=>{const wv=f.wrap.step(dt),tr=Math.max(0,f.tearS.step(dt)),op=f.op.step(dt),T=TEAR[f.i];
      f.fold.rotation.x=rad(90*(1-clamp(wv,0,1.05)));
      f.tear.position.set(T[0]*tr,-P.h/2-T[1]*tr,f.off+1.5+T[2]*tr);f.tear.rotation.set(rad(-T[3])*tr,0,rad(-T[4])*tr);
      const o=clamp(op,0,1)*(1-sstep(.4,.95,tr));setOp(f.pm.mats,o);f.pm.g.visible=o>.005;
      const rk=P.ribS.v;f.rib.scale.y=Math.max(.001,rk);f.rib.visible=rk>.01});
    const ld=P.lidDrop.step(dt),lo=clamp(P.lidOp.step(dt),0,1),lt=Math.max(0,P.lidTearS.step(dt));
    P.lidTear.position.y=3.25+(1-clamp(ld,0,1.2))*60+240*lt;P.lidTear.rotation.set(rad(-25)*lt,rad(30)*lt,0);
    const lop=lo*(1-sstep(.4,.95,lt));setOp(P.lidPaper.mats,lop);P.lidPaper.g.visible=lop>.005;
    const rk=P.ribS.step(dt);P.ribX.scale.x=Math.max(.001,rk);P.ribZ.scale.z=Math.max(.001,rk);P.lidRib.visible=rk>.01;
    const bs=P.bowS.step(dt);P.bowPop.scale.setScalar(Math.max(.001,bs));P.bowPop.position.y=(1-clamp(bs,0,1))*70;P.bowPop.visible=bs>.01;
    for(const k in P.deco){const v=P.decoS[k].step(dt);P.deco[k].scale.setScalar(Math.max(.001,v));P.deco[k].visible=v>.01}
    if(P.bellObj){P.deco.bell.rotation.z=Math.sin(t*2.6)*.18;P.deco.bell.rotation.x=Math.sin(t*1.9)*.08}
    const ty=P.tkY.step(dt),to=clamp(P.tkOp.step(dt),0,1);P.ticket.position.y=ty;setOp(P.tkMats,to);P.ticket.visible=to>.01;
    const ts=P.tagS.step(dt),td=Math.max(0,P.tagDrop.step(dt));
    P.tagPivot.scale.setScalar(Math.max(.001,ts));P.tagPivot.position.y=P.tagBase.y-P.h*td;P.tagPivot.rotation.z=rad(-7+Math.sin(t*1.8)*3+57*td);
    const tgo=1-sstep(.3,1,td);setOp(P.tagMats,tgo);P.tagPivot.visible=ts>.01&&tgo>.01;P.string.visible=ts>.6&&rk>.9&&td<.03;
    P.stk.forEach(s=>{const v=s.s.step(dt),sz=s.base*(s.k||1);s.m.visible=v>.01&&!!s.key&&!!s.mat.map;s.m.scale.set(sz*Math.max(.001,v),sz*Math.max(.001,v),1)});
    ground.position.y=P.groundY;blob.position.y=P.groundY+.5;const fp=Math.max(P.w,P.d)*1.9*(1-fy/80);blob.scale.set(fp,fp*.8,1);blob.material.opacity=.75-fy/40;
  }

  let W0=0,H0=0;
  function resize(){const W=stage.clientWidth,H=stage.clientHeight;if(!W||!H||(W===W0&&H===H0))return;W0=W;H0=H;
    renderer.setSize(W,H,false);const D=1300,dist=matchMedia('(max-width:900px)').matches?D/.7:D,el=rad(22);
    camera.fov=2*Math.atan(H/2/D)*180/Math.PI;camera.aspect=W/H;camera.position.set(0,Math.sin(el)*dist,Math.cos(el)*dist);camera.lookAt(0,0,0);
    camera.setViewOffset(W,H,0,-.1*H,W,H);camera.updateProjectionMatrix()}
  new ResizeObserver(resize).observe(stage);resize();

  let last=performance.now();const t0=last;
  (function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;resize();step(dt,(now-t0)/1000);renderer.render(scene,camera);requestAnimationFrame(frame)})(last);

  return {
    canvas,
    get box(){return B},
    tick(sec){for(let i=0;i<sec*60;i++)step(1/60,performance.now()/1000);renderer.render(scene,camera)},
    bind(st){BOUND=st},
    apply,
    shake(){shakeT=.55},
    center(){const v=new THREE.Vector3();spin.getWorldPosition(v);v.project(camera);const r=canvas.getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]},
    stickerScale(i,k){if(B&&B.stk[i])B.stk[i].k=k},
  };
}
