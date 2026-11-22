// Sinh file từ nội dung đã kiểm tra. Đầu ra luôn tất định (cùng content/ → cùng từng byte), để CI so được.
import { createHash } from 'node:crypto';

const ATTACK_KEYS = ['wind', 'rel', 'rec', 'dmg', 'range', 'arc', 'cost', 'stun'];

/** Vũ khí ở dạng lõi dùng (interface Weapon trong shared/src/data.ts). */
export function toWeapon(stats) {
  const atk = a => Object.fromEntries(ATTACK_KEYS.filter(k => a[k] !== undefined).map(k => [k, a[k]]));
  return {
    id: stats.id, name: stats.name, desc: stats.desc, class: stats.class, heavy: stats.heavy, order: stats.order,
    blockCost: stats.blockCost, drainMul: stats.drainMul,
    slash: atk(stats.attacks.slash), stab: atk(stats.attacks.stab), over: atk(stats.attacks.over),
  };
}

export function buildShared(weapons) {
  const list = weapons.map(w => toWeapon(w.stats)).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  // phiên bản nội dung: đổi bất kỳ số liệu gameplay nào thì đổi; trang game và máy chủ phải cùng giá trị này (giai đoạn 8)
  const version = createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 12);
  const body = JSON.stringify(list, null, 2).replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1:');
  return `// TỰ SINH bởi \`npm run assets\` từ content/weapons/*/weapon.stats.json. KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.
import type { Weapon } from './data.ts';

/** Phiên bản nội dung gameplay (băm số liệu). Trang game và máy chủ phải trùng giá trị này. */
export const CONTENT_VERSION = '${version}';

/** Vũ khí theo thứ tự hiển thị. */
export const WEAPON_DATA: Weapon[] = ${body};
`;
}
