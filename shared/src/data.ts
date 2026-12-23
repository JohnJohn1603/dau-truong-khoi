// Bảng vũ khí, cấu hình bot và các thông số chỉnh được của luật chiến đấu.
// Không phụ thuộc trình duyệt hay Three.js: dùng chung cho client và máy chủ.
import { WEAPON_DATA, CHARACTER_DATA, MAP_DATA } from './content.gen.ts';
export { CONTENT_VERSION } from './content.gen.ts';

export type AtkType = 'slash' | 'stab' | 'over';
export type Diff = 'easy' | 'med' | 'hard';
/** Id vũ khí: chuỗi bất kỳ có trong danh mục WEAPONS (kiếm, rìu là hai mục dựng sẵn). */
export type WeaponId = string;
/** Nhóm tư thế cầm ở client (hình vũ khí voxel dựng sẵn, cách cầm hai tay). Không ảnh hưởng luật. */
export type WeaponClass = 'sword' | 'axe';

export interface Attack {
  wind: number;   // giây vào đòn
  rel: number;    // giây ra đòn
  rec: number;    // giây hồi đòn
  dmg: number;
  range: number;  // mét
  arc: number;    // độ, cung quét
  cost: number;   // thể lực
  stun?: number;  // giây choáng (đòn đập)
}
export interface Weapon {
  id: WeaponId;
  name: string;
  desc: string;      // mô tả ngắn hiện dưới nút chọn
  class: WeaponClass;
  heavy: boolean;    // tiếng vung nặng cho mọi đòn (không chỉ đòn đập)
  order: number;     // thứ tự hiển thị
  blockCost: number; // hệ số thể lực mất khi cầm vũ khí này đỡ
  drainMul: number;  // hệ số thể lực vũ khí này rút của người đỡ
  guardArc?: number; // nửa góc (độ) đỡ được tính từ hướng nhìn; mặc định 80. Khiên che rộng hơn
  dodgeMul?: number; // hệ số thể lực mỗi lần lách; mặc định 1
  moveMul?: number;  // hệ số tốc độ chạy; mặc định 1
  combo?: boolean;   // song đao: bấm đòn lần hai ngay sau đòn đầu thì lưỡi tay kia chém tiếp rất nhanh (liên hoàn)
  backstab?: boolean; // dao găm: đâm trúng sau lưng là hạ gục ngay
  slash: Attack;
  stab: Attack;
  over: Attack;
}

// Danh mục vũ khí, sinh từ file weapon.stats.json trong content/weapons/ (sửa số ở đó rồi chạy `npm run assets`).
export const WEAPONS: Record<WeaponId, Weapon> = Object.fromEntries(WEAPON_DATA.map(w => [w.id, w]));

export const DEFAULT_WEAPON: WeaponId = 'sword';
/** Danh mục theo thứ tự hiển thị. */
export const WEAPON_LIST: Weapon[] = Object.values(WEAPONS).sort((a, b) => a.order - b.order);
/** Vũ khí theo id; id lạ, rỗng hoặc đã bị xoá khỏi danh mục thì trả về vũ khí mặc định. */
export function weaponById(id: unknown): Weapon {
  return (typeof id === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, id)) ? WEAPONS[id] : WEAPONS[DEFAULT_WEAPON];
}

/** Nhân vật: hình (ở client) và một skill chủ động + một nội tại (ở lõi). Máy chủ kiểm tra id có trong danh mục; id lạ thì về mặc định. */
export const DEFAULT_CHARACTER = 'kaykit-knight';
export const CHARACTER_LIST = CHARACTER_DATA;
export type CharacterInfo = (typeof CHARACTER_DATA)[number];
const CHAR_BY_ID = new Map<string, CharacterInfo>(CHARACTER_DATA.map(c => [c.id, c]));
export function characterById(id: unknown): CharacterInfo {
  return (typeof id === 'string' && CHAR_BY_ID.get(id)) || CHAR_BY_ID.get(DEFAULT_CHARACTER)!;
}

