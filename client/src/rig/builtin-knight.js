// Hiệp sĩ voxel dựng sẵn: lưới (ghép từ nhiều khối nhỏ), vật liệu theo bộ giáp, và số đo của rig.
// Mọi nhân vật (dựng sẵn hay nhập từ GLB sau này) trả về cùng một dạng "rig": bộ phận để tạo dáng + số đo + vùng va chạm
// + bộ tư thế hai tay. models.js chỉ đọc qua các trường đó, không còn hằng số kích thước nào của riêng hiệp sĩ này.
import * as THREE from 'three';
import { clamp, rand } from '../config.js';
import { fill, hex2rgb, mkTex, px, srand } from '../world.js';

/** Số đo của hiệp sĩ dựng sẵn (mét, gốc ở mặt đất giữa hai bàn chân, nhìn về -z). */
export const KD={hipY:.95,thigh:.44,shin:.51,torsoY:.98,shX:.27,shY:.48,shFwd:.05,neckY:1.56,armA:.32,armB:.3,
  eyeH:1.56+.19,eyeZ:-.17}; // mắt ở khe mũ: người chơi chính là hiệp sĩ này
/** Rig dựng sẵn: số đo, hộp né cho IK (cục bộ theo đầu / thân), tỉ lệ vũ khí, vị trí tay hai tay (đặt ở makeRigPose). */
export const BUILTIN_RIG={
  dims:KD,
  headBox:{hx:.14,y0:-.01,y1:.34,hz:.16},   // quanh mũ, gốc ở cổ
  torsoBox:{hx:.2,y0:-.17,y1:.47,hz:.15},   // ngực + váy giáp, gốc ở eo
  legBox:{hx:.16,hz:.13},                   // ống chân (chỉ dùng khi tay đi thấp)
  wpnScale:.95,                             // kiếm / rìu cỡ người lớn
  // tay hai tay (không gian của bot) theo từng tư thế: trước ngực để cả hai tay với tới mà không cắt qua thân
  twoHand:{idle:[0,1.23,-.43],slashW:[.32,1.42,-.27],slashE:[-.22,1.25,-.35],stabW:[.12,1.18,-.4],stabE:[.04,1.32,-.62],
    overW:[.1,1.75,-.22],overE:[.04,1.15,-.51],parry:[.04,1.5,-.38],recoil:[.26,1.6,-.2],stun:[.05,1.15,-.4]},
};

/* ---- knight: adult proportions, armour sculpted from many small voxel plates ---- */
// g (feet at y=0, front = -z) → legL/legR (hip pivots), torso (twists at the waist) → faulds/breastplate/pauldrons,
// head (neck pivot, follows torso a little) → eyes; arms are 2-bone IK chains from the torso's shoulders to the hand target.
// Every bone's plates are merged into one mesh per material, so the detail costs about the same draw calls as plain blocks.
export const shade=(h,k)=>{const c=hex2rgb(h).map(v=>clamp(Math.round(v*k),0,255));return(c[0]<<16)|(c[1]<<8)|c[2];};
export const KTEX={};
export const kTex=(key,fn)=>KTEX[key]||(KTEX[key]=mkTex(fn));
// plate: soft dark rim + bright bevel on top/left + a few scratches → each small block reads as a hammered steel plate
export const plateFn=base=>g=>{const edge=shade(base,.7),hi=shade(base,1.18);for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const rim=x===0||y===0||x===15||y===15,bev=(y===1||x===1)&&!rim,low=(y===14||x===14)&&!rim,scr=srand()<.035;
  px(g,x,y,rim?edge:bev?hi:low?shade(base,.88):scr?shade(base,1.3):base,.06);}};
export const mailFn=base=>g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){px(g,x,y,(x+(y>>1))%2?shade(base,1.2):shade(base,.78),.07);}};
export const clothFn=base=>g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const rim=x===0||x===15,trim=y>=14;
  px(g,x,y,trim?(y===14?0x7a5c22:0xc9a046):rim?shade(base,.72):(y%4===0)?shade(base,.9):base,.08);}};
export const leatherFn=base=>g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const rim=y===0||y===15,st=(x===2||x===13)&&y%3===1;
  px(g,x,y,st?shade(base,1.35):rim?shade(base,.62):base,.12);}};
