// Mô hình vũ khí, hiệp sĩ, tư thế vung đòn và dữ liệu người đấu
import * as THREE from 'three';
import { CFG, TABARD, clamp, easeOut, lerp, rand } from './config.js';
import { bots, player } from './core.js';
import { scene, vmScene } from './world.js';
import { BUILTIN_RIG, SKIN, buildArm, buildKnight, knightMats } from './rig/builtin-knight.js';
import { CHARACTER_VISUALS, WEAPON_VISUALS } from './content.gen.js';
import { buildGltfCharacter, gltfArms, loadCharacterModel } from './rig/gltf-character.js';
import { updateMotion } from './rig/motion.js';
import { DEFAULT_CHARACTER, SKILL } from '@dtk/shared';
import { buildWeaponFor } from './rig/weapon.js';
import { addWounds, clearPools } from './wounds.js';
import { holdOf, holdTable, mainRests, offPoseFor } from './rig/holds.js';
export { BUILTIN_RIG, buildArm, buildKnight, knightMats, buildWeaponFor };
const charVisual=id=>CHARACTER_VISUALS[id]||CHARACTER_VISUALS[DEFAULT_CHARACTER];
/** Default surcoat colour of a character (used where no fighter colour applies, e.g. the viewer). */
export const characterTab=id=>{const v=charVisual(id);return v.builtin?SKIN[v.skin].tab:(v.tab??0x4b5a78);};
/** Build the rig for a character id, wearing surcoat colour `tab` (the fighter's own colour in a match). */
export function buildCharacter(id,tab){const v=charVisual(id);return v.url?buildGltfCharacter(v,tab??characterTab(id)):buildKnight(tab??characterTab(id),v.skin);}
/** Start loading every imported character model (small files) so they are ready before the first match. */
export const preloadCharacters=()=>Promise.all(Object.values(CHARACTER_VISUALS).filter(v=>v.url).map(v=>loadCharacterModel(v.url)));
/** The player's first-person arms: rig (body sizes) + an arm builder in that character's armour. */
function characterArms(id,tab){const v=charVisual(id);if(v.url)return gltfArms(v,tab??characterTab(id));const {M}=knightMats(tab??characterTab(id),v.skin);return{rig:BUILTIN_RIG,build:(parent,s)=>buildArm(M,parent,s,BUILTIN_RIG.dims)};}
/* ---------------- weapons ---------------- */
// weapon visuals (built-in voxel or imported GLB) live in rig/weapon.js

/* ---- the rig being posed ----
   Every body-size number (shoulders, arm lengths, neck, waist, collision boxes) comes from the rig of the character
   currently being updated. updateKnight / poseFor / updateViewArms select it with useRig() before any maths. */
let R=BUILTIN_RIG;
export function useRig(rig){R=rig;}
/** Weapon scale of the built-in knight (kept for callers that build a weapon without a rig at hand). */
export const K_WPN=BUILTIN_RIG.wpnScale;
export const Z=new THREE.Vector3(0,0,1),tmpV=new THREE.Vector3(),tmpV2=new THREE.Vector3();
export const _S=new THREE.Vector3(),_D=new THREE.Vector3(),_N=new THREE.Vector3(),_E=new THREE.Vector3(),_W=new THREE.Vector3(),_hR=new THREE.Vector3(),_hL=new THREE.Vector3(),_eul=new THREE.Euler(0,0,0,'YXZ'),Y_UP=new THREE.Vector3(0,1,0);
// shoulders sit rolled forward (dims.shFwd): both weapons are held two-handed in front of the chest
export function shoulderAt(side,yaw,out){const D=R.dims,x=side*D.shX,z=-D.shFwd,c=Math.cos(yaw),s=Math.sin(yaw);return out.set(x*c+z*s,D.torsoY+D.shY,-x*s+z*c);}
export function overReach(side,yaw,h){const d=shoulderAt(side,yaw,_S).distanceTo(h)-(R.dims.armA+R.dims.armB)*.95;return d>0?d:0;}
// plain two-bone IK toward a pole direction (first-person arms: no body to avoid, the camera is the head)
export function ikPlace(arm,S,H,pole){
  _D.copy(H).sub(S);const dist=_D.length();_D.divideScalar(Math.max(dist,1e-4));
  const A=R.dims.armA,B=R.dims.armB,st=clamp(dist/((A+B)*.995),1,1.15),a=A*st,b=B*st,d=clamp(dist,Math.abs(a-b)+.05,(a+b)*.995);
  const ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),sa=Math.sqrt(1-ca*ca);
  _N.copy(pole).addScaledVector(_D,-pole.dot(_D));if(_N.lengthSq()<1e-6)_N.set(0,-1,0);_N.normalize();
  _E.copy(S).addScaledVector(_D,a*ca).addScaledVector(_N,a*sa);_W.copy(S).addScaledVector(_D,d);
  const w=arm.w||1;placeSeg(arm.up,S,_E,arm.up.userData.len??A,w);placeSeg(arm.lo,_E,_W,arm.lo.userData.len??B,w);arm.hand.position.copy(_W);arm.hand.quaternion.copy(arm.lo.quaternion);arm.hand.scale.setScalar(arm.hw||1);
  // userData.len: độ dài thật của lưới tay, có thể khác số đo của rig (tay chibi ở góc nhìn thứ nhất) → đoạn được kéo cho khớp
  return Math.max(0,dist-d);}
