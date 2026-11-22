#!/usr/bin/env node
// Tạo model mẫu content/characters/blocky-guard/model.glb: "Lính Khối" kiểu khối cứng (tài sản của dự án, giấy phép OWN).
// Cố ý dựng như một model khối tải về: mỗi bộ phận là một nút riêng (khớp ở gốc nút), nhìn về +Z (chuẩn glTF),
// cao 1,8 m — để thử bước chuẩn hoá (quay về -Z, co về 1,93 m) và bảng parts của cổng nhập.
//   node tools/assets/samples/make-blocky.mjs [đường-dẫn-ra.glb]
import { Document, NodeIO } from '@gltf-transform/core';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const out = process.argv[2] || new URL('../../../content/characters/blocky-guard/model.glb', import.meta.url).pathname;

function boxes(list) {
  const pos = [], nor = [], idx = [];
  const faces = [[0, 1, 2, -1], [0, 1, 2, 1], [1, 2, 0, -1], [1, 2, 0, 1], [2, 0, 1, -1], [2, 0, 1, 1]];
  for (const [sx, sy, sz, cx, cy, cz] of list) {
    const h = [sx / 2, sy / 2, sz / 2], c = [cx, cy, cz];
    for (const [a, b, n, sgn] of faces) {
      const base = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[n] = c[n] + sgn * h[n]; p[a] = c[a] + u * h[a]; p[b] = c[b] + v * h[b];
        pos.push(...p); const q = [0, 0, 0]; q[n] = sgn; nor.push(...q);
      }
      const P = i => pos.slice((base + i) * 3, (base + i) * 3 + 3), p0 = P(0), p1 = P(1), p2 = P(2);
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      idx.push(...(cr[n] * sgn > 0 ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

const doc = new Document(), buf = doc.createBuffer();
const MAT = {
  Cloth: doc.createMaterial('Cloth').setBaseColorFactor([.29, .35, .47, 1]).setRoughnessFactor(.9),
  Iron: doc.createMaterial('Iron').setBaseColorFactor([.52, .55, .58, 1]).setRoughnessFactor(.6).setMetallicFactor(.5),
  Skin: doc.createMaterial('Skin').setBaseColorFactor([.86, .66, .5, 1]).setRoughnessFactor(.9),
  Leather: doc.createMaterial('Leather').setBaseColorFactor([.35, .24, .15, 1]).setRoughnessFactor(.9),
};
function part(name, t, spec) {
  const node = doc.createNode(name).setTranslation(t);
  if (spec) {
    const mesh = doc.createMesh(name);
    for (const [mat, list] of Object.entries(spec)) {
      const g = boxes(list);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(MAT[mat])
        .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.pos).setBuffer(buf))
        .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.nor).setBuffer(buf))
        .setIndices(doc.createAccessor().setType('SCALAR').setArray(g.idx).setBuffer(buf)));
    }
    node.setMesh(mesh);
  }
  return node;
}
// [sx, sy, sz, x, y, z] mét, toạ độ cục bộ của nút; nhìn về +Z nên mặt trước ở +z, bên phải nhân vật ở -x
const hips = part('Hips', [0, .86, 0], { Leather: [[.34, .1, .22, 0, 0, 0]], Cloth: [[.32, .12, .2, 0, -.09, 0]] });
const torso = part('Torso', [0, .06, 0], { Cloth: [[.38, .46, .24, 0, .22, 0]], Iron: [[.34, .3, .04, 0, .26, .13], [.12, .08, .22, -.2, .44, 0], [.12, .08, .22, .2, .44, 0]] });
const head = part('Head', [0, .56, 0], { Skin: [[.24, .26, .24, 0, .14, 0]], Iron: [[.27, .12, .27, 0, .29, 0], [.04, .1, .03, 0, .16, .13]] });
hips.addChild(torso); torso.addChild(head);
for (const [s, side] of [[-1, 'R'], [1, 'L']]) {
  const ua = part(`UpperArm.${side}`, [s * .24, .44, 0], { Cloth: [[.1, .29, .1, s * .005, -.145, 0]] });
  const la = part(`LowerArm.${side}`, [s * .01, -.29, 0], { Iron: [[.095, .27, .095, 0, -.135, 0]] });
  const hd = part(`Hand.${side}`, [0, -.27, 0], { Skin: [[.09, .1, .08, 0, -.05, 0]] });
  torso.addChild(ua); ua.addChild(la); la.addChild(hd);
  const ul = part(`UpperLeg.${side}`, [s * .1, -.02, 0], { Cloth: [[.14, .42, .15, 0, -.21, 0]] });
  const ll = part(`LowerLeg.${side}`, [0, -.42, 0], { Leather: [[.13, .42, .15, 0, -.21, 0], [.13, .06, .08, 0, -.39, .1]] });
  hips.addChild(ul); ul.addChild(ll);
}
doc.createScene('Scene').addChild(hips);
mkdirSync(dirname(out), { recursive: true });
await new NodeIO().write(out, doc);
console.log('đã ghi', out);
