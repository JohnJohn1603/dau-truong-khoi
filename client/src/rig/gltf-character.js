// Nhân vật nhập từ GLB: mỗi bộ phận trong model được gắn vào đúng nhóm của rig (chân, ống chân, thân, đầu, đoạn tay của IK),
// nên mọi chuyển động tự tính (IK hai tay, né thân, thở, giật, ngã) chạy y như với hiệp sĩ dựng sẵn.
//  - khối cứng (rigid): lưới của từng bộ phận được chuyển vào nhóm;
//  - da bọc xương (skinned): xương của từng vai trò được chuyển vào nhóm, lưới da đi theo xương; xương phụ (cổ, xương vai,
//    ngón tay, bàn chân) vẫn là con của xương cha nên đi theo luôn.
// Dữ liệu (khớp, số đo, hộp va chạm, ma trận chuẩn hoá) do `npm run assets` sinh ra.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { rand } from '../config.js';
import { BUILTIN_RIG } from './builtin-knight.js';
import { fitTwoHand } from './fit-pose.js';
import { setupMotion } from './motion.js';
import { buildFpArm } from './fp-arms.js';

const loader = new GLTFLoader();
const pending = new Map(), loaded = new Map(), clipsOf = new Map(); // url → Promise / mẫu đã tải / clip chuyển động

/** Vật liệu PBR của GLB → Phong (đồng bộ ánh sáng với giáp hiệp sĩ, nhẹ hơn); texture lọc nearest giữ chất voxel. */
export function toPhong(m, skinning = false) {
  // game vẽ ở không gian màu tuyến tính (không đặt outputEncoding): đọc texture như màu hiển thị, nếu không sẽ tối đi
  if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.encoding = THREE.LinearEncoding; m.map.needsUpdate = true; }
  const metal = (m.metalness ?? 0) > .3;
  const p = new THREE.MeshPhongMaterial({ color: m.color, map: m.map || null, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
    side: m.side, skinning, specular: metal ? 0x3a3f46 : 0x111111, shininess: metal ? 28 : 6 });
  p.name = m.name; return p;
}
/** Tải (một lần) model nhân vật; lỗi tải thì null (nhân vật sẽ không có lưới, vẫn chạy được). */
export function loadCharacterModel(url) {
  if (!pending.has(url)) pending.set(url, new Promise(res => loader.load(url, gl => {
    gl.scene.traverse(o => { if (o.isMesh) { const c = m => toPhong(m, !!o.isSkinnedMesh); o.material = Array.isArray(o.material) ? o.material.map(c) : c(o.material); } });
    loaded.set(url, gl.scene); clipsOf.set(url, gl.animations || []); res(gl.scene);
  }, undefined, e => { console.warn('Không tải được model nhân vật', url, e); res(null); })));
  return pending.get(url);
}

const Zv = new THREE.Vector3(0, 0, 1), V = (a) => new THREE.Vector3().fromArray(a);
/** Khung gốc của một đoạn tay: tại khớp a, trục +Z hướng về khớp b (đúng quy ước của placeSeg trong models.js). */
const segFrame = (a, b, at = a) => new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(Zv, b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1));
const at = p => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z);

const clean = n => THREE.PropertyBinding.sanitizeNodeName(n);
const ARM_ROLES = ['upperarm_R', 'lowerarm_R', 'hand_R', 'upperarm_L', 'lowerarm_L', 'hand_L'];
const probeBoxes = new Map(); // url → { vai trò → Box3 trong khung gốc của nhóm }

/** Gắn xương của các vai trò vào nhóm đích (kiểu skinned). Trả về nút gốc chứa lưới da, hoặc null nếu model chưa tải.
 *  Mỗi đoạn tay còn có một hộp ẩn bọc phần da của nó, để Kiểm tra rig đo xuyên thân như với lưới khối cứng. */
