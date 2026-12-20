// Đo cân bằng: cho 2 bot đấu tay đôi nhiều trận và in tỉ lệ thắng.
//   npm run balance -w server               → vũ khí đấu vũ khí (hai bên cùng là Hiệp Sĩ Xám), rồi nhân vật đấu nhân vật (cùng kiếm)
//   npm run balance -w server -- --n 200    → số trận mỗi cặp (mặc định 60)
//   npm run balance -w server -- --diff med → độ khó bot (mặc định hard)
// Mục tiêu (docs/skills.md): mỗi cặp trong khoảng 45–55%.
import { CHARACTER_LIST, DEFAULT_TUNING, Sim, TICK, WEAPON_LIST, weaponById, type Diff } from '@dtk/shared';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = Math.max(2, Number(arg('--n', '60')) | 0), DIFF = arg('--diff', 'hard') as Diff;

/** Trận tay đôi giữa a và b; trả về id người thắng (0 = a, 1 = b) hoặc null. Hai bên đổi chỗ theo hạt giống cho công bằng. */
function duel(seed: number, a: { w: string; c: string }, b: { w: string; c: string }) {
  const sim = new Sim({ ...DEFAULT_TUNING }, seed); sim.diff = DIFF;
  const swap = seed % 2 === 1, L = swap ? [b, a] : [a, b];
  sim.setupRoom(L.map((x, i) => ({ name: 'B' + i, short: 'B' + i, tab: 0, weapon: weaponById(x.w), character: x.c, human: false })));
  sim.startMatch();
  let t = 0; while (sim.phase !== 'matchEnd' && t < 60 * 60 * 8) { sim.step(TICK); sim.drain(); t++; }
  const w = sim.fighters.find(f => f.wins >= 3); if (!w) return null;
  return (w.id === 0) !== swap ? 0 : 1;
}
function table(title: string, ids: string[], names: string[], make: (id: string) => { w: string; c: string }) {
  console.log(`\n${title} (${N} trận mỗi cặp, bot ${DIFF}): tỉ lệ thắng của hàng trước cột`);
  const pad = (s: string, n: number) => s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length);
  console.log(pad('', 16) + names.map(n => pad(n, 13)).join(''));
  const total = ids.map(() => [0, 0]);
  for (let i = 0; i < ids.length; i++) {
    let row = pad(names[i], 16);
    for (let j = 0; j < ids.length; j++) {
      if (i === j) { row += pad('—', 13); continue; }
      let win = 0, n = 0;
      for (let s = 1; s <= N; s++) { const r = duel(s * 7919 + i * 131 + j, make(ids[i]), make(ids[j])); if (r === null) continue; n++; if (r === 0) win++; }
      total[i][0] += win; total[i][1] += n;
      row += pad(`${Math.round(win / Math.max(1, n) * 100)}%`, 13);
    }
    console.log(row);
  }
  console.log('Tổng: ' + ids.map((_, i) => `${names[i]} ${Math.round(total[i][0] / Math.max(1, total[i][1]) * 100)}%`).join(' · '));
}
const t0 = Date.now();
if (!process.argv.includes('--chars')) table('Vũ khí', WEAPON_LIST.map(w => w.id), WEAPON_LIST.map(w => w.name), w => ({ w, c: 'knight-grey' }));
if (!process.argv.includes('--weapons')) table('Nhân vật', CHARACTER_LIST.map(c => c.id), CHARACTER_LIST.map(c => c.name), c => ({ w: 'sword', c }));
console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} giây`);
