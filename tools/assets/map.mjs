// Map dựng bằng MagicaVoxel: đọc .vox, kiểm tra, sinh lưới va chạm cho lõi và danh sách khối cho client.
//
// Quy ước (xem docs/maps.md):
//   - Lớp Z thấp nhất (hoặc "ground") là sàn; mặt trên của sàn là mặt đất nơi người đứng (y = 0).
//   - Khối nằm từ sàn lên tới ngang đầu (≈ 1,9 m) chặn đường đi, trừ màu trong "pass" (cỏ cao, cờ...).
//   - Màu đánh dấu ("markers") không vẽ thành khối: "spawn" = chỗ xuất phát (mỗi cụm khối liền nhau là một chỗ),
//     "duel" (tuỳ chọn) = đúng 2 chỗ cho tay đôi, "torch" = đuốc (que + lửa + ánh sáng).
//   - "materials" gán màu cho texture voxel có sẵn (cỏ, cát, gạch...); màu khác vẽ đúng màu đó.
//   - Địa hình cao thấp (tuỳ chọn, cần "voxel": 1): khối màu trong "floor" đứng lên được (bệ, bậc 1 m), khối màu trong "slab"
//     là khối nửa cao 0,5 m (bậc thang). Chồng các khối này từ mặt đất lên thành mặt đất cao hơn; màu khác vẫn chặn như tường.
// Toạ độ: X của MagicaVoxel → x, Z → lên, Y (ra trước) → −z. Ô (cx, cy, cz) là hộp [c·s, (c + 1)·s], s = "voxel" mét.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readVox } from './vox.mjs';

export const MAP_MATERIALS = ['grass', 'sand', 'dirt', 'cobble', 'brick', 'stone', 'log', 'leaves']; // texture voxel trong client/src/world.js
export const MAP_SKIES = ['dusk', 'day', 'mist'];
export const MAP_PLANES = ['meadow'];  // nền vô tận quanh map
export const ROOM_SIZE = 5;            // khớp ROOM_SIZE trong shared/src/rooms.ts: phòng đông nhất cần chừng ấy chỗ xuất phát
export const BODY_H = 1.9;             // khối thấp hơn mức này (tính từ mặt đất) thì chặn người
export const MAP_BUDGET = { voxels: [120e3, 250e3], torches: [8, 16], area: [40, 6000] }; // [cảnh báo, lỗi]; area: m² đi được
const HEX = /^#[0-9a-f]{6}$/;

