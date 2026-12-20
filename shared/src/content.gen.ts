// TỰ SINH bởi `npm run assets` từ content/ (số liệu vũ khí, danh sách nhân vật). KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.
import type { PassiveId, SkillId, Weapon } from './data.ts';

/** Phiên bản nội dung gameplay (băm số liệu). Trang game và máy chủ phải trùng giá trị này. */
export const CONTENT_VERSION = '132176773003';

/** Vũ khí theo thứ tự hiển thị. */
export const WEAPON_DATA: Weapon[] = [
  {
    id: "sword",
    name: "Kiếm",
    desc: "Nhanh, đâm tốt",
    class: "sword",
    heavy: false,
    order: 10,
    blockCost: 1,
    drainMul: 1,
    slash: {
      wind: 0.49,
      rel: 0.22,
      rec: 0.32,
      dmg: 28,
      range: 2.35,
      arc: 110,
      cost: 12
    },
    stab: {
      wind: 0.5,
      rel: 0.14,
      rec: 0.38,
      dmg: 33,
      range: 2.75,
      arc: 14,
      cost: 10
    },
    over: {
      wind: 0.63,
      rel: 0.2,
      rec: 0.45,
      dmg: 40,
      range: 2.3,
      arc: 30,
      cost: 16,
      stun: 0.45
    }
  },
  {
    id: "axe",
    name: "Rìu",
    desc: "Chậm, đập mạnh",
    class: "axe",
    heavy: true,
    order: 20,
    blockCost: 1.15,
    drainMul: 1.15,
    slash: {
      wind: 0.6,
      rel: 0.26,
      rec: 0.42,
      dmg: 30,
      range: 2.25,
      arc: 100,
      cost: 15
    },
    stab: {
      wind: 0.54,
      rel: 0.16,
      rec: 0.42,
      dmg: 22,
      range: 2.3,
      arc: 14,
      cost: 11
    },
    over: {
      wind: 0.76,
      rel: 0.22,
      rec: 0.55,
      dmg: 45,
      range: 2.25,
      arc: 28,
      cost: 21,
      stun: 0.5
    }
  },
  {
    id: "mace",
    name: "Chùy",
    desc: "Đập choáng lâu",
    class: "axe",
    heavy: true,
    order: 30,
    blockCost: 1.1,
    drainMul: 1.35,
    slash: {
      wind: 0.6,
      rel: 0.24,
      rec: 0.42,
      dmg: 31,
      range: 2.2,
      arc: 95,
      cost: 14
    },
    stab: {
      wind: 0.52,
      rel: 0.15,
      rec: 0.4,
      dmg: 22,
      range: 2.2,
      arc: 14,
      cost: 11
    },
    over: {
      wind: 0.72,
      rel: 0.22,
      rec: 0.55,
      dmg: 48,
      range: 2.15,
      arc: 26,
      cost: 19,
      stun: 0.75
    }
  },
  {
    id: "spear",
    name: "Giáo",
    desc: "Tầm xa, đâm mạnh",
    class: "axe",
    heavy: false,
    order: 40,
    blockCost: 1.1,
    drainMul: 1,
    slash: {
      wind: 0.58,
      rel: 0.24,
      rec: 0.42,
      dmg: 24,
      range: 2.7,
      arc: 90,
      cost: 13
    },
    stab: {
      wind: 0.52,
      rel: 0.16,
      rec: 0.4,
      dmg: 32,
      range: 3.05,
      arc: 12,
      cost: 11
    },
    over: {
      wind: 0.7,
      rel: 0.22,
      rec: 0.5,
      dmg: 38,
      range: 2.9,
      arc: 24,
      cost: 17,
      stun: 0.45
    }
  },
  {
    id: "sword-shield",
    name: "Kiếm khiên",
    desc: "Đỡ chắc, đòn ngắn",
    class: "sword",
    heavy: false,
    order: 50,
    blockCost: 0.6,
    drainMul: 0.9,
    guardArc: 110,
    moveMul: 0.95,
    slash: {
      wind: 0.47,
      rel: 0.2,
      rec: 0.32,
      dmg: 24,
      range: 2.15,
      arc: 100,
      cost: 11
    },
    stab: {
      wind: 0.48,
      rel: 0.14,
      rec: 0.36,
      dmg: 27,
      range: 2.2,
      arc: 14,
      cost: 10
    },
    over: {
      wind: 0.62,
      rel: 0.2,
      rec: 0.45,
      dmg: 34,
      range: 2.1,
      arc: 28,
      cost: 15,
      stun: 0.4
    }
  },
  {
    id: "dual-blades",
    name: "Song đao",
    desc: "Nhanh, liên hoàn, đỡ yếu",
    class: "sword",
    heavy: false,
    order: 60,
    blockCost: 1.2,
    drainMul: 0.85,
    slash: {
      wind: 0.4,
      rel: 0.18,
      rec: 0.26,
      dmg: 23,
      range: 2.15,
      arc: 120,
      cost: 10
    },
    stab: {
      wind: 0.42,
      rel: 0.12,
      rec: 0.3,
      dmg: 24,
      range: 2.2,
      arc: 16,
      cost: 9
    },
    over: {
      wind: 0.52,
      rel: 0.18,
      rec: 0.36,
      dmg: 28,
      range: 2.1,
      arc: 30,
      cost: 13,
      stun: 0.3
    }
  },
  {
    id: "dagger",
    name: "Dao găm",
    desc: "Nhanh nhất, lách khéo",
    class: "sword",
    heavy: false,
    order: 70,
    blockCost: 1.4,
    drainMul: 0.7,
    dodgeMul: 0.6,
    moveMul: 1.06,
    slash: {
      wind: 0.36,
      rel: 0.14,
      rec: 0.24,
      dmg: 19,
      range: 1.85,
      arc: 100,
      cost: 8
    },
    stab: {
      wind: 0.38,
      rel: 0.1,
      rec: 0.26,
      dmg: 28,
      range: 1.9,
      arc: 14,
      cost: 8
    },
    over: {
      wind: 0.46,
      rel: 0.16,
      rec: 0.32,
      dmg: 24,
      range: 1.8,
      arc: 26,
      cost: 11,
      stun: 0.3
    }
  }
];

/** Nhân vật theo thứ tự hiển thị: id, tên, skill chủ động và nội tại (hình nằm ở client). */
export const CHARACTER_DATA: { id: string; name: string; order: number; skill: SkillId | null; passive: PassiveId | null }[] = [
  {
    id: "knight-grey",
    name: "Hiệp Sĩ Xám",
    order: 10,
    skill: "kick",
    passive: "steady"
  },
  {
    id: "knight-red",
    name: "Kiếm Sư Đỏ",
    order: 20,
    skill: "riposte",
    passive: "sly"
  },
  {
    id: "knight-straw",
    name: "Lính Gác Rơm",
    order: 30,
    skill: "lunge",
    passive: "swift"
  },
  {
    id: "blocky-guard",
    name: "Lính Khối",
    order: 40,
    skill: "armor",
    passive: "sturdy"
  },
  {
    id: "bone-guard",
    name: "Vệ Binh",
    order: 50,
    skill: "wall",
    passive: "enduring"
  },
  {
    id: "kaykit-knight",
    name: "Hiệp Sĩ KayKit",
    order: 60,
    skill: "dash",
    passive: "nimble"
  }
];
