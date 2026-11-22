// Đọc và kiểm tra content/. Không phụ thuộc thư viện ngoài (GLB sẽ dùng glTF-Transform từ giai đoạn 4).
// Mỗi lỗi: { code, level: 'error' | 'warn', asset, file, msg, hint }.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const LICENSES = ['CC0-1.0', 'CC-BY-4.0', 'OWN']; // OWN: tài sản do chính dự án làm (hiệp sĩ, vũ khí voxel)
export const WEAPON_CLASSES = ['sword', 'axe'];          // nhóm tư thế cầm / hình voxel dựng sẵn ở client
export const BUILTIN_WEAPONS = ['sword', 'axe'];         // hình vũ khí voxel có sẵn trong client/src/models.js
const ATK_SLOTS = ['slash', 'stab', 'over'];
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Khoảng hợp lệ cho số gameplay. Ngoài khoảng là lỗi: thường là gõ nhầm đơn vị (ms thay vì giây, cm thay vì m).
const ATTACK_RANGES = {
  wind: [0.25, 2], rel: [0.05, 1], rec: [0.1, 2], dmg: [1, 200], range: [1, 4], arc: [5, 180], cost: [0, 60], stun: [0, 3],
};
const WEAPON_RANGES = { blockCost: [0.2, 3], drainMul: [0.2, 3], order: [0, 10000] };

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
  unknownKeys(rep, id, file, m, ['id', 'kind', 'version', 'name', 'builtin', 'file', 'source', 'sockets', 'forward'], 'manifest');
  if (m.id !== id) rep.error('REF', id, file, `manifest.id = "${m.id}" khác tên thư mục "${id}"`, 'đặt id trùng tên thư mục');
  if (m.kind !== 'weapon') rep.error('FORMAT', id, file, `kind phải là "weapon", đang là ${JSON.stringify(m.kind)}`);
  if (!Number.isInteger(m.version) || m.version < 1) rep.error('FORMAT', id, file, 'version phải là số nguyên ≥ 1', 'tăng version mỗi khi đổi nội dung');
  if (!m.name) rep.error('FORMAT', id, file, 'thiếu name');
  if (m.builtin && m.file) rep.error('FORMAT', id, file, 'chỉ khai báo một trong "builtin" hoặc "file"');
  else if (m.file) rep.error('FORMAT', id, file, `chưa hỗ trợ model GLB ("file": "${m.file}")`, 'nhập GLB có từ giai đoạn 4; tạm dùng "builtin"');
  else if (!BUILTIN_WEAPONS.includes(m.builtin)) rep.error('FORMAT', id, file, `builtin "${m.builtin}" không có`, `các hình dựng sẵn: ${BUILTIN_WEAPONS.join(', ')}`);
  checkSource(rep, id, file, m.source);
}

function checkWeaponStats(rep, id, file, s) {
  unknownKeys(rep, id, file, s, ['id', 'name', 'desc', 'class', 'heavy', 'order', 'blockCost', 'drainMul', 'attacks'], 'stats');
  if (s.id !== id) rep.error('REF', id, file, `stats.id = "${s.id}" khác tên thư mục "${id}"`);
  for (const k of ['name', 'desc']) if (typeof s[k] !== 'string' || !s[k].trim()) rep.error('STATS', id, file, `thiếu "${k}" (chữ hiện trên nút chọn)`);
  if (!WEAPON_CLASSES.includes(s.class)) rep.error('STATS', id, file, `class "${s.class}" không hợp lệ`, `chọn một trong: ${WEAPON_CLASSES.join(', ')} (quyết định cách cầm và hình voxel)`);
  if (typeof s.heavy !== 'boolean') rep.error('STATS', id, file, '"heavy" phải là true/false (tiếng vung nặng)');
  for (const [k, r] of Object.entries(WEAPON_RANGES)) num(rep, id, file, s, k, r, 'stats');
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

/** Đọc toàn bộ content/ → { rep, weapons: [{ id, manifest, stats }] } (chỉ gồm tài sản không có lỗi). */
export function loadContent(contentDir, root = contentDir) {
  const rep = new Report(root);
  const weapons = [];
  const wDir = join(contentDir, 'weapons');
  if (!existsSync(wDir)) { rep.error('FORMAT', 'content', wDir, 'thiếu thư mục content/weapons'); return { rep, weapons }; }
  for (const id of readdirSync(wDir).sort()) {
    const dir = join(wDir, id);
    if (!statSync(dir).isDirectory() || id.startsWith('_')) continue; // _templates, v.v.
    if (!NAME_RE.test(id)) { rep.error('NAME', id, dir, 'tên thư mục chỉ dùng chữ thường, số và dấu gạch ngang', 'ví dụ: long-sword'); continue; }
    const before = rep.errors.length;
    const mFile = join(dir, 'manifest.json'), sFile = join(dir, 'weapon.stats.json');
    const manifest = readJson(rep, id, mFile), stats = readJson(rep, id, sFile);
    if (manifest) checkWeaponManifest(rep, id, mFile, manifest);
    if (stats) checkWeaponStats(rep, id, sFile, stats);
    if (rep.errors.length === before) weapons.push({ id, manifest, stats });
  }
  if (!weapons.length && !rep.errors.length) rep.error('REF', 'content', wDir, 'không có vũ khí nào', 'cần ít nhất một vũ khí');
  const orders = new Map();
  for (const w of weapons) { const o = w.stats.order; if (orders.has(o)) rep.warn('STATS', w.id, '', `order ${o} trùng với "${orders.get(o)}"`, 'thứ tự hiển thị sẽ theo id'); else orders.set(o, w.id); }
  return { rep, weapons };
}
