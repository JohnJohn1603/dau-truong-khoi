// Nhân vật chạy bằng clip chuyển động (khai báo "clips" trong manifest, giữ lại khi `npm run assets`).
// Khung xương của model giữ nguyên, một AnimationMixer chơi clip theo trạng thái của lõi:
//  - đòn: thời gian clip ánh xạ theo từng đoạn: vào đòn → [0, bắt đầu vung], ra đòn → [bắt đầu vung, vung xong], hồi → phần còn lại,
//    nên lưỡi vũ khí trong clip quét đúng lúc lõi xét trúng;
//  - đứng / đi / chạy / đi lùi / chạy ngang lặp theo vận tốc; đỡ lặp; bị đánh, lách, ngã chạy theo f.t / f.deadT.
// Vũ khí gắn vào xương tay (clips.hand), vật tay trái vào xương tay trái tương ứng. Góc nhìn thứ nhất vẫn tự tính (models.js).
import * as THREE from 'three';
import { SKILL, characterById } from '@dtk/shared';
import { holdOf } from './holds.js';
import { airOf } from '../core.js';

const HOLD_SET = { two: 'two', shield: 'one', dagger: 'one', dual: 'dual' };
const FADE = 14; // tốc độ trộn giữa hai clip (1/giây): ~0,1 giây
const clamp01 = v => Math.max(0, Math.min(1, v));
const _pq = new THREE.Quaternion(), _tq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const WALK_MAX = 1.3; // dưới tốc độ này (m/s) đi bộ; trên thì chạy (nhân vật chibi chân ngắn: bước đi bộ chỉ ~0,5 m/s)
// hướng mẫu của bộ chạy (độ, 0 = thẳng trước, + = sang phải; rev = phát ngược). Clip chạy ngang của KayKit chéo lên trước ~60°,
// phát ngược thì thành chéo về sau phía bên kia (±120°). Hai mẫu cùng chiều phát trộn được mà chân vẫn bám đất; mẫu khác chiều
// (60° ↔ 120°) trộn thì chân trượt, nên đoạn đó dùng mẫu gần nhất và xoay người theo hướng đi (tối đa 30°).
const RUN_DIRS = [['run', -180, true], ['strafeR', -120, true], ['strafeL', -60, false], ['run', 0, false], ['strafeR', 60, false], ['strafeL', 120, true], ['run', 180, true]];
const TURN_RATE = 10; // tốc độ xoay người theo hướng đi (1/giây)
const FLINCH_T = .35; // thời gian giật người khi trúng đòn nhẹ (giây)
const LAND_T = .28; // thời gian khuỵu gối khi tiếp đất (giây), chỉ khi đứng yên
const JOLT_T = .4; // thời gian dội khiên khi đỡ trúng (giây)
// trạng thái chỉ dùng tay / thân: vừa đi vừa làm được nên tách lớp (đá, lao, lướt, lách, ngã dùng cả người)
const LAYER_STATES = new Set(['windup', 'release', 'recovery', 'parry', 'stance', 'wall', 'stun', 'recoil', 'feint', 'lunge']);
const strideCache = new Map();
/** Tốc độ bước chân (m/s) của clip khi chạy tốc độ 1: vận tốc ngang của bàn chân lúc chạm đất, đo trên chính model. */
function measureStride(k, scene, a, key) {
  if (strideCache.has(key)) return strideCache.get(key);
  const feet = []; scene.traverse(o => { if (o.isBone && /^foot\W?[lr]$/i.test(o.name)) feet.push(o); });
  let v = 0;
  if (feet.length === 2) {
    const dur = a.getClip().duration, N = 96, tr = feet.map(() => []), inv = new THREE.Matrix4(), P = new THREE.Vector3();
    a.enabled = true; a.setEffectiveWeight(1); a.paused = true;
    for (let i = 0; i <= N; i++) { a.time = dur * i / N; k.mixer.update(0); k.g.updateMatrixWorld(true); inv.copy(k.g.matrixWorld).invert(); feet.forEach((b, j) => tr[j].push(b.getWorldPosition(P).applyMatrix4(inv).clone())); }
    a.setEffectiveWeight(0); a.enabled = false; a.paused = false;
    const per = tr.map(T => { const ys = T.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), vs = [];
      for (let i = 0; i < N; i++) if (T[i].y < lo + (hi - lo) * .04) vs.push(Math.hypot(T[i + 1].x - T[i].x, T[i + 1].z - T[i].z) / (dur / N));
      vs.sort((x, y) => x - y); return vs[vs.length >> 1] || 0; });
    v = (per[0] + per[1]) / 2;
  }
  strideCache.set(key, v); return v;
}

