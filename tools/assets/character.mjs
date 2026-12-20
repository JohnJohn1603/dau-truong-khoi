// Nhân vật GLB, hai kiểu:
//  - khối cứng (rigid): mỗi bộ phận là một mesh gắn vào một nút (khớp) trong model;
//  - da bọc xương (skinned): một lưới bọc quanh khung xương; "bộ phận" là xương, đỉnh thuộc về xương có trọng số lớn nhất.
// Đọc vị trí khớp ở tư thế gốc, đưa model về khung của game (nhìn về -Z, chân chạm y = 0, cao chuẩn), rồi tính số đo rig
// (cùng dạng với hiệp sĩ dựng sẵn: client/src/rig/builtin-knight.js) và hộp va chạm đầu / thân / chân.
import { dropAnimations, inspectGlb, io, measureDoc, pruneOrphans, v3 } from './glb.mjs';

export const STANDARD_HEIGHT = 1.93; // mọi nhân vật cao bằng hiệp sĩ dựng sẵn (quyết định D7)
/** Vai trò bộ phận bắt buộc: tên khoá chuẩn → mô tả cho thông báo lỗi. */
export const PART_ROLES = {
  hips: 'hông / chậu', torso: 'thân (xoay quanh eo)', head: 'đầu (xoay quanh cổ)',
  upperarm_R: 'bắp tay phải', lowerarm_R: 'cẳng tay phải', hand_R: 'bàn tay phải',
  upperarm_L: 'bắp tay trái', lowerarm_L: 'cẳng tay trái', hand_L: 'bàn tay trái',
  upperleg_R: 'đùi phải', lowerleg_R: 'ống chân phải', upperleg_L: 'đùi trái', lowerleg_L: 'ống chân trái',
};
export const CHARACTER_BUDGET = { tris: [3000, 5000], draws: [14, 24], materials: [4, 6], tex: [256, 1024], bytes: [300e3, 600e3], bones: [70, 120] };

/** Đỉnh của lưới skinned ở tư thế gốc (toạ độ thế giới của file): khung bao toàn bộ và khung bao theo từng xương
 *  (mỗi đỉnh tính cho xương có trọng số lớn nhất). */
function skinnedBounds(root) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], per = new Map();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(), skin = node.getSkin(); if (!mesh || !skin) continue;
    const joints = skin.listJoints(), ibm = skin.getInverseBindMatrices();
    const M = joints.map((j, i) => mul4(j.getWorldMatrix(), ibm ? ibm.getElement(i, []) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), jn = prim.getAttribute('JOINTS_0'), wt = prim.getAttribute('WEIGHTS_0');
      if (!pos || !jn || !wt) continue;
      const p = [], j = [], w = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, p); jn.getElement(i, j); wt.getElement(i, w);
        const sum = w[0] + w[1] + w[2] + w[3] || 1, q = [0, 0, 0];
        let best = 0;
        for (let k = 0; k < 4; k++) {
          if (!w[k]) continue;
          const r = apply4(M[j[k]], p); for (let c = 0; c < 3; c++) q[c] += r[c] * w[k] / sum;
          if (w[k] > w[best]) best = k;
        }
        for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], q[c]); max[c] = Math.max(max[c], q[c]); }
        const jt = joints[j[best]]; if (!per.has(jt)) per.set(jt, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], n: 0 });
        const b = per.get(jt); b.n++; for (let c = 0; c < 3; c++) { b.min[c] = Math.min(b.min[c], q[c]); b.max[c] = Math.max(b.max[c], q[c]); }
      }
    }
  }
  // lưới cứng gắn vào xương (mũ, áo choàng, phụ kiện): tính cho xương tổ tiên gần nhất
  const jointSet = new Set(root.listSkins().flatMap(s => s.listJoints()));
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh || node.getSkin()) continue;
    let jt = node.getParentNode(); while (jt && !jointSet.has(jt)) jt = jt.getParentNode();
    const wm = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'); if (!pos) continue;
      const a = pos.getMin([]), b = pos.getMax([]);
      for (let i = 0; i < 8; i++) {
        const q = apply4(wm, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
        for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], q[c]); max[c] = Math.max(max[c], q[c]); }
        if (!jt) continue;
        if (!per.has(jt)) per.set(jt, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], n: 0 });
        const bx = per.get(jt); bx.n++; for (let c = 0; c < 3; c++) { bx.min[c] = Math.min(bx.min[c], q[c]); bx.max[c] = Math.max(bx.max[c], q[c]); }
      }
    }
  }
  return { min, max, per };
}

