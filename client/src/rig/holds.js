// Cách cầm theo kiểu vũ khí, và tư thế của tay trái khi tay trái không nắm chung chuôi.
//   two    : hai tay một chuôi (kiếm dài, rìu, chùy, giáo): tay trái bám điểm gripL của vũ khí (models.js)
//   shield : tay phải kiếm ngắn, tay trái cầm khiên: khiên hạ thấp bên trái, giơ lên che giữa khi đỡ
//   dual   : mỗi tay một thanh đao; nhát liên hoàn (f.hand = 1) chém bằng tay trái theo tư thế đối xứng
//   dagger : dao cầm ngược (lưỡi chĩa xuống từ nắm tay), tay trái nắm hờ thủ trước ngực
// Mỗi tư thế có hai phần như POSE trong models.js: x..spin là không gian camera (góc nhìn thứ nhất),
// bx/by/bz/byaw/bpitch là không gian thân người (bot); vị trí tay của bot lấy theo rig.twoHand của từng nhân vật.
import { clamp, easeOut, lerp } from '../config.js';
import { WEAPON_VISUALS } from '../content.gen.js';

const HOLD_OF_BUILTIN = { shield: 'shield', dual: 'dual', dagger: 'dagger' };
/** Kiểu cầm của một vũ khí (theo hình dựng sẵn của nó). */
export const holdOf = w => { const v = w && WEAPON_VISUALS[w.id]; return (v && HOLD_OF_BUILTIN[v.builtin]) || 'two'; };

const KEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'spin', 'bx', 'by', 'bz', 'byaw', 'bpitch'];
const W_OF = { slash: 'slashW', stab: 'stabW', over: 'overW' }, E_OF = { slash: 'slashE', stab: 'stabE', over: 'overE' };
/** Tư thế đối xứng qua giữa người (tay trái làm điều tay phải làm). */
const mirror = p => ({ ...p, x: -p.x, yaw: -p.yaw, roll: -p.roll, spin: -p.spin, bx: -p.bx, byaw: -p.byaw });
// camera-space part (x..spin) of a pose; bot-space hand is filled from the rig
const C = (x, y, z, yaw, pitch, roll, spin = 0) => ({ x, y, z, yaw, pitch, roll, spin });

// dagger, reverse grip: the blade runs along −Y from the fist, so pitch > 0 points it forward and down
const DAGGER = {
  idle: C(.22, -.2, -.46, -.2, .3, -1.05), // blade along the forearm's underside, pointing in and down
  // chém: nắm tay quét phải → trái, lưỡi chĩa sang trái đi trước nắm tay (chĩa ra xa thì nắm tay che, chĩa phải thì cẳng tay che)
  slashW: C(.32, -.12, -.42, -.24, .34, -.63), slashE: C(-.18, -.2, -.48, -.19, .77, -1.07),
  // đâm: nắm tay rút về cạnh vai rồi thúc tới, lưỡi nghiêng xuống-trái để vẫn thấy cả chiều dài lưỡi khi đâm
  stabW: C(.26, -.16, -.37, -.05, .47, -.28), stabE: C(.08, -.17, -.66, -.02, .89, -.32),
  overW: C(.13, .2, -.3, 0, -.65, 0), overE: C(.05, -.36, -.58, 0, .95, 0),                // raised high, plunged down
  parry: C(.06, -.1, -.42, 0, .2, 1.35), recoil: C(.26, -.14, -.36, -.3, -.3, -.2), stun: C(.22, -.48, -.36, .2, .4, -.3),
};
// bot-space hand of the dagger: same places as the two-handed table but a hand further right, the stab cocked like an overhead
const DAGGER_AT = { stabW: 'overW' };
// off hand: shield (left low, raised across the middle to block), empty fist for the dagger
const SHIELD = { idle: C(-.34, -.35, -.55, .12, -.08, .1), parry: C(-.1, -.15, -.45, .02, 0, 0), busy: C(-.36, -.38, -.52, .25, -.05, .15), stun: C(-.3, -.52, -.45, .2, .3, .2) };
const FIST = { idle: C(-.24, -.32, -.42, .2, -.2, .3), parry: C(-.12, -.16, -.4, .2, -.3, .3), stun: C(-.24, -.5, -.38, .2, 0, .3) };

