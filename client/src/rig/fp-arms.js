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
  // cẳng tay: ống tay áo thon dần về cổ tay, cổ tay áo kết thúc trước nắm tay (cuối đoạn là tâm nắm tay trên cán)
  const lo = seg(B, {
    sleeve: [[.11, .11, B * .42, 0, 0, B * .22], [.095, .095, B * .36, 0, 0, B * .58]],
    cuff: [[.115, .11, .05, 0, 0, B * .78]],
  });
  // nắm tay dựng trong khung vũ khí (models.js xoay bàn tay theo vũ khí): cán chạy dọc +Y qua tâm.
  // Cẳng tay đi vào từ phía +Z nên camera thấy mu bàn tay (+Z) và mặt trong (-X với tay phải): mu có tấm che,
  // bốn đầu ngón cuộn ra mặt trong, đốt ngón ở mặt trước (-Z), ngón cái dọc cán phía trong
  const hand = new THREE.Group(); parent.add(hand);
  const rows = [.036, .012, -.012, -.036], x = -side; // x: mặt trong của bàn tay
  sculpt(hand, {
    glove: [
      [.084, .1, .078, 0, 0, .012],                                                  // lòng + mu bàn tay ôm quanh cán
      ...rows.map((y, i) => [.07, .021, .024, .004 * side, y, -.036 - (i === 1 || i === 2 ? .003 : 0)]), // đốt ngón mặt trước
      ...rows.map((y, i) => [.022, .021, .046, x * .047, y, -.014 + (i === 3 ? .006 : 0)]),         // đầu ngón cuộn vào trong
      [.024, .056, .026, x * .046, .052, .026],                                     // ngón cái dọc cán
    ],
    cuff: [[.062, .078, .014, .008 * side, -.002, .054]],                           // tấm che mu bàn tay
  }, M);
  return { up, lo, hand, pa: 0, grip: true }; // grip: models.js xoay bàn tay theo vũ khí thay vì theo cẳng tay
}