const apply4 = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
function mul4(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }

/** Đọc model, tìm khớp theo bảng parts, chuẩn hoá. Lỗi đẩy vào rep; trả về dữ liệu cho client hoặc null. */
export async function inspectCharacter(rep, id, file, m) {
  let g;
  try { g = await inspectGlb(file); } catch (e) { rep.error('FORMAT', id, file, `GLB không đọc được: ${e.message.split('\n')[0]}`, 'xuất lại từ Blender dạng glTF 2.0 nhị phân (.glb)'); return null; }
  const root = g.doc.getRoot();
  // "hide": lưới không dùng trong game (vũ khí, khiên đi kèm model...) bị bỏ cùng các nút con; clip chuyển động cũng bỏ
  // (chưa dùng tới giai đoạn 6). Ngân sách tính trên file sau khi bỏ, đúng như file được phát hành.
  const clips = g.animations;
  if (m.hide !== undefined) {
    const names = new Map(root.listNodes().map(n => [n.getName(), n]));
    if (!Array.isArray(m.hide) || m.hide.some(h => typeof h !== 'string')) { rep.error('FORMAT', id, file, '"hide" là danh sách tên nút cần bỏ'); return null; }
    const bad = m.hide.filter(h => !names.has(h));
    if (bad.length) { rep.error('BONE_MAP', id, file, `"hide": không có nút ${bad.map(b => `"${b}"`).join(', ')}`, `các nút có lưới: ${root.listNodes().filter(n => n.getMesh()).map(n => n.getName()).join(', ')}`); return null; }
    const drop = n => { for (const c of n.listChildren()) drop(c); n.dispose(); };
    for (const h of m.hide) drop(names.get(h));
  }
  dropAnimations(g.doc);
  pruneOrphans(g.doc);
  g = { ...g, ...measureDoc(g.doc), bytes: (await io.writeBinary(g.doc)).byteLength };
  const nodes = root.listNodes(), byName = new Map(nodes.map(n => [n.getName(), n]));
  // bảng bộ phận
  if (!m.parts || typeof m.parts !== 'object') { rep.error('BONE_MAP', id, file, 'thiếu "parts": bảng vai trò → tên nút trong model', `các vai trò: ${Object.keys(PART_ROLES).join(', ')}`); return null; }
  const missing = Object.keys(PART_ROLES).filter(r => !m.parts[r]);
  const notFound = Object.entries(m.parts).filter(([, n]) => !byName.has(n));
  const unknownRole = Object.keys(m.parts).filter(r => !PART_ROLES[r]);
  if (missing.length) rep.error('BONE_MAP', id, file, `thiếu vai trò: ${missing.map(r => `${r} (${PART_ROLES[r]})`).join(', ')}`);
  if (unknownRole.length) rep.error('BONE_MAP', id, file, `vai trò lạ: ${unknownRole.join(', ')}`, `các vai trò: ${Object.keys(PART_ROLES).join(', ')}`);
  const skinned = m.rig === 'skinned', skins = root.listSkins();
  const jointNames = skins.length ? skins[0].listJoints().map(j => j.getName()) : [];
  if (notFound.length) rep.error('BONE_MAP', id, file, `không có ${skinned ? 'xương' : 'nút'} tên ${notFound.map(([, n]) => `"${n}"`).join(', ')} trong model`, skinned && jointNames.length ? `các xương có trong file: ${jointNames.join(', ')}` : `các nút có trong file: ${[...byName.keys()].filter(Boolean).join(', ')}`);
  if (missing.length || notFound.length || unknownRole.length) return null;
  if (m.facing !== '+Z' && m.facing !== '-Z') { rep.error('FORMAT', id, file, '"facing" phải là "+Z" hoặc "-Z" (hướng mặt nhân vật trong file)', 'model xuất từ Blender theo chuẩn glTF thường nhìn về +Z'); return null; }
  if (!skinned && g.skins) rep.warn('FORMAT', id, file, 'model có khung xương (skin) nhưng đang nhập kiểu khối cứng: skin bị bỏ qua', 'đổi "rig" thành "skinned" nếu lưới bọc quanh xương');
  if (skinned) {
    if (!skins.length) { rep.error('FORMAT', id, file, '"rig": "skinned" nhưng model không có khung xương (skin)', 'model mỗi bộ phận một mesh thì dùng "rig": "rigid"'); return null; }
    if (skins.length > 1) { rep.error('FORMAT', id, file, `model có ${skins.length} khung xương, chỉ nhận một`, 'gộp các lưới vào cùng một armature trong Blender'); return null; }
    const notJoint = Object.entries(m.parts).filter(([, n]) => !jointNames.includes(n));
    if (notJoint.length) { rep.error('BONE_MAP', id, file, `nút ${notJoint.map(([r, n]) => `"${n}" (${r})`).join(', ')} không phải xương của khung xương`, `các xương có trong file: ${jointNames.join(', ')}`); return null; }
    if (clips) rep.warn('FORMAT', id, file, `model kèm ${clips} clip chuyển động: chưa dùng (giai đoạn 6), đã bỏ khi đóng gói`);
  }
  // ngân sách
  const B = CHARACTER_BUDGET, before = rep.errors.length;
  const budget = (code, v, [w, e], what, hint) => { if (v > e) rep.error(code, id, file, `${what} ${v} vượt giới hạn ${e}`, hint); else if (v > w) rep.warn(code, id, file, `${what} ${v} trên mức khuyên ${w}`, hint); };
  budget('BUDGET_TRIS', g.tris, B.tris, 'số tam giác', 'chọn mẫu low-poly hoặc giảm chi tiết');
  budget('BUDGET_DRAW', g.draws, B.draws, 'số lượt vẽ (mesh × vật liệu)', 'gộp vật liệu');
  budget('BUDGET_DRAW', g.materials, B.materials, 'số vật liệu', 'gộp vật liệu hoặc dùng chung texture');
  budget('BUDGET_SIZE', g.bytes, B.bytes, 'dung lượng (byte)', 'thu nhỏ texture, bỏ animation không dùng');
  for (const t of g.tex) { const s = Math.max(...t.size); if (s > B.tex[1]) rep.error('BUDGET_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px vượt ${B.tex[1]} px`); else if (s > B.tex[0]) rep.warn('STYLE_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px lớn hơn ${B.tex[0]} px`, 'game theo phong cách voxel: texture nhỏ, lọc nearest'); }
  if (skinned) budget('BUDGET_BONES', jointNames.length, B.bones, 'số xương', 'bỏ xương ngón tay / xương phụ không cần');
  if (rep.errors.length > before) return null;
  const sk = skinned ? skinnedBounds(root) : null;
  if (sk) { g.min = sk.min; g.max = sk.max; } // lưới skinned: vị trí thật do xương quyết định, không theo nút chứa lưới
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
  const partNodes = new Set(Object.values(m.parts).map(n => byName.get(n)));
  const grow = (mn, mx, wm, a, b) => { for (let i = 0; i < 8; i++) { const q = apply4(wm, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]); for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], q[j]); mx[j] = Math.max(mx[j], q[j]); } } };
  // skinned: bộ phận = xương đó + các xương con không thuộc vai trò nào (cổ, xương vai, ngón tay... đi theo xương cha)
  const skinnedPart = role => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; let n = 0;
    const walk = nd => { const b = sk.per.get(nd); if (b) { n += b.n; grow(mn, mx, N, b.min, b.max); } for (const c of nd.listChildren()) if (!partNodes.has(c)) walk(c); };
    walk(byName.get(m.parts[role]));
    return n ? { min: mn, max: mx, n } : null;
  };
  const partBox = role => {
    if (sk) return skinnedPart(role);
    const node = byName.get(m.parts[role]), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    const mesh = node.getMesh(); if (!mesh) return null;
    const wm = mul4(N, node.getWorldMatrix());
    for (const p of mesh.listPrimitives()) { const pos = p.getAttribute('POSITION'); if (!pos) continue; const a = pos.getMin([]), b = pos.getMax([]);
      for (let i = 0; i < 8; i++) { const q = apply4(wm, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]); for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], q[j]); mx[j] = Math.max(mx[j], q[j]); } } }
    return { min: mn, max: mx };
  };
  const emptyParts = Object.keys(PART_ROLES).filter(r => r !== 'hips' && (sk ? !skinnedPart(r) : !byName.get(m.parts[r]).getMesh()));
  if (emptyParts.length) rep.warn('BONE_MAP', id, file, `bộ phận không có lưới: ${emptyParts.join(', ')}`, sk ? 'không đỉnh nào bám chủ yếu vào xương đó: kiểm tra bảng parts có trỏ đúng xương không' : 'nút đó sẽ không hiện gì; kiểu khối cứng cần mỗi bộ phận là một mesh');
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
  // nhận cả tỉ lệ chibi (đầu to, chân tay ngắn): client co bộ tư thế hai tay theo vai và độ dài tay của nhân vật
  P('arm', dims.armA + dims.armB, .3, .8, 'độ dài tay (vai → cổ tay)');
  P('hip', dims.hipY, .3, 1.1, 'chiều cao hông');
  P('sh', dims.shX, .15, .36, 'nửa bề rộng vai');
  P('neck', dims.neckY - (dims.torsoY + dims.shY), -.15, .3, 'cổ cao hơn vai');
  const chibi = dims.armA + dims.armB < .5 || dims.hipY < .7;
  if (chibi) rep.warn('PROPORTION', id, file, `tỉ lệ chibi (tay ${(dims.armA + dims.armB).toFixed(2)} m, hông ${dims.hipY.toFixed(2)} m sau khi co về ${STANDARD_HEIGHT} m)`, 'tư thế cầm vũ khí được co theo người; tầm đánh vẫn như mọi nhân vật. Xem kỹ trong Xưởng giáp');
  if (J.upperarm_R[0] <= 0) rep.error('PROPORTION', id, file, 'tay phải nằm bên trái sau khi quay theo "facing"', 'đổi "facing" (+Z ↔ -Z) hoặc tráo upperarm_R / upperarm_L');
  if (rep.errors.length > before) return null;
  const box = (b, j) => b && { hx: +Math.max(Math.abs(b.min[0] - j[0]), Math.abs(b.max[0] - j[0])).toFixed(4), y0: +(b.min[1] - j[1]).toFixed(4), y1: +(b.max[1] - j[1]).toFixed(4), hz: +Math.max(Math.abs(b.min[2] - j[2]), Math.abs(b.max[2] - j[2])).toFixed(4) };
  const headBox = box(hb, J.head) || { hx: .14, y0: -.01, y1: .34, hz: .16 }, torsoBox = box(tb, J.torso) || { hx: .2, y0: -.17, y1: .47, hz: .15 };
  // giáp vai thường nằm chung lưới với thân: giữ hộp thân bên trong khớp vai, nếu không tay luôn bị coi là chạm thân
  torsoBox.hx = +Math.min(torsoBox.hx, dims.shX - .06).toFixed(4);
  // mũ to (chibi) trùm xuống tận vai: hộp đầu bắt đầu trên khớp vai 12 cm (chỗ cho bắp tay giơ ngang), nếu không bắp tay luôn bị coi là chạm đầu
  headBox.y0 = +Math.max(headBox.y0, dims.torsoY + dims.shY + .12 - dims.neckY).toFixed(4);
  const lbx = box(lb, J.lowerleg_R);
  return {
    glb: g, height: +height.toFixed(3), scale: +k.toFixed(4),
    client: { rig: skinned ? 'skinned' : 'rigid', build: chibi ? 'chibi' : 'human', matrix: N, parts: m.parts, joints: J, dims, headBox, torsoBox, legBox: lbx ? { hx: lbx.hx, hz: lbx.hz } : { hx: .16, hz: .13 }, tint: m.tint || null, tab: 0x4b5a78 },
  };
}
