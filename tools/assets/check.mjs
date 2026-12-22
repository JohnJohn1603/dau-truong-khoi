// Đọc và kiểm tra content/. Model GLB đọc bằng @gltf-transform/core (glb.mjs).
// Mỗi lỗi: { code, level: 'error' | 'warn', asset, file, msg, hint }.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_LENGTH, WEAPON_BUDGET, inspectGlb, v3, weaponMatrix } from './glb.mjs';
import { inspectCharacter } from './character.mjs';
import { inspectMap, checkMapManifest } from './map.mjs';

export const LICENSES = ['CC0-1.0', 'CC-BY-4.0', 'OWN']; // OWN: tài sản do chính dự án làm (hiệp sĩ, vũ khí voxel)
export const WEAPON_CLASSES = ['sword', 'axe'];          // nhóm tư thế cầm / hình voxel dựng sẵn ở client
export const BUILTIN_WEAPONS = ['sword', 'axe', 'spear', 'shield', 'dual', 'dagger']; // hình vũ khí voxel có sẵn trong client/src/rig/weapon.js
// skill / nội tại nhân vật: khớp SKILL_IDS / PASSIVE_IDS trong shared/src/data.ts
export const SKILL_IDS = ['kick', 'riposte', 'lunge', 'armor', 'wall', 'dash', 'spin'];
export const STYLE_IDS = ['default', 'heavy', 'swift', 'caster'];
export const PASSIVE_IDS = ['steady', 'sly', 'swift', 'sturdy', 'enduring', 'nimble', 'zeal'];
export const BUILTIN_SKINS = ['grey', 'red', 'straw'];   // bộ giáp của hiệp sĩ voxel dựng sẵn (client/src/rig/builtin-knight.js)
const ATK_SLOTS = ['slash', 'stab', 'over'];
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PRESET_DIR = join(dirname(fileURLToPath(import.meta.url)), 'presets');
const PRESETS = () => readdirSync(PRESET_DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();

// Khoảng hợp lệ cho số gameplay. Ngoài khoảng là lỗi: thường là gõ nhầm đơn vị (ms thay vì giây, cm thay vì m).
const ATTACK_RANGES = {
  wind: [0.25, 2], rel: [0.05, 1], rec: [0.1, 2], dmg: [1, 200], range: [1, 4], arc: [5, 180], cost: [0, 60], stun: [0, 3],
};
const WEAPON_RANGES = { blockCost: [0.2, 3], drainMul: [0.2, 3], order: [0, 10000] };
const WEAPON_OPTIONAL = { guardArc: [30, 180], dodgeMul: [0.2, 2], moveMul: [0.7, 1.3] };

export class Report {
  constructor(root) { this.root = root; this.items = []; }
  add(level, code, asset, file, msg, hint = '') { this.items.push({ level, code, asset, file: file ? relative(this.root, file) : '', msg, hint }); }
  error(...a) { this.add('error', ...a); }
  warn(...a) { this.add('warn', ...a); }
  get errors() { return this.items.filter(i => i.level === 'error'); }
  get warnings() { return this.items.filter(i => i.level === 'warn'); }
  codes() { return [...new Set(this.items.map(i => i.code))].sort(); }
  print(log = console.log) {
    for (const i of this.items) {
      log(`${i.level === 'error' ? 'LỖI ' : 'CẢNH BÁO'} [${i.code}] ${i.asset}${i.file ? ` (${i.file})` : ''}: ${i.msg}${i.hint ? `\n      → ${i.hint}` : ''}`);
    }
  }
}

function readJson(rep, asset, file) {
  if (!existsSync(file)) { rep.error('FORMAT', asset, file, 'thiếu file', `tạo ${relative(rep.root, file)}`); return null; }
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch (e) { rep.error('FORMAT', asset, file, `JSON không đọc được: ${e.message}`); return null; }
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function unknownKeys(rep, asset, file, obj, allowed, where) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) rep.error('STATS', asset, file, `${where}: trường lạ "${k}"`, `các trường hợp lệ: ${allowed.join(', ')}`);
}
function num(rep, asset, file, obj, key, [lo, hi], where, required = true) {
  const v = obj[key];
  if (v === undefined) { if (required) rep.error('STATS', asset, file, `${where}: thiếu "${key}"`); return; }
  if (typeof v !== 'number' || !Number.isFinite(v)) { rep.error('STATS', asset, file, `${where}.${key} phải là số, đang là ${JSON.stringify(v)}`); return; }
  if (v < lo || v > hi) rep.error('STATS', asset, file, `${where}.${key} = ${v} nằm ngoài khoảng [${lo}, ${hi}]`, key === 'wind' || key === 'rel' || key === 'rec' ? 'thời gian tính bằng giây, không phải ms' : key === 'range' ? 'tầm đánh tính bằng mét' : '');
}

