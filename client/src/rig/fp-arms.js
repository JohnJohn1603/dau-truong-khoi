// Tay góc nhìn thứ nhất dựng bằng khối voxel, tô theo "fpArm" của nhân vật.
// Lưới tay của model (nhất là KayKit: ống tròn, nắm tay không ngón) phóng sát camera trông như khúc ống; tay vẽ riêng có
// ống tay áo, cổ tay áo và găng có đốt ngón, ngón cái, nên đọc ra được "bàn tay nắm cán" như hiệp sĩ dựng sẵn.
// Khung giống buildArm của hiệp sĩ: đoạn tay chạy theo +Z (khuỷu → cổ tay), nhóm bàn tay đặt ở cổ tay cùng hướng cẳng tay.
import * as THREE from 'three';
import { fill } from '../world.js';
import { BUILTIN_RIG, clothFn, kTex, leatherFn, plateFn, sculpt } from './builtin-knight.js';

/** Kiểu vải / kim loại → texture voxel (cùng bộ với giáp hiệp sĩ). */
const STYLE = {
  plate: c => ['pl' + c, plateFn(c)], cloth: c => ['cl' + c, clothFn(c)], leather: c => ['le' + c, leatherFn(c)],
  skin: c => ['sk' + c, fill(c, .05)], bone: c => ['bo' + c, fill(c, .09)],
};
/** "kiểu:#màu" → vật liệu (dùng chung giữa các lần dựng). */
const matCache = new Map();
function mat(spec) {
  if (!matCache.has(spec)) {
    const [kind, hex] = spec.split(':'), c = parseInt(hex.replace('#', ''), 16), [key, fn] = (STYLE[kind] || STYLE.cloth)(c);
    matCache.set(spec, kind === 'plate' ? new THREE.MeshPhongMaterial({ map: kTex(key, fn), specular: 0x2c3036, shininess: 22 }) : new THREE.MeshLambertMaterial({ map: kTex(key, fn) }));
  }
  return matCache.get(spec);
}

/** Một tay (side 1 phải, -1 trái) vào parent; trả về { up, lo, hand, pa } như buildArm. fp: { sleeve, cuff, glove } dạng "kiểu:#màu". */
export function buildFpArm(parent, side, fp, dims = BUILTIN_RIG.dims) {
  const A = dims.armA, B = dims.armB, M = { sleeve: mat(fp.sleeve), cuff: mat(fp.cuff || fp.sleeve), glove: mat(fp.glove || fp.cuff || fp.sleeve) };
  const seg = (len, spec) => { const p = new THREE.Group(); parent.add(p); if (spec) sculpt(p, spec, M); p.userData.len = len; return p; };
  const up = seg(A, { sleeve: [[.11, .11, A, 0, 0, A / 2]] }); // bắp tay: góc nhìn thứ nhất ẩn đi, vẫn dựng cho đủ bộ
  // cẳng tay: ống tay áo thon dần về cổ tay, cổ tay áo loe ra, viền mỏng
  const lo = seg(B, {
    sleeve: [[.12, .12, B * .45, 0, 0, B * .24], [.105, .105, B * .4, 0, 0, B * .62]],
    cuff: [[.13, .125, .06, 0, 0, B * .87]],
  });
  // găng: lòng bàn tay, bốn đốt ngón cong quanh cán, ngón cái phía trong, mu bàn tay có tấm che
  const hand = new THREE.Group(); parent.add(hand);
  const fingers = [0, 1, 2, 3].map(i => [.024, .034, .04, (-.036 + i * .024) * side, -.035, .07 - Math.abs(i - 1.5) * .006]);
  sculpt(hand, {
    glove: [[.1, .1, .1, 0, 0, .03], ...fingers, [.032, .036, .055, -.062 * side, -.012, .05], [.104, .026, .07, 0, .056, .035]],
  }, M);
  return { up, lo, hand, pa: 0 };
}

