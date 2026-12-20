// Hình vũ khí: voxel dựng sẵn (kiếm, rìu, giáo, kiếm khiên, song đao, dao găm) hoặc model GLB nhập qua content/ (danh mục trong content.gen.js).
// Mọi vũ khí có cùng khung: mét, tay phải ở gốc, chuôi → mũi theo +Y, xoay quanh +Y bằng `spin` (mặt lưỡi khi chém).
// gripL: chỗ tay trái nắm trong khung đó; IK tay trái của bot và của góc nhìn thứ nhất bám vào điểm này.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { WEAPON_VISUALS } from '../content.gen.js';

/** Vũ khí voxel dựng sẵn: 'sword', 'axe', 'spear', 'shield' (kiếm + khiên), 'dual' (song đao), 'dagger'. Dùng làm hình chính hoặc hình tạm khi GLB đang tải. */
export function buildVoxelWeapon(kind, spin = null) {
  const w = new THREE.Group(); if (!spin) { spin = new THREE.Group(); w.add(spin); }
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const steel = M(0xcdd4dc), wood = M(0x5b3f25), gold = M(0xb8913a), darkSteel = M(0x8e979f);
  const b = (sx, sy, sz, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = true; spin.add(me); return me; };
  if (kind === 'sword') {
    b(.05, .4, .05, wood, 0, -.06, 0); b(.085, .07, .085, gold, 0, -.29, 0); // long grip: room for both hands
    b(.32, .05, .07, gold, 0, .16, 0); b(.075, .9, .025, steel, 0, .64, 0); b(.012, .86, .03, darkSteel, 0, .62, 0); b(.045, .08, .022, steel, 0, 1.12, 0);
  } else if (kind === 'spear') { // long shaft held with both hands far apart, leaf blade at the end
    b(.045, 2.0, .045, wood, 0, .55, 0); b(.06, .06, .06, darkSteel, 0, -.46, 0); b(.07, .1, .07, darkSteel, 0, 1.56, 0);
    b(.09, .22, .025, steel, 0, 1.72, 0); b(.05, .1, .02, steel, 0, 1.86, 0); b(.012, .28, .03, darkSteel, 0, 1.72, 0);
  } else if (kind === 'shield') { // short arming sword in the right hand; the round shield is the off-hand item (built below)
    b(.045, .17, .045, wood, 0, -.01, 0); b(.07, .05, .07, gold, 0, -.11, 0);
    b(.24, .045, .06, gold, 0, .1, 0); b(.065, .66, .022, steel, 0, .45, 0); b(.012, .62, .026, darkSteel, 0, .44, 0); b(.04, .07, .02, steel, 0, .81, 0);
  } else if (kind === 'dual') { // right-hand sabre; its twin is the off-hand item
    sabre(b, steel, wood, gold);
  } else if (kind === 'dagger') { // reverse grip: the blade comes out of the bottom of the fist (−Y), pommel on top
    b(.038, .14, .038, wood, 0, 0, 0); b(.055, .045, .055, gold, 0, .09, 0);
    b(.14, .03, .05, gold, 0, -.08, 0); b(.05, .3, .018, steel, 0, -.25, 0); b(.01, .27, .022, darkSteel, 0, -.24, 0); b(.03, .07, .016, steel, 0, -.43, 0);
  } else {
    b(.055, 1.08, .055, wood, 0, .36, 0); b(.05, .2, .09, darkSteel, 0, .8, -.06); b(.04, .34, .16, steel, 0, .8, -.18); b(.03, .42, .05, steel, 0, .8, -.28); b(.04, .08, .12, darkSteel, 0, .82, .08); b(.07, .06, .07, darkSteel, 0, -.17, 0);
  }
  // off-hand item (left hand), posed on its own by rig/holds.js
  let off = null, offSpin = null;
  if (kind === 'shield' || kind === 'dual') {
    off = new THREE.Group(); offSpin = new THREE.Group(); off.add(offSpin);
    const o = (sx, sy, sz, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = true; offSpin.add(me); return me; };
    if (kind === 'dual') sabre(o, steel, wood, gold);
    else { // round shield, face toward −Z, the hand holds the strap on its back
      const face = M(0x6b4a2a), rim = M(0x9aa2aa), R = .29;
      // stepped disc: wooden face on top of a slightly larger iron rim disc, two iron bands across the face
      const disc = (r, m, z, d) => { for (let y = -r + .025; y < r; y += .05) { const wdt = 2 * Math.sqrt(Math.max(0, r * r - (y + .025) * (y + .025))); o(Math.max(wdt, .06), .05, d, m, 0, y + .025, z); } };
      disc(R, face, -.035, .02); disc(R + .025, rim, -.055, .02); disc(R, face, -.075, .02); // wooden back, iron rim, wooden front
      o(.035, 2 * R - .02, .02, rim, 0, 0, -.09); o(2 * R - .02, .035, .02, rim, 0, 0, -.09);
      o(.11, .11, .04, darkSteel, 0, 0, -.1); o(.06, .06, .03, gold, 0, 0, -.125); o(.14, .035, .03, wood, 0, 0, -.012); // boss, strap
    }
  }
  return { w, spin, off, offSpin };
}
/** Curved sabre (song đao), hand at the origin, blade along +Y. */
function sabre(b, steel, wood, gold) {
  b(.04, .16, .04, wood, 0, -.02, 0); b(.05, .04, .05, gold, 0, -.11, 0); b(.16, .04, .05, gold, 0, .08, 0);
  b(.06, .4, .02, steel, 0, .3, 0); b(.055, .2, .02, steel, .015, .58, 0); b(.04, .08, .018, steel, .03, .71, 0);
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

/** Hình cho một vũ khí của lõi (shared Weapon). Trả về { w, spin, off, offSpin, gripL, ready } ngay lập tức (off: vật tay trái: khiên, đao thứ hai);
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