/** Dựng mixer + hành động cho một nhân vật đã gắn model. scene: bản sao model; clips: AnimationClip của file; v: dữ liệu hình. */
export function setupMotion(k, scene, clips, v) {
  k.mixer = new THREE.AnimationMixer(scene); k.actions = new Map(); k.w = new Map();
  for (const slot of Object.values(v.clips)) {
    if (k.actions.has(slot.clip)) continue;
    const clip = clips.find(c => c.name === slot.clip); if (!clip) { console.warn('Không thấy clip', slot.clip); continue; }
    const a = k.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.enabled = false; k.actions.set(slot.clip, a); k.w.set(a, 0);
  }
  // tách nửa người: xương từ cột sống trở lên (nửa trên) / phần còn lại (hông, chân). Vừa đi vừa ra đòn / đỡ / bị đánh:
  // nửa trên theo clip đòn, nửa dưới theo clip chạy, để chân không trượt trên đất
  let spine = null; scene.traverse(o => { if (!spine && o.isBone && /^spine/i.test(o.name)) spine = o; });
  k.up = new Map(); k.low = new Map();
  k.spine = spine;
  if (spine) {
    const upper = new Set(); spine.traverse(o => upper.add(o.name));
    const sub = (a, keepUpper) => { const c = a.getClip(), tr = c.tracks.filter(t => upper.has(THREE.PropertyBinding.parseTrackName(t.name).nodeName) === keepUpper);
      const x = k.mixer.clipAction(new THREE.AnimationClip(c.name + (keepUpper ? '#up' : '#low'), c.duration, tr)); x.play(); x.setEffectiveWeight(0); x.enabled = false; k.w.set(x, 0); return x; };
    const LOCO = new Set(['walk', 'back', 'run', 'strafeL', 'strafeR'].map(n => v.clips[n]?.clip).filter(Boolean));
    for (const [name, a] of k.actions) { if (LOCO.has(name)) k.low.set(name, sub(a, false)); else k.up.set(name, sub(a, true)); }
    // giật người khi trúng đòn mà không bị choáng: clip bị đánh (nửa trên) cộng thêm lên tư thế đang có
    // (và giật khiên khi đỡ trúng: clip đỡ bị đánh, nếu nhân vật có)
    const additive = slot => {
      const a = v.clips[slot] && k.actions.get(v.clips[slot].clip); if (!a) return null;
      const c = a.getClip(), add = new THREE.AnimationClip(c.name + '#add', c.duration, c.tracks.filter(t => upper.has(THREE.PropertyBinding.parseTrackName(t.name).nodeName)).map(t => t.clone()));
      THREE.AnimationUtils.makeClipAdditive(add);
      const x = k.mixer.clipAction(add); x.blendMode = THREE.AdditiveAnimationBlendMode; x.play(); x.paused = true; x.setEffectiveWeight(0); x.enabled = false;
      return x;
    };
    k.flinch = additive('hit'); k.flinchT = 9;
    k.jolt = additive('blockHit'); k.joltT = 9;
  }
  // tốc độ bước chân của các clip di chuyển, để chơi clip đúng nhịp với tốc độ thật (không trượt chân)
  k.stride = new Map(); k.ph = 0;
  for (const slot of ['walk', 'back', 'run', 'strafeL', 'strafeR']) { const c = v.clips[slot], a = c && k.actions.get(c.clip); if (a) k.stride.set(c.clip, measureStride(k, scene, a, (v.clipUrl || v.url) + '|' + c.clip) || 1); }
}

