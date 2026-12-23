// node tools/maps/fort.mjs: ghi lại content/maps/fort/map.vox (rồi chạy npm run assets).
// Dựng map "Pháo đài": đối xứng tâm qua (-0,5; -0,5): ô (x, z) ↔ (−1−x, −1−z).
import { writeFileSync } from 'node:fs';
import { writeVox } from '../assets/vox.mjs';
const C = { sand: '#c2a66b', brick: '#9a968c', floor: '#8c8a84', slab: '#97948c', pillar: '#85878a', cap: '#6e6a62', torch: '#ffb050', spawn: '#ff00ff', duel: '#00ffff', dirt: '#b39660' };
const names = Object.keys(C), pal = ['#000000', ...names.map(n => C[n])];
const idx = n => names.indexOf(n) + 1;
const SIZE = [32, 32, 8], set = new Map();
const put = (gx, gy, gz, n) => set.set(`${gx},${gy},${gz}`, [gx + 16, -gz - 1 + 16, gy + 1, idx(n)]);
const both = (gx, gy, gz, n) => { put(gx, gy, gz, n); put(-1 - gx, gy, -1 - gz, n); };
const R = 12; // tường ở x, z = −12 và 11
for (let x = -R; x < R; x++) for (let z = -R; z < R; z++) {
  const edge = x === -R || x === R - 1 || z === -R || z === R - 1;
  put(x, -1, z, ((Math.imul(x * 7 + 3, 73856093) ^ Math.imul(z * 5 + 11, 19349663)) >>> 0) % 9 === 0 && !edge ? 'dirt' : 'sand');
  if (edge) for (let y = 0; y < 4; y++) put(x, y, z, 'brick');
  if (edge && (x + z) % 2 === 0) put(x, 4, z, 'brick'); // răng cưa
}
// ụ cao góc (−,−) và (+,+): 6×6 cao 1 m, mép ngoài sát tường; bậc 2 ô ở cạnh hướng vào giữa
for (let x = -11; x <= -6; x++) for (let z = -11; z <= -6; z++) both(x, 0, z, 'floor');
for (const z of [-9, -8]) both(-5, 0, z, 'slab');
for (const x of [-9, -8]) both(x, 0, -5, 'slab');
// cầu giữa sân: 2 ô rộng, cao 1 m, vách đứng hai bên, bậc hai đầu
for (let z = -6; z <= 5; z++) for (const x of [-1, 0]) put(x, 0, z, 'floor');
for (const x of [-1, 0]) both(x, 0, -7, 'slab');
// cột đá nấp (cao 2 m, mũ đá, đuốc trên đỉnh)
for (const [x, z] of [[-7, 3], [-4, 7]]) { for (const y of [0, 1]) both(x, y, z, 'pillar'); both(x, 2, z, 'cap'); both(x, 3, z, 'torch'); }
// đuốc trên ụ (góc trong)
both(-6, 1, -11, 'torch');
// chỗ xuất phát
for (const [x, z] of [[-10, 1], [-3, -10], [-3, 3], [5, 4 - 13]]) both(x, 0, z, 'spawn');
both(-9, 0, 8, 'duel');
const vox = [...set.values()];
writeFileSync(new URL('../../content/maps/fort/map.vox', import.meta.url), writeVox(SIZE, vox, pal.slice(1).concat(Array(255).fill('#000000')).slice(0, 255)));
console.log('khối', vox.length);