export function placeSeg(p,a,b,len,w=1){_D.copy(b).sub(a);const l=Math.max(.01,_D.length());p.position.copy(a);p.quaternion.setFromUnitVectors(Z,_D.divideScalar(l));p.scale.set(w,w,l/len);}
// --- body avoidance: arms are kept outside the helmet and the chest/faulds block.
// Both are boxes tested in their own local space (head follows a third of the torso twist).
export const HEAD_BOX=BUILTIN_RIG.headBox,TORSO_BOX=BUILTIN_RIG.torsoBox; // built-in values, kept for tools
export const _hq=new THREE.Quaternion(),_hqi=new THREE.Quaternion(),_tqi=new THREE.Quaternion(),_hp=new THREE.Vector3(),_C=new THREE.Vector3(),_X=new THREE.Vector3(),_T=new THREE.Vector3(),_hpos=new THREE.Vector3(),_tpos=new THREE.Vector3();
export function boxPen(v,r,pos,qi,B){_hp.copy(v).sub(pos).applyQuaternion(qi);const m=Math.min(B.hx+r-Math.abs(_hp.x),_hp.y-B.y0+r,B.y1+r-_hp.y,B.hz+r-Math.abs(_hp.z));return m>0?m:0;}
export const headPen=(v,r)=>boxPen(v,r,_hpos,_hqi,R.headBox);
export const bodyPen=(v,r)=>Math.max(headPen(v,r),boxPen(v,r*1.1,_tpos,_tqi,R.torsoBox));
// collision frame for a given torso twist (un-dodged head, so the head lean can't feed back into itself)
export function setBodyFrame(nod,tw){_hpos.set(0,R.dims.neckY,0);_hq.setFromEuler(_eul.set(nod,tw*.3,0,'XYZ'));_hqi.copy(_hq).invert();
  _tpos.set(0,R.dims.torsoY,0);_tqi.setFromAxisAngle(Y_UP,-tw);}