/** Ô clip và thời điểm (giây, null = để clip tự chạy lặp) cho người đấu f. */
function pick(k, f) {
  const C = k.clips, set = HOLD_SET[holdOf(f.weapon)] || 'two', p = f.dur > 0 ? clamp01(f.t / f.dur) : 0;
  // đòn: ba đoạn của lõi → ba đoạn của clip
  // ra đòn đâm: lõi tính trúng từ 30% của lúc ra đòn (sim.ts hitCheck), nên mũi lao nhanh lúc đầu (1 − (1 − q)²: 30% → 51%) để duỗi
  // tới đích đúng lúc trúng. Đập (trúng ở 55%, clip đi đều thì lưỡi ngang tầm đúng lúc đó) và chém ngang (trúng dần theo vòng quét) giữ đều.
  const strike = q => f.state === 'release' && f.atkType === 'stab' ? 1 - (1 - q) ** 2 : q;
  const attack = (slot, phase, q) => { const c = C[slot]; if (!c) return null;
    return { c, t: phase === 0 ? q * c.swing : phase === 1 ? c.swing + strike(q) * (c.end - c.swing) : c.end + q * (c.dur - c.end) }; };
  const sty = characterById(f.character).style, own = sty && C[`${sty}_${f.atkType}`] ? `${sty}_${f.atkType}` : null; // lối đánh riêng của nhân vật (nếu có clip)
  const atk = f.atkType ? own || `${set}_${f.atkType}` : null;
  switch (f.state) {
    case 'windup': return attack(atk, 0, p);
    case 'release': return attack(atk, 1, p);
    case 'recovery': if (atk && C[atk]) return attack(atk, 2, p); break;
    case 'lunge': { const w = SKILL.lunge.wind; return f.t < w ? attack(`${set}_stab`, 0, f.t / w) : attack(`${set}_stab`, 1, clamp01((f.t - w) / (f.dur - w))); }
    case 'kick': { const K = SKILL.kick; return f.t < K.wind ? attack('kick', 0, f.t / K.wind) : f.t < K.wind + K.act ? attack('kick', 1, (f.t - K.wind) / K.act) : attack('kick', 2, (f.t - K.wind - K.act) / K.rec); }
    case 'spin': { const S = SKILL.spin; return f.t < S.wind ? attack('spin', 0, f.t / S.wind) : f.t < S.wind + S.act ? attack('spin', 1, (f.t - S.wind) / S.act) : attack('spin', 2, (f.t - S.wind - S.act) / S.rec); }
    case 'parry': case 'stance': case 'wall': if (C.block) return { c: C.block, t: null }; break;
    case 'stun': case 'recoil': if (C.hit) return { c: C.hit, t: p * C.hit.dur }; break;
    case 'dead': { // hai kiểu ngã (nếu nhân vật có clip "death2"), chọn ngẫu nhiên mỗi lần chết
      if ((f.deadT ?? 0) < (k.deadSeen ?? 9)) k.death2 = !!C.death2 && Math.random() < .5;
      k.deadSeen = f.deadT ?? 0; const c = k.death2 ? C.death2 : C.death;
      if (c) return { c, t: Math.min(f.deadT ?? 0, c.dur - .001) }; break; }
    case 'dodge': { const c = (f.dodgeSide ?? 1) < 0 ? C.dodgeL : C.dodgeR; if (c) return { c, t: p * c.dur }; break; }
    case 'dash': { // gồng: nhún chờ (đầu clip lách); lướt: phần còn lại của clip, khớp lúc người thật sự lao đi
      const c = (f.skSide ?? 1) < 0 ? C.dodgeL : C.dodgeR, D = SKILL.dash; if (!c) break;
      const u = f.t < D.wind ? .12 * f.t / D.wind : .12 + .88 * clamp01((f.t - D.wind) / D.dash);
      return { c, t: u * c.dur }; }
  }
  if (airOf(f) > .08 && C.jump && f.state === 'idle') return { c: C.jump, t: null }; // đang nhảy
  if ((k.landT ?? 9) < LAND_T && C.land && f.state === 'idle' && Math.hypot(f.vel?.x ?? 0, f.vel?.z ?? 0) < 1.2) return { c: C.land, t: k.landT / LAND_T * C.land.dur * .7 }; // khuỵu gối khi chạm đất
  // đứng / di chuyển: theo vận tốc trong khung của người đấu
  const vx = f.vel?.x ?? 0, vz = f.vel?.z ?? 0, sp = Math.hypot(vx, vz), s = Math.sin(f.yaw ?? 0), c = Math.cos(f.yaw ?? 0);
  const fwd = -(vx * s + vz * c), side = vx * c - vz * s;
  if (sp < .35) return { c: C[`${set}_idle`] || C.idle, t: null };
  return { loco: { fwd, side, sp } };
}