/** Map dựng bằng MagicaVoxel (content/maps, quy ước: docs/maps.md). Lõi chỉ cần lưới va chạm và chỗ xuất phát; hình nằm ở client.
 *  Ô (i, j) của lưới là hình vuông [(x0 + i)·cell, (x0 + i + 1)·cell] × [(z0 + j)·cell, …] mét; solid: bit (j·w + i), base64. Ngoài lưới coi như tường. */
export interface MapData { id: string; name: string; order: number; cell: number; x0: number; z0: number; w: number; h: number; solid: string; spawns: [number, number][]; duel: [number, number][]; height?: string; }
/** Địa hình cao thấp. MapData.height (nếu có): mỗi ô một byte, độ cao mặt đất = byte × level mét, cùng thứ tự với solid, base64.
 *  step: bậc cao nhất bước lên được không cần nhảy (khối nửa 0,5 m); đang nhảy thì cũng cộng step nên nhảy lên được bệ 1 m.
 *  reach: chênh độ cao tối đa mà đòn còn chạm; high, highMul: đứng cao hơn từ high mét thì đòn mạnh hơn highMul. */
export const TERRAIN = { level: .5, step: .55, reach: 1.1, high: .4, highMul: 1.1,
  // bị đạp / đập / xông tới trên map có bệ: trượt xa hơn trong shove giây; rơi từ fall mét trở lên lúc đó thì choáng fallStun giây, mất fallDmg máu
  shove: .45, shoveDrag: 3, fall: .9, fallStun: .7, fallDmg: 6 };
export const DEFAULT_MAP = 'arena';
export const MAP_LIST: MapData[] = MAP_DATA;
const MAP_BY_ID = new Map<string, MapData>(MAP_DATA.map(m => [m.id, m]));
/** Map theo id; id lạ (gói tin mạng, bản lưu cũ) thì về map mặc định. */
export function mapById(id: unknown): MapData {
  return (typeof id === 'string' && MAP_BY_ID.get(id)) || MAP_BY_ID.get(DEFAULT_MAP)!;
}

/* ---------------- skill nhân vật (thiết kế: docs/skills.md) ---------------- */
export type SkillId = 'kick' | 'riposte' | 'lunge' | 'armor' | 'wall' | 'dash' | 'spin';
export type PassiveId = 'steady' | 'sly' | 'swift' | 'sturdy' | 'enduring' | 'nimble' | 'zeal';
export const SKILL_IDS: SkillId[] = ['kick', 'riposte', 'lunge', 'armor', 'wall', 'dash', 'spin'];
export const PASSIVE_IDS: PassiveId[] = ['steady', 'sly', 'swift', 'sturdy', 'enduring', 'nimble', 'zeal'];
/** Thanh khí thế (0–100): nạp khi đánh nhau hay, trả để dùng skill. Không tự hồi theo thời gian.
 *  stanceCounter = 0: Thế phản trúng không nạp lại khí thế (nạp lại thì nó mạnh quá, đo bằng npm run balance). */
/** Nhảy: vận tốc lên (m/s), trọng lực (m/s²) → cao ~0,5 m, ~0,5 s trên không; thể lực; độ bám khi trên không;
 *  clear: khoảng thời gian sau khi bật mà chân đã cao hơn ~0,2 m, nhảy qua được đòn chém ngang. */
export const JUMP = { v: 4.2, g: 17, cost: 12, air: 2.5, clear: [.06, .42] as const };
/** Lối đánh của nhân vật (mục "style" trong manifest): nhân thời gian lấy đà và sát thương của mọi đòn vũ khí.
 *  Chỉ lệch vài phần trăm (đo bằng npm run balance): khác chủ yếu ở nhịp và hình. Hình: các ô clip `<lối>_<đòn>` của nhân vật. */
