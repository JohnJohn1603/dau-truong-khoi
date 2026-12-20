// TỰ SINH bởi `npm run assets` từ content/ (số liệu vũ khí, danh sách nhân vật). KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.
import type { Weapon } from './data.ts';

/** Phiên bản nội dung gameplay (băm số liệu). Trang game và máy chủ phải trùng giá trị này. */
export const CONTENT_VERSION = '538ce85f1658';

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
    drainMul: 1.3,
    slash: {
      wind: 0.57,
      rel: 0.26,
      rec: 0.4,
      dmg: 34,
      range: 2.25,
      arc: 100,
      cost: 15
    },
    stab: {
      wind: 0.54,
      rel: 0.16,
      rec: 0.42,
      dmg: 24,
      range: 2.3,
      arc: 14,
      cost: 11
    },
    over: {
      wind: 0.73,
      rel: 0.22,
      rec: 0.52,
      dmg: 52,
      range: 2.25,
      arc: 28,
      cost: 20,
      stun: 0.6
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
  }
];

/** Nhân vật (chỉ là hình: lõi không dùng, máy chủ chỉ kiểm tra id), theo thứ tự hiển thị. */
export const CHARACTER_DATA: { id: string; name: string; order: number }[] = [
  {
    id: "knight-grey",
    name: "Hiệp Sĩ Xám",
    order: 10
  },
  {
    id: "knight-red",
    name: "Kiếm Sư Đỏ",
    order: 20
  },
  {
    id: "knight-straw",
    name: "Lính Gác Rơm",
    order: 30
  },
  {
    id: "blocky-guard",
    name: "Lính Khối",
    order: 40
  },
  {
    id: "bone-guard",
    name: "Vệ Binh",
    order: 50
  },
  {
    id: "kaykit-knight",
    name: "Hiệp Sĩ KayKit",
    order: 60
  }
];
