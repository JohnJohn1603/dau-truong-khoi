// Đọc, đo và chuẩn hoá model GLB của vũ khí (thư viện @gltf-transform/core, chạy được trên Node 18+).
import { NodeIO } from '@gltf-transform/core';
import { statSync } from 'node:fs';

export const io = new NodeIO();

/** Ngân sách vũ khí: [cảnh báo, lỗi]. Xem docs/asset-import-plan.md mục 4. */
export const WEAPON_BUDGET = { tris: [800, 2000], draws: [2, 4], materials: [2, 4], tex: [256, 1024], bytes: [200e3, 600e3] };
/** Độ dài (chuôi → mũi, mét, trước tỉ lệ vũ khí của rig) của hai vũ khí voxel dựng sẵn, dùng cho kiểm tra tầm với. */
export const BUILTIN_LENGTH = { sword: 1.16, axe: 0.99, spear: 1.85, shield: 0.85, dual: 0.75, dagger: 0.5 };
/** Điểm tay trái của vũ khí dựng sẵn (cục bộ, trước tỉ lệ). Vũ khí hai tay: trên chuôi, dưới tay phải.
 *  Khiên / song đao: chỗ nắm khiên hoặc chuôi lưỡi thứ hai, lệch khỏi trục. Dao găm: tay trái đỡ núm chuôi. */
export const BUILTIN_GRIP_L = { sword: [0, -0.18, 0], axe: [0, -0.18, 0], spear: [0, -0.4, 0], shield: [0, -0.06, 0.13], dual: [0, -0.04, 0.17], dagger: [0, -0.12, 0] };

const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
export { v3 };

function mul4(a, b) { // column-major 4×4
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
const apply4 = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);

/** Ma trận đưa model về khung của vũ khí trong game: mét, tay phải ở gốc, chuôi → mũi theo +Y. */
export function weaponMatrix(s) {
  const { grip_R: g, tip } = s.sockets, k = s.scale ?? 1;
  const d = v3.norm(v3.sub(tip, g)), y = [0, 1, 0];
  // quay d về +Y (Rodrigues); d ngược hẳn +Y thì lật quanh X
  let R;
  const c = v3.dot(d, y);
  if (c < -0.9999) R = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1];
  else {
    const a = v3.cross(d, y), f = 1 / (1 + c);
    const r00 = 1 - (a[1] * a[1] + a[2] * a[2]) * f, r01 = -a[2] + a[0] * a[1] * f, r02 = a[1] + a[0] * a[2] * f;
    const r10 = a[2] + a[0] * a[1] * f, r11 = 1 - (a[0] * a[0] + a[2] * a[2]) * f, r12 = -a[0] + a[1] * a[2] * f;
    const r20 = -a[1] + a[0] * a[2] * f, r21 = a[0] + a[1] * a[2] * f, r22 = 1 - (a[0] * a[0] + a[1] * a[1]) * f;
    R = [r00, r10, r20, 0, r01, r11, r21, 0, r02, r12, r22, 0, 0, 0, 0, 1];
  }
  // xoay quanh trục chuôi (độ) để mặt lưỡi nằm đúng hướng: cạnh lưỡi kiếm / lưỡi rìu hướng về phía trước (-Z) khi cầm
  const rr = (s.roll ?? 0) * Math.PI / 180, cr = Math.cos(rr), sr = Math.sin(rr);
  const Ry = [cr, 0, -sr, 0, 0, 1, 0, 0, sr, 0, cr, 0, 0, 0, 0, 1];
  const S = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1], T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -g[0], -g[1], -g[2], 1];
  const m = mul4(S, mul4(Ry, mul4(R, T))).map(v => Math.abs(v) < 1e-9 ? 0 : +v.toFixed(6));
  return { matrix: m, gripL: apply4(m, s.sockets.grip_L).map(v => +v.toFixed(4)), tip: apply4(m, tip).map(v => +v.toFixed(4)) };
}

/** Số đo của một tài liệu glTF đã đọc: tam giác, lượt vẽ, vật liệu, texture, khung bao (theo nút chứa lưới). */
export function measureDoc(doc) {
  const root = doc.getRoot();
  let tris = 0, draws = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const wm = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      draws++;
      const pos = prim.getAttribute('POSITION'); if (!pos) continue;
      const idx = prim.getIndices(), mode = prim.getMode();
      const n = idx ? idx.getCount() : pos.getCount();
      tris += mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0;
      const a = pos.getMin([]), b = pos.getMax([]);
      for (let i = 0; i < 8; i++) {
        const p = apply4(wm, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
        for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], p[j]); max[j] = Math.max(max[j], p[j]); }
      }
    }
  }
  const tex = root.listTextures().map(t => ({ name: t.getName() || t.getURI() || '(không tên)', size: t.getSize() || [0, 0] }));
  return { tris: Math.round(tris), draws, materials: root.listMaterials().length, tex, skins: root.listSkins().length, animations: root.listAnimations().length, min, max };
}

/** Đọc GLB, trả về số đo; lỗi đọc thì ném. */
export async function inspectGlb(file) {
  const doc = await io.read(file);
  return { doc, ...measureDoc(doc), bytes: statSync(file).size };
}

