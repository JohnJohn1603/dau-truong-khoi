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

/** Ghi công tài sản không phải của dự án (hiện trong mục Giới thiệu). */
export const CREDITS = [];