// merge many boxes [sx,sy,sz,x,y,z] into one BufferGeometry (each box keeps its own 0..1 UVs)
export function mergeBoxes(list){
  const pos=[],nor=[],uv=[],idx=[];let base=0;
  for(const b of list){const bg=new THREE.BoxGeometry(b[0],b[1],b[2]);bg.translate(b[3],b[4],b[5]);
    const P=bg.attributes.position.array;pos.push(...P);nor.push(...bg.attributes.normal.array);uv.push(...bg.attributes.uv.array);
    for(const i of bg.index.array)idx.push(i+base);base+=P.length/3;bg.dispose();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.computeBoundingBox();g.computeBoundingSphere();return g;}
// spec = {materialKey:[boxes…]} → one mesh per material under parent
export function sculpt(parent,spec,M){for(const k in spec){if(!spec[k].length)continue;const me=new THREE.Mesh(mergeBoxes(spec[k]),M[k]);me.castShadow=true;parent.add(me);}}
// armour sets (character skins): straw guard wears dull iron and leather, grey knight bright plate, red swordmaster dark steel
// with glowing red eyes. `tab` is the default surcoat colour; in a match the surcoat takes the fighter's own colour instead.
export const SKIN={
  straw:{steel:0x7c7b73,dark:0x4e4a42,trim:0x7a6a48,crest:0,eye:0xffd56a,tab:0x8a7a4a},
  grey:{steel:0x7d8690,dark:0x4a5058,trim:0xb8913a,crest:1,eye:0xffd56a,tab:0x4b5a78},
  red:{steel:0x5d6168,dark:0x2c2e33,trim:0xb8913a,crest:2,eye:0xff5a3c,tab:0x8e2222},
};
export function knightMats(tab,skin='grey'){
  const sk=SKIN[skin]||SKIN.grey;
  const Ph=t=>new THREE.MeshPhongMaterial({map:t,specular:0x2c3036,shininess:22}),L=t=>new THREE.MeshLambertMaterial({map:t});
  const M={steel:Ph(kTex('st'+sk.steel,plateFn(sk.steel))),dark:Ph(kTex('dk'+sk.dark,plateFn(sk.dark))),mail:L(kTex('mail',mailFn(0x5d636b))),
    cloth:L(kTex('cloth'+tab,clothFn(tab))),leather:L(kTex('leather',leatherFn(0x5a3e2a))),trim:Ph(kTex('tr'+sk.trim,plateFn(sk.trim))),
    plume:L(kTex('plume'+tab,fill(shade(tab,1.15),.14))),slit:new THREE.MeshLambertMaterial({color:0x0c0d10})};
  return {M,sk,mats:Object.values(M)};
}
// arm: upper (mail sleeve + rerebrace), lower (couter with wing + vambrace), gauntlet with flared cuff and knuckle plate.
// Shared by the knight and by the player's first-person view, so both wear the same armour.
export function buildArm(M,parent,s,dims=KD){
  const A=dims.armA,B=dims.armB;
  const seg=(len,spec)=>{const p=new THREE.Group();parent.add(p);sculpt(p,spec,M);p.userData.len=len;return p;};
  const up=seg(A,{mail:[[.11,.11,A,0,0,A/2]],steel:[[.13,.13,A*.55,0,0,A*.62]]});
  const lo=seg(B,{steel:[[.14,.14,.09,0,0,.01],[.115,.115,B*.75,0,0,B*.55]],dark:[[.03,.12,.09,s*.08,0,.01]]});
  const hand=new THREE.Group();parent.add(hand);sculpt(hand,{dark:[[.1,.11,.12,0,0,.02],[.135,.135,.045,0,0,-.05]],steel:[[.105,.035,.09,0,.055,.025]]},M);
  return{up,lo,hand,pa:0};
}
export function buildKnight(tab,skin='grey'){
  const {M,sk,mats}=knightMats(tab,skin);
  const g=new THREE.Group();g.rotation.order='YXZ'; // yaw first, then lean / fall in the knight's own frame
  // legs: thigh (hip pivot: mail + plate cuisse) → shin (knee pivot: knee cop with wings, greave with ridge, stepped sabaton)
  const leg=x=>{const p=new THREE.Group();p.position.set(x,KD.hipY,0);g.add(p);
    sculpt(p,{mail:[[.19,.42,.21,0,-.2,0]],steel:[[.2,.28,.06,0,-.17,-.095]]},M);
    const sh=new THREE.Group();sh.position.y=-KD.thigh;p.add(sh);
    sculpt(sh,{steel:[[.18,.1,.06,0,0,-.115],[.17,.34,.19,0,-.2,0],[.13,.3,.04,0,-.19,-.105]],
      dark:[[.23,.05,.05,0,0,-.11],[.19,.1,.27,0,-.46,-.03],[.17,.05,.07,0,-.48,-.18],[.18,.03,.2,0,-.38,0]]},M);
    p.userData.shin=sh;return p;};
  const legL=leg(-.12),legR=leg(.12);
  // torso (pivot at the waist)
  const torso=new THREE.Group();torso.position.set(0,KD.torsoY,0);g.add(torso);
  const side=(f)=>[-1,1].flatMap(f);
  sculpt(torso,{
    leather:[[.4,.07,.27,0,0,0]],
    trim:[[.06,.06,.02,0,0,-.14],[.34,.025,.02,0,.46,-.165]],
    mail:[[.35,.18,.24,0,.11,0],[.2,.06,.18,0,.58,0]],
    cloth:[[.26,.38,.02,0,-.06,-.162],[.26,.34,.02,0,-.06,.16],[.24,.3,.02,0,.28,-.181]],
    steel:[
      [.4,.27,.27,0,.33,0],[.34,.21,.05,0,.34,-.15],[.36,.26,.03,0,.33,.145],         // breastplate core, bulge, back plate
      [.36,.05,.04,0,.18,-.135],[.34,.05,.04,0,.13,-.13],                              // stomach lames
      [.37,.07,.05,0,-.07,-.12],[.35,.07,.05,0,-.13,-.125],[.37,.07,.05,0,-.07,.12],   // faulds front/back
      [.23,.06,.21,0,.53,0],                                                           // gorget
      ...side(s=>[[.06,.15,.22,s*.2,-.08,0],[.2,.08,.26,s*.3,.5,0],[.19,.07,.24,s*.32,.44,0],[.17,.06,.22,s*.335,.385,0]])], // tassets + pauldron lames
    dark:[[.04,.2,.02,0,.34,-.176],[.24,.03,.22,0,.565,0],...side(s=>[[.21,.025,.27,s*.3,.545,0]])]},M);
  // head (neck pivot): rounded great helm from stepped blocks, face plate with breaths, visor slit with glowing eyes, crest
  const head=new THREE.Group();head.position.set(0,KD.neckY,0);g.add(head);
  const crest=sk.crest===0?[]:sk.crest===1?[[.04,.08,.24,0,.38,.02],[.04,.06,.12,0,.43,.08],[.04,.05,.06,0,.36,.15]]:[[.05,.12,.2,0,.4,0],[.03,.08,.08,0,.47,.06]];
  sculpt(head,{mail:[[.11,.07,.11,0,.02,0]],
    steel:[[.26,.27,.29,0,.165,0],[.28,.2,.24,0,.15,0],[.22,.04,.25,0,.32,0],[.15,.03,.18,0,.35,0],[.24,.22,.03,0,.14,-.15],
      ...(sk.crest===0?[[.32,.02,.34,0,.27,0]]:[])],                                    // straw guard: kettle-hat brim
    dark:[[.27,.03,.03,0,.235,-.152],[.28,.04,.28,0,.03,0]],
    slit:[[.19,.03,.02,0,.19,-.166],...[-.04,0,.04].map(x=>[.02,.05,.01,x,.08,-.166])],
    plume:crest},M);
  const eyeM=new THREE.MeshBasicMaterial({color:sk.eye});
  const bx=(sx,sy,sz,m,x,y,z,p)=>{const me=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);me.position.set(x,y,z);p.add(me);return me;};
  const eyes=[-1,1].map(s=>bx(.045,.016,.01,eyeM,s*.047,.19,-.168,head));
  const xMarks=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.047,.19,-.17);head.add(p);
    for(const r of[.785,-.785]){const m=new THREE.Mesh(new THREE.BoxGeometry(.05,.012,.01),eyeM);m.rotation.z=r;p.add(m);}p.visible=false;return p;});
  const armR=buildArm(M,g,1),armL=buildArm(M,g,-1);
  const pivot=new THREE.Group();pivot.rotation.order='YXZ';g.add(pivot);
  // collision volumes (local to head / torso) used by the arm IK and by the clipping tests
  const colBoxes=[{obj:head,min:new THREE.Vector3(-.14,-.01,-.165),max:new THREE.Vector3(.14,.34,.15)},
    {obj:torso,min:new THREE.Vector3(-.2,-.17,-.15),max:new THREE.Vector3(.2,.47,.15)}];
  return {...BUILTIN_RIG,g,legL,legR,torso,head,armR,armL,pivot,mats,eyes,xMarks,colBoxes,weapon:null,twist:0,dodge:0,nod:0,bt:rand(0,6),hit:0,hitSide:1,lastFlash:0,fallSide:1,blinkAt:rand(2,4),blinkT:0,reachErr:0};
}