/** Clip di chuyển: [[ô clip, trọng số, chạy ngược?]] và nhịp (vòng clip / giây). Chạy: trộn 4 hướng theo góc, cùng một nhịp chân. */
function locoMix(k, { fwd, side, sp }) {
  const C = k.clips, str = c => k.stride.get(c.clip) || 1;
  if (!C.run || (sp < WALK_MAX && Math.abs(fwd) >= Math.abs(side))) { // chậm mà đi ngang: clip đi bộ chỉ có trước / lùi, dùng bộ chạy phát chậm
    const c = fwd < -.3 * sp && C.back ? C.back : (C.walk || C.idle);
    return { parts: [[c, 1, false]], cps: sp / str(c) / c.dur, yawOff: 0 };
  }
  const deg = Math.atan2(side, fwd) * 180 / Math.PI;
  let i = 0; while (i < RUN_DIRS.length - 2 && deg > RUN_DIRS[i + 1][1]) i++;
  const A = RUN_DIRS[i], B = RUN_DIRS[i + 1], slot = n => C[n] || C.run;
  let parts, yawOff = 0;
  if (A[2] === B[2]) { const u = (deg - A[1]) / (B[1] - A[1]); parts = [[slot(A[0]), 1 - u, A[2]], [slot(B[0]), u, B[2]]].filter(p => p[1] > .001); }
  else { const N = Math.abs(deg - A[1]) <= Math.abs(deg - B[1]) ? A : B; parts = [[slot(N[0]), 1, N[2]]]; yawOff = (deg - N[1]) * Math.PI / 180; }
  const stride = parts.reduce((a, p) => a + p[1] * str(p[0]), 0), dur = parts.reduce((a, p) => a + p[1] * p[0].dur, 0);
  return { parts, cps: sp / stride / dur, yawOff };
}

/** Một khung hình của nhân vật chạy bằng clip. */
export function updateMotion(k, f, dt) {
  if (!k.mixer) return;
  dt = Math.max(0, Math.min(.1, dt || 0));
  const air = airOf(f) > .02; if (k.wasAir && !air) k.landT = 0; k.wasAir = air; k.landT = (k.landT ?? 9) + dt; // vừa tiếp đất
  driveMixer(k, f, dt);
  // thân hình không nghiêng / hạ theo kiểu tự tính (clip ngã tự lo)
  k.g.rotation.x = 0; k.g.rotation.z = 0; k.g.position.y = 0; k.g.rotation.y -= k.yawOff || 0;
  if (k.flinch) { // vệt đỏ mới (trúng đòn) mà không vào trạng thái bị đánh: giật nhẹ ~0,35 giây
    if ((f.flash ?? 0) > (k.lastFlash ?? 0) + .3 && !['stun', 'recoil', 'dead'].includes(f.state)) k.flinchT = 0;
    k.lastFlash = f.flash ?? 0; k.flinchT += dt;
    const u = k.flinchT / FLINCH_T, w = u < 1 ? Math.sin(Math.PI * Math.min(1, u * 1.6)) ** 2 * (1 - u * .5) * .85 : 0;
    k.flinch.enabled = w > .002; k.flinch.setEffectiveWeight(w); k.flinch.time = Math.min(u, 1) * k.flinch.getClip().duration * .6;
  }
  if (k.jolt) { // đỡ trúng (joltT đặt về 0 từ sự kiện đỡ, xem blockJolt): khiên / vũ khí bị dội lại rồi về thế
    k.joltT += dt; const u = k.joltT / JOLT_T, w = u < 1 ? Math.sin(Math.PI * Math.min(1, u * 2.2)) ** 2 * (1 - u * .4) : 0;
    k.jolt.enabled = w > .002; k.jolt.setEffectiveWeight(w); k.jolt.time = Math.min(u, 1) * k.jolt.getClip().duration * .7;
  }
  k.mixer.update(dt);
  // vặn thân trên quanh trục đứng của thế giới (sau khi clip đã đặt tư thế)
  if (k.spine && Math.abs(k.twist || 0) > 1e-3) {
    const par = k.spine.parent; par.updateWorldMatrix(true, false); par.getWorldQuaternion(_pq);
    _tq.setFromAxisAngle(_up, k.twist); k.spine.quaternion.premultiply(_pq.clone().invert().multiply(_tq).multiply(_pq));
  }
}