function attachSkinned(v, tab, targets, mats) {
  const tpl = loaded.get(v.url); if (!tpl) return null;
  const scene = SkeletonUtils.clone(tpl), root = new THREE.Group();
  root.matrixAutoUpdate = false; root.matrix.fromArray(v.matrix); root.add(scene); root.updateMatrixWorld(true);
  const matCopy = new Map(), skinned = [];
  const mat = m => { if (!matCopy.has(m)) { const c = m.clone(); if (v.tint && m.name === v.tint) c.color.setHex(tab); matCopy.set(m, c); mats.push(c); } return matCopy.get(m); };
  scene.traverse(o => { if (!o.isMesh) return; o.material = Array.isArray(o.material) ? o.material.map(mat) : mat(o.material); o.castShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh) skinned.push(o); });
  const roleOf = new Map(Object.entries(v.parts).map(([r, n]) => [clean(n), r]));
  const bones = {}, local = {};
  for (const [role, [, frame]] of Object.entries(targets)) {
    const b = scene.getObjectByName(clean(v.parts[role])); if (!b) { console.warn('Không thấy xương', role, v.parts[role]); continue; }
    bones[role] = b; local[role] = frame.clone().invert().multiply(b.matrixWorld);
  }
  // hộp ẩn của đoạn tay: đỉnh thuộc xương có trọng số lớn nhất, tính lùi lên xương vai trò gần nhất
  if (!probeBoxes.has(v.url)) {
    const boxes = {}, P = new THREE.Vector3(), I = new THREE.Vector4(), W = new THREE.Vector4();
    const inv = Object.fromEntries(ARM_ROLES.filter(r => targets[r]).map(r => [r, targets[r][1].clone().invert()]));
    for (const sm of skinned) {
      const g = sm.geometry, n = g.attributes.position.count;
      for (let i = 0; i < n; i++) {
        I.fromBufferAttribute(g.attributes.skinIndex, i); W.fromBufferAttribute(g.attributes.skinWeight, i);
        let k = 0; for (let c = 1; c < 4; c++) if (W.getComponent(c) > W.getComponent(k)) k = c;
        let b = sm.skeleton.bones[I.getComponent(k)]; while (b && !roleOf.has(b.name)) b = b.parent;
        const role = b && roleOf.get(b.name); if (!inv[role]) continue;
        sm.boneTransform(i, P).applyMatrix4(sm.matrixWorld).applyMatrix4(inv[role]);
        (boxes[role] ||= new THREE.Box3()).expandByPoint(P);
      }
    }
    if (Object.keys(inv).length === ARM_ROLES.length) probeBoxes.set(v.url, boxes); // chỉ lưu khi đo đủ cả hai tay
    else { for (const [role, [group]] of Object.entries(targets)) addProbe(group, boxes[role]); return finish(); }
  }
  for (const [role, [group]] of Object.entries(targets)) addProbe(group, probeBoxes.get(v.url)[role]);
  return finish();
  function finish() {
    for (const [role, b] of Object.entries(bones)) { b.matrixAutoUpdate = false; b.matrix.copy(local[role]); targets[role][0].add(b); }
    return root;
  }
}
function addProbe(group, box) {
  if (!box) return;
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const m = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z)); m.geometry.computeBoundingBox();
  m.position.copy(c); m.visible = false; m.userData.probe = true; group.add(m);
}

/** Gắn lưới của các bộ phận vào nhóm đích. targets: vai trò → [nhóm, khung gốc lúc tư thế gốc]. */
function attachParts(v, tab, targets, mats) {
  const tpl = loaded.get(v.url); if (!tpl) return false;
  const scene = tpl.clone(true), root = new THREE.Group();
  root.matrixAutoUpdate = false; root.matrix.fromArray(v.matrix); root.add(scene); root.updateMatrixWorld(true);
  // GLTFLoader làm sạch tên nút (bỏ . : / [ ], khoảng trắng → _): tra tên theo đúng cách đó (clean)
  const partNames = new Set(Object.values(v.parts).map(clean)), matCopy = new Map();
  const mat = m => { // mỗi nhân vật một bản vật liệu: nháy đỏ khi trúng đòn và màu áo không lan sang người khác
    if (!matCopy.has(m)) { const c = m.clone(); if (v.tint && m.name === v.tint) c.color.setHex(tab); matCopy.set(m, c); mats.push(c); }
    return matCopy.get(m);
  };
  for (const [role, [group, frame]] of Object.entries(targets)) {
    const node = scene.getObjectByName(clean(v.parts[role])); if (!node) { console.warn('Không thấy bộ phận', role, v.parts[role]); continue; }
    const meshes = [], walk = o => { if (o.isMesh) meshes.push(o); for (const c of o.children) if (!partNames.has(c.name)) walk(c); };
    walk(node);
    const inv = frame.clone().invert();
    for (const m of meshes) {
      const me = new THREE.Mesh(m.geometry, Array.isArray(m.material) ? m.material.map(mat) : mat(m.material));
      me.matrixAutoUpdate = false; me.matrix.multiplyMatrices(inv, m.matrixWorld); me.castShadow = true; group.add(me);
    }
  }
  return true;
}

