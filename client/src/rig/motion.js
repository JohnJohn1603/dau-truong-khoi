// Nhân vật chạy bằng clip chuyển động (khai báo "clips" trong manifest, giữ lại khi `npm run assets`).
// Khung xương của model giữ nguyên, một AnimationMixer chơi clip theo trạng thái của lõi:
//  - đòn: thời gian clip ánh xạ theo từng đoạn: vào đòn → [0, bắt đầu vung], ra đòn → [bắt đầu vung, vung xong], hồi → phần còn lại,
//    nên lưỡi vũ khí trong clip quét đúng lúc lõi xét trúng;
//  - đứng / đi / chạy / đi lùi / chạy ngang lặp theo vận tốc; đỡ lặp; bị đánh, lách, ngã chạy theo f.t / f.deadT.
// Vũ khí gắn vào xương tay (clips.hand), vật tay trái vào xương tay trái tương ứng. Góc nhìn thứ nhất vẫn tự tính (models.js).
import * as THREE from 'three';
import { SKILL } from '@dtk/shared';
import { holdOf } from './holds.js';

const HOLD_SET = { two: 'two', shield: 'one', dagger: 'one', dual: 'dual' };
const FADE = 14; // tốc độ trộn giữa hai clip (1/giây): ~0,1 giây
const clamp01 = v => Math.max(0, Math.min(1, v));

/** Dựng mixer + hành động cho một nhân vật đã gắn model. scene: bản sao model; clips: AnimationClip của file; v: dữ liệu hình. */
export function setupMotion(k, scene, clips, v) {
  k.mixer = new THREE.AnimationMixer(scene); k.actions = new Map(); k.w = new Map();
  for (const slot of Object.values(v.clips)) {
    if (k.actions.has(slot.clip)) continue;
    const clip = clips.find(c => c.name === slot.clip); if (!clip) { console.warn('Không thấy clip', slot.clip); continue; }
    const a = k.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.enabled = false; k.actions.set(slot.clip, a); k.w.set(a, 0);
  }
}

/** Ô clip và thời điểm (giây, null = để clip tự chạy lặp) cho người đấu f. */
function pick(k, f) {
  const C = k.clips, set = HOLD_SET[holdOf(f.weapon)] || 'two', p = f.dur > 0 ? clamp01(f.t / f.dur) : 0;
  // đòn: ba đoạn của lõi → ba đoạn của clip
  const attack = (slot, phase, q) => { const c = C[slot]; if (!c) return null;
    return { c, t: phase === 0 ? q * c.swing : phase === 1 ? c.swing + q * (c.end - c.swing) : c.end + q * (c.dur - c.end) }; };
  const atk = f.atkType ? `${set}_${f.atkType}` : null;
  switch (f.state) {
    case 'windup': return attack(atk, 0, p);
    case 'release': return attack(atk, 1, p);
    case 'recovery': if (atk && C[atk]) return attack(atk, 2, p); break;
    case 'lunge': { const w = SKILL.lunge.wind; return f.t < w ? attack(`${set}_stab`, 0, f.t / w) : attack(`${set}_stab`, 1, clamp01((f.t - w) / (f.dur - w))); }
    case 'kick': { const K = SKILL.kick; return f.t < K.wind ? attack('kick', 0, f.t / K.wind) : f.t < K.wind + K.act ? attack('kick', 1, (f.t - K.wind) / K.act) : attack('kick', 2, (f.t - K.wind - K.act) / K.rec); }
    case 'parry': case 'stance': case 'wall': if (C.block) return { c: C.block, t: null }; break;
    case 'stun': case 'recoil': if (C.hit) return { c: C.hit, t: p * C.hit.dur }; break;
    case 'dead': if (C.death) return { c: C.death, t: Math.min(f.deadT ?? 0, C.death.dur - .001) }; break;
    case 'dodge': { const c = (f.dodgeSide ?? 1) < 0 ? C.dodgeL : C.dodgeR; if (c) return { c, t: p * c.dur }; break; }
    case 'dash': { const c = (f.skSide ?? 1) < 0 ? C.dodgeL : C.dodgeR; if (c) return { c, t: p * c.dur }; break; }
  }
  // đứng / di chuyển: theo vận tốc trong khung của người đấu
  const vx = f.vel?.x ?? 0, vz = f.vel?.z ?? 0, sp = Math.hypot(vx, vz), s = Math.sin(f.yaw ?? 0), c = Math.cos(f.yaw ?? 0);
  const fwd = -(vx * s + vz * c), side = vx * c - vz * s;
  if (sp < .35) return { c: C[`${set}_idle`] || C.idle, t: null };
  if (fwd < -.5 * sp && C.back) return { c: C.back, t: null, rate: sp / 1.6 };
  if (Math.abs(side) > Math.abs(fwd) && C.strafeL) return { c: side < 0 ? C.strafeL : C.strafeR, t: null, rate: sp / 4.2 };
  if (sp > 4.9 && C.run) return { c: C.run, t: null, rate: sp / 6.4 };
  return { c: C.walk || C.idle, t: null, rate: sp / 1.8 };
}

/** Một khung hình của nhân vật chạy bằng clip. */
export function updateMotion(k, f, dt) {
  if (!k.mixer) return;
  driveMixer(k, f, dt);
  // thân hình không nghiêng / hạ theo kiểu tự tính (clip ngã tự lo)
  k.g.rotation.x = 0; k.g.rotation.z = 0; k.g.position.y = 0;
  k.mixer.update(dt);
}

/** Chọn clip, trộn trọng số và đặt thời gian cho m ({ mixer, actions, w, clips }); chưa chạy mixer.update. */
export function driveMixer(k, f, dt) {
  const want = pick(k, f) || { c: k.clips.idle, t: null }, cur = want.c && k.actions.get(want.c.clip);
  for (const [a, w] of k.w) {
    const tgt = a === cur ? 1 : 0, nw = w + (tgt - w) * (1 - Math.exp(-FADE * dt));
    k.w.set(a, nw); a.enabled = nw > .002; a.setEffectiveWeight(nw);
  }
  if (cur) {
    if (want.t !== null) { cur.paused = true; cur.time = want.t; }  // đòn, bị đánh, ngã: theo thời gian của lõi
    else { cur.paused = false; cur.timeScale = Math.max(.6, Math.min(1.8, want.rate ?? 1)); }
  }
}
