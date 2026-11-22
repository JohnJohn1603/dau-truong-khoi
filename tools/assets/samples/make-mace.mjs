#!/usr/bin/env node
// Tạo model mẫu content/weapons/mace/model.glb: chùy voxel (tài sản của dự án, giấy phép OWN).
// Cố ý dựng như một model tải về: đơn vị cm, nằm dọc trục +Z, tay phải ở z = 0 — để thử bước chuẩn hoá của cổng nhập
// (manifest khai "scale": 0.01 và các điểm gắn theo cm).
//   node tools/assets/samples/make-mace.mjs [đường-dẫn-ra.glb] [--heavy]
//   --heavy: thêm hàng nghìn khối nhỏ (để thử lỗi vượt số tam giác)
import { Document, NodeIO } from '@gltf-transform/core';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const out = process.argv[2] || new URL('../../../content/weapons/mace/model.glb', import.meta.url).pathname;
const heavy = process.argv.includes('--heavy');

// [sx, sy, sz, x, y, z] theo cm, trục +Z là chuôi → mũi
const wood = [
  [4.5, 4.5, 100, 0, 0, 22],     // cán từ z = -28 tới 72
  [5.5, 5.5, 3, 0, 0, -10],      // nút buộc dưới tay trái
  [5.5, 5.5, 3, 0, 0, 8],        // nút buộc trên tay phải
];
const iron = [
  [7, 7, 5, 0, 0, -30],          // núm chuôi
  [9, 9, 22, 0, 0, 81],          // lõi đầu chùy
  [18, 3, 16, 0, 0, 81], [3, 18, 16, 0, 0, 81],             // 4 cánh
  [14, 14, 3, 0, 0, 71], [12, 12, 3, 0, 0, 92.5],          // vành trên, dưới
  [3, 3, 6, 0, 0, 96],           // mũi nhọn
];
if (heavy) for (let i = 0; i < 300; i++) iron.push([1, 1, 1, (i % 10) - 5, ((i / 10) | 0) % 6 - 3, 60 + (i % 7)]);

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
      // thứ tự đỉnh ngược chiều kim đồng hồ khi nhìn từ phía pháp tuyến: kiểm bằng tích có hướng, sai thì đảo
      const P = i => pos.slice((base + i) * 3, (base + i) * 3 + 3), p0 = P(0), p1 = P(1), p2 = P(2);
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const ccw = cr[n] * sgn > 0;
      idx.push(...(ccw ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

const doc = new Document(), buf = doc.createBuffer();
const mesh = doc.createMesh('mace');
for (const [name, color, list] of [['Wood', [0.36, 0.25, 0.15, 1], wood], ['Iron', [0.5, 0.53, 0.56, 1], iron]]) {
  const g = boxes(list);
  const mat = doc.createMaterial(name).setBaseColorFactor(color).setRoughnessFactor(0.8).setMetallicFactor(name === 'Iron' ? 0.4 : 0);
  const prim = doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.pos).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.nor).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(g.idx).setBuffer(buf));
  mesh.addPrimitive(prim);
}
doc.createScene('Scene').addChild(doc.createNode('Mace').setMesh(mesh));
mkdirSync(dirname(out), { recursive: true });
await new NodeIO().write(out, doc);
console.log('đã ghi', out);