export type StyleId = 'default' | 'heavy' | 'swift' | 'caster';
export const STYLE_IDS: StyleId[] = ['default', 'heavy', 'swift', 'caster'];
export const STYLE: Record<StyleId, { name: string; wind: number; dmg: number }> = {
  default: { name: 'Cân bằng', wind: 1, dmg: 1 },
  heavy: { name: 'Nặng', wind: 1.07, dmg: 1.03 },
  swift: { name: 'Nhanh', wind: .93, dmg: .97 },
  caster: { name: 'Phép', wind: 1, dmg: 1 },
};
export const MOM = { max: 100, start: 30, keep: .5, parry: 25, stanceCounter: 0, hit: 15, taken: 5, kickBreak: 15 };
/** Số liệu từng skill (giây, mét, độ). Mọi skill tấn công gồng ≥ 0,4 s để người ping cao vẫn kịp thấy. */
export const SKILL = {
  /** Đạp khiên: phá thế đỡ (kể cả Thế phản, Tường khiên, Gồng sắt); người không đỡ chỉ bị đẩy lùi. */
  kick: { name: 'Đạp khiên', desc: 'Đạp vỡ thế đỡ', cost: 40, wind: .4, act: .12, rec: .35, range: 1.8, arc: 70, stam: 30, stun: .6, push: 5 },
  /** Thế phản: bị đánh trong thế thì không mất máu và tự phản một nhát nhanh; không ai đánh thì kẹt lúc thu thế. */
  riposte: { name: 'Thế phản', desc: 'Đỡ rồi tự phản đòn', cost: 50, enter: .15, hold: .4, rec: .45, dmgMul: .7, windMul: .5, recoil: .3 },
  /** Xông tới: gồng rồi lao thẳng 4 m, cuối đường là một nhát đâm. */
  lunge: { name: 'Xông tới', desc: 'Lao 4 m và đâm', cost: 50, wind: .45, dash: .3, speed: 13.3, rec: .4, reach: 1.35, arc: 30, push: 4, dmgMul: .75 },
  /** Gồng sắt: trong lúc gồng, đòn của mình không bị ngắt (vẫn mất máu đủ). */
  armor: { name: 'Gồng sắt', desc: 'Đòn không bị ngắt', cost: 100, dur: 1 },
  /** Tường khiên: đỡ mọi hướng, đòn bị đỡ bật kẻ tấn công ra (đủ lâu để phản), tốn ít thể lực hơn đỡ thường. Ra đòn được ngay từ thế. */
  wall: { name: 'Tường khiên', desc: 'Đỡ mọi hướng, đẩy bật đòn', cost: 50, enter: .15, hold: 1.2, costMul: .85, recoil: .65 },
  /** Lướt chém: lướt vòng sang bên, trong lúc lướt né được mọi đòn; đòn kế tiếp ra nhanh hơn. */
  dash: { name: 'Lướt chém', desc: 'Lướt né đòn, đòn sau nhanh hơn', cost: 75, wind: .25, dash: .25, speed: 10, quick: .8, quickMul: .55 },
  /** Chém lốc: lấy đà rồi xoay một vòng, chém mọi người quanh mình (như chém ngang: đỡ, phản, nhảy qua được). */
  spin: { name: 'Chém lốc', desc: 'Xoay một vòng, chém mọi phía', cost: 50, wind: .45, act: .35, rec: .5, range: 2.3, dmgMul: .8 },
} as const;
export const PASSIVE: Record<PassiveId, { name: string; desc: string }> = {
  steady: { name: 'Vững tay', desc: 'Đỡ đòn tốn ít thể lực hơn 25%' },
  sly: { name: 'Lắt léo', desc: 'Nhử tốn ít thể lực hơn 30%' },
  swift: { name: 'Nhanh chân', desc: 'Chạy nhanh hơn 8%' },
  sturdy: { name: 'Dày mình', desc: 'Nhận ít sát thương hơn 5%, đi chậm hơn 5%' },
  enduring: { name: 'Sức bền', desc: 'Hồi thể lực nhanh hơn 20%' },
  nimble: { name: 'Nhẹ người', desc: 'Lách tốn ít thể lực hơn 30%' },
  zeal: { name: 'Hăng máu', desc: 'Nạp khí thế nhanh hơn 25%' },
};

