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
  "sword": {
    "builtin": "sword",
    "gripL": [
      0,
      -0.18,
      0
    ],
    "length": 1.16
  }
};

/** Hình nhân vật theo id: hiệp sĩ voxel dựng sẵn (builtin + skin) hoặc model GLB đã chuẩn hoá. */
export const CHARACTER_VISUALS = {
  "blocky-guard": {
    "url": "assets/characters/blocky-guard-82694664.glb",
    "rig": "rigid",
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
export const CREDITS = [];
