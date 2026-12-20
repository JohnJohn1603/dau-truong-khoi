// TỰ SINH bởi `npm run assets` từ content/. KHÔNG sửa tay: sửa content/ rồi chạy lại lệnh.

/** Hình vũ khí theo id: dựng sẵn (builtin = hình voxel trong models.js) hoặc model GLB đã chuẩn hoá.
 *  matrix: đưa model về khung vũ khí (mét, tay phải ở gốc, chuôi → mũi theo +Y); gripL / tip: điểm tay trái / mũi trong khung đó. */
export const WEAPON_VISUALS = {
  "axe": {
    "builtin": "axe",
    "gripL": [
      0,
      -0.18,
      0
    ],
    "length": 0.99
  },
  "dagger": {
    "builtin": "dagger",
    "gripL": [
      0,
      -0.12,
      0
    ],
    "length": 0.5
  },
  "dual-blades": {
    "builtin": "dual",
    "gripL": [
      0,
      -0.04,
      0.17
    ],
    "length": 0.75
  },
  "mace": {
    "url": "assets/weapons/mace-9afb8007.glb",
    "matrix": [
      0.01,
      0,
      0,
      0,
      0,
      0,
      -0.01,
      0,
      0,
      0.01,
      0,
      0,
      0,
      0,
      0,
      1
    ],
    "gripL": [
      0,
      -0.17,
      0
    ],
    "tip": [
      0,
      0.99,
      0
    ],
    "length": 0.99
  },
  "spear": {
    "builtin": "spear",
    "gripL": [
      0,
      -0.4,
      0
    ],
    "length": 1.85
  },
  "sword": {
    "builtin": "sword",
    "gripL": [
      0,
      -0.18,
      0
    ],
    "length": 1.16
  },
  "sword-shield": {
    "builtin": "shield",
    "gripL": [
      0,
      -0.06,
      0.13
    ],
    "length": 0.85
  }
};

