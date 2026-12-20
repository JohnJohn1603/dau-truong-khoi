// Kiểm tra rig (Xưởng giáp → nút "Kiểm tra rig"): đo xem tay có xuyên mũ / thân không, tay có bám cán không,
// và mất bao lâu để tạo dáng một khung, cho mọi đòn và mọi chuỗi đòn nối nhau, với từng vũ khí trong danh mục.
// Chỉ nạp khi bấm nút (import động), nên không làm nặng trang game.
// Đo bằng hình khối thật: lấy các điểm trên khung bao của từng mảnh tay, chiếu vào hộp va chạm của đầu / thân (rig.colBoxes).
import * as THREE from 'three';
import { CHARACTER_LIST, WEAPON_LIST } from '@dtk/shared';
import { POSE, W_OF, E_OF, poseFor, updateKnight, updateViewArms, vm } from '../models.js';
import { PV, pvAttack, pvBuild, pvParry, pvStep, pvStun } from '../preview.js';
import { preloadWeapons } from '../rig/weapon.js';

/** Ngưỡng đạt: tay chạm thân ≤ 5 cm (mảnh giáp sượt nhau là chấp nhận được), tay hụt cán ≤ 5 mm (bot) / 5 cm (góc nhìn thứ nhất). */
export const LIMITS = { clip: .05, reach: .005, fpReach: .05 };

const P = new THREE.Vector3(), Q = new THREE.Vector3(), MI = new THREE.Matrix4();
// nhân vật chibi: bắp tay là khối tròn to lồng vào vai theo thiết kế của model, nên chỉ đo cẳng tay và bàn tay
const PARTS = k => ({ ...(k.build === 'chibi' ? {} : { 'tay phải trên': k.armR.up, 'tay trái trên': k.armL.up }),
  'tay phải dưới': k.armR.lo, 'găng phải': k.armR.hand, 'tay trái dưới': k.armL.lo, 'găng trái': k.armL.hand });

/** Độ xuyên lớn nhất (m) của tay vào đầu / thân ở tư thế hiện tại, kèm tên mảnh. */
export function clipOf(k) {
  k.g.updateMatrixWorld(true);
  const boxes = k.colBoxes.map((c, i) => ({ inv: new THREE.Matrix4().copy(c.obj.matrixWorld).invert(), min: c.min, max: c.max, name: i ? 'thân' : 'đầu' }));
  let worst = 0, who = '';
  for (const [name, o] of Object.entries(PARTS(k))) {
    o.traverse(m => {
      if (!m.isMesh) return;
      const b = m.geometry.boundingBox;
      for (let ix = 0; ix <= 3; ix++) for (let iy = 0; iy <= 3; iy++) for (let iz = 0; iz <= 4; iz++) {
        if (name.endsWith('trên') && iz < 1) continue; // gốc bắp tay nằm trong giáp vai là đúng thiết kế
        P.set(THREE.MathUtils.lerp(b.min.x, b.max.x, ix / 3), THREE.MathUtils.lerp(b.min.y, b.max.y, iy / 3), THREE.MathUtils.lerp(b.min.z, b.max.z, iz / 4)).applyMatrix4(m.matrixWorld);
        for (const bx of boxes) {
          Q.copy(P).applyMatrix4(bx.inv);
          const d = Math.min(Q.x - bx.min.x, bx.max.x - Q.x, Q.y - bx.min.y, bx.max.y - Q.y, Q.z - bx.min.z, bx.max.z - Q.z);
          if (d > worst) { worst = d; who = `${name} → ${bx.name}`; }
        }
      }
    });
  }
  return { d: worst, who };
}

