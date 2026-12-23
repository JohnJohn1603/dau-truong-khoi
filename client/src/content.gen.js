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
  "kaykit-barbarian": {
    "url": "assets/characters/kaykit-barbarian-a2cd5881.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.4339,
      "y0": 0.0146,
      "y1": 0.9048,
      "hz": 0.5779
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.3962,
      "y1": 0.5819,
      "hz": 0.3021
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2005
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "skin:#d9a27c",
      "cuff": "leather:#6b4a2e",
      "glove": "leather:#4e3422"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  },
  "kaykit-knight": {
    "url": "assets/characters/kaykit-knight-023818a9.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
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
      "y0": -0.394,
      "y1": 0.5442,
      "hz": 0.3021
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2281
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "plate:#8a939c",
      "cuff": "plate:#6c747c",
      "glove": "plate:#5a6068"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r"
  },
  "kaykit-mage": {
    "url": "assets/characters/kaykit-mage-ed42c066.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.8188,
      "y0": 0.0146,
      "y1": 1.3782,
      "hz": 1.0098
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.4245,
      "y1": 0.5565,
      "hz": 0.3026
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2005
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "cloth:#4f4a8f",
      "cuff": "plate:#c9a046",
      "glove": "skin:#e3b48c"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  },
  "kaykit-rogue": {
    "url": "assets/characters/kaykit-rogue-bef528ce.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.4375,
      "y0": 0.0146,
      "y1": 0.7398,
      "hz": 0.4063
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.394,
      "y1": 0.509,
      "hz": 0.3021
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2005
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "cloth:#3f7a3a",
      "cuff": "leather:#6b4a2e",
      "glove": "leather:#4a3020"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  },
  "kaykit-rogue-hooded": {
    "url": "assets/characters/kaykit-rogue-hooded-4a82d548.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.4295,
      "y0": 0.0146,
      "y1": 0.7901,
      "hz": 0.461
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.394,
      "y1": 0.509,
      "hz": 0.3021
    },
    "legBox": {
      "hx": 0.0955,
      "hz": 0.2005
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "cloth:#2f5f3a",
      "cuff": "leather:#5a3b26",
      "glove": "leather:#3a2618"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  },
  "kaykit-skeleton-mage": {
    "url": "assets/characters/kaykit-skeleton-mage-b1d3b95a.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.7147,
      "y0": 0.0146,
      "y1": 1.0867,
      "hz": 0.694
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.0386,
      "y1": 0.6425,
      "hz": 0.3013
    },
    "legBox": {
      "hx": 0.0943,
      "hz": 0.1958
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "cloth:#8e2f2f",
      "cuff": "plate:#c9a046",
      "glove": "bone:#e6dfc8"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  },
  "kaykit-skeleton-whirl": {
    "url": "assets/characters/kaykit-skeleton-whirl-3b237fe8.glb",
    "rig": "skinned",
    "build": "chibi",
    "matrix": [
      -0.782454,
      0,
      0,
      0,
      0,
      0.782454,
      0,
      0,
      0,
      0,
      -0.782454,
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
        0.4676,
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
        0.3548,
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
        -0.3548,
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
      "torsoY": 0.4676,
      "shX": 0.1659,
      "shY": 0.3984,
      "shFwd": 0,
      "neckY": 0.9714,
      "armA": 0.1892,
      "armB": 0.2035,
      "shin": 0.2286,
      "eyeH": 1.4526,
      "eyeZ": -0.5467
    },
    "headBox": {
      "hx": 0.5972,
      "y0": 0.0146,
      "y1": 1.0555,
      "hz": 0.5933
    },
    "torsoBox": {
      "hx": 0.1059,
      "y0": -0.1389,
      "y1": 0.5588,
      "hz": 0.3025
    },
    "legBox": {
      "hx": 0.1049,
      "hz": 0.2437
    },
    "tint": null,
    "tab": 4938360,
    "fpArm": {
      "sleeve": "bone:#e6dfc8",
      "cuff": "plate:#7a7f88",
      "glove": "bone:#e6dfc8"
    },
    "clips": {
      "idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "walk": {
        "clip": "Walking_A",
        "dur": 1.067
      },
      "run": {
        "clip": "Running_A",
        "dur": 0.8
      },
      "back": {
        "clip": "Walking_Backwards",
        "dur": 1.067
      },
      "strafeL": {
        "clip": "Running_Strafe_Left",
        "dur": 0.8
      },
      "strafeR": {
        "clip": "Running_Strafe_Right",
        "dur": 0.8
      },
      "block": {
        "clip": "Blocking",
        "dur": 1.067
      },
      "jump": {
        "clip": "Jump_Idle",
        "dur": 1.067
      },
      "land": {
        "clip": "Jump_Land",
        "dur": 0.667
      },
      "blockHit": {
        "clip": "Block_Hit",
        "dur": 1.067
      },
      "hit": {
        "clip": "Hit_A",
        "dur": 0.667
      },
      "death": {
        "clip": "Death_A",
        "dur": 0.8
      },
      "death2": {
        "clip": "Death_B",
        "dur": 2.633
      },
      "dodgeL": {
        "clip": "Dodge_Left",
        "dur": 0.4
      },
      "dodgeR": {
        "clip": "Dodge_Right",
        "dur": 0.4
      },
      "kick": {
        "clip": "Unarmed_Melee_Attack_Kick",
        "swing": 0.12,
        "end": 0.37,
        "dur": 0.933
      },
      "spin": {
        "clip": "2H_Melee_Attack_Spin",
        "swing": 0.65,
        "end": 1.35,
        "dur": 2.4
      },
      "two_idle": {
        "clip": "2H_Melee_Idle",
        "dur": 1.067
      },
      "two_slash": {
        "clip": "2H_Melee_Attack_Slice",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.1
      },
      "two_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "two_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "one_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "one_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.22,
        "end": 0.37,
        "dur": 1.067
      },
      "one_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "one_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "dual_idle": {
        "clip": "Idle",
        "dur": 1.067
      },
      "dual_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      },
      "dual_stab": {
        "clip": "Dualwield_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "dual_over": {
        "clip": "Dualwield_Melee_Attack_Chop",
        "swing": 0.42,
        "end": 0.6,
        "dur": 1.267
      },
      "heavy_slash": {
        "clip": "1H_Melee_Attack_Slice_Diagonal",
        "swing": 0.33,
        "end": 0.45,
        "dur": 1
      },
      "heavy_stab": {
        "clip": "2H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "heavy_over": {
        "clip": "2H_Melee_Attack_Chop",
        "swing": 0.68,
        "end": 0.87,
        "dur": 1.633
      },
      "swift_slash": {
        "clip": "1H_Melee_Attack_Slice_Horizontal",
        "swing": 0.2,
        "end": 0.3,
        "dur": 1.067
      },
      "swift_stab": {
        "clip": "1H_Melee_Attack_Stab",
        "swing": 0.35,
        "end": 0.43,
        "dur": 1.6
      },
      "swift_over": {
        "clip": "1H_Melee_Attack_Chop",
        "swing": 0.5,
        "end": 0.65,
        "dur": 1.067
      },
      "caster_slash": {
        "clip": "Dualwield_Melee_Attack_Slice",
        "swing": 0.55,
        "end": 0.83,
        "dur": 1.167
      }
    },
    "hand": "handslot.r",
    "clipUrl": "assets/characters/kaykit-knight-023818a9.glb"
  }
};

