// Sinh file từ nội dung đã kiểm tra. Đầu ra luôn tất định (cùng content/ → cùng từng byte), để CI so được.
import { createHash } from 'node:crypto';

const ATTACK_KEYS = ['wind', 'rel', 'rec', 'dmg', 'range', 'arc', 'cost', 'stun'];

/** Vũ khí ở dạng lõi dùng (interface Weapon trong shared/src/data.ts). */
export function toWeapon(stats) {
  const atk = a => Object.fromEntries(ATTACK_KEYS.filter(k => a[k] !== undefined).map(k => [k, a[k]]));
  return {
    id: stats.id, name: stats.name, desc: stats.desc, class: stats.class, heavy: stats.heavy, order: stats.order,
    blockCost: stats.blockCost, drainMul: stats.drainMul,
    ...Object.fromEntries(['guardArc', 'dodgeMul', 'moveMul', 'combo', 'backstab'].filter(k => stats[k] !== undefined).map(k => [k, stats[k]])),
    slash: atk(stats.attacks.slash), stab: atk(stats.attacks.stab), over: atk(stats.attacks.over),
  };
}

export function buildShared(weapons, characters = []) {
  const list = weapons.map(w => toWeapon(w.stats)).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  // phiên bản nội dung: đổi bất kỳ số liệu gameplay nào thì đổi; trang game và máy chủ phải cùng giá trị này (giai đoạn 8)
  const chars = characters.map(c => ({ id: c.id, name: c.manifest.name, order: c.manifest.order, skill: c.manifest.skill ?? null, passive: c.manifest.passive ?? null })).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const version = createHash('sha256').update(JSON.stringify({ weapons: list, characters: chars })).digest('hex').slice(0, 12);
  const body = JSON.stringify(list, null, 2).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1:');
  return `// TỰ SINH bởi \`npm run assets\` từ content/ (số liệu vũ khí, danh sách nhân vật). KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.
import type { PassiveId, SkillId, Weapon } from './data.ts';

/** Phiên bản nội dung gameplay (băm số liệu). Trang game và máy chủ phải trùng giá trị này. */
export const CONTENT_VERSION = '${version}';

/** Vũ khí theo thứ tự hiển thị. */
export const WEAPON_DATA: Weapon[] = ${body};

/** Nhân vật theo thứ tự hiển thị: id, tên, skill chủ động và nội tại (hình nằm ở client). */
export const CHARACTER_DATA: { id: string; name: string; order: number; skill: SkillId | null; passive: PassiveId | null }[] = ${JSON.stringify(chars, null, 2).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1:')};
`;
}

/** Hình vũ khí cho client: vũ khí dựng sẵn (voxel trong code) hoặc GLB đã đóng gói; kèm danh sách ghi công.
 *  Trả về { js, files: [{ rel, bytes }] } — rel là đường dẫn trong repo của file GLB phát hành. */
export async function buildClient(weapons, packGlb, BUILTIN_GRIP_L, characters = []) {
  const visuals = {}, files = [], credits = [], charVisuals = {};
  for (const c of [...characters].sort((a, b) => a.id.localeCompare(b.id))) {
    if (c.visual.builtin) charVisuals[c.id] = { builtin: c.visual.builtin, skin: c.visual.skin };
    else {
      // bỏ animation / camera (chưa dùng); khung xương chỉ giữ cho kiểu skinned
      const bytes = Buffer.from(await packGlb(c.visual.glb.doc, { keepSkin: c.visual.client.rig === 'skinned', keepClips: !!c.visual.client.clips }));
      const name = `${c.id}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.glb`;
      files.push({ rel: `client/public/assets/characters/${name}`, bytes });
      charVisuals[c.id] = { url: `assets/characters/${name}`, ...c.visual.client };
    }
    const s = c.manifest.source;
    if (s.license !== 'OWN') credits.push({ asset: c.id, kind: 'character', name: c.manifest.name, author: s.author, license: s.license, url: s.url, attribution: s.attribution || '' });
  }
  // mượn clip ("motion"): dùng bảng clip của nguồn, tải clip từ file của nguồn (không chép clip vào từng model)
  for (const c of characters) { const src = c.manifest.motion; if (!src) continue;
    const s = charVisuals[src]; charVisuals[c.id] = { ...charVisuals[c.id], clips: s.clips, hand: s.hand, clipUrl: s.url }; }
  for (const w of [...weapons].sort((a, b) => a.id.localeCompare(b.id))) {
    const m = w.manifest;
    if (m.file) {
      const bytes = Buffer.from(await packGlb(w.visual.glb.doc));
      const name = `${w.id}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.glb`;
      files.push({ rel: `client/public/assets/weapons/${name}`, bytes });
      visuals[w.id] = { url: `assets/weapons/${name}`, matrix: w.visual.xf.matrix, gripL: w.visual.xf.gripL, tip: w.visual.xf.tip, length: w.visual.length };
    } else {
      visuals[w.id] = { builtin: m.builtin, gripL: BUILTIN_GRIP_L[m.builtin], length: w.visual.length };
    }
    const s = m.source;
    if (s.license !== 'OWN') credits.push({ asset: w.id, kind: 'weapon', name: m.name, author: s.author, license: s.license, url: s.url, attribution: s.attribution || '' });
  }
  const js = `// TỰ SINH bởi \`npm run assets\` từ content/. KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.

/** Hình vũ khí theo id: dựng sẵn (builtin = hình voxel trong models.js) hoặc model GLB đã chuẩn hoá.
 *  matrix: đưa model về khung vũ khí (mét, tay phải ở gốc, chuôi → mũi theo +Y); gripL / tip: điểm tay trái / mũi trong khung đó. */
export const WEAPON_VISUALS = ${JSON.stringify(visuals, null, 2)};

/** Hình nhân vật theo id: hiệp sĩ voxel dựng sẵn (builtin + skin) hoặc model GLB đã chuẩn hoá. */
export const CHARACTER_VISUALS = ${JSON.stringify(charVisuals, null, 2)};

/** Ghi công tài sản không phải của dự án (hiện trong mục Giới thiệu). */
export const CREDITS = ${JSON.stringify(credits, null, 2)};
`;
  return { js, files };
}