/** Chạy toàn bộ: trả về một dòng kết quả cho mỗi vũ khí + góc nhìn thứ nhất. Khung xem phải đang mở. */
export async function runRigCheck({ chars } = {}) { // chars: chỉ đo các id này (mặc định: mọi nhân vật)
  await preloadWeapons(); // đo trên model thật, không phải hình voxel tạm
  const keep = { w: PV.w, char: PV.char, speed: PV.speed };
  PV.speed = 0; // dừng vòng vẽ tự chạy; ở đây tự bước từng khung
  const rows = [];
  for (const ch of CHARACTER_LIST.filter(c => !chars || chars.includes(c.id))) for (const wpn of WEAPON_LIST) {
    PV.char = ch.id; PV.w = wpn.id; pvBuild(); await PV.k.weapon.ready; await PV.k.ready;
    const k = PV.k, f = PV.f;
    let clip = { d: 0, who: '' }, at = '', reach = 0, ms = 0, frames = 0;
    const step = (n, tag) => {
      for (let i = 0; i < n; i++) {
        pvStep(.016);
        const t0 = performance.now(); updateKnight(k, f, poseFor(f, .016, k), .016); ms += performance.now() - t0; frames++;
        const c = clipOf(k); if (c.d > clip.d) { clip = c; at = `${tag}, ${f.state}`; }
        reach = Math.max(reach, k.reachErr);
      }
    };
    const A = ['slash', 'stab', 'over'];
    step(30, 'đứng');
    for (const a of A) { pvAttack(a); step(120, a); }
    for (const a of A) for (const b of A) { pvAttack(a); step(18, a); pvAttack(b); step(150, `${a}→${b}`); }
    pvParry(true); step(30, 'đỡ'); pvParry(false); step(20, 'thôi đỡ'); pvStun(); step(50, 'choáng');
    rows.push({ name: `${ch.name} · ${wpn.name}`, clip: clip.d, who: clip.who, at, reach, ms: ms / frames });
  }
  // góc nhìn thứ nhất: tay thật của người chơi phải với tới cán ở mọi tư thế và trên đường vung giữa chúng
  let fp = 0, fpAt = '';
  if (vm) {
    const pv = vm.pivot, keepP = pv.position.clone(), keepR = pv.rotation.clone();
    const tryPose = (p, tag) => { pv.position.set(p.x, p.y, p.z); pv.rotation.set(p.pitch, p.yaw, p.roll); updateViewArms(); if (vm.reachErr > fp) { fp = vm.reachErr; fpAt = tag; } };
    for (const [key, p] of Object.entries(POSE)) tryPose(p, key);
    for (const t of Object.keys(W_OF)) { const a = POSE[W_OF[t]], b = POSE[E_OF[t]];
      for (let i = 1; i < 10; i++) { const u = i / 10, p = {}; for (const key of ['x', 'y', 'z', 'pitch', 'yaw', 'roll']) p[key] = a[key] + (b[key] - a[key]) * u; tryPose(p, `${t} giữa đường`); } }
    pv.position.copy(keepP); pv.rotation.copy(keepR); updateViewArms();
  }
  PV.w = keep.w; PV.char = keep.char; pvBuild(); PV.speed = keep.speed;
  return { rows, fp, fpAt };
}

/** Kết quả dạng chữ để hiện trong Xưởng giáp. */
export function formatRigCheck({ rows, fp, fpAt }) {
  const cm = v => (v * 100).toFixed(1) + ' cm', ok = b => b ? '✓' : '✗';
  const out = rows.map(r => `${ok(r.clip <= LIMITS.clip && r.reach <= LIMITS.reach)} ${r.name}: chạm thân ${cm(r.clip)}${r.who ? ` (${r.who}, ${r.at})` : ''} · hụt cán ${cm(r.reach)} · ${r.ms.toFixed(2)} ms/khung`);
  out.push(`${ok(fp <= LIMITS.fpReach)} Góc nhìn thứ nhất: hụt cán ${cm(fp)}${fpAt ? ` (${fpAt})` : ''}`);
  out.push(`Ngưỡng: chạm thân ≤ ${cm(LIMITS.clip)}, hụt cán ≤ ${cm(LIMITS.reach)} (bot) / ${cm(LIMITS.fpReach)} (góc nhìn thứ nhất).`);
  return out.join('\n');
}