export function segPen(a,b,r,headOnly){let m=0;for(let i=2;i<=8;i++){_C.copy(a).lerp(b,i/8);const p=headOnly?headPen(_C,r):bodyPen(_C,r);if(p>m)m=p;}return m;}
// analytic two-bone IK; elbows bend out/down/back, then the bend plane is rotated around the shoulder→hand axis
// to whichever nearby angle keeps both segments out of the helmet and chest. Arms may stretch up to 15% before the hand lets go.
export const _poleOrd=[];for(let a=-2.7;a<=2.7001;a+=.3)_poleOrd.push({a:+a.toFixed(2),b:0});
export const _arm={a:0,b:0,d:0,ca:0,sa:0,dist:0};
export function armFrame(side,yaw,h){
  shoulderAt(side,yaw,_S);_D.copy(h).sub(_S);const dist=_D.length();_D.divideScalar(Math.max(dist,1e-4));
  const st=clamp(dist/((R.dims.armA+R.dims.armB)*.995),1,1.15),a=R.dims.armA*st,b=R.dims.armB*st;
  const d=clamp(dist,Math.abs(a-b)+.05,(a+b)*.995),ca=clamp((a*a+d*d-b*b)/(2*a*d),-1,1);
  Object.assign(_arm,{a,b,d,ca,sa:Math.sqrt(1-ca*ca),dist});
  _N.set(side*.5,-.65,.45);_N.addScaledVector(_D,-_N.dot(_D));if(_N.lengthSq()<1e-5)_N.set(0,0,1);_N.normalize();
  _X.crossVectors(_D,_N);_W.copy(_S).addScaledVector(_D,d);
}
export const elbowAt=(ang,side,out)=>out.copy(_S).addScaledVector(_D,_arm.a*_arm.ca).addScaledVector(_N,_arm.a*_arm.sa*Math.cos(ang)).addScaledVector(_X,_arm.a*_arm.sa*Math.sin(ang)*side);
export const armPen=()=>Math.max(segPen(_S,_E,.1),segPen(_E,_W,.09),bodyPen(_W,.09));
// best bend-plane angle for this hand target → {ang, pen}
export const _best={ang:0,pen:0};
export function bestPole(arm,side,yaw,h){armFrame(side,yaw,h);let bc=1e9;
  // candidates in order of their collision-free cost; once that alone can't win, the rest can't either
  for(const o of _poleOrd){o.b=Math.abs(o.a)*.02+Math.abs(o.a-arm.pa)*.06;}_poleOrd.sort((x,y)=>x.b-y.b);
  let n=0;for(const o of _poleOrd){if(o.b>=bc||++n>10)break;elbowAt(o.a,side,_E);const p=armPen(),c=p*30+o.b;if(c<bc){bc=c;_best.ang=o.a;_best.pen=p;}}
  return _best;}