function checkSource(rep, asset, file, src) {
  if (!isObj(src)) { rep.error('LICENSE', asset, file, 'thiếu "source" (tác giả, giấy phép, link)'); return; }
  if (!LICENSES.includes(src.license)) {
    rep.error('LICENSE', asset, file, src.license ? `giấy phép "${src.license}" không được nhận` : 'thiếu giấy phép', `chỉ nhận: ${LICENSES.join(', ')}. Tài sản phi thương mại hoặc không rõ giấy phép thì không đưa vào.`);
    return;
  }
  if (!src.author) rep.error('LICENSE', asset, file, 'thiếu tác giả (source.author)');
  if (src.license !== 'OWN' && !src.url) rep.error('LICENSE', asset, file, 'thiếu link nguồn (source.url)', 'ghi link trang tải để còn kiểm lại giấy phép');
  if (src.license === 'CC-BY-4.0' && !src.attribution) rep.error('LICENSE', asset, file, 'CC-BY bắt buộc có dòng ghi công (source.attribution)');
}

function checkWeaponManifest(rep, id, file, m) {
  unknownKeys(rep, id, file, m, ['id', 'kind', 'version', 'name', 'builtin', 'file', 'scale', 'roll', 'sockets', 'artifact', 'source'], 'manifest');
  if (m.id !== id) rep.error('REF', id, file, `manifest.id = "${m.id}" khác tên thư mục "${id}"`, 'đặt id trùng tên thư mục');
  if (m.kind !== 'weapon') rep.error('FORMAT', id, file, `kind phải là "weapon", đang là ${JSON.stringify(m.kind)}`);
  if (!Number.isInteger(m.version) || m.version < 1) rep.error('FORMAT', id, file, 'version phải là số nguyên ≥ 1', 'tăng version mỗi khi đổi nội dung');
  if (!m.name) rep.error('FORMAT', id, file, 'thiếu name');
  if (m.builtin && m.file) rep.error('FORMAT', id, file, 'chỉ khai báo một trong "builtin" hoặc "file"');
  else if (m.file) {
    if (!/^[a-z0-9-]+\.glb$/.test(m.file)) rep.error('FORMAT', id, file, `"file" phải là tên file .glb trong cùng thư mục, đang là "${m.file}"`, 'FBX / OBJ chuyển sang GLB bằng Blender (File → Export → glTF 2.0, định dạng .glb)');
    if (m.scale !== undefined && !(typeof m.scale === 'number' && m.scale > 0)) rep.error('FORMAT', id, file, '"scale" phải là số dương (đổi đơn vị model sang mét)');
    if (m.roll !== undefined && typeof m.roll !== 'number') rep.error('FORMAT', id, file, '"roll" phải là số độ (xoay quanh chuôi)');
    const S = m.sockets, P = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    if (!isObj(S) || !P(S.grip_R) || !P(S.grip_L) || !P(S.tip)) rep.error('SOCKET', id, file, 'thiếu điểm gắn: cần "sockets": { "grip_R": [x,y,z], "grip_L": [x,y,z], "tip": [x,y,z] } theo toạ độ trong model',
      'grip_R: chỗ tay phải nắm (ngay dưới chắn tay); grip_L: chỗ tay trái, thấp hơn trên chuôi; tip: mũi / đỉnh vũ khí');
    else unknownKeys(rep, id, file, S, ['grip_R', 'grip_L', 'tip'], 'sockets');
  }
  else if (!BUILTIN_WEAPONS.includes(m.builtin)) rep.error('FORMAT', id, file, `builtin "${m.builtin}" không có`, `các hình dựng sẵn: ${BUILTIN_WEAPONS.join(', ')}`);
  checkSource(rep, id, file, m.source);
}