/** Bỏ mọi clip chuyển động, kể cả kênh và bộ lấy mẫu (nếu chỉ xoá clip, dữ liệu khung hình vẫn bị giữ lại). */
/** Bỏ clip chuyển động; `keep`: tên các clip giữ lại (khai báo ở "clips" của nhân vật). */
export function dropAnimations(doc, keep = null) {
  for (const a of doc.getRoot().listAnimations()) {
    if (keep && keep.has(a.getName())) { for (const c of a.listChannels()) if (!c.getTargetNode()) c.dispose(); continue; } // kênh trỏ vào nút đã ẩn
    for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
}

/** Làm gọn clip đã giữ: bỏ kênh của nút ngoài khung xương (xương điều khiển IK của Blender) và kênh không đổi so với tư thế gốc
 *  (sai số `eps`), lưu góc quay bằng số nguyên 16 bit. Chuyển động nhìn không khác, file nhỏ đi nhiều. */
export function slimClips(doc, eps = 1.5e-3) {
  const root = doc.getRoot(), joints = new Set(root.listSkins().flatMap(s => s.listJoints()));
  for (const a of root.listAnimations()) for (const c of a.listChannels()) {
    const node = c.getTargetNode(), path = c.getTargetPath(), smp = c.getSampler();
    if (!node || (joints.size && !joints.has(node))) { c.dispose(); continue; }
    const outA = smp.getOutput(), n = outA.getCount(), sz = outA.getElementSize();
    const vals = []; for (let i = 0; i < n; i++) vals.push(outA.getElement(i, []));
    const rest = path === 'rotation' ? node.getRotation() : path === 'translation' ? node.getTranslation() : path === 'scale' ? node.getScale() : null;
    const same = (a, b) => { let d = 0, dn = 0; for (let k = 0; k < sz; k++) { d = Math.max(d, Math.abs(a[k] - b[k])); dn = Math.max(dn, Math.abs(a[k] + b[k])); } return path === 'rotation' ? Math.min(d, dn) < eps : d < eps; };
    if (rest && smp.getInterpolation() !== 'CUBICSPLINE' && vals.every(v => same(v, rest))) { c.dispose(); continue; }
    // góc quay lưu bằng số nguyên 16 bit chuẩn hoá (glTF cho phép, three.js đọc được): sai số ~0,003°, nhẹ bằng nửa số thực.
    // Giữ nguyên mốc thời gian (một accessor dùng chung cho cả clip): tỉa khung riêng từng kênh lại sinh hàng nghìn accessor, JSON còn nặng hơn
    if (path === 'rotation' && outA.getComponentType() === 5126)
      smp.setOutput(doc.createAccessor().setType('VEC4').setArray(new Int16Array(vals.flatMap(v => v.map(x => Math.round(Math.max(-1, Math.min(1, x)) * 32767))))).setNormalized(true).setBuffer(outA.getBuffer()));
  }
  for (const a of root.listAnimations()) { if (!a.listChannels().length) a.dispose(); for (const s of a.listSamplers()) if (!s.listParents().some(p => p !== a)) s.dispose(); }
}

/** Bỏ dữ liệu không còn ai dùng (accessor của clip đã xoá, lưới đã ẩn, vật liệu / texture mồ côi). */
export function pruneOrphans(doc) {
  const root = doc.getRoot(), orphan = o => o.listParents().every(p => p === root);
  for (const m of root.listMeshes()) if (orphan(m)) m.dispose();
  for (const a of root.listAccessors()) if (orphan(a)) a.dispose();
  for (const m of root.listMaterials()) if (orphan(m)) m.dispose();
  for (const t of root.listTextures()) if (orphan(t)) t.dispose();
}

/** Làm gọn lưới có xương: trọng số xương lưu bằng số nguyên 8 bit chuẩn hoá, toạ độ texture (nếu nằm trong 0..1) bằng 16 bit.
 *  Cả hai đều là dạng chuẩn của glTF 2.0 (không cần extension); nhìn không khác, lưới nhẹ đi ~30%. */
export function slimMesh(doc) {
  const done = new Map();
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const w = p.getAttribute('WEIGHTS_0');
    if (w && w.getComponentType() === 5126) {
      let q = done.get(w);
      if (!q) {
        const n = w.getCount(), out = new Uint8Array(n * 4), v = [];
        for (let i = 0; i < n; i++) { w.getElement(i, v); const s = v.reduce((a, b) => a + b, 0) || 1; const b = v.map(x => Math.round(x / s * 255)); let k = b.indexOf(Math.max(...b)); b[k] += 255 - b.reduce((a, c) => a + c, 0); out.set(b, i * 4); }
        q = doc.createAccessor().setType('VEC4').setArray(out).setNormalized(true).setBuffer(w.getBuffer()); done.set(w, q);
      }
      p.setAttribute('WEIGHTS_0', q);
    }
    const t = p.getAttribute('TEXCOORD_0');
    if (t && t.getComponentType() === 5126) {
      const arr = t.getArray(); if (arr.some(x => x < 0 || x > 1)) continue;
      let q = done.get(t);
      if (!q) { q = doc.createAccessor().setType('VEC2').setArray(Uint16Array.from(arr, x => Math.round(x * 65535))).setNormalized(true).setBuffer(t.getBuffer()); done.set(t, q); }
      p.setAttribute('TEXCOORD_0', q);
    }
  }
}

export async function packGlb(doc, { keepSkin = false, keepClips = false } = {}) {
  const root = doc.getRoot();
  if (keepSkin) slimMesh(doc);
  if (!keepClips) dropAnimations(doc);
  if (!keepSkin) for (const s of root.listSkins()) s.dispose();
  for (const c of root.listCameras()) c.dispose();
  pruneOrphans(doc);
  return io.writeBinary(doc);
}
