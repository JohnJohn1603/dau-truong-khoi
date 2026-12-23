// Phòng tập: bot đứng trước mặt ra đòn đều, không gây sát thương. Bài: phản đòn khớp loại, nhảy qua chém ngang, lướt né, tránh Chém lốc.
import { $, ATK_NAME, CFG, S, clamp, rand } from './config.js';
import { bot, player, setPhase, sim } from './core.js';
import { initAudio } from './effects.js';
import { enterArena, resetStats, setRoster, showEnd } from './match.js';
import { setupKnight, setupViewmodel } from './models.js';
import { esc, newId, persist, testerName } from './results.js';
import { G } from './state.js';
import { DEFAULT_CHARACTER, DEFAULT_WEAPON, SKILL, characterById, weaponById } from '@dtk/shared';
/** Các bài tập: tên, câu hướng dẫn, nhãn đếm. */
export const LESSONS={
  counter:{name:'Phản đòn khớp loại',tally:'Phản đòn đúng',sub:c=>`Bấm đúng nút của đòn bot đang ra, trong ${c} ms trước khi chạm. Esc để kết thúc.`},
  jump:{name:'Nhảy qua chém ngang',tally:'Nhảy qua',sub:()=>'Bot chỉ chém ngang. Bấm Space ngay trước khi lưỡi tới (khoảng 0,1–0,3 s). Esc để kết thúc.'},
  dash:{name:'Lướt né',tally:'Lướt né',sub:()=>'Bạn là Đạo Tặc, khí thế luôn đầy. Bấm V lúc bot sắp ra đòn: đang lướt thì mọi đòn trượt. Esc để kết thúc.'},
  spin:{name:'Tránh Chém lốc',tally:'Tránh được',sub:()=>'Bot là Hồn Xương, xoay liên tục. Đỡ (quay mặt vào bot), nhảy, hoặc lùi ra khỏi vòng tím. Esc để kết thúc.'},
};
const HINT={jump:'Bấm Space ngay trước khi lưỡi tới, đừng sớm quá.',dash:'Bấm V sớm hơn: lướt cần 0,25 s gồng trước khi né được.',spin:'Đỡ (chuột phải) quay mặt vào bot, bấm Space lúc bot xoay, hoặc lùi ra xa hơn 2,3 m.'};
/** Sự kiện của lõi khi bot đánh người chơi, trong các bài tập mới (bài phản đòn xét trong effects.js). */
export function lessonEvent(e){
  const L=G.lesson,ty=e.type||'slash';
  const ok=(title,sub)=>{trainBot.judged=true;trainResult(true,title,sub,'good',ty,null);},
    bad=(title)=>{trainBot.judged=true;trainResult(false,title,HINT[L],'bad',ty,null);},
    info=(title,sub)=>{trainBot.judged=true;trainResult(null,title,sub,'info',ty,null);};
  switch(e.k){
    case'dodgeOut':
      if(e.how===L||(L==='spin'&&e.how==='jump'))ok(e.how==='jump'?'Nhảy qua':'Lướt né',e.how==='jump'?'Lưỡi trượt dưới chân.':'Đòn trượt lúc bạn đang lướt.');
      else info(e.how==='jump'?'Nhảy qua':e.how==='dash'?'Lướt né':'Lách thoát','Tránh được, nhưng bài này tập cách khác nên không tính.');break;
    case'hit':bad(L==='jump'&&e.defState==='idle'?'Chưa nhảy kịp':'Trúng đòn');break;
    case'perfect':case'block':case'counter':case'stanceCounter':
      if(L==='spin')ok('Đỡ được','Đỡ chặn được vòng chém khi quay mặt vào bot.');else info('Đỡ được','Bài này tập '+LESSONS[L].name.toLowerCase()+' nên không tính.');break;
    case'whiff':info('Đòn hụt','Đứng gần bot hơn (khoảng 2 bước).');break;
  }
}
// Bot được điều khiển bằng một Controller thay cho bộ não; kết quả từng lần thử đến từ sự kiện của lõi (xem effects.js).
/* ---------------- training room (phản đòn khớp loại) ---------------- */
export const trainBot={next:0,judged:true,was:'idle',
  update(dt){const f=bot,pl=player,t=sim.now,L=G.lesson;const dx=pl.pos.x-f.pos.x,dz=pl.pos.z-f.pos.z,dist=Math.hypot(dx,dz);
    sim.turnToward(f,pl.pos.x,pl.pos.z,6,dt);
    if(L==='dash')pl.mom=100; // bài lướt né: lúc nào cũng đủ khí thế
    // Chém lốc xoay xong mà người chơi không trúng, không đỡ, không nhảy: đã lùi ra khỏi vòng
    if(this.was==='spin'&&f.state!=='spin'&&!this.judged){this.judged=true;if(!f.hitSet.includes(pl.id))trainResult(true,'Ra khỏi vòng','Lùi ra xa hơn tầm xoay.','good','slash',null);}
    this.was=f.state;
    if(sim.phase!=='fight')return{mx:0,mz:0,speed:3.4};
    if(L==='spin'){
      if(f.state==='idle'&&t>=this.next&&dist<SKILL.spin.range+.4){f.mom=100;f.st=100;
        if(sim.useSkill(f)){this.judged=false;const S=SKILL.spin;this.next=t+S.wind+S.act+S.rec+rand(1.2,1.8);}}
    }else if(f.state==='idle'&&t>=this.next&&dist<f.weapon.slash.range+.15){
      const ty=L==='jump'?'slash':CFG.tType==='rand'?['slash','stab','over'][Math.random()*3|0]:CFG.tType;f.st=100;
      if(sim.startAttack(f,ty)){this.judged=false;this.next=t+f.dur+f.atk.rel+f.atk.rec+rand(1.1,1.7);}
    }
    const fwd=clamp((dist-1.9)*1.6,-1,1);const s=Math.sin(f.yaw),co=Math.cos(f.yaw);return{mx:-s*fwd,mz:-co*fwd,speed:3.4};}
};
export function trainResult(ok,title,sub,kind,type,early){
  const ts=G.tstats;if(!ts)return;
  if(ok!==null){ts.attempts++;const b=ts.byType[type]||ts.byType.slash;b.n++;if(ok){ts.ok++;b.ok++;ts.earlySum+=early||0;}}
  $('thLast').textContent=title;$('thLast').className='big '+kind;$('thSub').textContent=sub;
  const pct=ts.attempts?Math.round(ts.ok/ts.attempts*100):0;
  const per=['slash','over','stab'].map(k=>{const b=ts.byType[k];return b.n?`${ATK_NAME[k]} ${b.ok}/${b.n}`:null;}).filter(Boolean).join(' · ');
  const les=LESSONS[G.lesson]||LESSONS.counter,cnt=G.lesson==='counter'||!G.lesson;
  $('thTally').textContent=`${les.tally} ${ts.ok}/${ts.attempts} (${pct}%)`+(cnt&&ts.ok?` · bấm trước trung bình ${Math.round(ts.earlySum/ts.ok)} ms`:'')+(cnt&&per?` — ${per}`:'');
}
export function startTraining(){
  initAudio();resetStats();G.score={p:0,b:0};G.mode='training';
  G.tstats={attempts:0,ok:0,earlySum:0,byType:{slash:{n:0,ok:0},over:{n:0,ok:0},stab:{n:0,ok:0}}};
  G.lesson=LESSONS[CFG.tLesson]?CFG.tLesson:'counter';
  setRoster(1);player.weapon=weaponById(CFG.pw);player.character=G.lesson==='dash'?'kaykit-rogue':characterById(CFG.pc).id;bot.weapon=weaponById(DEFAULT_WEAPON);bot.windMul=CFG.tSpeed==='slow'?1.5:1;
  bot.character=G.lesson==='spin'?'kaykit-skeleton-whirl':DEFAULT_CHARACTER;
  sim.noDamage=true;Object.assign(trainBot,{next:0,judged:true,was:'idle'});sim.controllers.set(bot,trainBot);
  setupKnight();setupViewmodel();
  $('wpnName').textContent=player.weapon.name;$('bBars').hidden=true;$('trainHud').hidden=false;$('quitBtn').textContent='Kết thúc buổi tập';
  $('thLast').textContent='Chờ bot ra đòn…';$('thLast').className='big info';
  $('thSub').textContent=LESSONS[G.lesson].sub(S.counterWindow);$('thTally').textContent='';
  enterArena();
}
export function endTraining(){
  const ts=G.tstats;
  setPhase('matchEnd');G.paused=false;$('pause').hidden=true;$('hud').hidden=true;if(document.pointerLockElement)document.exitPointerLock();
  const pct=ts.attempts?Math.round(ts.ok/ts.attempts*100):0;
  const les=LESSONS[G.lesson]||LESSONS.counter,cnt=G.lesson==='counter';
  const entry={id:newId(),kind:'train',lesson:G.lesson,tester:testerName(),at:Date.now(),tType:CFG.tType,tSpeed:CFG.tSpeed,durS:Math.round(sim.now-G.matchStart),attempts:ts.attempts,ok:ts.ok,
    avgEarly:ts.ok?Math.round(ts.earlySum/ts.ok):null,byType:JSON.parse(JSON.stringify(ts.byType)),counterWindow:S.counterWindow,note:''};
  $('endEyebrow').textContent='Phòng tập · '+les.name;$('endTitle').textContent='Buổi tập xong';
  $('endSub').textContent=ts.attempts?`${les.tally} ${ts.ok}/${ts.attempts} lần (${pct}%) trong ${Math.max(1,Math.round(entry.durS/60))} phút.`:'Bạn chưa thử lần nào.';
  const rows=[[`${ts.ok}/${ts.attempts}`,les.tally],[pct+'%','Tỉ lệ đúng']].concat(cnt?[[entry.avgEarly===null?'–':entry.avgEarly+' ms','Bấm trước khi chạm (trung bình)']]
    .concat(['slash','over','stab'].map(k=>[`${ts.byType[k].ok}/${ts.byType[k].n}`,ATK_NAME[k]])):[]);
  $('endStats').innerHTML=rows.map(r=>`<div><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('');
  showEnd(entry,false);
  $('againBtn').textContent='Tập tiếp';
  if(ts.attempts>0)persist(entry);
}
