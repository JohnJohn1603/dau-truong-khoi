// Hình vũ khí: voxel dựng sẵn (kiếm, rìu) hoặc model GLB nhập qua content/ (danh mục trong content.gen.js).
// Mọi vũ khí có cùng khung: mét, tay phải ở gốc, chuôi → mũi theo +Y, xoay quanh +Y bằng `spin` (mặt lưỡi khi chém).
// gripL: chỗ tay trái nắm trong khung đó; IK tay trái của bot và của góc nhìn thứ nhất bám vào điểm này.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { WEAPON_VISUALS } from '../content.gen.js';

/** Vũ khí voxel dựng sẵn theo nhóm (weapon.class): 'sword' hoặc 'axe'. Dùng làm hình chính hoặc hình tạm khi GLB đang tải. */
export function buildVoxelWeapon(kind, spin = null) {
  const w = new THREE.Group(); if (!spin) { spin = new THREE.Group(); w.add(spin); }
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const steel = M(0xcdd4dc), wood = M(0x5b3f25), gold = M(0xb8913a), darkSteel = M(0x8e979f);
  const b = (sx, sy, sz, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = true; spin.add(me); return me; };
  if (kind === 'sword') {
    b(.05, .4, .05, wood, 0, -.06, 0); b(.085, .07, .085, gold, 0, -.29, 0); // long grip: room for both hands
    b(.32, .05, .07, gold, 0, .16, 0); b(.075, .9, .025, steel, 0, .64, 0); b(.012, .86, .03, darkSteel, 0, .62, 0); b(.045, .08, .022, steel, 0, 1.12, 0);
  } else {
    b(.055, 1.08, .055, wood, 0, .36, 0); b(.05, .2, .09, darkSteel, 0, .8, -.06); b(.04, .34, .16, steel, 0, .8, -.18); b(.03, .42, .05, steel, 0, .8, -.28); b(.04, .08, .12, darkSteel, 0, .82, .08); b(.07, .06, .07, darkSteel, 0, -.17, 0);
  }
  return { w, spin };
}

const loader = new GLTFLoader();
const models = new Map(); // url → Promise<THREE.Object3D | null>
/** Tải (một lần) model GLB của vũ khí; lỗi tải thì trả null và vũ khí giữ hình voxel tạm. */
export function loadWeaponModel(url) {
  if (!models.has(url)) models.set(url, new Promise(res => loader.load(url, g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      // vật liệu PBR của GLB (kim loại) gần như đen khi không có bản đồ môi trường: đổi sang Phong giống giáp hiệp sĩ,
      // vừa đồng bộ màu với phần còn lại của game vừa nhẹ hơn khi vẽ; texture lọc nearest để giữ chất voxel
      const conv = m => {
        if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.encoding = THREE.LinearEncoding; m.map.needsUpdate = true; }
        const metal = (m.metalness ?? 0) > .3;
        return new THREE.MeshPhongMaterial({ color: m.color, map: m.map || null, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
          side: m.side, specular: metal ? 0x3a3f46 : 0x111111, shininess: metal ? 28 : 6 });
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    res(g.scene);
  }, undefined, e => { console.warn('Không tải được model vũ khí', url, e); res(null); })));
  return models.get(url);
}
/** Tải trước mọi model vũ khí trong danh mục (Xưởng giáp dùng trước khi đo). */
export const preloadWeapons = () => Promise.all(Object.values(WEAPON_VISUALS).filter(v => v.url).map(v => loadWeaponModel(v.url)));

/** Hình cho một vũ khí của lõi (shared Weapon). Trả về { w, spin, gripL, ready } ngay lập tức;
 *  với GLB, `spin` chứa hình voxel tạm cho tới khi model tải xong (ready). */
export function buildWeaponFor(weapon) {
  const vis = WEAPON_VISUALS[weapon.id] || { builtin: weapon.class, gripL: [0, -.18, 0] };
  const wp = buildVoxelWeapon(vis.builtin || weapon.class);
  wp.gripL = new THREE.Vector3().fromArray(vis.gripL);
  wp.ready = Promise.resolve(wp);
  if (vis.url) {
    wp.ready = loadWeaponModel(vis.url).then(tpl => {
      if (!tpl) return wp;
      for (const c of [...wp.spin.children]) { wp.spin.remove(c); c.geometry?.dispose(); }
      const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.fromArray(vis.matrix);
      holder.add(tpl.clone(true)); wp.spin.add(holder);
      return wp;
    });
  }
  return wp;
}