export function solveArm(arm,side,yaw,h,dt){
  const ang=bestPole(arm,side,yaw,h).ang;
  // no blending of the bend angle (halfway between two clear angles can be inside the chest); continuity comes from the cost
  arm.pa=ang;armFrame(side,yaw,h);elbowAt(ang,side,_E);
  placeSeg(arm.up,_S,_E,R.dims.armA);placeSeg(arm.lo,_E,_W,R.dims.armB);
  arm.hand.position.copy(_W);arm.hand.quaternion.copy(arm.lo.quaternion);
  return Math.max(0,_arm.dist-_arm.d);
}
export const _twOrd=[];for(let y=-.6;y<=.9001;y+=.1)_twOrd.push({a:+y.toFixed(2),b:0});
export function updateKnight(k,f,pz,dt){
  if(k.mixer){updateMotion(k,f,dt);return;} // nhân vật chạy bằng clip (rig/motion.js)
  useRig(k);const D=k.dims;
  const dead=f.state==='dead',spd=Math.hypot(f.vel.x,f.vel.z),walkA=dead?0:Math.min(1,spd/2);
  // breathing: slow chest rise, deeper when out of stamina, damped while walking
  k.bt+=dt*1.9;const br=dead?0:Math.sin(k.bt)*(1+(1-(f.st??100)/100)*1.4)*(1-walkA*.7);
  // hit flinch: a new red flash means a fresh hit → short kick that decays
  if(f.flash>k.lastFlash+.3){k.hit=1;k.hitSide=Math.random()<.5?-1:1;}k.lastFlash=f.flash;k.hit=Math.max(0,k.hit-dt*4.5);
  const hk=k.hit*k.hit*(3-2*k.hit); // smooth kick shape
  const pv=k.pivot;pv.rotation.set(pz.bpitch,pz.byaw,pz.roll);k.weapon.spin.rotation.y=pz.spin;
  _hR.set(pz.bx,pz.by+br*.008-hk*.05,pz.bz+hk*.06);pv.position.copy(_hR);
  const oz=k.offPivot?offPoseFor(f,dt,rigPose(k),k):null;
  if(oz){ // left hand has its own item / pose (shield, second sabre, free fist)
    _hL.set(oz.bx,oz.by+br*.008-hk*.04,oz.bz+hk*.05);k.offPivot.position.copy(_hL);k.offPivot.rotation.set(oz.bpitch,oz.byaw,oz.roll);if(k.weapon.offSpin)k.weapon.offSpin.rotation.y=oz.spin;
  }else // two-handed: weapon hand at the pivot, off hand on the weapon's own grip_L point (scaled like the weapon)
    _hL.copy(k.weapon.gripL).multiplyScalar(k.wpnScale).applyEuler(_eul.set(pz.bpitch,pz.byaw,pz.roll,'YXZ')).add(_hR);
  // torso twist: pick the yaw that lets both hands reach their targets clear of the body, with a mild pull back to neutral
  // (collision is part of the cost: twisting the chest out of the way is how short chibi arms sweep across it)
  for(const o of _twOrd){const y=o.a;o.b=overReach(1,y,_hR)**2*30+overReach(-1,y,_hL)**2*20+y*y*.04+Math.abs(y-k.twist)*.01;}
  _twOrd.sort((x,y)=>x.b-y.b);let tgt=0,bc=1e9,n=0;
  for(const o of _twOrd){if(o.b>=bc||++n>6)break;setBodyFrame(k.nod,o.a);const c=o.b+bestPole(k.armR,1,o.a,_hR).pen**2*200+bestPole(k.armL,-1,o.a,_hL).pen**2*200;if(c<bc){bc=c;tgt=o.a;}}
  k.nod=lerp(k.nod,f.state==='stun'?-.22:0,1-Math.exp(-12*dt));
  k.twist=lerp(k.twist,tgt,1-Math.exp(-20*dt));const tw=k.twist+k.hitSide*hk*.12; // hit kick twists the chest without feeding back into k.twist
  k.torso.rotation.y=tw;k.torso.position.y=D.torsoY+br*.006;k.torso.scale.set(1+br*.012,1,1+br*.018);
  setBodyFrame(k.nod,tw);
  k.reachErr=Math.max(solveArm(k.armR,1,tw,_hR,dt),solveArm(k.armL,-1,tw,_hL,dt));
  // last resort: the head leans back from any arm clipping that is left
  let left=0;for(const a of[k.armR,k.armL])for(const sg of[a.up,a.lo]){_S.copy(sg.position);_E.set(0,0,sg.userData.len*sg.scale.z).applyQuaternion(sg.quaternion).add(_S);left=Math.max(left,segPen(_S,_E,.09,true));}
  k.dodge=lerp(k.dodge,Math.min(.14,left*1.6),1-Math.exp(-25*dt));
  // head: dodge lean, breathing, snaps back on a hit
  k.head.position.set(0,D.neckY-k.dodge*.3+br*.008,k.dodge*.9);k.head.rotation.set(k.nod+k.dodge*1.6+hk*.35,tw*.3+k.hitSide*hk*.25,k.hitSide*hk*.12);
  // legs: walk cycle with knee bend (swing leg folds, stance leg nearly straight); gait runs backwards when backing off
  const fwd=-(f.vel.x*Math.sin(f.yaw??0)+f.vel.z*Math.cos(f.yaw??0)),ph=f.walk*4.2*(fwd<-.2?-1:1);
  const sp=Math.sin(ph),cp=Math.cos(ph);
  let thL=sp*.5*walkA,thR=-sp*.5*walkA,knL=-(Math.max(0,cp)*.95+.08)*walkA,knR=-(Math.max(0,-cp)*.95+.08)*walkA;
  let lean=hk*.1,roll=0,y=-Math.abs(sp)*.025*walkA-hk*.02;
  if(dead){
    // death reacts to the finishing blow (f.killType): overhead → crumple forward, slash → spun and dropped on the side,
    // stab → shoved back onto the back. Caller resets g's position and yaw every frame, so the offsets here are absolute.
    const t=f.deadT??0,type=f.killType||'over';
    if(t<.05)k.fallSide=Math.random()<.5?-1:1;
    const land=(start,dur)=>{const fl=clamp((t-start)/dur,0,1),bt=(t-start-dur)/.25;return[fl*fl,bt>0&&bt<1?Math.sin(bt*Math.PI)*.06*(1-bt):0];};
    if(type==='stab'){
      // shoved back: stagger a step, knees give, then fall flat on the back
      const st=easeOut(clamp(t/.3,0,1)),[fall,bounce]=land(.16,.5),up=1-fall;
      thL=.25*st*up+.1*fall;thR=-.45*st*up+.1*fall;knL=-.35*st*up;knR=-.6*st*up;
      lean=(1.42-bounce)*fall+.15*st*up;roll=k.fallSide*.1*fall;y=-.07*st*up+.1*fall;
      const back=.3*st+.3*fall,yw=k.g.rotation.y;k.g.position.x+=Math.sin(yw)*back;k.g.position.z+=Math.cos(yw)*back;
      k.head.rotation.x+=.6*fall+.3*st*up;
    }else if(type==='slash'){
      // cut across (blade travels toward the victim's right): spun with the cut, right knee folds, topples onto the right side
      const sp=easeOut(clamp(t/.28,0,1)),[fall,bounce]=land(.2,.5),up=1-fall;
      thL=-.15*sp;thR=.35*sp*up;knL=-.15*sp;knR=-1.1*sp*up-.2*fall;
      lean=-.25*sp*up-.1*fall;roll=-(1.45-bounce)*fall-.15*sp*up;y=-.08*sp*up+.16*fall;
      k.g.rotation.y-=.7*sp+.25*fall;
      k.head.rotation.z-=.45*fall;k.head.rotation.x-=.25*sp;
    }else{
      // overhead: knees buckle and the hips drop, then the body topples forward with a slight twist and a small bounce
      const kn=easeOut(clamp(t/.3,0,1)),[fall,bounce]=land(.22,.5);
      thL=thR=.95*kn*(1-fall*.8);knL=knR=-1.75*kn*(1-fall*.75); // legs straighten out as the body hits the ground
      const hip=D.thigh*Math.cos(.95*kn)+D.shin*Math.cos(.8*kn); // hip height while kneeling
      lean=-(1.38-bounce)*fall;roll=k.fallSide*.22*fall;y=(hip-D.hipY)*(1-fall)+.08*fall;
      k.head.rotation.x-=.45*kn;k.head.rotation.z+=k.fallSide*.3*fall;
    }
  }
  k.legL.rotation.x=thL;k.legR.rotation.x=thR;k.legL.userData.shin.rotation.x=knL;k.legR.userData.shin.rotation.x=knR;
  k.g.rotation.x=lean;k.g.rotation.z=roll;k.g.position.y=y;
  // eyes: blink every few seconds, squint when stunned, ✕ when dead
  k.blinkAt-=dt;if(k.blinkAt<=0){k.blinkT=.13;k.blinkAt=rand(2.2,4.5);}k.blinkT=Math.max(0,k.blinkT-dt);
  const ey=f.state==='stun'?.3:k.blinkT>0?.15:1;
  for(const e of k.eyes){e.visible=!dead;e.scale.y=ey;}for(const x of k.xMarks)x.visible=dead;
}
/* ---------------- poses (camera-space hand + rotation for the first-person view; b* = bot-space hand) ----------------
   Both are two-handed: camera-space hands are placed so the knight's real arms (from shoulders below the visor) reach the grip. */
