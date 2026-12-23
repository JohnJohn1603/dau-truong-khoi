// Vòng lặp khung hình: chạy lõi chiến đấu theo bước cố định, rồi vẽ đấu trường, hiệp sĩ, góc nhìn thứ nhất và HUD.
import * as THREE from 'three';
import { $, CFG, S, angWrap, clamp, easeOut, lerp, rand } from './config.js';
import { net, netViewTime, netTick } from './net.js';
import { bot, bots, brains, committed, dodge, feint, fighters, inMatch, now, parryPress, parryRelease, phase, player, sim, startAttack, syncCore } from './core.js';
import { handleEvents, pMat, updateHUD, updateParts } from './effects.js';
import { readMove, turnKeys } from './input.js';
import { setRoster } from './match.js';
import { updatePools, updateWounds, warmPools } from './wounds.js';
import { recordFrame, replayCamera, replayNow, replayView } from './replay.js';
import { knights, offPose, poseFor, preloadCharacters, setupKnight, setupViewmodel, updateKnight, updateViewArms, vm, vmRig, vmRoot } from './models.js';
import { setResDocs } from './results.js';
import { updateSkillFx, warmSkillFx } from './skillfx.js';
import { G } from './state.js';
import { camera, renderer, scene, setMap, sky, torchI, torches, vmScene } from './world.js';
import { TICK, TURN_CAP, weaponById } from '@dtk/shared';
/* ---------------- render loop ---------------- */
export let last=performance.now(),fpsAcc=0,fpsN=0,fpsT=0;
// The sim runs in fixed steps of 1/60 s (the same rule the game server will run); rendering uses whatever time passed.
export let acc=0;
// Simulated ping: you see other fighters as they were (ping/2 + 50 ms interpolation) ago, while your own actions count when you press them,
// which is how the planned netcode with lag compensation will feel. A history of every bot's state is kept per tick for this.
export const GHOST_KEYS=['state','t','dur','atkType','riposte','morphed','yaw','st','hp','walk','flash','deadT','killType','dodgeSide','mom','armor','skSide','hand'];
export function recordHistory(){if(S.ping<=0)return;for(const b of bots){const h=b.hist||(b.hist=[]);const s={at:now,x:b.pos.x,z:b.pos.z,vx:b.vel.x,vz:b.vel.z};for(const k of GHOST_KEYS)s[k]=b[k];s.y=b.pos.y;h.push(s);if(h.length>90)h.shift();}}
const hudEl=document.getElementById('hud');
/** Độ cao vẽ: bám theo độ cao thật, bước lên bậc 0,5 m thì trượt lên trong ~0,1 s thay vì nhảy phắt (nhảy, rơi: bám sát). */
function smoothY(cur,y,dt){if(cur===undefined||Math.abs(y-cur)>1.2)return y;return y<cur?Math.max(y,cur-dt*9):cur+(y-cur)*(1-Math.exp(-22*dt));}
export function viewOf(b){
  const online=G.mode==='net';
  if((!online&&S.ping<=0)||!inMatch()||!b.hist||!b.hist.length)return b;
  // online: show others behind the smoothed server clock by the adaptive interpolation delay; offline: simulated ping
  const tgt=online?netViewTime():now-(S.ping/2+50)/1000;
  let i=0;while(i<b.hist.length-1&&b.hist[i+1].at<=tgt)i++;
  const s=b.hist[i],n=b.hist[i+1];
  const g=b.ghost||(b.ghost={pos:{x:0,y:0,z:0},vel:{x:0,y:0,z:0},pose:null,weapon:b.weapon,isBot:true});
  for(const k of GHOST_KEYS)g[k]=s[k];g.pos.x=s.x;g.pos.z=s.z;g.pos.y=s.y||0;g.vel.x=s.vx;g.vel.z=s.vz;g.weapon=b.weapon;g.character=b.character;
  // between two snapshots: blend position and facing, and let the state timer run on
  if(n&&tgt>s.at){const k=clamp((tgt-s.at)/(n.at-s.at),0,1);g.pos.x=lerp(s.x,n.x,k);g.pos.z=lerp(s.z,n.z,k);g.yaw=s.yaw+angWrap(n.yaw-s.yaw)*k;if(n.state===s.state)g.t=s.t+(tgt-s.at);}
  // past the newest snapshot (a packet is late): carry on along its velocity for up to 100 ms instead of freezing, then wait
  else if(!n&&tgt>s.at&&s.state!=='dead'){const e=Math.min(tgt-s.at,.1);g.pos.x=s.x+s.vx*e;g.pos.z=s.z+s.vz*e;g.t=s.t+e;}
  return g;}