/** Rig cho một nhân vật GLB khối cứng, mặc màu áo `tab`. Trả về ngay; lưới gắn vào khi model tải xong (k.ready). */
export function buildGltfCharacter(v, tab) {
  const J = Object.fromEntries(Object.entries(v.joints).map(([k, p]) => [k, V(p)]));
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const leg = s => { const hip = J['upperleg_' + s], knee = J['lowerleg_' + s]; const p = new THREE.Group(); p.position.copy(hip); g.add(p);
    const sh = new THREE.Group(); sh.position.copy(knee).sub(hip); p.add(sh); p.userData.shin = sh; return p; };
  const legL = leg('L'), legR = leg('R');
  const torso = new THREE.Group(); torso.position.copy(J.torso); g.add(torso);
  const head = new THREE.Group(); head.position.copy(J.head); g.add(head);
  const seg = len => { const p = new THREE.Group(); g.add(p); p.userData.len = len; return p; };
  const arm = () => { const hand = new THREE.Group(); g.add(hand); return { up: seg(v.dims.armA), lo: seg(v.dims.armB), hand, pa: 0 }; };
  const armR = arm(), armL = arm();
  const pivot = new THREE.Group(); pivot.rotation.order = 'YXZ'; g.add(pivot);
  const hb = v.headBox, tb = v.torsoBox, mats = [];
  const k = {
    ...BUILTIN_RIG, dims: v.dims, headBox: hb, torsoBox: tb, legBox: v.legBox, twoHand: v.build === 'chibi' ? fitTwoHand(v) : BUILTIN_RIG.twoHand,
    g, legL, legR, torso, head, armR, armL, pivot, mats, eyes: [], xMarks: [],
    colBoxes: [{ obj: head, min: new THREE.Vector3(-hb.hx, hb.y0, -hb.hz), max: new THREE.Vector3(hb.hx, hb.y1, hb.hz) },
      { obj: torso, min: new THREE.Vector3(-tb.hx, tb.y0, -tb.hz), max: new THREE.Vector3(tb.hx, tb.y1, tb.hz) }],
    build: v.build, weapon: null, twist: 0, dodge: 0, nod: 0, bt: rand(0, 6), hit: 0, hitSide: 1, lastFlash: 0, fallSide: 1, blinkAt: rand(2, 4), blinkT: 0, reachErr: 0,
  };
  const targets = {
    hips: [g, new THREE.Matrix4()], torso: [torso, at(J.torso)], head: [head, at(J.head)],
    upperleg_L: [legL, at(J.upperleg_L)], lowerleg_L: [legL.userData.shin, at(J.lowerleg_L)],
    upperleg_R: [legR, at(J.upperleg_R)], lowerleg_R: [legR.userData.shin, at(J.lowerleg_R)],
  };
  for (const [s, a] of [['R', armR], ['L', armL]]) {
    const S = J['upperarm_' + s], E = J['lowerarm_' + s], W = J['hand_' + s];
    targets['upperarm_' + s] = [a.up, segFrame(S, E)]; targets['lowerarm_' + s] = [a.lo, segFrame(E, W)]; targets['hand_' + s] = [a.hand, segFrame(E, W, W)];
  }
  if (v.clips) { // chạy bằng clip: khung xương giữ nguyên, vũ khí gắn vào xương tay (motion.js)
    k.clips = v.clips;
    const attachClip = () => {
      const tpl = loaded.get(v.url); if (!tpl || (v.clipUrl && !loaded.has(v.clipUrl))) return false;
      const scene = SkeletonUtils.clone(tpl), root = new THREE.Group(), matCopy = new Map();
      root.matrixAutoUpdate = false; root.matrix.fromArray(v.matrix); root.add(scene); g.add(root);
      const mat = m => { if (!matCopy.has(m)) { const c = m.clone(); if (v.tint && m.name === v.tint) c.color.setHex(tab); matCopy.set(m, c); mats.push(c); } return matCopy.get(m); };
      scene.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(mat) : mat(o.material); o.castShadow = true; o.frustumCulled = false; } });
      // giá vũ khí dưới xương tay: bỏ tỉ lệ chuẩn hoá của model để vũ khí cùng cỡ với mọi nhân vật; lưỡi theo +Y của xương như vũ khí gốc của model
      const inv = 1 / new THREE.Vector3().setFromMatrixScale(root.matrix).x;
      const holder = name => { const b = scene.getObjectByName(clean(name)); if (!b) { console.warn('Không thấy xương gắn vũ khí', name); return null; }
        const h = new THREE.Group(); h.scale.setScalar(inv); h.rotation.y = Math.PI; b.add(h); return h; };
      k.handR = holder(v.hand); k.handL = holder(v.hand.replace(/r$/, 'l').replace(/R$/, 'L'));
      if (k.handR) { pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); k.handR.add(pivot); }
      if (k.handL && k.offPivot) { k.offPivot.position.set(0, 0, 0); k.offPivot.rotation.set(0, 0, 0); k.handL.add(k.offPivot); }
      setupMotion(k, scene, clipsOf.get(v.clipUrl || v.url) || [], v); // clipUrl: clip mượn từ nhân vật cùng khung xương
      return true;
    };
    k.ready = attachClip() ? Promise.resolve(k) : Promise.all([loadCharacterModel(v.url), v.clipUrl && loadCharacterModel(v.clipUrl)]).then(() => { attachClip(); return k; });
    return k;
  }
  const attach = v.rig === 'skinned' ? () => { const r = attachSkinned(v, tab, targets, mats); if (r) g.add(r); return !!r; } : () => attachParts(v, tab, targets, mats);
  k.ready = attach() ? Promise.resolve(k) : loadCharacterModel(v.url).then(() => { attach(); return k; });
  return k;
}