/** Phần của pha ra đòn mà lưỡi thường chạm người đứng giữa (dùng để bot dự đoán lúc chạm). */
export const IMPACT_P: Record<AtkType, number> = { slash: .5, stab: .35, over: .6 };
export const ATK_TYPES: AtkType[] = ['slash', 'stab', 'over'];

export interface BotCfg {
  name: string; turn: number; speed: number; cd: [number, number]; mix: Partial<Record<AtkType, number>>;
  parryP: number; react: [number, number]; offset: [number, number]; counterP: number; cOffset: [number, number];
  feint: number; ripP: number; readFeint: number; cancelP: number; strafe: number;
  morphP: number; morphMix: number; morphCounter: number; dodgeP: number;
  skillP: number;   // hay dùng skill tới đâu (0 = không dùng)
  readSkill: number; // xác suất khắc chế đúng khi thấy skill của đối thủ
}
export const BOT_CFG: Record<Diff, BotCfg> = {
  easy: { name: 'Dễ', turn: 2.6, speed: 3.3, cd: [1.3, 2.3], mix: { slash: 1 }, parryP: 0, react: [.3, .4], offset: [0, 0], counterP: 0, cOffset: [0, 0], feint: 0, ripP: 0, readFeint: 0, cancelP: 0, strafe: .3, morphP: 0, morphMix: 0, morphCounter: 0, dodgeP: 0, skillP: 0, readSkill: 0 },
  med: { name: 'Vừa', turn: 4.2, speed: 3.8, cd: [.8, 1.6], mix: { slash: .5, stab: .25, over: .25 }, parryP: .62, react: [.22, .34], offset: [0, .42], counterP: .15, cOffset: [0, .36], feint: 0, ripP: .4, readFeint: .15, cancelP: .3, strafe: .6, morphP: .1, morphMix: .06, morphCounter: 0, dodgeP: .15, skillP: .35, readSkill: .4 },
  hard: { name: 'Khó', turn: 6.5, speed: 4.2, cd: [.45, 1.1], mix: { slash: .4, stab: .3, over: .3 }, parryP: .9, react: [.15, .22], offset: [.03, .18], counterP: .5, cOffset: [.04, .2], feint: .28, ripP: .8, readFeint: .6, cancelP: .8, strafe: 1, morphP: .6, morphMix: .2, morphCounter: .5, dodgeP: .3, skillP: .8, readSkill: .8 },
};

/** Thông số luật chỉnh được trong game (bảng Esc). Máy chủ sẽ chốt một bộ cho mọi người. */
export interface Tuning {
  parryWindow: number;   // ms
  counterWindow: number; // ms
  dodgeCost: number;
  dodgeCD: number;       // giây
  atkSpeed: number;      // hệ số
  dmgMul: number;        // hệ số
  stamRegen: number;     // /giây
  botReact: number;      // hệ số thời gian phản xạ bot
}
export const DEFAULT_TUNING: Tuning = {
  parryWindow: 200, counterWindow: 250, dodgeCost: 14, dodgeCD: .75, atkSpeed: 1, dmgMul: 1, stamRegen: 22, botReact: 1,
};

/** Bước mô phỏng cố định: 60 lần/giây trên cả client lẫn máy chủ. */
export const TICK = 1 / 60;
export const WINS_TO_WIN = 3;
export const COUNTDOWN_S = 3;
export const ROUND_END_S = 2.6;
/** Tốc độ xoay tối đa (rad/s) khi đòn đã vào giai đoạn cuối: lách ngang đúng lúc mới thắng được việc bám theo. */
export const TURN_CAP = 1.2;
export const DODGE_T = .24;