export const P=(x,y,z,yaw,pitch,roll,spin,bx,by,bz,byaw,bpitch)=>({x,y,z,yaw,pitch,roll,spin,bx,by,bz,byaw:byaw??yaw,bpitch:bpitch??pitch});
export const POSE={
  idle:  P(.12,-.24,-.42, .15,-.35,-.25,0,   .42,1.0,-.38),
  slashW:P(.24,-.12,-.45, -1.0,-1.25,-.25,1.57, .7,1.3,-.05),
  slashE:P(-.27,-.32,-.35, 1.35,-1.5,.2,1.57, -.4,1.15,-.45),
  stabW: P(.24,-.27,-.36, .06,-1.5,0,0,     .5,.92,.25, .45,-1.2),
  stabE: P(.1,-.24,-.55, 0,-1.57,0,0,        .12,1.23,-.8),
  overW: P(.05,.3,-.3, .1,.55,-.1,0,          .45,1.75,-.05),
  overE: P(.13,-.45,-.55, 0,-2.1,0,0,          .1,.95,-.62),
  parry: P(-.06,-.15,-.5, 1.5,-1.25,0,1.57,     .15,1.42,-.62),
  recoil:P(.17,-.25,-.4, -.6,.25,-.6,0,       .5,1.55,-.05),
  stun:  P(.15,-.6,-.35, .3,-.1,-.6,0,         .4,.8,-.3),
};
// bot-space hands are body-specific (two-handed grips in front of each rig's chest): POSE carries the built-in knight's,
// any other rig gets its own copy of POSE with its rig.twoHand positions (built once, cached by the twoHand table)
const withHands=(src,two)=>{const out={};for(const k in src){out[k]={...src[k]};if(two[k])[out[k].bx,out[k].by,out[k].bz]=two[k];}return out;};
Object.assign(POSE,withHands(POSE,BUILTIN_RIG.twoHand));
const _rigPoses=new WeakMap([[BUILTIN_RIG.twoHand,POSE]]);
export function rigPose(rig){let p=_rigPoses.get(rig.twoHand);if(!p){p=withHands(POSE,rig.twoHand);_rigPoses.set(rig.twoHand,p);}return p;}
export const POSE_KEYS=['x','y','z','yaw','pitch','roll','spin','bx','by','bz','byaw','bpitch'];
export const W_OF={slash:'slashW',stab:'stabW',over:'overW'},E_OF={slash:'slashE',stab:'stabE',over:'overE'};
// bot-space hand travels around the body's vertical axis (angle, distance and height interpolated separately).
// The angle never wraps through the back, so swings and pose changes always pass in front of the knight,
// and the distance is kept outside the helmet / chest / legs blocks so the hand can't cut through the body.
export const _h0={bx:0,by:0,bz:0};
export function bodyClear(th,y){const s=Math.abs(Math.sin(th))+1e-3,c=Math.abs(Math.cos(th))+1e-3,D=R.dims,H=R.headBox,T=R.torsoBox,L=R.legBox;let r=0;
  const box=(hx,hz)=>{r=Math.max(r,Math.min(hx/s,hz/c));};
  // helmet above the neck (or above its box bottom, for chibi helmets raised clear of the shoulders), chest/faulds between waist and neck, shins below the hip (+1 cm so the hand clears the surface)
  if(y>D.neckY+Math.max(H.y0,0)-.08)box(H.hx+.01,H.hz+.01);if(y>D.torsoY-.23&&y<D.neckY-.01)box(T.hx+.01,T.hz+.01);if(y<=D.hipY+.03)box(L.hx+.01,L.hz+.01);return r+.08;}