function checkWeaponStats(rep, id, file, s) {
  unknownKeys(rep, id, file, s, ['id', 'name', 'desc', 'class', 'heavy', 'order', 'blockCost', 'drainMul', 'guardArc', 'dodgeMul', 'moveMul', 'combo', 'backstab', 'attacks'], 'stats');
  if (s.id !== id) rep.error('REF', id, file, `stats.id = "${s.id}" khác tên thư mục "${id}"`);
  for (const k of ['name', 'desc']) if (typeof s[k] !== 'string' || !s[k].trim()) rep.error('STATS', id, file, `thiếu "${k}" (chữ hiện trên nút chọn)`);
  if (!WEAPON_CLASSES.includes(s.class)) rep.error('STATS', id, file, `class "${s.class}" không hợp lệ`, `chọn một trong: ${WEAPON_CLASSES.join(', ')} (quyết định cách cầm và hình voxel)`);
  if (typeof s.heavy !== 'boolean') rep.error('STATS', id, file, '"heavy" phải là true/false (tiếng vung nặng)');
  for (const [k, r] of Object.entries(WEAPON_RANGES)) num(rep, id, file, s, k, r, 'stats');
  for (const [k, r] of Object.entries(WEAPON_OPTIONAL)) num(rep, id, file, s, k, r, 'stats', false);
  for (const k of ['combo', 'backstab']) if (s[k] !== undefined && typeof s[k] !== 'boolean') rep.error('STATS', id, file, `"${k}" phải là true/false`);
  if (!isObj(s.attacks)) { rep.error('STATS', id, file, 'thiếu "attacks" (slash, stab, over)'); return; }
  unknownKeys(rep, id, file, s.attacks, ATK_SLOTS, 'attacks');
  for (const slot of ATK_SLOTS) {
    const a = s.attacks[slot];
    if (!isObj(a)) { rep.error('STATS', id, file, `thiếu đòn "${slot}"`, 'mỗi vũ khí có đủ 3 ô: slash (chém), stab (đâm), over (đập)'); continue; }
    unknownKeys(rep, id, file, a, Object.keys(ATTACK_RANGES), `attacks.${slot}`);
    for (const [k, r] of Object.entries(ATTACK_RANGES)) num(rep, id, file, a, k, r, `attacks.${slot}`, k !== 'stun');
    if (slot !== 'over' && a.stun !== undefined) rep.warn('STATS', id, file, `attacks.${slot}.stun bị bỏ qua`, 'lõi chỉ dùng thời gian choáng cho đòn đập (over)');
    if (slot === 'over' && a.stun === undefined) rep.warn('STATS', id, file, 'attacks.over không có stun: đòn đập sẽ không làm choáng');
  }
}

