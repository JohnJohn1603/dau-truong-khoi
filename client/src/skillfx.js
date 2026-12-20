// Báo trước skill của người khác: người sáng lên theo màu của skill và hiện tên skill trên đầu
// suốt lúc gồng / giữ thế / Gồng sắt, để kịp đọc và khắc chế (docs/skills.md, nguyên tắc 1).
import * as THREE from 'three';
import { SKILL } from '@dtk/shared';

const STATE_SKILL = { kick: 'kick', stance: 'riposte', lunge: 'lunge', wall: 'wall', dash: 'dash' };
const COLOR = { kick: '#ff7a1a', riposte: '#ff3b3b', lunge: '#ffd23a', armor: '#c8ccd6', wall: '#4d8cff', dash: '#3de0ff' };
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
const rgb = new THREE.Color();
/** Cập nhật dấu hiệu skill cho một hiệp sĩ k đang vẽ người đấu v. Trả về màu phát sáng (r, g, b) cần cộng vào giáp. */
export function updateSkillFx(k, v, time) {
  const s = v.state === 'dead' ? null : activeSkill(v);
  if (!k.skillTag) { k.skillTag = new THREE.Sprite(tagMat('kick')); k.skillTag.scale.set(1.1, .275, 1); k.skillTag.renderOrder = 10; k.g.add(k.skillTag); }
  const tag = k.skillTag; tag.visible = !!s;
  if (!s) return null;
  tag.material = tagMat(s); tag.position.set(0, (k.dims?.eyeH ?? 1.75) + .7, 0);
  const pulse = .35 + .2 * Math.sin(time * 18);
  rgb.set(COLOR[s]); return { r: rgb.r * pulse, g: rgb.g * pulse, b: rgb.b * pulse };
}