/** Tay góc nhìn thứ nhất của nhân vật GLB: rig (số đo) + hàm dựng một tay từ lưới của chính model. */
export function gltfArms(v, tab) {
  const J = Object.fromEntries(Object.entries(v.joints).map(([k, p]) => [k, V(p)]));
  // chibi (tay ngắn, đầu to, mắt ở xa phía trước vai): góc nhìn thứ nhất dùng số đo người thường của hiệp sĩ dựng sẵn
  // (tầm mắt, vai, độ dài tay), lưới tay của model được kéo dài theo đoạn; nếu không, vai nằm sau camera và tay không với tới vũ khí
  const rig = v.build === 'chibi' ? BUILTIN_RIG : { ...BUILTIN_RIG, dims: v.dims, headBox: v.headBox, torsoBox: v.torsoBox, legBox: v.legBox };
  if (v.fpArm) return { rig, build: (parent, side) => buildFpArm(parent, side, v.fpArm, rig.dims) }; // tay voxel vẽ riêng cho góc nhìn thứ nhất
  const build = (parent, side) => {
    const s = side > 0 ? 'R' : 'L', mats = [];
    const seg = len => { const p = new THREE.Group(); parent.add(p); p.userData.len = len; return p; };
    const a = { up: seg(v.dims.armA), lo: seg(v.dims.armB), hand: new THREE.Group(), pa: 0 }; parent.add(a.hand);
    const S = J['upperarm_' + s], E = J['lowerarm_' + s], W = J['hand_' + s];
    // skinned: bắp tay là một phần của lưới da, không ẩn riêng được như khối của hiệp sĩ dựng sẵn → xương bắp tay thu về khuỷu
    // (co gần bằng 0), góc nhìn thứ nhất chỉ còn cẳng tay và bàn tay, bắp tay không che tầm nhìn
    const upAt = v.rig === 'skinned' ? new THREE.Group() : a.up; if (upAt !== a.up) { upAt.scale.setScalar(1e-3); a.lo.add(upAt); }
    const targets = { ['upperarm_' + s]: [upAt, segFrame(S, E)], ['lowerarm_' + s]: [a.lo, segFrame(E, W)], ['hand_' + s]: [a.hand, segFrame(E, W, W)] };
    // skinned: cả lưới da được dựng, nhưng mọi xương không thuộc tay này bị thu về một điểm ở khuỷu (co gần bằng 0),
    // nên chỉ còn thấy đúng một cánh tay. Gắn dưới cẳng tay chứ không dưới bắp tay: góc nhìn thứ nhất ẩn nhóm bắp tay,
    // gắn ở đó thì cả lưới tay bị ẩn theo
    const attach = v.rig === 'skinned' ? () => { const r = attachSkinned(v, tab, targets, mats); if (!r) return false;
      const hide = new THREE.Group(); hide.scale.setScalar(1e-4); a.lo.add(hide); hide.add(r); return true; } : () => attachParts(v, tab, targets, mats);
    if (!attach()) loadCharacterModel(v.url).then(attach);
    return a;
  };
  return { rig, build };
}