const budget = (rep, id, file, code, v, [warn, err], what, hint) => {
  if (v > err) rep.error(code, id, file, `${what} ${v} vượt giới hạn ${err}`, hint);
  else if (v > warn) rep.warn(code, id, file, `${what} ${v} trên mức khuyên ${warn}`, hint);
};
/** Kiểm tra model GLB của vũ khí; trả về thông tin hình (ma trận chuẩn hoá, điểm tay trái, mũi) nếu không lỗi. */
async function checkWeaponGlb(rep, id, dir, m) {
  const file = join(dir, m.file);
  if (!existsSync(file)) { rep.error('FORMAT', id, file, 'không thấy file model'); return null; }
  let g;
  try { g = await inspectGlb(file); } catch (e) { rep.error('FORMAT', id, file, `GLB không đọc được: ${e.message.split('\n')[0]}`, 'xuất lại từ Blender dạng glTF 2.0 nhị phân (.glb)'); return null; }
  const B = WEAPON_BUDGET, before = rep.errors.length;
  budget(rep, id, file, 'BUDGET_TRIS', g.tris, B.tris, 'số tam giác', 'giảm chi tiết (Decimate trong Blender) hoặc chọn mẫu low-poly');
  budget(rep, id, file, 'BUDGET_DRAW', g.draws, B.draws, 'số lượt vẽ (mesh × vật liệu)', 'gộp mesh và vật liệu lại');
  budget(rep, id, file, 'BUDGET_DRAW', g.materials, B.materials, 'số vật liệu', 'gộp vật liệu hoặc dùng chung một texture');
  budget(rep, id, file, 'BUDGET_SIZE', g.bytes, B.bytes, 'dung lượng (byte)', 'bỏ texture lớn, bỏ animation không dùng');
  for (const t of g.tex) {
    const side = Math.max(t.size[0], t.size[1]);
    if (side > B.tex[1]) rep.error('BUDGET_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px vượt ${B.tex[1]} px`, 'thu nhỏ texture');
    else if (side > B.tex[0]) rep.warn('STYLE_TEX', id, file, `texture "${t.name}" ${t.size.join('×')} px lớn hơn ${B.tex[0]} px`, 'game theo phong cách voxel: texture nhỏ, lọc nearest');
  }
  if (g.skins) rep.warn('FORMAT', id, file, 'vũ khí có khung xương (skin): sẽ bị bỏ khi đóng gói');
  if (rep.errors.length > before || !m.sockets) return null;
  // điểm gắn: đơn vị, nằm trong model, tay trái trên chuôi
  const k = m.scale ?? 1, S = m.sockets, L = v3.len(v3.sub(S.tip, S.grip_R)) * k;
  const size = v3.scale(v3.sub(g.max, g.min), k), longest = Math.max(...size);
  if (longest < 0.3 || longest > 3) { rep.error('FORMAT', id, file, `vũ khí dài ${longest.toFixed(2)} m sau khi nhân scale ${k}: sai đơn vị?`, 'model tính bằng cm thì đặt "scale": 0.01'); return null; }
  const pad = 0.05 / k, inside = p => p.every((v, i) => v >= g.min[i] - pad && v <= g.max[i] + pad);
  for (const key of ['grip_R', 'grip_L', 'tip']) if (!inside(S[key])) rep.error('SOCKET', id, file, `${key} ${JSON.stringify(S[key])} nằm ngoài model (khung bao ${g.min.map(v => +v.toFixed(3))} → ${g.max.map(v => +v.toFixed(3))})`, 'toạ độ theo file GLB, cùng đơn vị với model (trục Y lên: khi xuất từ Blender, trục Z của Blender thành Y, Y của Blender thành -Z)');
  if (L < 0.3) rep.error('SOCKET', id, file, `mũi chỉ cách tay phải ${L.toFixed(2)} m`, 'tip phải ở đầu xa của vũ khí');
  const axis = v3.norm(v3.sub(S.tip, S.grip_R)), toL = v3.sub(S.grip_L, S.grip_R), dl = v3.len(toL) * k;
  const along = -v3.dot(toL, axis) * k, off = Math.sqrt(Math.max(0, dl * dl - along * along));
  if (along < 0.1 || along > 0.45 || off > 0.06) rep.error('SOCKET', id, file,
    `grip_L phải nằm trên chuôi, phía dưới tay phải 10–45 cm (đang: dưới ${(along * 100).toFixed(0)} cm, lệch khỏi trục ${(off * 100).toFixed(0)} cm)`,
    off > 0.06 ? 'đặt grip_L trên đường thẳng từ grip_R tới tip, về phía núm chuôi' : along < 0.1 ? 'hai tay quá sát nhau, hoặc grip_L đang ở phía mũi' : 'chuôi dài quá: đưa grip_L lên gần tay phải');
  if (rep.errors.length > before) return null;
  return { length: +L.toFixed(3), xf: weaponMatrix(m), glb: g };
}

function checkCharacterManifest(rep, id, file, m) {
  unknownKeys(rep, id, file, m, ['id', 'kind', 'version', 'name', 'order', 'builtin', 'skin', 'file', 'rig', 'preset', 'hide', 'scale', 'facing', 'parts', 'eye', 'tint', 'skill', 'passive', 'style', 'clips', 'motion', 'height', 'fpArm', 'artifact', 'source'], 'manifest');
  if (m.id !== id) rep.error('REF', id, file, `manifest.id = "${m.id}" khác tên thư mục "${id}"`, 'đặt id trùng tên thư mục');
  if (m.kind !== 'character') rep.error('FORMAT', id, file, `kind phải là "character", đang là ${JSON.stringify(m.kind)}`);
  if (!Number.isInteger(m.version) || m.version < 1) rep.error('FORMAT', id, file, 'version phải là số nguyên ≥ 1', 'tăng version mỗi khi đổi nội dung');
  if (typeof m.name !== 'string' || !m.name.trim()) rep.error('FORMAT', id, file, 'thiếu name (tên hiện trên nút chọn)');
  if (!(typeof m.order === 'number' && Number.isFinite(m.order))) rep.error('FORMAT', id, file, 'thiếu order (thứ tự hiển thị)');
  if (m.style !== undefined && !STYLE_IDS.includes(m.style)) rep.error('FORMAT', id, file, `style "${m.style}" không có`, `chọn một trong: ${STYLE_IDS.join(', ')}`);
  if (m.skill !== undefined && !SKILL_IDS.includes(m.skill)) rep.error('FORMAT', id, file, `skill "${m.skill}" không có`, `chọn một trong: ${SKILL_IDS.join(', ')}`);
  if (m.passive !== undefined && !PASSIVE_IDS.includes(m.passive)) rep.error('FORMAT', id, file, `passive "${m.passive}" không có`, `chọn một trong: ${PASSIVE_IDS.join(', ')}`);
  if (m.builtin && m.file) rep.error('FORMAT', id, file, 'chỉ khai báo một trong "builtin" hoặc "file"');
  else if (m.builtin) {
    if (m.builtin !== 'knight') rep.error('FORMAT', id, file, `builtin "${m.builtin}" không có`, 'nhân vật dựng sẵn: knight');
    if (!BUILTIN_SKINS.includes(m.skin)) rep.error('FORMAT', id, file, `skin "${m.skin}" không có`, `bộ giáp dựng sẵn: ${BUILTIN_SKINS.join(', ')}`);
  } else if (!m.file) rep.error('FORMAT', id, file, 'thiếu "builtin" hoặc "file"');
  if (m.fpArm !== undefined) { // tay góc nhìn thứ nhất vẽ bằng voxel: { sleeve, cuff, glove } dạng "kiểu:#màu"
    const ok = v => typeof v === 'string' && /^(plate|cloth|leather|skin|bone):#[0-9a-fA-F]{6}$/.test(v);
    if (!m.fpArm || typeof m.fpArm !== 'object' || !ok(m.fpArm.sleeve) || Object.entries(m.fpArm).some(([k, v]) => !['sleeve', 'cuff', 'glove'].includes(k) || !ok(v)))
      rep.error('FORMAT', id, file, '"fpArm" là { "sleeve", "cuff", "glove" }, mỗi ô dạng "kiểu:#rrggbb"', 'kiểu: plate, cloth, leather, skin, bone; cần ít nhất "sleeve"');
  }
  if (m.motion !== undefined) {
    if (!m.file || m.rig !== 'skinned') rep.error('FORMAT', id, file, '"motion" (mượn clip) chỉ dùng cho nhân vật GLB "rig": "skinned"');
    else if (m.clips !== undefined) rep.error('FORMAT', id, file, 'chỉ khai báo một trong "clips" (clip của chính model) hoặc "motion" (mượn clip của nhân vật khác)');
    else if (typeof m.motion !== 'string' || m.motion === id) rep.error('REF', id, file, '"motion" là id của nhân vật có "clips"');
  }
  checkSource(rep, id, file, m.source);
}

async function checkCharacterGlb(rep, id, dir, m) {
  const file = join(dir, m.file);
  if (!/^[a-z0-9-]+\.glb$/.test(m.file)) { rep.error('FORMAT', id, file, `"file" phải là tên file .glb trong cùng thư mục, đang là "${m.file}"`, 'FBX / OBJ chuyển sang GLB bằng Blender'); return null; }
  if (!existsSync(file)) { rep.error('FORMAT', id, file, 'không thấy file model'); return null; }
  if (m.rig !== 'rigid' && m.rig !== 'skinned') { rep.error('FORMAT', id, file, '"rig" phải là "rigid" (mỗi bộ phận là một mesh gắn vào một nút) hoặc "skinned" (một lưới bọc quanh khung xương)'); return null; }
  if (m.tint !== undefined && typeof m.tint !== 'string') rep.error('FORMAT', id, file, '"tint" là tên vật liệu sẽ đổi theo màu áo của người đấu');
  // bảng xương mẫu (tools/assets/presets/<tên>.json) điền sẵn "parts"; "parts" trong manifest ghi đè từng vai trò
  if (m.preset !== undefined) {
    const pf = join(PRESET_DIR, `${m.preset}.json`);
    if (typeof m.preset !== 'string' || !/^[a-z0-9-]+$/.test(m.preset) || !existsSync(pf)) { rep.error('BONE_MAP', id, file, `bảng xương mẫu "${m.preset}" không có`, `có sẵn: ${PRESETS().join(', ')}`); return null; }
    const { _note, ...preset } = JSON.parse(readFileSync(pf, 'utf8'));
    m = { ...m, parts: { ...preset, ...(m.parts || {}) } };
  }
  return inspectCharacter(rep, id, file, m);
}

/** Đọc toàn bộ content/ → { rep, weapons: [{ id, manifest, stats }] } (chỉ gồm tài sản không có lỗi). */
export async function loadContent(contentDir, root = contentDir) {
  const rep = new Report(root);
  const weapons = [];
  const wDir = join(contentDir, 'weapons');
  if (!existsSync(wDir)) { rep.error('FORMAT', 'content', wDir, 'thiếu thư mục content/weapons'); return { rep, weapons, characters: [], maps: [] }; }
  for (const id of readdirSync(wDir).sort()) {
    const dir = join(wDir, id);
    if (!statSync(dir).isDirectory() || id.startsWith('_')) continue; // _templates, v.v.
    if (!NAME_RE.test(id)) { rep.error('NAME', id, dir, 'tên thư mục chỉ dùng chữ thường, số và dấu gạch ngang', 'ví dụ: long-sword'); continue; }
    const before = rep.errors.length;
    const mFile = join(dir, 'manifest.json'), sFile = join(dir, 'weapon.stats.json');
    const manifest = readJson(rep, id, mFile), stats = readJson(rep, id, sFile);
    if (manifest) checkWeaponManifest(rep, id, mFile, manifest);
    if (stats) checkWeaponStats(rep, id, sFile, stats);
    let visual = null;
    if (manifest && rep.errors.length === before) visual = manifest.file ? await checkWeaponGlb(rep, id, dir, manifest) : { length: BUILTIN_LENGTH[manifest.builtin] };
    if (rep.errors.length === before && visual) {
      // tầm với: lõi xét trúng theo "range" (tâm người đánh → mặt người bị đánh). Với kiếm / rìu dựng sẵn,
      // range ≈ độ dài vũ khí × 0,95 (tỉ lệ của hiệp sĩ) + 1,3 m. Lệch xa thì sẽ có "chưa chạm mà trúng" hoặc ngược lại.
      const want = visual.length * 0.95 + 1.3, got = Math.max(...['slash', 'stab', 'over'].map(a => stats.attacks[a].range));
      if (Math.abs(got - want) > 0.35) rep.warn('REACH', id, sFile, `tầm đánh xa nhất ${got} m, nhưng vũ khí dài ${visual.length} m nên tầm hợp lý khoảng ${want.toFixed(2)} m`, 'chỉnh "range" hoặc kiểm tra lại điểm tip / scale');
      weapons.push({ id, manifest, stats, visual, dir });
    }
  }
  if (!weapons.length && !rep.errors.length) rep.error('REF', 'content', wDir, 'không có vũ khí nào', 'cần ít nhất một vũ khí');
  const characters = [];
  const cDir = join(contentDir, 'characters');
  if (existsSync(cDir)) for (const id of readdirSync(cDir).sort()) {
    const dir = join(cDir, id);
    if (!statSync(dir).isDirectory() || id.startsWith('_')) continue;
    if (!NAME_RE.test(id)) { rep.error('NAME', id, dir, 'tên thư mục chỉ dùng chữ thường, số và dấu gạch ngang', 'ví dụ: knight-blue'); continue; }
    const before = rep.errors.length, mFile = join(dir, 'manifest.json'), manifest = readJson(rep, id, mFile);
    if (manifest) checkCharacterManifest(rep, id, mFile, manifest);
    let visual = null;
    if (manifest && rep.errors.length === before) visual = manifest.file ? await checkCharacterGlb(rep, id, dir, manifest) : { builtin: manifest.builtin, skin: manifest.skin };
    if (rep.errors.length === before && visual) characters.push({ id, manifest, visual, dir });
  }
  // mượn clip: nhân vật nguồn phải có "clips" và cùng khung xương (cùng tên xương, cùng thứ tự) để clip gắn đúng xương
  for (const c of characters) {
    const src = c.manifest.motion; if (!src) continue;
    const s = characters.find(x => x.id === src), file = join(c.dir, 'manifest.json');
    if (!s?.visual.client?.clips) rep.error('REF', c.id, file, `"motion": nhân vật "${src}" không có hoặc không khai báo "clips"`, 'trỏ tới nhân vật GLB có "clips", ví dụ "kaykit-knight"');
    else if (s.visual.joints.join() !== c.visual.joints.join()) {
      const miss = s.visual.joints.filter(j => !c.visual.joints.includes(j));
      rep.error('BONE_MAP', c.id, file, `"motion": khung xương khác "${src}"${miss.length ? ` (thiếu ${miss.slice(0, 6).join(', ')}${miss.length > 6 ? '…' : ''})` : ' (thứ tự xương khác)'}`, 'chỉ mượn clip của nhân vật cùng bộ (cùng khung xương)');
    }
  }
  const orders = new Map();
  for (const w of weapons) { const o = w.stats.order; if (orders.has(o)) rep.warn('STATS', w.id, '', `order ${o} trùng với "${orders.get(o)}"`, 'thứ tự hiển thị sẽ theo id'); else orders.set(o, w.id); }
  // map (MagicaVoxel): content/maps/<id>/manifest.json + file .vox
  const maps = [];
  const mDir = join(contentDir, 'maps');
  if (existsSync(mDir)) for (const id of readdirSync(mDir).sort()) {
    const dir = join(mDir, id);
    if (!statSync(dir).isDirectory() || id.startsWith('_')) continue;
    if (!NAME_RE.test(id)) { rep.error('NAME', id, dir, 'tên thư mục chỉ dùng chữ thường, số và dấu gạch ngang', 'ví dụ: forest-ring'); continue; }
    const before = rep.errors.length, mFile = join(dir, 'manifest.json'), manifest = readJson(rep, id, mFile);
    if (manifest) checkMapManifest(rep, id, mFile, manifest, { unknownKeys, num, checkSource, isObj });
    if (!manifest || rep.errors.length !== before) continue;
    const res = inspectMap(rep, id, dir, manifest);
    if (res && rep.errors.length === before) maps.push({ id, manifest, ...res, dir });
  }
  return { rep, weapons, characters, maps };
}
