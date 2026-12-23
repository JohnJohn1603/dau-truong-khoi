// TỰ SINH bởi `npm run assets` từ content/ (số liệu vũ khí, danh sách nhân vật). KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.
import type { MapData, PassiveId, SkillId, StyleId, Weapon } from './data.ts';

/** Phiên bản nội dung gameplay (băm số liệu). Trang game và máy chủ phải trùng giá trị này. */
export const CONTENT_VERSION = '985eab4b950a';

/** Vũ khí theo thứ tự hiển thị. */
export const WEAPON_DATA: Weapon[] = [
  {
    id: "sword",
    name: "Kiếm dài",
    desc: "Tầm xa, đòn nặng, chậm hơn",
    class: "sword",
    heavy: false,
    order: 10,
    blockCost: 1.1,
    drainMul: 1,
    slash: {
      wind: 0.56,
      rel: 0.23,
      rec: 0.38,
      dmg: 28,
      range: 2.4,
      arc: 110,
      cost: 13
    },
    stab: {
      wind: 0.57,
      rel: 0.15,
      rec: 0.42,
      dmg: 33,
      range: 2.75,
      arc: 14,
      cost: 11
    },
    over: {
      wind: 0.7,
      rel: 0.21,
      rec: 0.5,
      dmg: 40,
      range: 2.35,
      arc: 30,
      cost: 17,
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
      wind: 0.52,
      rel: 0.26,
      rec: 0.42,
      dmg: 33,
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
      wind: 0.68,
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
    desc: "Kiếm ngắn nhanh, khiên đỡ chắc",
    class: "sword",
    heavy: false,
    order: 50,
    blockCost: 0.9,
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
    desc: "Bấm hai lần: chém liên hoàn",
    class: "sword",
    heavy: false,
    order: 60,
    blockCost: 1.2,
    drainMul: 0.85,
    combo: true,
    slash: {
      wind: 0.4,
      rel: 0.18,
      rec: 0.26,
      dmg: 21,
      range: 2.15,
      arc: 120,
      cost: 10
    },
    stab: {
      wind: 0.42,
      rel: 0.12,
      rec: 0.3,
      dmg: 22,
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
    desc: "Đâm sau lưng là hạ gục",
    class: "sword",
    heavy: false,
    order: 70,
    blockCost: 1.25,
    drainMul: 0.7,
    dodgeMul: 0.6,
    moveMul: 1.06,
    backstab: true,
    slash: {
      wind: 0.34,
      rel: 0.14,
      rec: 0.24,
      dmg: 24,
      range: 1.7,
      arc: 100,
      cost: 8
    },
    stab: {
      wind: 0.36,
      rel: 0.1,
      rec: 0.26,
      dmg: 31,
      range: 1.75,
      arc: 14,
      cost: 8
    },
    over: {
      wind: 0.44,
      rel: 0.16,
      rec: 0.32,
      dmg: 26,
      range: 1.65,
      arc: 26,
      cost: 11,
      stun: 0.3
    }
  }
];

/** Nhân vật theo thứ tự hiển thị: id, tên, skill chủ động và nội tại (hình nằm ở client). */
export const CHARACTER_DATA: { id: string; name: string; order: number; skill: SkillId | null; passive: PassiveId | null; style: StyleId }[] = [
  {
    id: "kaykit-knight",
    name: "Hiệp Sĩ",
    order: 10,
    skill: "wall",
    passive: "enduring",
    style: "default"
  },
  {
    id: "kaykit-barbarian",
    name: "Chiến Binh Man",
    order: 20,
    skill: "armor",
    passive: "sturdy",
    style: "heavy"
  },
  {
    id: "kaykit-rogue",
    name: "Đạo Tặc",
    order: 30,
    skill: "dash",
    passive: "nimble",
    style: "swift"
  },
  {
    id: "kaykit-rogue-hooded",
    name: "Sát Thủ",
    order: 40,
    skill: "lunge",
    passive: "swift",
    style: "swift"
  },
  {
    id: "kaykit-mage",
    name: "Pháp Sư",
    order: 50,
    skill: "riposte",
    passive: "sly",
    style: "caster"
  },
  {
    id: "kaykit-skeleton-mage",
    name: "Pháp Sư Xương",
    order: 60,
    skill: "kick",
    passive: "steady",
    style: "caster"
  },
  {
    id: "kaykit-skeleton-whirl",
    name: "Hồn Xương",
    order: 70,
    skill: "spin",
    passive: "zeal",
    style: "default"
  }
];

/** Map theo thứ tự hiển thị: lưới va chạm (bit, base64) và chỗ xuất phát, tính bằng mét (hình nằm ở client). */
export const MAP_DATA: MapData[] = [
  {
    id: "arena",
    name: "Đấu trường cổ",
    order: 10,
    cell: 1,
    x0: -33,
    z0: -36,
    w: 73,
    h: 78,
    solid: "AAAAAAAAAAAAAAAAAAAAAAAAACABAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAQAQAQAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOD///8fAgAAAEAAAAAgAAAAAIAAAABAAAAAAgABAACAAAAAAAACAAAAAQAAAAAEAAAAAgAAAAAIAAAABAEAAAAQAAAACAAAAAAgAAAAEAAAAABAgAAQIAAAAACAAAAAQAAAAAAAAQAAgAAAAAQAAgAAAAEAAAAABAAAAAIAAAAACAAAAAQAAAAAEAAAAAgAAAAAIAAAABAAAAAgQAAAACAAAAAAgAAAAEAAAAAAAgEAAIAAAAAAAAIAAAABAAAAAAQAAAACAIAAAAgQAAIEAAAAABAAAAAIAAAAACAAAAAQAAAAAEAAAAAgAAAAAIAAAABAAAAAAAABAACAAAAAAAACAAAAAQAAAAAEAAAAAgAAAAAIAAAABAAAAADw////DwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAASAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    spawns: [
      [
        -2.5,
        -4.5
      ],
      [
        2.5,
        -4.5
      ],
      [
        -4.5,
        1.5
      ],
      [
        4.5,
        1.5
      ],
      [
        0.5,
        5.5
      ]
    ],
    duel: [
      [
        0,
        4.5
      ],
      [
        0,
        -4.5
      ]
    ]
  },
  {
    id: "grove",
    name: "Rừng thiêng",
    order: 20,
    cell: 1,
    x0: -20,
    z0: -20,
    w: 40,
    h: 41,
    solid: "AAAAAAAAAAAAAAAAAgAAAAAAAgAAAQAAAACA/wECAOD/BwAAeAAeAAAcADgAAA4AcAAAAwDAAIADAMABoAEAnAHAAAAMI8AIAAADYAAAAAZgAIEABmAAAAAGYAAAAAZkAADgB+AHAAAGYAAAACZgAAAABmAAgQAGYAAAAAbAAAAQA8AwAAADgDkAgAGEAwDAAQADAMAgAA4AcAAAHAA4AAB4AB4AAOL/BwAAgP8BAAAAAIAAAAAAAAAAAIAAAACAAAAAAAAAAAAAAAAAAA==",
    spawns: [
      [
        -4.5,
        -10.5
      ],
      [
        4.5,
        -10.5
      ],
      [
        -10.5,
        -4.5
      ],
      [
        10.5,
        -4.5
      ],
      [
        -10.5,
        4.5
      ],
      [
        10.5,
        4.5
      ],
      [
        -4.5,
        10.5
      ],
      [
        4.5,
        10.5
      ]
    ],
    duel: [
      [
        0.5,
        7.5
      ],
      [
        -0.5,
        -7.5
      ]
    ],
    height: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgICAgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQICAgIBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAECAgICAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgICAgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEBAQEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
  },
  {
    id: "keep",
    name: "Sân thành",
    order: 30,
    cell: 1,
    x0: -7,
    z0: -14,
    w: 14,
    h: 28,
    solid: "/38AGAAGgBFiABgABoABYIQYAAaAAWADGMAGgAFgABghBoABYAAYAEaIAWAAGAD+/w==",
    spawns: [
      [
        -4.5,
        -10.5
      ],
      [
        4.5,
        -10.5
      ],
      [
        -0.5,
        -6.5
      ],
      [
        0.5,
        6.5
      ],
      [
        -4.5,
        10.5
      ],
      [
        4.5,
        10.5
      ]
    ],
    duel: [
      [
        0.5,
        11.5
      ],
      [
        -0.5,
        -11.5
      ]
    ],
    height: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAAAAAAAAAAAAAAICAgIAAAAAAAAAAAAAAgICAgAAAAAAAAAAAAABAQEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
  },
  {
    id: "fort",
    name: "Pháo đài",
    order: 40,
    cell: 1,
    x0: -12,
    z0: -12,
    w: 24,
    h: 24,
    solid: "////AQCAAQCAAQCAAYCAAQCAAQCAAQCAAQCEAQCAAQCAAQCAAQCAAQCAAQCAIQCAAQCAAQCAAQCAAQGAAQCAAQCAAQCA////",
    spawns: [
      [
        -2.5,
        -9.5
      ],
      [
        5.5,
        -8.5
      ],
      [
        2.5,
        -3.5
      ],
      [
        9.5,
        -1.5
      ],
      [
        -9.5,
        1.5
      ],
      [
        -2.5,
        3.5
      ],
      [
        -5.5,
        8.5
      ],
      [
        2.5,
        9.5
      ]
    ],
    duel: [
      [
        -8.5,
        8.5
      ],
      [
        8.5,
        -8.5
      ]
    ],
    height: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAICAgICAgAAAAAAAAAAAAAAAAAAAAAAAAICAgICAgAAAAAAAAAAAAAAAAAAAAAAAAICAgICAgEAAAAAAAAAAAAAAAAAAAAAAAICAgICAgEAAAAAAAAAAAAAAAAAAAAAAAICAgICAgAAAAABAQAAAAAAAAAAAAAAAAICAgICAgAAAAACAgAAAAAAAAAAAAAAAAAAAQEAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgAAAAAAAAEBAAAAAAAAAAAAAAAAAAACAgAAAAACAgICAgIAAAAAAAAAAAAAAAABAQAAAAACAgICAgIAAAAAAAAAAAAAAAAAAAAAAAECAgICAgIAAAAAAAAAAAAAAAAAAAAAAAECAgICAgIAAAAAAAAAAAAAAAAAAAAAAAACAgICAgIAAAAAAAAAAAAAAAAAAAAAAAACAgICAgIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
  }
];