export function simTick(){
  if(G.mode==='net'){netTick(TICK);updateParts(TICK);return;}
  if(inMatch()&&player.state!=='dead')player.yaw=G.camYaw;
  player.input=readMove();
  if(phase==='attract')bot.yaw+=TICK*.25;
  sim.step(TICK);syncCore();handleEvents(sim.drain());
  if(inMatch())recordHistory();
  updateParts(TICK);
}
export function frame(t){requestAnimationFrame(frame);step(t);}
export function step(t){
  const rdt=Math.max(0,Math.min(.05,(t-last)/1000));last=t;G.rt=t/1000;
  fpsAcc+=rdt;fpsN++;fpsT+=rdt;if(fpsT>.5){$('fps').textContent=Math.round(fpsN/fpsAcc)+' fps';showPing();fpsAcc=0;fpsN=0;fpsT=0;}
  // online the server never stops, so neither does our own prediction: pause and hit stop only freeze what is drawn
  const online=G.mode==='net';
  let dt=rdt;
  if((G.paused&&!online)||phase==='matchEnd')dt=0;
  let simDt=dt;
  if(G.hitstop>0&&dt>0){G.hitstop-=dt;dt=0;if(!online)simDt=0;}
  if(inMatch()&&!G.paused){
    const sens=.0022*S.sens;let dy=-G.mdx*sens;if(committed(player)){const cap=TURN_CAP*rdt;dy=clamp(dy,-cap,cap);}G.camYaw+=dy;G.camPitch=clamp(G.camPitch-G.mdy*sens,-1.35,1.35);
    G.camYaw+=turnKeys()*2.4*rdt;
  }
  G.mdx=G.mdy=0;
  if(simDt>0){
    if(inMatch()&&G.mode==='match'){G.fpsFrames++;G.fpsTime+=rdt;}
    acc+=simDt;let n=0;while(acc>=TICK&&n<5){simTick();acc-=TICK;n++;}if(n>=5)acc=0;
  }
  // torches
  for(const tc of torches){tc.ph+=rdt*9;const fl=1+Math.sin(tc.ph)*.08+Math.sin(tc.ph*2.3)*.06;tc.l.intensity=torchI*fl;tc.f.scale.setScalar(fl);}
  // knights (other fighters, as this player sees them); xem lại pha hạ gục thì dựng theo khung đã ghi
  const rst=inMatch()?replayNow(G.rt,player):null;
  knights.forEach((k,i)=>{const b=bots[i];if(!b)return;const v=phase==='attract'?b:rst?replayView(rst,b):viewOf(b);const g=k.g;g.position.set(v.pos.x,0,v.pos.z);g.rotation.y=v.yaw;
    const kd=rst?rdt*.5:dt;updateKnight(k,v,poseFor(v,kd,k),kd);k.yS=smoothY(k.yS,v.pos.y||0,rdt);g.position.y+=k.yS; // nhảy, bước lên bậc
    updateWounds(k,v.hp,rdt);
    const fl=v.flash,sg=updateSkillFx(k,v,t/1000);for(const m of k.mats)m.emissive.setRGB(Math.max(fl*.6,sg?sg.r:0),Math.max(fl*.08,sg?sg.g:0),Math.max(fl*.05,sg?sg.b:0));});
  if(rst){const k=rst.pk,v=replayView(rst,player);k.g.visible=true;k.g.position.set(v.pos.x,0,v.pos.z);k.g.rotation.y=v.yaw;
    updateKnight(k,v,poseFor(v,rdt*.5,k),rdt*.5);k.g.position.y+=v.pos.y||0;updateWounds(k,v.hp,rdt);}
  if(inMatch())recordFrame(G.rt,[[player.id,player],...bots.map(b=>[b.id,viewOf(b)])]);
  updatePools(rdt);
  // camera
  if(inMatch()||phase==='matchEnd'){
    // rung: camera chỉ rung nhẹ (rung camera góc nhìn thứ nhất dễ chóng mặt), phần lớn dồn vào giao diện và tay cầm vũ khí
    G.shake=Math.max(0,G.shake-rdt*2.5);const shk=G.shake*G.shake*.35,sh=shk*.25;
    if(hudEl){const a=shk*260;hudEl.style.transform=a>.3?`translate(${rand(-a,a).toFixed(1)}px,${rand(-a,a).toFixed(1)}px)`:'';}
    G.vmShake=shk;
    const sp=Math.hypot(player.vel.x,player.vel.z);const bob=Math.sin(player.walk*2.6)*.04*Math.min(1,sp/4);
    const EYE_H=vmRig.dims.eyeH; // the player is the same knight: eyes at the visor of their own rig
    let eye=EYE_H+bob,roll=0;
    let pitchAdd=0,back=0;
    // first-person death follows the finishing blow: overhead → slump and look down, slash → keel over sideways, stab → fall back and stare at the sky
    if(player.state==='dead'){const k=easeOut(Math.min(1,player.deadT/.8)),ty=player.killType||'over';eye=lerp(EYE_H,.35,k);
      if(ty==='stab'){pitchAdd=1.1*k;back=.45*k;roll=.15*k;}else if(ty==='slash'){roll=1.25*k;pitchAdd=-.15*k;}else{pitchAdd=-.55*k;roll=.35*k;}}
    if(player.state==='stun')roll=Math.sin(now*14)*.03;
    if(player.state==='dodge'){const k=1-player.t/player.dur;roll-=(player.dodgeSide||0)*.07*k;eye-=.07*k;}
    camera.position.set(player.pos.x+Math.sin(G.camYaw)*back+rand(-sh,sh),eye+(G.eyeY=smoothY(G.eyeY,player.pos.y||0,rdt))+rand(-sh,sh),player.pos.z+Math.cos(G.camYaw)*back+rand(-sh,sh));
    camera.rotation.set(clamp(G.camPitch+pitchAdd,-1.5,1.5)+rand(-sh,sh)*.4,G.camYaw,roll);
  }else{const a=performance.now()/1000*.12;camera.position.set(Math.sin(a)*9,3.2,Math.cos(a)*9);camera.lookAt(0,1.4,0);}
  if(rst)replayCamera(rst,camera,id=>fighters.find(f=>f.id===id));
  sky.position.copy(camera.position);
  // first-person weapon and arms
  const showVm=inMatch()&&player.state!=='dead'&&!rst;vmRoot.visible=showVm;
  if(showVm&&vm){vmRoot.position.copy(camera.position);if(G.vmShake>.002){const a=G.vmShake*.6;vmRoot.position.x+=rand(-a,a);vmRoot.position.y+=rand(-a,a);vmRoot.position.z+=rand(-a,a);}vmRoot.quaternion.copy(camera.quaternion);
    const pz=poseFor(player,dt);const sp=Math.hypot(player.vel.x,player.vel.z);const bx=Math.sin(player.walk*2.6)*.012*Math.min(1,sp/4),by=Math.abs(Math.cos(player.walk*2.6))*.012*Math.min(1,sp/4);
    vm.tiltW+=((player.state==='idle'||player.state==='feint'?1:0)-vm.tiltW)*(1-Math.exp(-10*rdt)); // nghiêng khi đứng thủ, dựng lại khi ra đòn / đỡ
    vm.pivot.position.set(pz.x+bx,pz.y+by,pz.z);vm.pivot.rotation.set(pz.pitch-vm.idleTilt*vm.tiltW,pz.yaw,pz.roll);vm.wp.spin.rotation.y=pz.spin;
    if(vm.offPivot){const oz=offPose(player,dt);vm.offPivot.position.set(oz.x-bx,oz.y+by,oz.z);vm.offPivot.rotation.set(oz.pitch,oz.yaw,oz.roll);if(vm.wp.offSpin)vm.wp.offSpin.rotation.y=oz.spin;}
    updateViewArms(rdt);}
  if(inMatch())updateHUD(rdt);
  renderer.clear();renderer.render(scene,camera);renderer.clearDepth();if(showVm)renderer.render(vmScene,camera);
}

