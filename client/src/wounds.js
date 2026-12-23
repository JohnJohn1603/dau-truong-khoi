// Vết thương: vết máu loang trên người theo lượng máu đã mất, và vũng máu dưới đất mỗi lần trúng đòn.
import * as THREE from 'three';
import { scene } from './world.js';

/* ---- vết máu trên người: chèn vào shader của vật liệu (Phong / Lambert), mặt nạ nhiễu theo toạ độ của lưới ---- */
const NOISE = `
float wHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(wHash(i),wHash(i+vec3(1,0,0)),f.x),mix(wHash(i+vec3(0,1,0)),wHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(wHash(i+vec3(0,0,1)),wHash(i+vec3(1,0,1)),f.x),mix(wHash(i+vec3(0,1,1)),wHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** Thêm vết máu cho các vật liệu mats của một nhân vật; k.wound.value (0 → 1) điều khiển độ loang. */
export function addWounds(k, mats) {
  k.wound = { value: 0 };
  for (const m of mats) {
    if (!m || !(m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshStandardMaterial)) continue;
    m.onBeforeCompile = sh => {
      sh.uniforms.uWound = k.wound;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWoundP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoundP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWound;\nvarying vec3 vWoundP;' + NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
  if (uWound > .001) {
    vec3 q = vWoundP * 3.2;
    float n = wNoise(q) * .62 + wNoise(q * 2.7 + 7.1) * .38;
    float t = 1. - uWound;
    float blood = smoothstep(t, t + .05, n);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .025, .02) * (.8 + .4 * wNoise(q * 6.)), blood * .9);
  }`);
    };
    m.customProgramCacheKey = () => 'wound';
    m.needsUpdate = true;
  }
}
/** Mỗi khung: vết máu loang theo máu đã mất (máu đầy thì sạch dần, ví dụ đầu hiệp mới). */
export function updateWounds(k, hp, dt) {
  if (!k.wound) return;
  const want = Math.pow(Math.max(0, Math.min(1, 1 - hp / 100)), .7) * .62; // loang sớm: mất 1/3 máu đã thấy rõ
  k.wound.value += (want - k.wound.value) * Math.min(1, dt * (want < k.wound.value ? 3 : 8));
}

/* ---- vũng máu dưới đất ---- */
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = 32 + (Math.random() - .5) * 26, y = 32 + (Math.random() - .5) * 26, r = 6 + Math.random() * 12;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(90,6,4,.95)'); gr.addColorStop(.7, 'rgba(80,5,3,.85)'); gr.addColorStop(1, 'rgba(70,4,2,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return t;
}
const POOL_N = 24, POOL_LIFE = 12, pools = [];
let poolI = 0;
/** Dựng sẵn các vũng máu (ẩn) và texture của chúng lúc mở game. */
export function warmPools() { if (!pools.length) initPools(); return pools.slice(0, 1).map(p => p.m); }
function initPools() {
  const tex = [blobTexture(), blobTexture(), blobTexture()], geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < POOL_N; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 - i % 4, opacity: 0 }));
    m.visible = false; m.renderOrder = 1; scene.add(m); pools.push({ m, age: 9e9, size: 1 });
  }
}
/** Vũng máu mới dưới chân người bị chém (x, z); amount 0..1 theo sát thương. */
export function bloodPool(x, z, amount = .5, y = 0) {
  if (!pools.length) initPools();
  const p = pools[poolI++ % POOL_N];
  p.age = 0; p.size = .35 + amount * .55 + Math.random() * .15;
  p.m.position.set(x + (Math.random() - .5) * .5, y + .015 + (poolI % 5) * .001, z + (Math.random() - .5) * .5);
  p.m.rotation.y = Math.random() * Math.PI * 2; p.m.visible = true;
}
export function updatePools(dt) {
  for (const p of pools) {
    if (!p.m.visible) continue;
    p.age += dt; const g = Math.min(1, p.age / .35); // loang ra trong 0,35 giây, mờ dần ở 3 giây cuối
    p.m.scale.setScalar(p.size * (.4 + .6 * g));
    p.m.material.opacity = .85 * Math.min(1, (POOL_LIFE - p.age) / 3);
    if (p.age >= POOL_LIFE) p.m.visible = false;
  }
}
/** Xoá hết vũng máu (bắt đầu trận mới). */
export function clearPools() { for (const p of pools) { p.m.visible = false; p.age = 9e9; } }