export function arcHand(cur,a,b,t){
  const ta=Math.atan2(a.bx,-a.bz),tb=Math.atan2(b.bx,-b.bz),ra=Math.hypot(a.bx,a.bz),rb=Math.hypot(b.bx,b.bz);
  const th=lerp(ta,tb,t),y=lerp(a.by,b.by,t),r=Math.max(lerp(ra,rb,t),bodyClear(th,y));
  cur.bx=Math.sin(th)*r;cur.bz=-Math.cos(th)*r;cur.by=y;}
/** Next pose of fighter f. Pass the character's rig to get its bot-space hands (and its body for the hand path);
 *  without a rig (the local player's first-person view) the built-in knight's table is used. */
export function poseFor(f,dt,rig){
  if(rig)useRig(rig);
  const T=holdTable(rig?rigPose(rig):POSE,rig,holdOf(f.weapon)),cur=f.pose||(f.pose=Object.assign({},T.idle));let tgt,k;
  switch(mainRests(f)?'rest':f.state){
    case'rest':tgt=T.idle;k=14;break; // dual sabres: the left blade is cutting, the right one waits
    case'windup':tgt=T[W_OF[f.atkType]];k=f.riposte?30:26;break; // fast pose change so the attack type reads in the first ~100ms
    case'release':{const p=easeOut(clamp(f.t/f.dur,0,1));const a=T[W_OF[f.atkType]],b=T[E_OF[f.atkType]];for(const key of POSE_KEYS)cur[key]=lerp(a[key],b[key],p);arcHand(cur,a,b,p);return cur;}
    case'recovery':tgt=T.idle;k=9;break;
    case'parry':tgt=T.parry;k=32;break;
    case'recoil':tgt=T.recoil;k=22;break;
    case'stun':case'dead':tgt=T.stun;k=12;break;
    case'feint':tgt=T.idle;k=22;break;
    // skills: a held guard (stance, wall), a pulled-back weapon then a shove (kick), a low stab then the thrust (lunge), a wide sweep (dash)
    case'stance':case'wall':tgt=T.parry;k=30;break;
    case'kick':tgt=f.t<SKILL.kick.wind?T.recoil:T.stabE;k=f.t<SKILL.kick.wind?16:34;break;
    case'lunge':tgt=f.t<SKILL.lunge.wind?T.stabW:T.stabE;k=f.t<SKILL.lunge.wind?20:30;break;
    case'dash':tgt=T.slashW;k=18;break;
    case'spin':{const S=SKILL.spin;if(f.t<S.wind){tgt=T.slashW;k=14;break;} // lấy đà rồi quét ngang trọn vòng (camera không xoay theo)
      if(f.t<S.wind+S.act){const p=easeOut((f.t-S.wind)/S.act),a=T.slashW,b=T.slashE;for(const key of POSE_KEYS)cur[key]=lerp(a[key],b[key],p);arcHand(cur,a,b,p);return cur;}
      tgt=T.idle;k=9;break;}
    default:tgt=T.idle;k=12;
  }
  const a=1-Math.exp(-k*dt);_h0.bx=cur.bx;_h0.by=cur.by;_h0.bz=cur.bz;for(const key of POSE_KEYS)cur[key]=lerp(cur[key],tgt[key],a);arcHand(cur,_h0,tgt,a);return cur;
}