// start on the menu with one knight turning slowly in the middle of the arena
preloadCharacters(); // imported character models are small: fetch them while the player is still in the menu
sim.setMap(CFG.map);setMap(CFG.map);setRoster(1);bot.weapon=weaponById(CFG.bw);sim.resetFighter(bot,0,0,Math.PI);setupKnight();setupViewmodel();
requestAnimationFrame(frame);
// dịch sẵn shader của những thứ chỉ hiện giữa trận (vệt skill, chữ skill, vũng máu, hạt máu / tia lửa) để lần đầu không khựng
setTimeout(()=>{const extra=[...warmPools(),...Object.values(pMat).map(m=>new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1),m))];for(const m of extra)if(!m.parent){m.visible=false;m.position.y=-50;scene.add(m);}
  warmSkillFx(renderer,scene,camera,extra);for(const m of extra)if(m.geometry.type==='BoxGeometry'&&m.parent===scene){scene.remove(m);m.geometry.dispose();}},500);

// debug hook for automated checks: advance the simulation by n fixed steps
window.__dtk={sim,player,bot,get ai(){return sim.brains[0];},get bots(){return bots;},get fighters(){return fighters;},get brains(){return brains;},get phase(){return phase;},
  get stats(){return G.stats;},get score(){return G.score;},startAttack,parryPress,parryRelease,feint,dodge,S,CFG,G,viewOf,
  renderRes(docs){setResDocs(docs);},
  aim(){G.camYaw=Math.atan2(-(bot.pos.x-player.pos.x),-(bot.pos.z-player.pos.z));},
  run(n){for(let i=0;i<n;i++){const t=performance.now();last=t-1000/60-.01;step(t);}}};
// ping in the corner while playing online: the host plays on its own machine, so it has none
// ô ping kiểu game FPS: luôn hiện số ms, xanh lá < 60, vàng < 120, đỏ từ 120. Qua mạng là ping thật (chủ phòng: 0, phòng
// chạy trên máy mình); đánh với bot là độ trễ giả lập trong Cài đặt.
function showPing(){const el=$('ping');el.hidden=false;
  const ms=G.mode==='net'?(net.route==='host'?0:Math.round(net.rtt*1000)):Math.round(S.ping||0);
  el.innerHTML='<b>'+ms+'</b> ms';el.title=G.mode==='net'?(net.route==='host'?'Bạn là chủ phòng':'Ping tới phòng'):'Độ trễ giả lập (Cài đặt)';el.className=ms<60?'ok':ms<120?'mid':'bad';}