/** Hình nhân vật theo id: hiệp sĩ voxel dựng sẵn (builtin + skin) hoặc model GLB đã chuẩn hoá. */
export const CHARACTER_VISUALS = {
  "blocky-guard": {
    "url": "assets/characters/blocky-guard-82694664.glb",
    "rig": "rigid",
    "build": "human",
    "matrix": [
      -1.054645,
      0,
      0,
      0,
      0,
      1.054645,
      0,
      0,
      0,
      0,
      -1.054645,
      0,
      0,
      0,
      0,
      1
    ],
    "parts": {
      "hips": "Hips",
      "torso": "Torso",
      "head": "Head",
      "upperarm_R": "UpperArm.R",
      "lowerarm_R": "LowerArm.R",
      "hand_R": "Hand.R",
      "upperarm_L": "UpperArm.L",
      "lowerarm_L": "LowerArm.L",
      "hand_L": "Hand.L",
      "upperleg_R": "UpperLeg.R",
      "lowerleg_R": "LowerLeg.R",
      "upperleg_L": "UpperLeg.L",
      "lowerleg_L": "LowerLeg.L"
    },
    "joints": {
      "hips": [
        0,
        0.907,
        0
      ],
      "torso": [
        0,
        0.9703,
        0
      ],
      "head": [
        0,
        1.5609,
        0
      ],
      "upperarm_R": [
        0.2531,
        1.4343,
        0
      ],
      "lowerarm_R": [
        0.2637,
        1.1285,
        0
      ],
      "hand_R": [
        0.2637,
        0.8437,
        0
      ],
      "upperarm_L": [
        -0.2531,
        1.4343,
        0
      ],
      "lowerarm_L": [
        -0.2637,
        1.1285,
        0
      ],
      "hand_L": [
        -0.2637,
        0.8437,
        0
      ],
      "upperleg_R": [
        0.1055,
        0.8859,
        0
      ],
      "lowerleg_R": [
        0.1055,
        0.443,
        0
      ],
      "upperleg_L": [
        -0.1055,
        0.8859,
        0
      ],
      "lowerleg_L": [
        -0.1055,
        0.443,
        0
      ]
    },
    "dims": {
      "hipY": 0.8859,
      "thigh": 0.4429,
      "torsoY": 0.9703,
      "shX": 0.2531,
      "shY": 0.464,
      "shFwd": 0,
      "neckY": 1.5609,
      "armA": 0.306,
      "armB": 0.2848,
      "shin": 0.443,
      "eyeH": 1.7686,
      "eyeZ": -0.1429
    },
    "headBox": {
      "hx": 0.1424,
      "y0": 0.0105,
      "y1": 0.3691,
      "hz": 0.1529
    },
    "torsoBox": {
      "hx": 0.1931,
      "y0": -0.0106,
      "y1": 0.5062,
      "hz": 0.1582
    },
    "legBox": {
      "hx": 0.0686,
      "hz": 0.1477
    },
    "tint": "Cloth",
    "tab": 4938360
  },
  "bone-guard": {
    "url": "assets/characters/bone-guard-617b05aa.glb",
    "rig": "skinned",
    "build": "human",
    "matrix": [
      -1.051771,
      0,
      0,
      0,
      0,
      1.051771,
      0,
      0,
      0,
      0,
      -1.051771,
      0,
      0,
      0,
      0,
      1
    ],
    "parts": {
      "hips": "mixamorig:Hips",
      "torso": "mixamorig:Spine",
      "head": "mixamorig:Head",
      "upperarm_R": "mixamorig:RightArm",
      "lowerarm_R": "mixamorig:RightForeArm",
      "hand_R": "mixamorig:RightHand",
      "upperarm_L": "mixamorig:LeftArm",
      "lowerarm_L": "mixamorig:LeftForeArm",
      "hand_L": "mixamorig:LeftHand",
      "upperleg_R": "mixamorig:RightUpLeg",
      "lowerleg_R": "mixamorig:RightLeg",
      "upperleg_L": "mixamorig:LeftUpLeg",
      "lowerleg_L": "mixamorig:LeftLeg"
    },
    "joints": {
      "hips": [
        0,
        0.9992,
        0
      ],
      "torso": [
        0,
        1.0307,
        0
      ],
      "head": [
        0,
        1.5882,
        0
      ],
      "upperarm_R": [
        0.2524,
        1.4409,
        -0.0421
      ],
      "lowerarm_R": [
        0.2524,
        1.1254,
        -0.0421
      ],
      "hand_R": [
        0.2524,
        0.8309,
        -0.0421
      ],
      "upperarm_L": [
        -0.2524,
        1.4409,
        -0.0421
      ],
      "lowerarm_L": [
        -0.2524,
        1.1254,
        -0.0421
      ],
      "hand_L": [
        -0.2524,
        0.8309,
        -0.0421
      ],
      "upperleg_R": [
        0.1052,
        0.9676,
        0
      ],
      "lowerleg_R": [
        0.1052,
        0.5259,
        0
      ],
      "upperleg_L": [
        -0.1052,
        0.9676,
        0
      ],
      "lowerleg_L": [
        -0.1052,
        0.5259,
        0
      ]
    },
    "dims": {
      "hipY": 0.9676,
      "thigh": 0.4417,
      "torsoY": 1.0307,
      "shX": 0.2524,
      "shY": 0.4102,
      "shFwd": 0.0421,
      "neckY": 1.5882,
      "armA": 0.3155,
      "armB": 0.2945,
      "shin": 0.5259,
      "eyeH": 1.7738,
      "eyeZ": -0.1267
    },
    "headBox": {
      "hx": 0.1315,
      "y0": -0.0053,
      "y1": 0.3418,
      "hz": 0.1367
    },
    "torsoBox": {
      "hx": 0.1924,
      "y0": -0.1682,
      "y1": 0.568,
      "hz": 0.1367
    },
    "legBox": {
      "hx": 0.0684,
      "hz": 0.1683
    },
    "tint": "Cloth",
    "tab": 4938360
  },
  "kaykit-knight": {
    "url": "assets/characters/kaykit-knight-cf3fcbfc.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.78246,
      0,
      0,
      0,
      0,
      0.78246,
      0,
      0,
      0,
      0,
      -0.78246,
      0,
      0,
      0.000021,
      0,
      1
    ],
    "parts": {
      "hips": "hips",
      "torso": "spine",
      "head": "head",
      "upperarm_R": "upperarm.r",
      "lowerarm_R": "lowerarm.r",
      "hand_R": "wrist.r",
      "upperarm_L": "upperarm.l",
      "lowerarm_L": "lowerarm.l",
      "hand_L": "wrist.l",
      "upperleg_R": "upperleg.r",
      "lowerleg_R": "lowerleg.r",
      "upperleg_L": "upperleg.l",
      "lowerleg_L": "lowerleg.l"
    },
    "joints": {
      "hips": [
        0,
        0.3174,
        0
      ],
      "torso": [
        0,
        0.4677,
        0
      ],
      "head": [
        0,
        0.9714,
        0
      ],
      "upperarm_R": [
        0.1659,
        0.866,
        0
      ],
      "lowerarm_R": [
        0.3549,
        0.866,
        0.0108
      ],
      "hand_R": [
        0.558,
        0.866,
        0
      ],
      "upperarm_L": [
        -0.1659,
        0.866,
        0
      ],
      "lowerarm_L": [
        -0.3549,
        0.866,
        0.0108
      ],
      "hand_L": [
        -0.558,
        0.866,
        0
      ],
      "upperleg_R": [
        0.1338,
        0.4063,
        0
      ],
      "lowerleg_R": [
        0.1338,
        0.2287,
        -0.0062
      ],
      "upperleg_L": [
        -0.1338,
        0.4063,
        0
      ],
      "lowerleg_L": [
        -0.1338,
        0.2287,
        -0.0062
      ]
    },
    "dims": {
      "hipY": 0.4063,
      "thigh": 0.1777,
      "torsoY": 0.4677,
      "shX": 0.1659,
      "shY": 0.3983,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1893,
      "armB": 0.2034,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.4456,
      "y0": 0.0146,
      "y1": 0.9586,
      "hz": 0.5567
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.3941,
      "y1": 0.5441,
      "hz": 0.3021
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2281
    },
    "tint": null,
    "tab": 4938360
  },
  "knight-grey": {
    "builtin": "knight",
    "skin": "grey"
  },
  "knight-red": {
    "builtin": "knight",
    "skin": "red"
  },
  "knight-straw": {
    "builtin": "knight",
    "skin": "straw"
  }
};

/** Ghi công tài sản không phải của dự án (hiện trong mục Giới thiệu). */
export const CREDITS = [
  {
    "asset": "kaykit-knight",
    "kind": "character",
    "name": "Hiệp Sĩ KayKit",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  }
];