/** Hình map theo id: url = file khối (client/src/world.js đọc), voxel = cạnh khối (m), đuốc / cờ / nền, bounds = [x0, z0, x1, z1] (m). */
export const MAP_VISUALS = {
  "arena": {
    "url": "assets/maps/arena-f331b941.bin",
    "voxel": 1,
    "plane": "meadow",
    "sky": "day",
    "desc": "Sân vuông, 4 cột gạch",
    "torches": [
      [
        -6.5,
        3,
        -6.5
      ],
      [
        6.5,
        3,
        -6.5
      ],
      [
        -6.5,
        3,
        6.5
      ],
      [
        6.5,
        3,
        6.5
      ]
    ],
    "banners": [
      {
        "at": [
          -4,
          2.3,
          -14.98
        ],
        "rot": 0,
        "style": 0
      },
      {
        "at": [
          4,
          2.3,
          -14.98
        ],
        "rot": 0,
        "style": 1
      },
      {
        "at": [
          -4,
          2.3,
          14.98
        ],
        "rot": 180,
        "style": 1
      },
      {
        "at": [
          4,
          2.3,
          14.98
        ],
        "rot": 180,
        "style": 0
      },
      {
        "at": [
          -14.98,
          2.3,
          -4
        ],
        "rot": 90,
        "style": 0
      },
      {
        "at": [
          -14.98,
          2.3,
          4
        ],
        "rot": 90,
        "style": 1
      },
      {
        "at": [
          14.98,
          2.3,
          -4
        ],
        "rot": -90,
        "style": 1
      },
      {
        "at": [
          14.98,
          2.3,
          4
        ],
        "rot": -90,
        "style": 0
      }
    ],
    "bounds": [
      -33,
      -36,
      40,
      42
    ]
  },
  "fort": {
    "url": "assets/maps/fort-e66fd395.bin",
    "voxel": 1,
    "plane": "meadow",
    "sky": "day",
    "desc": "Hai ụ cao, cầu hẹp giữa sân",
    "torches": [
      [
        -5.5,
        1,
        -10.5
      ],
      [
        3.5,
        3,
        -7.5
      ],
      [
        6.5,
        3,
        -3.5
      ],
      [
        -6.5,
        3,
        3.5
      ],
      [
        -3.5,
        3,
        7.5
      ],
      [
        5.5,
        1,
        10.5
      ]
    ],
    "banners": [
      {
        "at": [
          -4,
          2.4,
          -10.98
        ],
        "rot": 0,
        "style": 0
      },
      {
        "at": [
          4,
          2.4,
          10.98
        ],
        "rot": 180,
        "style": 1
      },
      {
        "at": [
          -10.98,
          2.4,
          4
        ],
        "rot": 90,
        "style": 1
      },
      {
        "at": [
          10.98,
          2.4,
          -4
        ],
        "rot": -90,
        "style": 0
      }
    ],
    "bounds": [
      -12,
      -12,
      12,
      12
    ]
  },
  "grove": {
    "url": "assets/maps/grove-c3f29fb8.bin",
    "voxel": 1,
    "plane": "meadow",
    "sky": "mist",
    "desc": "Sân tròn, tế đàn cao giữa sân",
    "torches": [
      [
        -3.5,
        3,
        -3.5
      ],
      [
        3.5,
        3,
        -3.5
      ],
      [
        -3.5,
        3,
        3.5
      ],
      [
        3.5,
        3,
        3.5
      ]
    ],
    "banners": [],
    "bounds": [
      -20,
      -20,
      20,
      21
    ]
  },
  "keep": {
    "url": "assets/maps/keep-128d69e3.bin",
    "voxel": 1,
    "plane": "meadow",
    "sky": "dusk",
    "desc": "Sân hẹp và dài, bệ cao giữa sân",
    "torches": [
      [
        -2.5,
        4,
        -9.5
      ],
      [
        2.5,
        4,
        -9.5
      ],
      [
        -2.5,
        4,
        9.5
      ],
      [
        2.5,
        4,
        9.5
      ]
    ],
    "banners": [
      {
        "at": [
          -5.98,
          2.8,
          -4
        ],
        "rot": 90,
        "style": 0
      },
      {
        "at": [
          -5.98,
          2.8,
          4
        ],
        "rot": 90,
        "style": 1
      },
      {
        "at": [
          5.98,
          2.8,
          -4
        ],
        "rot": -90,
        "style": 1
      },
      {
        "at": [
          5.98,
          2.8,
          4
        ],
        "rot": -90,
        "style": 0
      },
      {
        "at": [
          -0.5,
          3,
          12.98
        ],
        "rot": 180,
        "style": 0
      },
      {
        "at": [
          -0.5,
          3,
          -12.98
        ],
        "rot": 0,
        "style": 1
      }
    ],
    "bounds": [
      -7,
      -14,
      7,
      14
    ]
  }
};

/** Ghi công tài sản không phải của dự án (hiện trong mục Giới thiệu). */
export const CREDITS = [
  {
    "asset": "kaykit-barbarian",
    "kind": "character",
    "name": "Chiến Binh Man",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-knight",
    "kind": "character",
    "name": "Hiệp Sĩ",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-mage",
    "kind": "character",
    "name": "Pháp Sư",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-rogue",
    "kind": "character",
    "name": "Đạo Tặc",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-rogue-hooded",
    "kind": "character",
    "name": "Sát Thủ",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
    "attribution": "KayKit Character Pack: Adventurers — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-skeleton-mage",
    "kind": "character",
    "name": "Pháp Sư Xương",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0",
    "attribution": "KayKit Character Pack: Skeletons — Kay Lousberg (www.kaylousberg.com), CC0"
  },
  {
    "asset": "kaykit-skeleton-whirl",
    "kind": "character",
    "name": "Hồn Xương",
    "author": "Kay Lousberg (KayKit)",
    "license": "CC0-1.0",
    "url": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0",
    "attribution": "KayKit Character Pack: Skeletons — Kay Lousberg (www.kaylousberg.com), CC0"
  }
];
