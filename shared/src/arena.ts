// Va chạm với map: người đấu là hình tròn trên mặt phẳng, map là lưới ô vuông (ô đặc = tường, cột, đá...). Xem MapData trong data.ts.
import { TERRAIN, type MapData } from './data.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function unb64(b: string): Uint8Array {
  const s = b.replace(/=+$/, ''), out = new Uint8Array(Math.floor(s.length * 3 / 4));
  let acc = 0, n = 0, o = 0;
  for (const ch of s) { acc = (acc << 6) | B64.indexOf(ch); n += 6; if (n >= 8) { n -= 8; out[o++] = (acc >> n) & 255; } }
  return out;
}
const grids = new WeakMap<MapData, Uint8Array>(), levels = new WeakMap<MapData, Uint8Array>();
function bits(m: MapData): Uint8Array { let g = grids.get(m); if (!g) grids.set(m, g = unb64(m.solid)); return g; }

/** Độ cao mặt đất (mét) của ô (i, j). Map phẳng hoặc ngoài lưới: 0. */
export function floorCell(m: MapData, i: number, j: number): number {
  if (!m.height) return 0;
  const x = i - m.x0, z = j - m.z0;
  if (x < 0 || z < 0 || x >= m.w || z >= m.h) return 0;
  let g = levels.get(m); if (!g) levels.set(m, g = unb64(m.height));
  return (g[z * m.w + x] ?? 0) * TERRAIN.level;
}
const raisedCache = new WeakMap<MapData, { x: number; z: number; y: number }[]>();
/** Tâm các ô có mặt đất cao hơn 0 (bệ, bậc), kèm độ cao. Map phẳng: rỗng. */
export function raisedCells(m: MapData): { x: number; z: number; y: number }[] {
  let r = raisedCache.get(m); if (r) return r;
  r = [];
  if (m.height) for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const y = floorCell(m, i + m.x0, j + m.z0);
    if (y > 0 && !blockedCell(m, i + m.x0, j + m.z0)) r.push({ x: (i + m.x0 + .5) * m.cell, z: (j + m.z0 + .5) * m.cell, y });
  }
  raisedCache.set(m, r); return r;
}
/** Độ cao mặt đất (mét) tại điểm (x, z). */
export const floorAt = (m: MapData, x: number, z: number) => floorCell(m, Math.floor(x / m.cell), Math.floor(z / m.cell));
/** Người có chân ở độ cao y có đi vào được điểm (x, z) không: ô không đặc và mặt đất không cao hơn chân quá một bậc. */
export const passableAt = (m: MapData, x: number, z: number, y: number) => !blockedAt(m, x, z) && floorAt(m, x, z) <= y + TERRAIN.step;

/** Ô (i, j) theo toạ độ lưới thế giới (ô chứa điểm x = i·cell) có bị chặn không. Ngoài lưới: có. */
export function blockedCell(m: MapData, i: number, j: number): boolean {
  const x = i - m.x0, z = j - m.z0;
  if (x < 0 || z < 0 || x >= m.w || z >= m.h) return true;
  const k = z * m.w + x;
  return (bits(m)[k >> 3] >> (k & 7) & 1) === 1;
}
/** Điểm (x, z) mét có nằm trong ô bị chặn không. */
export const blockedAt = (m: MapData, x: number, z: number) => blockedCell(m, Math.floor(x / m.cell), Math.floor(z / m.cell));

/** Đẩy một hình tròn (x, z, bán kính r, chân ở độ cao y) ra khỏi các ô đặc của map và các ô cao hơn chân quá một bậc. Sửa trực tiếp p. */
export function collideArena(p: { x: number; z: number }, r: number, m: MapData, y = 0): void {
  const top = y + TERRAIN.step;
  const s = m.cell;
  for (let pass = 0; pass < 2; pass++) { // lượt hai gỡ trường hợp bị đẩy từ ô này vào ô bên cạnh (góc tường)
    const i0 = Math.floor((p.x - r) / s), i1 = Math.floor((p.x + r) / s), j0 = Math.floor((p.z - r) / s), j1 = Math.floor((p.z + r) / s);
    let moved = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!blockedCell(m, i, j) && floorCell(m, i, j) <= top) continue;
      const ax = i * s, az = j * s, bx = ax + s, bz = az + s;
      const nx = clamp(p.x, ax, bx), nz = clamp(p.z, az, bz), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      moved = true;
      if (d > 1e-6) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; continue; }
      // tâm đã lọt vào trong ô: đẩy ra mặt gần nhất
      const pen = [p.x - ax, bx - p.x, p.z - az, bz - p.z], k = pen.indexOf(Math.min(...pen));
      if (k === 0) p.x = ax - r; else if (k === 1) p.x = bx + r; else if (k === 2) p.z = az - r; else p.z = bz + r;
    }
    if (!moved) break;
  }
}

/** Chỗ xuất phát cho n người: tay đôi dùng hai chỗ "duel"; đông hơn thì chọn n chỗ trải đều nhất (xa nhau nhất), cùng nhìn vào giữa.
 *  Tất định: cùng map, cùng n thì cùng kết quả (máy chủ và client khớp nhau). */
export function spawnPoints(m: MapData, n: number): { x: number; z: number; yaw: number }[] {
  let pts: [number, number][];
  if (n === 2) pts = m.duel;
  else {
    const S = m.spawns, d = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const want = Math.min(n, S.length);
    let pick: number[] = [];
    if (S.length <= 16) {
      // thử mọi tổ hợp: chọn cách xếp mà hai người gần nhau nhất vẫn xa nhau nhất (hoà thì tổng khoảng cách lớn hơn)
      let bestMin = -1, bestSum = -1;
      const cur: number[] = [];
      const rec = (from: number) => {
        if (cur.length === want) {
          let mn = Infinity, sum = 0;
          for (let i = 0; i < want; i++) for (let j = i + 1; j < want; j++) { const v = d(S[cur[i]], S[cur[j]]); mn = Math.min(mn, v); sum += v; }
          if (mn > bestMin + 1e-9 || (Math.abs(mn - bestMin) <= 1e-9 && sum > bestSum + 1e-9)) { bestMin = mn; bestSum = sum; pick = [...cur]; }
          return;
        }
        for (let i = from; i <= S.length - (want - cur.length); i++) { cur.push(i); rec(i + 1); cur.pop(); }
      };
      rec(0);
    } else { // map nhiều chỗ: chọn tham lam (cặp xa nhất, rồi thêm chỗ xa các chỗ đã chọn nhất)
      let bi = 0, bj = 1, bd = -1;
      for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (d(S[i], S[j]) > bd + 1e-9) { bd = d(S[i], S[j]); bi = i; bj = j; }
      pick = [bi, bj];
      while (pick.length < want) {
        let best = -1, bv = -1;
        for (let i = 0; i < S.length; i++) { if (pick.includes(i)) continue; const v = Math.min(...pick.map(k => d(S[i], S[k]))); if (v > bv + 1e-9) { bv = v; best = i; } }
        pick.push(best);
      }
    }
    pts = pick.map(i => S[i]);
    // map có ít chỗ hơn số người (không nên xảy ra: bộ kiểm tra đòi đủ chỗ cho phòng đông nhất): xếp chồng lệch nhau một chút
    for (let i = pts.length; i < n; i++) pts.push([pts[i % pick.length][0] + .8, pts[i % pick.length][1]]);
  }
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(([x, z]) => ({ x, z, yaw: Math.atan2(-(cx - x), -(cz - z)) }));
}