const cache = new WeakMap();
/** Bảng tư thế tay phải (tay vũ khí) của một kiểu cầm, theo bảng hai tay T của rig (POSE hoặc rigPose(rig)). */
export function holdTable(T, rig, hold) {
  if (hold === 'two') return T;
  let byHold = cache.get(T); if (!byHold) cache.set(T, byHold = {});
  if (byHold[hold]) return byHold[hold];
  const s = rig ? rig.dims.shX / .27 : 1, out = {};
  for (const k in T) {
    const p = { ...T[k] };
    if (hold === 'dagger') {
      const at = T[DAGGER_AT[k] || k] || T[k], d = DAGGER[k] || DAGGER.idle;
      Object.assign(p, d, { bx: at.bx + .1 * s, by: at.by, bz: at.bz, byaw: d.yaw, bpitch: d.pitch });
    } else { // one-handed blade: the hand sits further right, nothing has to reach across to a second grip
      p.x += .08; p.bx += (hold === 'dual' ? .2 : .12) * s; // sabres sit wide apart so the two blades never overlap
      if (hold === 'dual' && k === 'idle') Object.assign(p, { x: .25, y: -.25, z: -.5, yaw: -.1, pitch: -.75, roll: -.35, byaw: -.35, bpitch: -.6 }); // blades forward, tips out
      if (hold === 'shield' && k === 'parry') Object.assign(p, { x: .24, y: -.3, z: -.44, yaw: .15, pitch: -.5, roll: -.25, spin: 0, bx: T.idle.bx + .2 * s, by: T.idle.by - .05, bz: T.idle.bz + .1, byaw: .15, bpitch: -.5 });
    }
    out[k] = p;
  }
  return byHold[hold] = out;
}
/** Bảng tư thế tay trái của một kiểu cầm (null với hai tay). */
function offTable(T, rig, hold) {
  let byHold = cache.get(T); if (!byHold) cache.set(T, byHold = {});
  const key = 'off_' + hold; if (byHold[key]) return byHold[key];
  const s = rig ? rig.dims.shX / .27 : 1, I = T.idle, out = {};
  const at = (c, dx, dy, dz) => ({ ...c, bx: I.bx + dx * s, by: I.by + dy, bz: I.bz + dz, byaw: c.yaw, bpitch: c.pitch });
  if (hold === 'shield') Object.assign(out, { idle: at(SHIELD.idle, -.28, -.08, .06), parry: at(SHIELD.parry, -.06, .14, -.06), busy: at(SHIELD.busy, -.3, -.12, .1), stun: at(SHIELD.stun, -.28, -.25, .1) });
  else if (hold === 'dagger') Object.assign(out, { idle: at(FIST.idle, -.24, -.04, .1), parry: at(FIST.parry, -.12, .1, .02), stun: at(FIST.stun, -.24, -.2, .1) });
  else { const M = holdTable(T, rig, hold); for (const k in M) out[k] = mirror(M[k]); } // dual: the left blade mirrors the right one
  return byHold[key] = out;
}

/** Tư thế tay trái của người đấu f (null khi cầm hai tay). T: bảng hai tay của rig. */
export function offPoseFor(f, dt, T, rig) {
  const hold = holdOf(f.weapon); if (hold === 'two') return null;
  const O = offTable(T, rig, hold), cur = f.opose || (f.opose = { ...O.idle }); let tgt, k = 14;
  const st = f.state;
  if (hold === 'dual') {
    if (f.hand === 1 && st === 'release') { // the combo cut: the left blade runs the whole swing
      const p = easeOut(clamp(f.t / f.dur, 0, 1)), a = O[W_OF[f.atkType]], b = O[E_OF[f.atkType]];
      for (const key of KEYS) cur[key] = lerp(a[key], b[key], p); return cur;
    }
    if (f.hand === 1 && st === 'windup') { tgt = O[W_OF[f.atkType]]; k = 34; }
    else if (st === 'parry' || st === 'stance' || st === 'wall') { tgt = O.parry; k = 30; }
    else if (st === 'stun' || st === 'dead') tgt = O.stun;
    else if (st === 'recoil') { tgt = O.recoil; k = 22; }
    else { tgt = O.idle; k = f.hand === 1 && st === 'recovery' ? 9 : 14; }
  } else if (hold === 'shield') {
    if (st === 'parry' || st === 'stance' || st === 'wall') { tgt = O.parry; k = 34; }
    else if (st === 'stun' || st === 'dead') tgt = O.stun;
    else if (st === 'windup' || st === 'release' || st === 'recoil' || st === 'kick' || st === 'lunge' || st === 'dash' || st === 'spin') { tgt = O.busy; k = 18; }
    else tgt = O.idle;
  } else {
    tgt = st === 'parry' || st === 'stance' || st === 'wall' ? O.parry : st === 'stun' || st === 'dead' ? O.stun : O.idle;
  }
  const a = 1 - Math.exp(-k * dt); for (const key of KEYS) cur[key] = lerp(cur[key], tgt[key], a);
  return cur;
}
/** Song đao: khi tay trái đang chém liên hoàn, tay phải lùi về thủ. */
export const mainRests = f => holdOf(f.weapon) === 'dual' && f.hand === 1 && (f.state === 'windup' || f.state === 'release');
