// Báo trước skill của người khác (docs/skills.md, nguyên tắc 1): người sáng lên theo màu của skill, và
//  - skill có hướng / vùng (Xông tới, Lướt chém, Đạp khiên, Chém lốc): vệt trắng dưới đất chỉ đường lao / vùng đạp suốt lúc gồng,
//    phần sáng bên trong đầy dần theo thời gian gồng (kiểu chỉ báo kỹ năng của game MOBA), không có chữ;
//  - skill tại chỗ (Thế phản, Tường khiên, Gồng sắt): tên skill trên đầu suốt lúc giữ thế.
import * as THREE from 'three';
import { SKILL } from '@dtk/shared';

const STATE_SKILL = { kick: 'kick', stance: 'riposte', lunge: 'lunge', wall: 'wall', dash: 'dash', spin: 'spin' };
const COLOR = { kick: '#ff7a1a', riposte: '#ff3b3b', lunge: '#ffd23a', armor: '#c8ccd6', wall: '#4d8cff', dash: '#3de0ff', spin: '#b06bff' };
/** Skill đang có hiệu lực của người đấu (theo trạng thái, hoặc Gồng sắt), hoặc null. */
export const activeSkill = v => STATE_SKILL[v.state] || (v.armor > 0 ? 'armor' : null);

const mats = new Map();
function tagMat(s) {
  if (mats.has(s)) return mats.get(s);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'), col = COLOR[s];
  g.fillStyle = 'rgba(15,17,21,.75)'; g.fillRect(0, 8, 256, 48);
  g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(2, 10, 252, 44);
  g.fillStyle = col; g.font = 'bold 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(SKILL[s].name.toUpperCase(), 128, 33);
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter;
  const m = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  mats.set(s, m); return m;
}
/* ---- vệt dưới đất ---- */
const GROUND = { lunge: 'line', dash: 'line', kick: 'cone', spin: 'ring' };
let lineTex = null;
/** Texture dải: nền trắng mờ, hai mép sáng, các vạch mũi tên hướng về đầu xa (đầu trên của ảnh). */
function lineTexture() {
  if (lineTex) return lineTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, 4, 256); g.fillRect(60, 0, 4, 256);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5;
  for (let y = 40; y < 256; y += 48) { g.beginPath(); g.moveTo(10, y + 16); g.lineTo(32, y); g.lineTo(54, y + 16); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(32, 2); g.lineTo(60, 26); g.lineTo(4, 26); g.closePath(); g.fill();
  lineTex = new THREE.CanvasTexture(c); lineTex.minFilter = THREE.LinearFilter; return lineTex;
}
const groundMat = (o, map = null) => new THREE.MeshBasicMaterial({ color: 0xffffff, map, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
/** Dải dài len, rộng w, từ gốc chạy về -Z (hướng mặt). fill: phần đầy dần (scale.z = tiến độ). */
function makeLine(len, w) {
  const grp = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, len); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -len / 2);
  const fillGeo = new THREE.PlaneGeometry(w * .86, 1); fillGeo.rotateX(-Math.PI / 2); fillGeo.translate(0, 0, -.5);
  const out = new THREE.Mesh(geo, groundMat(1, lineTexture())), fill = new THREE.Mesh(fillGeo, groundMat(.32));
  fill.userData.len = len; grp.add(out, fill); grp.userData.fill = fill; return grp;
}
/** Hình quạt bán kính r, góc arc (độ), mở về -Z. */
function makeCone(r, arc) {
  const grp = new THREE.Group(), a = arc * Math.PI / 180, start = Math.PI / 2 - a / 2;
  const geo = new THREE.CircleGeometry(r, 24, start, a); geo.rotateX(-Math.PI / 2);
  const ring = new THREE.RingGeometry(r - .06, r, 24, 1, start, a); ring.rotateX(-Math.PI / 2);
  const fill = new THREE.Mesh(geo.clone(), groundMat(.3));
  grp.add(new THREE.Mesh(geo, groundMat(.22)), new THREE.Mesh(ring, groundMat(.95)), fill); grp.userData.fill = fill; return grp;
}
const SK = SKILL, LUNGE_LEN = SK.lunge.speed * SK.lunge.dash + SK.lunge.reach, DASH_LEN = SK.dash.speed * SK.dash.dash;
/** Vệt dưới đất cho skill có hướng của người đấu v (vẽ bằng hiệp sĩ k); ẩn khi không gồng skill có hướng. */
function updateGround(k, v) {
  const s = v.state === 'dead' ? null : STATE_SKILL[v.state], kind = GROUND[s], wind = s && SK[s].wind;
  const show = !!kind && v.t < wind; // boolean thật: three.js chỉ ẩn khi visible === false, undefined vẫn vẽ
  if (!k.ground) { k.ground = {}; }
  for (const [key, m] of Object.entries(k.ground)) m.visible = show && key === s;
  if (!show || !k.g.parent) return;
  let m = k.ground[s];
  if (!m) { m = k.ground[s] = s === 'lunge' ? makeLine(LUNGE_LEN, .75) : s === 'dash' ? makeLine(DASH_LEN, .9) : s === 'spin' ? makeCone(SK.spin.range, 360) : makeCone(SK.kick.range, SK.kick.arc); m.renderOrder = 2; k.g.parent.add(m); }
  m.visible = true; m.position.set(v.pos.x, .03, v.pos.z);
  let yaw = v.yaw;
  if (s === 'dash') { const sd = v.skSide ?? 1, dx = sd * .85, dz = -.45; yaw += Math.atan2(-dx, -dz); } // hướng lướt trong khung người đấu (như sim)
  m.rotation.y = yaw;
  const p = Math.min(1, v.t / wind), f = m.userData.fill;
  if (f.userData.len) f.scale.z = Math.max(.001, f.userData.len * p); else f.scale.setScalar(Math.max(.001, p));
}

/** Dịch sẵn shader của các vệt skill và chữ tên skill lúc mở game, để lần đầu có người dùng skill giữa trận không bị khựng. */
export function warmSkillFx(renderer, scene, camera, extra = []) {
  const grp = new THREE.Group(); grp.position.y = -50;
  grp.add(makeLine(1, 1), makeCone(1, 90), new THREE.Sprite(tagMat('wall')));
  const shown = extra.filter(m => !m.visible); for (const m of shown) m.visible = true; // compile bỏ qua vật đang ẩn
  scene.add(grp); renderer.compile(scene, camera); scene.remove(grp);
  for (const m of shown) m.visible = false;
}
const rgb = new THREE.Color();
/** Cập nhật dấu hiệu skill cho một hiệp sĩ k đang vẽ người đấu v. Trả về màu phát sáng (r, g, b) cần cộng vào giáp. */
export function updateSkillFx(k, v, time) {
  const s = v.state === 'dead' ? null : activeSkill(v);
  updateGround(k, v);
  if (!k.skillTag) { k.skillTag = new THREE.Sprite(tagMat('kick')); k.skillTag.scale.set(1.1, .275, 1); k.skillTag.renderOrder = 10; k.g.add(k.skillTag); }
  const tag = k.skillTag; tag.visible = !!s && !GROUND[s]; // skill có hướng: vệt dưới đất thay cho chữ
  if (!s) return null;
  tag.material = tagMat(s); tag.position.set(0, (k.dims?.eyeH ?? 1.75) + .7, 0);
  const pulse = .35 + .2 * Math.sin(time * 18);
  rgb.set(COLOR[s]); return { r: rgb.r * pulse, g: rgb.g * pulse, b: rgb.b * pulse };
}