// one knight model per bot; `knight` stays as the first one
export let knight=null,knights=[];
/** Give character k its weapon: the main item on the right-hand pivot, and for one-handed holds a left-hand pivot (with the shield / second sabre). */
export function attachWeapon(k,weapon){
  if(k.weapon){k.pivot.remove(k.weapon.w);}if(k.offPivot){k.offPivot.parent?.remove(k.offPivot);k.offPivot=null;}
  const wp=buildWeaponFor(weapon);wp.w.scale.setScalar(k.wpnScale);k.pivot.add(wp.w);k.weapon=wp;
  if(holdOf(weapon)!=='two'){const op=new THREE.Group();op.rotation.order='YXZ';if(wp.off){wp.off.scale.setScalar(k.wpnScale);op.add(wp.off);}(k.handL||k.g).add(op);k.offPivot=op;}
  return wp;
}
/** Left-hand pose of f (null when both hands share the grip). */
export const offPose=(f,dt,rig)=>offPoseFor(f,dt,rig?rigPose(rig):POSE,rig||null);
/** Giải phóng bộ nhớ card đồ hoạ của một cây vật thể bỏ đi (hình khối, vật liệu, texture). Cái dùng chung (model đã tải) bị giải phóng
 *  thì three.js tự nạp lại lần dùng sau, nên an toàn; không giải phóng thì mỗi trận để lại vài chục hình khối và texture. */
export function disposeTree(o){o.traverse(x=>{if(x.geometry)x.geometry.dispose();const ms=Array.isArray(x.material)?x.material:x.material?[x.material]:[];
  for(const m of ms){for(const v of Object.values(m))if(v&&v.isTexture)v.dispose();m.dispose();}});}