/** Chọn clip, trộn trọng số và đặt thời gian cho m ({ mixer, actions, w, clips }); chưa chạy mixer.update. */
export function driveMixer(k, f, dt) {
  const want = pick(k, f) || { c: k.clips.idle, t: null }, tgt = new Map(); let yawTo = 0, twistTo = 0;
  // vừa đi vừa ra đòn / đỡ / bị đánh: m = phần nửa người tách lớp (0 đứng yên → 1 đang đi)
  const vx = f.vel?.x ?? 0, vz = f.vel?.z ?? 0, sp = Math.hypot(vx, vz), sy = Math.sin(f.yaw ?? 0), cy = Math.cos(f.yaw ?? 0);
  const layered = LAYER_STATES.has(f.state) && k.up?.size && want.c;
  k.m = (k.m || 0) + ((layered ? clamp01((sp - .3) / .6) : 0) - (k.m || 0)) * (1 - Math.exp(-FADE * dt));
  if (layered && k.m > .002) {
    const { parts, cps, yawOff } = locoMix(k, { fwd: -(vx * sy + vz * cy), side: vx * cy - vz * sy, sp: Math.max(sp, .4) });
    k.ph = ((k.ph || 0) + dt * cps) % 1; yawTo = yawOff * k.m; twistTo = yawOff * k.m; // hông theo hướng đi, thân trên vặn lại nhìn đối thủ
    for (const [c, w, rev] of parts) { const a = k.low.get(c.clip); if (!a) continue; tgt.set(a, (tgt.get(a) || 0) + w * k.m); a.paused = true; a.time = (rev ? 1 - k.ph : k.ph) * c.dur; }
  }
  if (want.loco) {
    // di chuyển: một pha chung (0..1) cho mọi clip chạy để hai chân luôn cùng nhịp khi trộn hướng; chạy lùi = clip chạy phát ngược
    const { parts, cps, yawOff } = locoMix(k, want.loco);
    k.ph = ((k.ph || 0) + dt * cps) % 1; yawTo = yawOff;
    for (const [c, w, rev] of parts) { const a = k.actions.get(c.clip); if (!a) continue;
      tgt.set(a, (tgt.get(a) || 0) + w); a.paused = true; a.time = (rev ? 1 - k.ph : k.ph) * c.dur; }
  } else {
    const cur = want.c && k.actions.get(want.c.clip), up = layered && k.up.get(want.c.clip);
    if (cur) {
      const m = up ? k.m : 0;
      tgt.set(cur, 1 - m); if (up) tgt.set(up, m);
      for (const a of up ? [cur, up] : [cur]) {
        if (want.t !== null) { a.paused = true; a.time = want.t; }  // đòn, bị đánh, ngã: theo thời gian của lõi
        else { a.paused = false; a.timeScale = 1; }
      }
      if (up && want.t === null) up.time = cur.time; // clip lặp (đỡ): hai lớp cùng nhịp
    }
  }
  // người xoay theo hướng đi (dương = sang phải, tức yaw giảm); về 0 khi đứng hay ra đòn
  k.yawOff = (k.yawOff || 0) + (yawTo - (k.yawOff || 0)) * (1 - Math.exp(-TURN_RATE * dt));
  k.twist = (k.twist || 0) + (twistTo - (k.twist || 0)) * (1 - Math.exp(-TURN_RATE * dt));
  const fa = 1 - Math.exp(-FADE * dt);
  for (const [a, w] of k.w) {
    const nw = Math.max(0, Math.min(1, w + ((tgt.get(a) || 0) - w) * fa)); // kẹp: một khung dt lỗi không được làm hỏng trọng số mãi mãi
    k.w.set(a, nw); a.enabled = nw > .002; a.setEffectiveWeight(nw);
  }
}

/** Đỡ trúng đòn: cho nhân vật k dội khiên / vũ khí (nhân vật chạy bằng clip có clip "blockHit"). */
export function blockJolt(k) { if (k && k.jolt) k.joltT = 0; }
