// Xem lại pha hạ gục: khi hiệp kết thúc bằng một cú hạ gục có người chơi tham gia, chiếu lại ~1,1 giây cuối
// (0,7 s trước tới 0,4 s sau) chậm một nửa, từ camera bên ngoài vòng quanh hai người. Chỉ là hình: ghi lại trạng thái từng khung đã vẽ, lõi không biết gì.
// Vừa trong 2,6 giây chờ hiệp mới (ROUND_END_S), nên chạy được cả khi chơi mạng. Bấm phím bất kỳ để bỏ qua.
import * as THREE from 'three';
import { angWrap, lerp } from './config.js';
import { GHOST_KEYS } from './main.js';
import { PLAYER_TAB, attachWeapon, buildCharacter } from './models.js';
import { addWounds } from './wounds.js';
import { scene } from './world.js';

const KEEP_S = 3;          // giữ bao lâu khung đã vẽ
const DELAY = .35;            // nhìn cảnh ngã ở góc nhìn thứ nhất một chút rồi mới chiếu lại
const BEFORE = .7, SPEED = .5, LEN = 2.2;  // chiếu từ 0,7 s trước cú hạ gục, nửa tốc độ, dài 2,2 s (tới 0,4 s sau: thấy người ngã)
let KEYS_ = null; const keys = () => KEYS_ || (KEYS_ = [...GHOST_KEYS, 'atk', 'killType']); // main.js nạp file này: đọc GHOST_KEYS lúc dùng

let buf = [];                 // [{at, fs:[{id, …}]}]
let rp = null;                // đang chiếu: {start, killAt, att, def, ghosts:Map}
let pk = null;                // hình người chơi (chỉ hiện khi chiếu lại)
let bar = null;

function snap(id, f) { const s = { id, x: f.pos.x, y: f.pos.y || 0, z: f.pos.z, vx: f.vel.x, vz: f.vel.z }; for (const k of keys()) s[k] = f[k]; return s; }

/** Ghi trạng thái của mọi người mỗi khung vẽ. list: [[id, hình đang thấy]] (người khác: hình trễ theo mạng). */
export function recordFrame(at, list) { // vẫn ghi lúc đang chiếu: đoạn sau cú hạ gục được ghi trong lúc chiếu phần trước
  buf.push({ at, fs: list.map(([id, f]) => snap(id, f)) });
  while (buf.length && buf[0].at < at - KEEP_S) buf.shift();
}
export function clearReplay() { buf = []; stopReplay(); }

/** Gọi khi có cú hạ gục kết thúc hiệp (sự kiện kill rồi roundEnd của lõi). */
export function queueReplay(at, attId, defId, player) {
  if (attId !== player.id && defId !== player.id) return;
  rp = { start: at + DELAY, killAt: at, att: attId, def: defId, ghosts: new Map(), on: false };
}
function stopReplay() {
  rp = null; if (pk) pk.g.visible = false;
  if (bar) bar.hidden = true;
  document.body.classList.remove('replaying');
}
addEventListener('keydown', () => { if (rp?.on) stopReplay(); }, true);

function ensureBar() {
  if (bar) return bar;
  bar = document.createElement('div'); bar.id = 'replayBar'; bar.hidden = true;
  bar.innerHTML = '<b>Xem lại</b><span>Bấm phím bất kỳ để bỏ qua</span>';
  document.body.appendChild(bar); return bar;
}
function ensurePlayerKnight(player) {
  if (pk && pk.char === player.character && pk.weapon === player.weapon) return pk;
  if (pk) scene.remove(pk.g);
  pk = buildCharacter(player.character, PLAYER_TAB); attachWeapon(pk, player.weapon); addWounds(pk, pk.mats);
  pk.char = player.character; pk.weapon = player.weapon; scene.add(pk.g); return pk;
}

/** Trạng thái chiếu lại ở khung này, hoặc null. at: giờ thật (giây). */
export function replayNow(at, player) {
  if (!rp) return null;
  if (at < rp.start) return null;
  const r = at - rp.start;
  if (r > LEN) { stopReplay(); return null; }
  if (!rp.on) { rp.on = true; ensureBar().hidden = false; document.body.classList.add('replaying'); }
  const pt = rp.killAt - BEFORE + r * SPEED;
  let i = 0; while (i < buf.length - 1 && buf[i + 1].at <= pt) i++;
  const a = buf[i], b = buf[i + 1];
  if (!a) { stopReplay(); return null; }
  const k = b && pt > a.at ? Math.min(1, (pt - a.at) / (b.at - a.at)) : 0;
  return { rp, a, b, k, pt, r, pk: ensurePlayerKnight(player) };
}

/** Hình của người id ở thời điểm chiếu lại: một bản giống Fighter đủ để dựng tư thế. */
export function replayView(st, f) {
  const sa = st.a.fs.find(s => s.id === f.id); if (!sa) return f;
  const sb = st.b?.fs.find(s => s.id === f.id);
  const g = st.rp.ghosts.get(f.id) || { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, pose: null, isBot: f.isBot };
  st.rp.ghosts.set(f.id, g);
  for (const k of keys()) g[k] = sa[k];
  g.weapon = f.weapon; g.character = f.character; g.vel.x = sa.vx; g.vel.z = sa.vz;
  g.pos.x = sa.x; g.pos.y = sa.y; g.pos.z = sa.z;
  if (sb) {
    g.pos.x = lerp(sa.x, sb.x, st.k); g.pos.y = lerp(sa.y, sb.y, st.k); g.pos.z = lerp(sa.z, sb.z, st.k);
    g.yaw = sa.yaw + angWrap(sb.yaw - sa.yaw) * st.k;
    if (sb.state === sa.state) g.t = lerp(sa.t, sb.t, st.k);
  }
  return g;
}

const _m = new THREE.Vector3();
/** Camera ngoài: nhìn ngang qua hai người, chậm rãi vòng quanh điểm giữa. */
export function replayCamera(st, camera, byId) {
  const A = byId(st.rp.att), D = byId(st.rp.def);
  const va = A ? replayView(st, A) : null, vd = D ? replayView(st, D) : null;
  const pa = va?.pos || vd.pos, pd = vd?.pos || pa;
  _m.set((pa.x + pd.x) / 2, 1.05, (pa.z + pd.z) / 2);
  const ax = Math.atan2(pd.x - pa.x, pd.z - pa.z) + Math.PI / 2; // vuông góc với đường nối hai người
  const ang = ax + .55 - st.r * .22, dist = 2.5 + Math.hypot(pd.x - pa.x, pd.z - pa.z) * .55;
  camera.position.set(_m.x + Math.sin(ang) * dist, 1.5 - st.r * .1, _m.z + Math.cos(ang) * dist);
  camera.lookAt(_m);
}