export function setupKnight(){
  for(const k of knights){scene.remove(k.g);disposeTree(k.g);for(const m of Object.values(k.ground||{})){scene.remove(m);disposeTree(m);}}knights=[]; // k.ground: vệt skill dưới đất (skillfx.js)
  for(const b of bots){const k=buildCharacter(b.character,b.tab||TABARD[CFG.diff]);
    attachWeapon(k,b.weapon);addWounds(k,k.mats);scene.add(k.g);knights.push(k);}
  clearPools();
  knight=knights[0]||null;
}
export let vm=null;export const vmRoot=new THREE.Group();vmScene.add(vmRoot);
export const VM_WPN=.7,PLAYER_TAB=0x4b5a78;
/** The local player's own body: eye height for the camera, shoulders for the first-person arms. */
export let vmRig=BUILTIN_RIG;
// shoulders in camera space: the camera sits at the visor, shoulders are lower and a little behind it
export const VM_SH=[new THREE.Vector3(),new THREE.Vector3()];
function placeVmShoulders(){const D=vmRig.dims;for(const[i,s]of[[0,1],[1,-1]])VM_SH[i].set(s*D.shX,D.torsoY+D.shY-D.eyeH,-D.shFwd-D.eyeZ);}
placeVmShoulders();
export const VM_POLE=[new THREE.Vector3(.7,-.7,.1),new THREE.Vector3(-.7,-.7,.1)],_vg=new THREE.Vector3(),_ve=new THREE.Euler(0,0,0,'YXZ');
export function setupViewmodel(){
  if(vm)for(const o of vm.parts){vmRoot.remove(o);disposeTree(o);}
  const arms=characterArms(player.character,player.tab);vmRig=arms.rig;placeVmShoulders(); // the player's own body and armour
  const pivot=new THREE.Group();pivot.rotation.order='YXZ';const wp=buildWeaponFor(player.weapon);wp.w.scale.setScalar(VM_WPN);pivot.add(wp.w);
  const hold=holdOf(player.weapon);let offPivot=null;
  if(hold!=='two'){offPivot=new THREE.Group();offPivot.rotation.order='YXZ';if(wp.off){wp.off.scale.setScalar(VM_WPN);offPivot.add(wp.off);}vmRoot.add(offPivot);}
  const vmArms=[arms.build(vmRoot,1),arms.build(vmRoot,-1)];
  // upper arms sit right at the camera: only forearms and gauntlets are drawn, slimmed so they don't wall off the view
  for(const a of vmArms){a.up.visible=false;a.w=.6;a.hw=.8;}
  vmRoot.add(pivot);vm={pivot,wp,offPivot,hold,arms:vmArms,parts:[pivot,...(offPivot?[offPivot]:[]),...vmArms.flatMap(a=>[a.up,a.lo,a.hand])],reachErr:0,idleTilt:idleTiltFor(player.weapon,hold),tiltW:1};
}
// đứng thủ: nghiêng vũ khí ra trước vừa đủ để mũi / đầu vũ khí (rìu, chùy, giáo) nằm trong khung hình thay vì lọt khỏi mép trên
const _tip=new THREE.Vector3(),_te=new THREE.Euler(0,0,0,'YXZ');
function idleTiltFor(w,hold){
  const T=holdTable(POSE,null,hold).idle,L=(WEAPON_VISUALS[w.id]?.length||1)*VM_WPN,lim=Math.tan(75/2*Math.PI/180)*.72; // 72% nửa trên khung hình (fov 75°)
  for(let d=0;d<=1.2;d+=.05){_tip.set(0,L,0).applyEuler(_te.set(T.pitch-d,T.yaw,T.roll,'YXZ'));_tip.x+=T.x;_tip.y+=T.y;_tip.z+=T.z;if(_tip.z<-.05&&_tip.y/-_tip.z<lim)return d;}
  return 1.2;
}
// call after vm.pivot is posed: right hand on the pivot, left hand further down the grip/haft
const _vFree=new THREE.Vector3(-.3,-.62,-.32); // tay trái buông cán: hạ xuống dưới mép khung hình
export function updateViewArms(dt=1/60){
  useRig(vmRig);const pv=vm.pivot;
  if(vm.offPivot)_vg.copy(vm.offPivot.position); // left hand holds its own item (shield, second sabre) or nothing
  else{_vg.copy(vm.wp.gripL).multiplyScalar(VM_WPN).applyEuler(_ve.set(pv.rotation.x,pv.rotation.y,pv.rotation.z,'YXZ')).add(pv.position);
    // lấy đà bổ: vũ khí hai tay giơ một tay, tay trái buông xuống để cẳng tay không chắn ngang màn hình; bổ xuống thì nắm lại
    const free=player.state==='windup'&&player.atkType==='over'?1:0;vm.lFree=(vm.lFree||0)+(free-(vm.lFree||0))*(1-Math.exp(-(free?9:16)*dt));
    if(vm.lFree>.001)_vg.lerp(_vFree,vm.lFree);}
  vm.reachErr=Math.max(ikPlace(vm.arms[0],VM_SH[0],pv.position,VM_POLE[0]),ikPlace(vm.arms[1],VM_SH[1],_vg,VM_POLE[1]));
  // nắm tay dựng quanh cán (rig/fp-arms.js): xoay theo vũ khí đang cầm để cán chạy qua giữa nắm tay
  if(vm.arms[0].grip)vm.arms[0].hand.quaternion.copy(pv.quaternion);
  if(vm.arms[1].grip)vm.arms[1].hand.quaternion.copy(vm.offPivot?vm.offPivot.quaternion:pv.quaternion);
}
