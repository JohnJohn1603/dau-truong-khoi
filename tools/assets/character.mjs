// Nhân vật GLB kiểu khối cứng (rigid): mỗi bộ phận là một mesh gắn vào một nút (khớp) trong model.
// Đọc vị trí khớp ở tư thế gốc, đưa model về khung của game (nhìn về -Z, chân chạm y = 0, cao chuẩn), rồi tính số đo rig
// (cùng dạng với hiệp sĩ dựng sẵn: client/src/rig/builtin-knight.js) và hộp va chạm đầu / thân / chân.
import { inspectGlb, v3 } from './glb.mjs';

export const STANDARD_HEIGHT = 1.93; // mọi nhân vật cao bằng hiệp sĩ dựng sẵn (quyết định D7)
/** Vai trò bộ phận bắt buộc: tên khoá chuẩn → mô tả cho thông báo lỗi. */
export const PART_ROLES = {
  hips: 'hông / chậu', torso: 'thân (xoay quanh eo)', head: 'đầu (xoay quanh cổ)',
  upperarm_R: 'bắp tay phải', lowerarm_R: 'cẳng tay phải', hand_R: 'bàn tay phải',
  upperarm_L: 'bắp tay trái', lowerarm_L: 'cẳng tay trái', hand_L: 'bàn tay trái',
  upperleg_R: 'đùi phải', lowerleg_R: 'ống chân phải', upperleg_L: 'đùi trái', lowerleg_L: 'ống chân trái',
};
export const CHARACTER_BUDGET = { tris: [3000, 5000], draws: [14, 24], materials: [4, 6], tex: [256, 1024], bytes: [300e3, 600e3] };

const apply4 = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
function mul4(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }

/** Đọc model, tìm khớp theo bảng parts, chuẩn hoá. Lỗi đẩy vào rep; trả về dữ liệu cho client hoặc null. */
export async function inspectCharacter(rep, id, file, m) {
  let g;
  try { g = await inspectGlb(file); } catch (e) { rep.error('FORMAT', id, file, `GLB không đọc được: ${e.message.split('\n')[0]}`, 'xuất lại từ Blender dạng glTF 2.0 nhị phân (.glb)'); return null; }
  const root = g.doc.getRoot(), nodes = root.listNodes(), byName = new Map(nodes.map(n => [n.getName(), n]));
  // bảng bộ phận
  if (!m.parts || typeof m.parts !== 'object') { rep.error('BONE_MAP', id, file, 'thiếu "parts": bảng vai trò → tên nút trong model', `các vai trò: ${Object.keys(PART_ROLES).join(', ')}`); return null; }
  const missing = Object.keys(PART_ROLES).filter(r => !m.parts[r]);
  const notFound = Object.entries(m.parts).filter(([, n]) => !byName.has(n));
  const unknownRole = Object.keys(m.parts).filter(r => !PART_ROLES[r]);
  if (missing.length) rep.error('BONE_MAP', id, file, `thiếu vai trò: ${missing.map(r => `${r} (${PART_ROLES[r]})`).join(', ')}`);
  if (unknownRole.length) rep.error('BONE_MAP', id, file, `vai trò lạ: ${unknownRole.join(', ')}`, `các vai trò: ${Object.keys(PART_ROLES).join(', ')}`);
  if (notFound.length) rep.error('BONE_MAP', id, file, `không có nút tên ${notFound.map(([, n]) => `"${n}"`).join(', ')} trong model`, `các nút có trong file: ${[...byName.keys()].filter(Boolean).join(', ')}`);
  if (missing.length || notFound.length || unknownRole.length) return null;
  if (m.facing !== '+Z' && m.facing !== '-Z') { rep.error('FORMAT', id, file, '"facing" phải là "+Z" hoặc "-Z" (hướng mặt nhân vật trong file)', 'model xuất từ Blender theo chuẩn glTF thường nhìn về +Z'); return null; }
  if (g.skins) rep.warn('FORMAT', id, file, 'model có khung xương (skin) nhưng đang nhập kiểu khối cứng: skin bị bỏ qua');
  // ngân sách
  const B = CHARACTER_BUDGET, before = rep.errors.length;
  const budget = (code, v, [w, e], what, hint) => { if (v > e) rep.error(code, id, file, `${what} ${v} vượt giới hạn ${e}`, hint); else if (v > w) rep.warn(code, id, file, `${what} ${v} trên mức khuyên ${w}`, hint); };
  budget('BUDGET_TRIS', g.tris, B.tris, 'số tam giác', 'chọn mẫu low-poly hoặc giảm chi tiết');
  budget('BUDGET_DRAW', g.draws, B.draws, 'số lượt vẽ (mesh × vật liệu)', 'gộp vật liệu');
  budget('BUDGET_DRAW', g.materials, B.materials, 'số vật liệu', 'gộp vật liệu hoặc dùng chung texture');
  budget('BUDGET_SIZE', g.bytes, B.bytes, 'dung lượng (byte)', 'thu nhỏ texture, bỏ animation không dùng');
  for (const t of g.tex) { const s = Math.max(...t.size); if (s > B.tex[1]) rep.error('BUDGET_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px vượt ${B.tex[1]} px`); else if (s > B.tex[0]) rep.warn('STYLE_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px lớn hơn ${B.tex[0]} px`, 'game theo phong cách voxel: texture nhỏ, lọc nearest'); }
  if (rep.errors.length > before) return null;
  // chuẩn hoá: quay về -Z, chân chạm đất, tâm hông ở gốc, cao chuẩn
  const R = m.facing === '+Z' ? [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const raw = n => n.getWorldMatrix().slice(12, 15);
  const hipsR = apply4(R, raw(byName.get(m.parts.hips)));
  const lo = apply4(R, g.min), hi = apply4(R, g.max), minY = Math.min(lo[1], hi[1]), height = Math.abs(hi[1] - lo[1]);
  if (height < 0.3 || height > 30) { rep.error('FORMAT', id, file, `model cao ${height.toFixed(2)} đơn vị: sai đơn vị?`, 'nhân vật người nên cao 1–3 m (hoặc 100–300 nếu tính bằng cm)'); return null; }
  const k = STANDARD_HEIGHT / height;
  const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -hipsR[0], -minY, -hipsR[2], 1], S = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
  const N = mul4(S, mul4(T, R)).map(v => Math.abs(v) < 1e-9 ? 0 : +v.toFixed(6));
  const J = Object.fromEntries(Object.entries(m.parts).map(([role, name]) => [role, apply4(N, raw(byName.get(name))).map(v => +v.toFixed(4))]));
  // hộp bao của từng bộ phận trong khung game (để tính hộp va chạm)
  const partBox = role => {
    const node = byName.get(m.parts[role]), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    const mesh = node.getMesh(); if (!mesh) return null;
    const wm = mul4(N, node.getWorldMatrix());
    for (const p of mesh.listPrimitives()) { const pos = p.getAttribute('POSITION'); if (!pos) continue; const a = pos.getMin([]), b = pos.getMax([]);
      for (let i = 0; i < 8; i++) { const q = apply4(wm, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]); for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], q[j]); mx[j] = Math.max(mx[j], q[j]); } } }
    return { min: mn, max: mx };
  };
  const emptyParts = Object.keys(PART_ROLES).filter(r => r !== 'hips' && !byName.get(m.parts[r]).getMesh());
  if (emptyParts.length) rep.warn('BONE_MAP', id, file, `bộ phận không có lưới: ${emptyParts.join(', ')}`, 'nút đó sẽ không hiện gì; kiểu khối cứng cần mỗi bộ phận là một mesh');
  // số đo rig (khung game: nhìn về -Z, bên phải nhân vật là +X)
  const avg = (a, b) => a.map((v, i) => (v + b[i]) / 2), dist = (a, b) => v3.len(v3.sub(a, b));
  const hip = avg(J.upperleg_L, J.upperleg_R), sh = avg(J.upperarm_L, J.upperarm_R);
  const dims = {
    hipY: +hip[1].toFixed(4),
    thigh: +((dist(J.upperleg_L, J.lowerleg_L) + dist(J.upperleg_R, J.lowerleg_R)) / 2).toFixed(4),
    torsoY: J.torso[1], shX: +((Math.abs(J.upperarm_R[0]) + Math.abs(J.upperarm_L[0])) / 2).toFixed(4),
    shY: +(sh[1] - J.torso[1]).toFixed(4), shFwd: +Math.max(0, -sh[2]).toFixed(4), neckY: J.head[1],
    armA: +((dist(J.upperarm_R, J.lowerarm_R) + dist(J.upperarm_L, J.lowerarm_L)) / 2).toFixed(4),
    armB: +((dist(J.lowerarm_R, J.hand_R) + dist(J.lowerarm_L, J.hand_L)) / 2).toFixed(4),
  };
  dims.shin = +(dims.hipY - dims.thigh).toFixed(4);
  const hb = partBox('head'), tb = partBox('torso'), lb = partBox('lowerleg_R');
  const eye = Array.isArray(m.eye) ? apply4(N, m.eye) : hb ? [0, hb.min[1] + (hb.max[1] - hb.min[1]) * .55, hb.min[2] + .01] : [0, J.head[1] + .2, -.15];
  dims.eyeH = +eye[1].toFixed(4); dims.eyeZ = +eye[2].toFixed(4);
  // tỉ lệ: IK, né thân và bộ tư thế hai tay giả định người có tỉ lệ gần hiệp sĩ chuẩn
  const P = (name, v, lo2, hi2, what) => { if (v < lo2 || v > hi2) rep.error('PROPORTION', id, file, `${what} = ${v.toFixed(2)} m (sau khi co về cao ${STANDARD_HEIGHT} m) ngoài khoảng ${lo2}–${hi2} m`, 'kiểm tra bảng parts có trỏ đúng nút không; nhân vật quá khác tỉ lệ người thường chưa dùng được'); };
  P('arm', dims.armA + dims.armB, .5, .8, 'độ dài tay (vai → cổ tay)');
  P('hip', dims.hipY, .75, 1.1, 'chiều cao hông');
  P('sh', dims.shX, .15, .36, 'nửa bề rộng vai');
  P('neck', dims.neckY - (dims.torsoY + dims.shY), -.15, .3, 'cổ cao hơn vai');
  if (J.upperarm_R[0] <= 0) rep.error('PROPORTION', id, file, 'tay phải nằm bên trái sau khi quay theo "facing"', 'đổi "facing" (+Z ↔ -Z) hoặc tráo upperarm_R / upperarm_L');
  if (rep.errors.length > before) return null;
  const box = (b, j) => b && { hx: +Math.max(Math.abs(b.min[0] - j[0]), Math.abs(b.max[0] - j[0])).toFixed(4), y0: +(b.min[1] - j[1]).toFixed(4), y1: +(b.max[1] - j[1]).toFixed(4), hz: +Math.max(Math.abs(b.min[2] - j[2]), Math.abs(b.max[2] - j[2])).toFixed(4) };
  const headBox = box(hb, J.head) || { hx: .14, y0: -.01, y1: .34, hz: .16 }, torsoBox = box(tb, J.torso) || { hx: .2, y0: -.17, y1: .47, hz: .15 };
  // giáp vai thường nằm chung lưới với thân: giữ hộp thân bên trong khớp vai, nếu không tay luôn bị coi là chạm thân
  torsoBox.hx = +Math.min(torsoBox.hx, dims.shX - .06).toFixed(4);
  const lbx = box(lb, J.lowerleg_R);
  return {
    glb: g, height: +height.toFixed(3), scale: +k.toFixed(4),
    client: { rig: 'rigid', matrix: N, parts: m.parts, joints: J, dims, headBox, torsoBox, legBox: lbx ? { hx: lbx.hx, hz: lbx.hz } : { hx: .16, hz: .13 }, tint: m.tint || null, tab: 0x4b5a78 },
  };
}
