// Xuất dữ liệu của bản web sang bản thử Godot (godot/data/game.json): số liệu vũ khí, nhân vật, skill, hằng số lõi,
// map (lưới va chạm, độ cao, khối để vẽ, đuốc, cờ); chép model nhân vật và tiếng (client/public/assets/sfx). Chạy: npx tsx tools/godot/export.mts (từ thư mục gốc).
// Số liệu chỉ sửa ở content/ và shared/src (như bản web), rồi chạy lại lệnh này: hai bản dùng chung một nguồn.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../../shared/src/index.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const vis = await import(join(root, 'client/src/content.gen.js'));

function readMapBin(url: string) {
  const buf = readFileSync(join(root, 'client/public', url));
  const hl = buf.readUInt32LE(4), head = JSON.parse(buf.subarray(8, 8 + hl).toString('utf8').replace(/\0+$/, ''));
  const data = new Int16Array(buf.buffer.slice(buf.byteOffset + 8 + hl, buf.byteOffset + buf.length));
  const groups: Record<string, number[]> = {}; let o = 0;
  for (const [key, n] of head.groups) { groups[key] = Array.from(data.subarray(o, o + n * 3)); o += n * 3; }
  return groups;
}
const maps = S.MAP_LIST.map(m => { const v = (vis.MAP_VISUALS as any)[m.id]; const { url, ...rest } = v; return { ...m, visual: { ...rest, groups: readMapBin(url) } }; });
const chars = S.CHARACTER_LIST.map(c => {
  const man = JSON.parse(readFileSync(join(root, 'content/characters', c.id, 'manifest.json'), 'utf8'));
  // "motion": mượn clip (và hoạt ảnh) của nhân vật khác cùng khung xương
  const mo = man.motion ? JSON.parse(readFileSync(join(root, 'content/characters', man.motion, 'manifest.json'), 'utf8')) : null;
  return { ...c, motion: man.motion ?? null, clips: man.clips ?? mo?.clips ?? null, scale: man.scale ?? null, facing: man.facing ?? null, height: man.height ?? null, eye: man.eye ?? null, hide: man.hide ?? [], fpArm: man.fpArm ?? mo?.fpArm ?? null };
});
// hình vũ khí: voxel dựng sẵn (builtin, scripts/weapon_model.gd) hoặc GLB (chép sang godot/assets/weapons/<id>.glb)
const wvis: Record<string, any> = {};
mkdirSync(join(root, 'godot/assets/weapons'), { recursive: true });
for (const [id, v] of Object.entries(vis.WEAPON_VISUALS as Record<string, any>)) {
  const { url, ...rest } = v; wvis[id] = rest;
  if (url) { copyFileSync(join(root, 'client/public', url), join(root, 'godot/assets/weapons', id + '.glb')); wvis[id].glb = `res://assets/weapons/${id}.glb`; }
}
const out = {
  note: 'Sinh bởi tools/godot/export.mts từ content/ và shared/src. Đừng sửa tay.',
  weapons: S.WEAPON_LIST, weaponVisuals: wvis, characters: chars, skill: S.SKILL, passive: S.PASSIVE, style: S.STYLE, mom: S.MOM,
  jump: S.JUMP, terrain: S.TERRAIN, impactP: S.IMPACT_P, botCfg: S.BOT_CFG, tuning: S.DEFAULT_TUNING,
  consts: { TICK: S.TICK, WINS_TO_WIN: S.WINS_TO_WIN, COUNTDOWN_S: S.COUNTDOWN_S, ROUND_END_S: S.ROUND_END_S, TURN_CAP: S.TURN_CAP, DODGE_T: S.DODGE_T, COMBO_WIND: S.COMBO_WIND, COMBO_GRACE: S.COMBO_GRACE },
  maps,
};
mkdirSync(join(root, 'godot/data'), { recursive: true }); mkdirSync(join(root, 'godot/assets/characters'), { recursive: true });
writeFileSync(join(root, 'godot/data/game.json'), JSON.stringify(out));
mkdirSync(join(root, 'godot/assets/sfx'), { recursive: true });
for (const n of readdirSync(join(root, 'client/public/assets/sfx'))) copyFileSync(join(root, 'client/public/assets/sfx', n), join(root, 'godot/assets/sfx', n));
for (const c of chars) copyFileSync(join(root, 'content/characters', c.id, 'model.glb'), join(root, 'godot/assets/characters', c.id + '.glb'));
console.log('đã ghi godot/data/game.json:', out.weapons.length, 'vũ khí,', chars.length, 'nhân vật,', maps.length, 'map;', 'chép', chars.length, 'model');
