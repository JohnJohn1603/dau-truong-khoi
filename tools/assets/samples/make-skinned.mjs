#!/usr/bin/env node
// Tạo model mẫu content/characters/bone-guard/model.glb: "Vệ Binh" kiểu da bọc xương (skinned, tài sản của dự án, giấy phép OWN).
// Cố ý dựng giống một model tải về: một lưới duy nhất bọc quanh khung xương đặt tên theo kiểu Mixamo ("mixamorig:Hips"...),
// có cả xương phụ không dùng tới (Spine1, Spine2, Neck, Shoulder, Foot), nhìn về +Z, cao 1,82 m — để thử bảng xương mẫu
// (preset "mixamo"), bước chuẩn hoá và việc các xương phụ đi theo xương cha.
//   node tools/assets/samples/make-skinned.mjs [đường-dẫn-ra.glb]
import { Document, NodeIO } from '@gltf-transform/core';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const out = process.argv[2] || new URL('../../../content/characters/bone-guard/model.glb', import.meta.url).pathname;
const doc = new Document(), buf = doc.createBuffer();

// khung xương: tên, cha, vị trí (thế giới, tư thế gốc). Nhìn về +Z nên bên phải nhân vật ở -x.
const P = 'mixamorig:';
const BONES = [
  ['Hips', null, [0, .95, 0]], ['Spine', 'Hips', [0, .98, 0]], ['Spine1', 'Spine', [0, 1.14, 0]], ['Spine2', 'Spine1', [0, 1.26, 0]],
  ['Neck', 'Spine2', [0, 1.45, 0]], ['Head', 'Neck', [0, 1.51, 0]],
];
for (const [s, x] of [['Right', -1], ['Left', 1]]) BONES.push(
  [`${s}Shoulder`, 'Spine2', [x * .09, 1.37, 0]], [`${s}Arm`, `${s}Shoulder`, [x * .24, 1.37, .04]],
  [`${s}ForeArm`, `${s}Arm`, [x * .24, 1.07, .04]], [`${s}Hand`, `${s}ForeArm`, [x * .24, .79, .04]],
  [`${s}UpLeg`, 'Hips', [x * .1, .92, 0]], [`${s}Leg`, `${s}UpLeg`, [x * .1, .5, 0]], [`${s}Foot`, `${s}Leg`, [x * .1, .08, 0]],
);
const node = new Map(), world = new Map();
for (const [name, parent, w] of BONES) {
  const n = doc.createNode(P + name), pw = parent ? world.get(parent) : [0, 0, 0];
  n.setTranslation([w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]]);
  if (parent) node.get(parent).addChild(n);
  node.set(name, n); world.set(name, w);
}
const joints = BONES.map(b => b[0]), jIndex = n => joints.indexOf(n);

const MAT = {
  Cloth: doc.createMaterial('Cloth').setBaseColorFactor([.45, .2, .18, 1]).setRoughnessFactor(.9),
  Iron: doc.createMaterial('Iron').setBaseColorFactor([.5, .53, .57, 1]).setRoughnessFactor(.6).setMetallicFactor(.5),
  Skin: doc.createMaterial('Skin').setBaseColorFactor([.8, .6, .46, 1]).setRoughnessFactor(.9),
  Leather: doc.createMaterial('Leather').setBaseColorFactor([.3, .21, .13, 1]).setRoughnessFactor(.9),
};
// [xương, vật liệu, sx, sy, sz, x, y, z] — hộp theo toạ độ thế giới ở tư thế gốc, mỗi hộp bám trọn một xương
const B = [
  ['Hips', 'Leather', .34, .09, .22, 0, .95, 0], ['Hips', 'Cloth', .32, .14, .2, 0, .85, 0],
  ['Spine', 'Cloth', .32, .14, .19, 0, 1.07, 0], ['Spine1', 'Cloth', .34, .14, .2, 0, 1.19, 0],
  ['Spine1', 'Cloth', .24, .36, .02, 0, 1.0, .11], // vạt áo trước
  ['Spine2', 'Iron', .38, .2, .21, 0, 1.33, 0], ['Spine2', 'Iron', .28, .16, .03, 0, 1.3, .115],
  ['Neck', 'Skin', .1, .08, .1, 0, 1.48, 0],
  ['Head', 'Skin', .22, .23, .22, 0, 1.62, 0], ['Head', 'Iron', .25, .11, .25, 0, 1.72, 0], ['Head', 'Iron', .23, .035, .03, 0, 1.63, .115],
  ['Head', 'Cloth', .04, .07, .2, 0, 1.8, 0], // chỏm mũ, đổi theo màu áo
];
for (const [s, x] of [['Right', -1], ['Left', 1]]) B.push(
  [`${s}Shoulder`, 'Iron', .14, .09, .2, x * .245, 1.42, .03],
  [`${s}Arm`, 'Cloth', .1, .3, .1, x * .24, 1.22, .04], [`${s}ForeArm`, 'Iron', .095, .28, .095, x * .24, .93, .04],
  [`${s}Hand`, 'Leather', .09, .1, .08, x * .24, .74, .04],
  [`${s}UpLeg`, 'Cloth', .14, .42, .15, x * .1, .71, 0], [`${s}Leg`, 'Leather', .13, .38, .15, x * .1, .3, 0],
  [`${s}Foot`, 'Leather', .13, .08, .24, x * .1, .04, .04],
);

const FACES = [[0, 1, 2, -1], [0, 1, 2, 1], [1, 2, 0, -1], [1, 2, 0, 1], [2, 0, 1, -1], [2, 0, 1, 1]];
const mesh = doc.createMesh('Body');
for (const mat of Object.keys(MAT)) {
  const pos = [], nor = [], jn = [], wt = [], idx = [];
  for (const [bone, m, sx, sy, sz, cx, cy, cz] of B) {
    if (m !== mat) continue;
    const h = [sx / 2, sy / 2, sz / 2], c = [cx, cy, cz], j = jIndex(bone);
    for (const [a, b, n, sgn] of FACES) {
      const base = pos.length / 3, quad = [];
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[n] = c[n] + sgn * h[n]; p[a] = c[a] + u * h[a]; p[b] = c[b] + v * h[b];
        pos.push(...p); quad.push(p); const q = [0, 0, 0]; q[n] = sgn; nor.push(...q); jn.push(j, 0, 0, 0); wt.push(1, 0, 0, 0);
      }
      const e1 = quad[1].map((v, i) => v - quad[0][i]), e2 = quad[2].map((v, i) => v - quad[0][i]);
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      idx.push(...(cr[n] * sgn > 0 ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
    }
  }
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  mesh.addPrimitive(doc.createPrimitive().setMaterial(MAT[mat])
    .setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(jn))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(wt)))
    .setIndices(acc('SCALAR', new Uint16Array(idx))));
}
// ma trận nghịch đảo tư thế gốc: xương chỉ tịnh tiến nên là dịch ngược vị trí thế giới
const ibm = new Float32Array(joints.length * 16);
joints.forEach((n, i) => { const w = world.get(n); ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -w[0], -w[1], -w[2], 1], i * 16); });
const skin = doc.createSkin('Armature').setSkeleton(node.get('Hips'))
  .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf));
for (const n of joints) skin.addJoint(node.get(n));
const body = doc.createNode('Body').setMesh(mesh).setSkin(skin);
doc.createScene('Scene').addChild(node.get('Hips')).addChild(body);
mkdirSync(dirname(out), { recursive: true });
await new NodeIO().write(out, doc);
console.log('đã ghi', out);