/** Kiểm tra manifest + .vox của một map. Trả về { data (cho lõi), visual (cho client), stats } hoặc null khi có lỗi. */
export function inspectMap(rep, id, dir, m) {
  const mFile = join(dir, 'manifest.json'), file = join(dir, m.file);
  if (!existsSync(file)) { rep.error('MAP_FILE', id, file, `thiếu file ${m.file}`, 'lưu map từ MagicaVoxel (File → Save) vào thư mục này'); return null; }
  let vox;
  try { vox = readVox(readFileSync(file)); } catch (e) { rep.error('MAP_FILE', id, file, e.message); return null; }
  for (const w of vox.warnings) rep.warn('MAP_FILE', id, file, w);
  const s = m.voxel, colorOf = v => vox.palette[v[3] - 1];
  const used = new Set(vox.voxels.map(colorOf));
  const mk = m.markers || {}, pass = new Set(m.pass || []), mats = m.materials || {};
  for (const [what, hex] of [...Object.entries(mk).map(([k, v]) => [`markers.${k}`, v]), ...[...pass].map(h => ['pass', h]), ...(m.floor || []).map(h => ['floor', h]), ...(m.slab || []).map(h => ['slab', h]), ...Object.keys(mats).map(h => [`materials`, h])])
    if (!used.has(hex)) rep.warn('MAP_COLOR', id, mFile, `${what}: màu ${hex} không có khối nào trong map`, 'chép đúng mã màu từ bảng màu của MagicaVoxel (ô Color, dạng #rrggbb, chữ thường)');
  const markerOf = new Map(Object.entries(mk).map(([k, v]) => [v, k]));
  const floorC = new Set(m.floor || []), slabC = new Set(m.slab || []), terrain = floorC.size + slabC.size > 0;
  if (terrain && s !== 1) { rep.error('MAP_TERRAIN', id, mFile, `"floor" / "slab" cần "voxel": 1 (đang là ${s})`, 'bậc thang tính theo nửa khối 0,5 m'); return null; }

  // ô hoá
  const g = m.ground ?? Math.min(...vox.voxels.map(v => v[2]));
  const solid = new Map(), cells = [], markers = { spawn: [], duel: [], torch: [] };
  const key = (x, y, z) => `${x},${y},${z}`;
  for (const v of vox.voxels) {
    const c = [v[0], v[2] - g - 1, -v[1] - 1], hex = colorOf(v), mark = markerOf.get(hex);
    if (mark) { markers[mark].push(c); continue; }
    if (!slabC.has(hex)) solid.set(key(...c), true); // khối nửa không che kín mặt khối bên cạnh
    cells.push({ c, hex, block: !pass.has(hex) });
  }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const { c } of cells) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); z0 = Math.min(z0, c[2]); z1 = Math.max(z1, c[2]); }
  const w = x1 - x0 + 1, h = z1 - z0 + 1;
  // từng cột: chồng khối floor / slab từ mặt đất lên là mặt đất mới (lv: số nửa mét); khối nào thấp hơn đầu người đứng trên đó thì chặn
  const blocked = new Uint8Array(w * h), floor = new Uint8Array(w * h), lv = new Uint8Array(w * h), cols = new Map();
  for (const { c, hex, block } of cells) {
    const i = (c[2] - z0) * w + (c[0] - x0);
    if (c[1] === -1) floor[i] = 1;
    if (block && c[1] >= 0) (cols.get(i) || cols.set(i, new Map()).get(i)).set(c[1], hex);
  }
  for (const [i, ys] of cols) {
    let y = 0, L = 0;
    while (terrain && ys.has(y) && (floorC.has(ys.get(y)) || slabC.has(ys.get(y)))) { const half = slabC.has(ys.get(y)); L += half ? 1 : 2; y++; if (half) break; }
    const head = L * .5 + BODY_H;
    if ([...ys.keys()].some(yy => yy >= y && yy * s < head)) blocked[i] = 1;
    else if (L) { lv[i] = L; floor[i] = 1; }
  }

  // chỗ xuất phát: mỗi cụm ô liền nhau (nhìn từ trên xuống) là một chỗ, đặt ở tâm cụm
  const pads = list => {
    const left = new Set(list.map(c => `${c[0]},${c[2]}`)), out = [];
    for (const c of list) {
      const k0 = `${c[0]},${c[2]}`; if (!left.has(k0)) continue;
      left.delete(k0); const q = [[c[0], c[2]]], grp = [];
      while (q.length) { const [x, z] = q.pop(); grp.push([x, z]); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${z + dz}`; if (left.has(k)) { left.delete(k); q.push([x + dx, z + dz]); } } }
      const cx = grp.reduce((a, p) => a + p[0] + .5, 0) / grp.length, cz = grp.reduce((a, p) => a + p[1] + .5, 0) / grp.length;
      out.push({ at: [round3(cx * s), round3(cz * s)], cells: grp });
    }
    return out.sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
  };
  const spawn = pads(markers.spawn), duel = pads(markers.duel);
  const errs = rep.errors.length;
  if (spawn.length < ROOM_SIZE) rep.error('MAP_SPAWN', id, file, `có ${spawn.length} chỗ xuất phát (màu ${mk.spawn}), cần ít nhất ${ROOM_SIZE}`, `phòng đông nhất có ${ROOM_SIZE} người; mỗi cụm khối màu xuất phát liền nhau là một chỗ`);
  if (mk.duel && duel.length !== 2) rep.error('MAP_SPAWN', id, file, `có ${duel.length} chỗ tay đôi (màu ${mk.duel}), cần đúng 2`, 'bỏ "duel" trong markers thì tay đôi dùng hai chỗ xuất phát xa nhau nhất');
  const at = (x, z) => x < x0 || x > x1 || z < z0 || z > z1 ? 1 : blocked[(z - z0) * w + (x - x0)];
  for (const p of [...spawn, ...duel]) if (p.cells.some(([x, z]) => at(x, z))) rep.error('MAP_SPAWN', id, file, `chỗ xuất phát ở (${p.at.join(', ')}) m bị khối chặn`, 'chỗ xuất phát phải đứng trên sàn, không có khối nào ngang người');
  if (rep.errors.length > errs) return null;

  // vùng đi được: loang từ chỗ xuất phát đầu tiên
  const seen = new Uint8Array(w * h), [sx, sz] = spawn[0].cells[0], q = [[sx, sz]];
  seen[(sz - z0) * w + (sx - x0)] = 1;
  let area = 0, edge = false, holes = 0;
  while (q.length) {
    const [x, z] = q.pop(); area++;
    if (x === x0 || x === x1 || z === z0 || z === z1) edge = true;
    if (!floor[(z - z0) * w + (x - x0)]) holes++;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (at(nx, nz)) continue;
      const i = (nz - z0) * w + (nx - x0); if (seen[i] || lv[i] > lv[(z - z0) * w + (x - x0)] + 2) continue; seen[i] = 1; q.push([nx, nz]); // cao hơn ô đang đứng quá 1 m: nhảy cũng không lên được
    }
  }
  for (const p of [...spawn, ...duel]) if (!p.cells.some(([x, z]) => seen[(z - z0) * w + (x - x0)])) rep.error('MAP_SPAWN', id, file, `chỗ xuất phát ở (${p.at.join(', ')}) m bị tường ngăn cách với chỗ xuất phát đầu tiên`, 'mọi chỗ xuất phát phải đi tới được nhau');
  const m2 = area * s * s;
  if (m2 < MAP_BUDGET.area[0]) rep.error('MAP_SIZE', id, file, `vùng đi được chỉ ${m2.toFixed(0)} m²`, `cần ít nhất ${MAP_BUDGET.area[0]} m² để đánh nhau`);
  else if (m2 > MAP_BUDGET.area[1]) rep.warn('MAP_SIZE', id, file, `vùng đi được rộng ${m2.toFixed(0)} m²`, 'map quá rộng thì người chơi khó gặp nhau');
  if (edge) rep.warn('MAP_OPEN', id, file, 'vùng đi được chạm mép map: người chơi bị chặn bởi bức tường vô hình', 'dựng tường bao quanh vùng đánh nhau');
  if (holes) rep.warn('MAP_OPEN', id, file, `${holes} ô đi được không có sàn bên dưới (người chơi đứng giữa không trung)`, `lấp sàn ở lớp Z = ${g}`);
  if (markers.torch.length > MAP_BUDGET.torches[1]) rep.error('MAP_BUDGET', id, file, `${markers.torch.length} đuốc, tối đa ${MAP_BUDGET.torches[1]}`, 'mỗi đuốc là một nguồn sáng, nhiều quá thì máy yếu bị giật');
  else if (markers.torch.length > MAP_BUDGET.torches[0]) rep.warn('MAP_BUDGET', id, file, `${markers.torch.length} đuốc (khuyên tối đa ${MAP_BUDGET.torches[0]})`, 'mỗi đuốc là một nguồn sáng');

  // khối cần vẽ: bỏ khối bị bao kín 6 mặt
  const groups = {};
  let drawn = 0;
  for (const { c, hex } of cells) {
    const [x, y, z] = c;
    if (solid.has(key(x + 1, y, z)) && solid.has(key(x - 1, y, z)) && solid.has(key(x, y + 1, z)) && solid.has(key(x, y - 1, z)) && solid.has(key(x, y, z + 1)) && solid.has(key(x, y, z - 1))) continue;
    (groups[(mats[hex] || hex) + (slabC.has(hex) ? '~h' : '')] ||= []).push(x, y, z); drawn++;
  }
  if (drawn > MAP_BUDGET.voxels[1]) rep.error('MAP_BUDGET', id, file, `${drawn} khối lộ mặt, tối đa ${MAP_BUDGET.voxels[1]}`, 'bớt chi tiết, hoặc tăng "voxel" (khối to hơn)');
  else if (drawn > MAP_BUDGET.voxels[0]) rep.warn('MAP_BUDGET', id, file, `${drawn} khối lộ mặt (khuyên tối đa ${MAP_BUDGET.voxels[0]})`, 'máy yếu có thể giật');
  if (rep.errors.length > errs) return null;

  // chọn chỗ tay đôi khi không đánh dấu: hai chỗ xa nhau nhất
  let duelAt = duel.map(p => p.at);
  if (duelAt.length !== 2) {
    let best = [0, 1], bd = -1;
    for (let i = 0; i < spawn.length; i++) for (let j = i + 1; j < spawn.length; j++) { const d = Math.hypot(spawn[i].at[0] - spawn[j].at[0], spawn[i].at[1] - spawn[j].at[1]); if (d > bd + 1e-9) { bd = d; best = [i, j]; } }
    duelAt = best.map(i => spawn[i].at);
  }
  duelAt = [...duelAt].sort((p, q) => q[1] - p[1] || p[0] - q[0]); // người thứ nhất (người chơi) ở phía +z, như đấu trường gốc
  const data = { cell: s, x0, z0, w, h, solid: Buffer.from(packBits(blocked)).toString('base64'), spawns: spawn.map(p => p.at), duel: duelAt };
  if (lv.some(v => v)) data.height = Buffer.from(lv).toString('base64');
  const visual = {
    voxel: s, groups, plane: m.plane ?? null, sky: m.sky ?? 'dusk', desc: typeof m.desc === 'string' ? m.desc : '',
    torches: markers.torch.map(c => [round3((c[0] + .5) * s), round3(c[1] * s), round3((c[2] + .5) * s)]).sort((a, b) => a[2] - b[2] || a[0] - b[0]),
    banners: m.banners || [],
    bounds: [round3(x0 * s), round3(z0 * s), round3((x1 + 1) * s), round3((z1 + 1) * s)],
  };
  return { data, visual, stats: { voxels: drawn, area: Math.round(m2), spawns: spawn.length, torches: markers.torch.length, raised: lv.reduce((a, v) => a + (v ? 1 : 0), 0) } };
}

export function packBits(a) { const out = new Uint8Array(Math.ceil(a.length / 8)); for (let i = 0; i < a.length; i++) if (a[i]) out[i >> 3] |= 1 << (i & 7); return out; }
const round3 = v => Math.round(v * 1000) / 1000;

/** Kiểm tra manifest của map (trước khi đọc .vox). */
export function checkMapManifest(rep, id, file, m, { unknownKeys, num, checkSource, isObj }) {
  unknownKeys(rep, id, file, m, ['name', 'desc', 'order', 'file', 'voxel', 'ground', 'materials', 'markers', 'pass', 'floor', 'slab', 'banners', 'plane', 'sky', 'source', 'note'], 'manifest');
  if (typeof m.name !== 'string' || !m.name.trim()) rep.error('STATS', id, file, 'thiếu "name" (tên hiện trong menu)');
  num(rep, id, file, m, 'order', [0, 10000], 'manifest');
  num(rep, id, file, m, 'voxel', [.1, 2], 'manifest');
  if (m.ground !== undefined) num(rep, id, file, m, 'ground', [-256, 256], 'manifest');
  if (typeof m.file !== 'string' || !m.file.endsWith('.vox')) rep.error('MAP_FILE', id, file, '"file" phải là tên file .vox', 'ví dụ: "file": "map.vox"');
  const hexOk = (h, where) => { if (typeof h !== 'string' || !HEX.test(h)) { rep.error('MAP_COLOR', id, file, `${where}: "${h}" không phải mã màu #rrggbb (chữ thường)`); return false; } return true; };
  if (!isObj(m.markers) || !m.markers.spawn) rep.error('MAP_SPAWN', id, file, 'thiếu "markers.spawn" (màu đánh dấu chỗ xuất phát)', 'ví dụ: "markers": { "spawn": "#ff00ff" }');
  else {
    unknownKeys(rep, id, file, m.markers, ['spawn', 'duel', 'torch'], 'markers');
    for (const [k, v] of Object.entries(m.markers)) hexOk(v, `markers.${k}`);
    const vals = Object.values(m.markers); if (new Set(vals).size !== vals.length) rep.error('MAP_COLOR', id, file, 'hai loại đánh dấu dùng chung một màu');
  }
  if (m.materials !== undefined) {
    if (!isObj(m.materials)) rep.error('STATS', id, file, '"materials" phải là { "#rrggbb": "tên texture" }');
    else for (const [h, t] of Object.entries(m.materials)) { hexOk(h, 'materials'); if (!MAP_MATERIALS.includes(t)) rep.error('STATS', id, file, `materials: texture "${t}" không có`, `chọn một trong: ${MAP_MATERIALS.join(', ')}`); if (Object.values(m.markers || {}).includes(h)) rep.error('MAP_COLOR', id, file, `màu ${h} vừa là texture vừa là màu đánh dấu`); }
  }
  for (const k of ['pass', 'floor', 'slab']) if (m[k] !== undefined) { if (!Array.isArray(m[k])) rep.error('STATS', id, file, `"${k}" phải là danh sách màu`); else m[k].forEach(h => hexOk(h, k)); }
  if (Array.isArray(m.floor) && Array.isArray(m.slab) && m.floor.some(h => m.slab.includes(h))) rep.error('MAP_COLOR', id, file, 'một màu vừa ở "floor" vừa ở "slab"');
  if (m.sky !== undefined && !MAP_SKIES.includes(m.sky)) rep.error('STATS', id, file, `sky: "${m.sky}" không có`, `chọn một trong: ${MAP_SKIES.join(', ')}`);
  if (m.plane !== undefined && m.plane !== null && !MAP_PLANES.includes(m.plane)) rep.error('STATS', id, file, `plane: "${m.plane}" không có`, `chọn một trong: ${MAP_PLANES.join(', ')} hoặc null`);
  if (m.banners !== undefined) {
    if (!Array.isArray(m.banners)) rep.error('STATS', id, file, '"banners" phải là danh sách');
    else m.banners.forEach((b, i) => {
      if (!isObj(b) || !Array.isArray(b.at) || b.at.length !== 3 || !b.at.every(Number.isFinite) || !Number.isFinite(b.rot ?? 0) || ![0, 1].includes(b.style ?? 0))
        rep.error('STATS', id, file, `banners[${i}] phải có dạng { "at": [x, y, z] (mét), "rot": độ, "style": 0 | 1 }`);
    });
  }
  checkSource(rep, id, file, m.source);
}
