// Chơi qua mạng: kết nối phòng chơi, sảnh chờ, gửi thao tác, nhận ảnh chụp trạng thái.
// Phòng chơi chạy ở một trong hai nơi (cùng một đoạn code, shared/src/rooms.ts):
//  - trên máy chủ (Tạo phòng): mọi người nối tới máy chủ bằng WebSocket;
//  - trong trình duyệt người tạo phòng (Tạo phòng gần nhau): người vào nối thẳng tới họ bằng WebRTC (p2p.js), cùng wifi thì ping vài ms.
//    Máy chủ chỉ giới thiệu hai bên lúc đầu; không nối thẳng được thì gói tin đi vòng qua máy chủ.
// Mọi thông điệp của phòng đi qua net.link, bất kể đường nào. Phòng quyết định mọi thứ. Trên máy này: bản thân được dự đoán ngay (đi, vung, đỡ hiện tức thì rồi khớp lại theo máy chủ),
// người khác được hiển thị chậm một khoảng (100–250 ms, tự điều chỉnh theo độ dao động mạng), nội suy giữa hai ảnh chụp cho mượt.
// Đồng hồ máy chủ được ước lượng và làm mượt, không đặt lại theo từng gói tin, để gói đến sớm/muộn không làm hình giật.
import { $, CFG, save } from './config.js';
import { sim, player, bots, syncCore, setPhase, hooks } from './core.js';
import { G } from './state.js';
import { handleEvents, popup, initAudio } from './effects.js';
import { setupKnight, setupViewmodel } from './models.js';
import { resetStats, toMenu } from './match.js';
import { requestLock, readMove } from './input.js';
import { canvas, setMap } from './world.js';
import { testerName } from './results.js';
import { weaponById, BOT_CFG, FIELDS, RoomHub } from '@dtk/shared';
import { makePeer, CONNECT_TIMEOUT } from './p2p.js';

export const INTERP = .1;          // độ trễ hiển thị tối thiểu (2 ảnh chụp)
const INTERP_MAX = .25;            // tối đa: mạng dao động mạnh hơn thì chịu giật còn hơn chậm quá
const SNAP_DT = .05;               // máy chủ gửi 20 ảnh chụp mỗi giây
const CORR_TAU = .25;              // thời gian kéo vị trí của mình về theo máy chủ (giây)
// own-fighter events the client already produced when it predicted the action locally
const OWN_PREDICTED = new Set(['swing', 'morph', 'dodge', 'jump', 'land', 'feint', 'noStamina', 'dodgeNotReady', 'skill', 'skillFail']);

export const net = { ws: null, nearRooms: null, link: null, near: null, guest: null, joinMsg: null, route: '', lastNow: null, fill: true, code: null, you: null, pid: null, host: false, rtt: .08, seq: 0, ack: 0, lastSnap: null, offset: null, jit: 0, interp: INTERP, corrX: 0, corrZ: 0, inTick: 0, pingT: null, diff: 'med', players: [], size: 5 };

// local dev → the server on this machine; the published page → the address baked in at build time (VITE_SERVER_URL)
const defaultUrl = () => CFG.netUrl || ((location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? `ws://${location.hostname}:8787` : (import.meta.env.VITE_SERVER_URL || ''));
const status = (msg, kind = '') => { const el = $('netStatus'); el.textContent = msg; el.className = 'savest' + (kind ? ' ' + kind : ''); };
/** To the server itself (signalling, relay, or the room when it runs on the server). */
function wsSend(m) { if (net.ws && net.ws.readyState === 1) net.ws.send(JSON.stringify(m)); }
/** To the room, whichever way it is reached. */
function sendMsg(m) { net.link?.send(m); }
const wsLink = { kind: 'server', send: wsSend, close() { } };
const myEntry = () => ({ name: testerName(), weapon: CFG.pw, character: CFG.pc });

/* ---------------- connection and lobby ---------------- */
function connect(then) {
  const url = $('netUrl').value.trim();
  if (!url) { status('Nhập địa chỉ máy chủ (ví dụ ws://localhost:8787).', 'warn'); return; }
  CFG.netUrl = url; save();
  if (net.ws && net.ws.readyState === 1) { then(); return; }
  if (net.connecting) return;
  net.connecting = true;
  wake(url).then(ok => { net.connecting = false; if (ok) openSocket(url, then); });
}
// Máy chủ gói miễn phí (Render) ngủ khi không ai chơi: gọi trang kiểm tra sức khoẻ (https://…/) cho tới khi máy chủ thức, rồi mới mở WebSocket.
async function wake(url) {
  let http;
  try { const u = new URL(url); if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true; u.protocol = u.protocol === 'wss:' ? 'https:' : 'http:'; http = u.href; }
  catch (e) { status('Địa chỉ máy chủ không hợp lệ.', 'warn'); return false; }
  const t0 = performance.now(), LIMIT = 120;
  for (let i = 0; ; i++) {
    const s = Math.round((performance.now() - t0) / 1000);
    status(i === 0 ? 'Đang kết nối…' : `Máy chủ đang thức dậy sau khi ngủ, chờ chút… (${s} giây)`);
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(http, { cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
      if (r.ok) { const j = await r.json().catch(() => null); if (j && j.ok) return true; }
    } catch (e) { }
    if (s > LIMIT) { status('Máy chủ không phản hồi. Thử lại sau ít phút, hoặc kiểm tra địa chỉ máy chủ.', 'warn'); return false; }
    await new Promise(r => setTimeout(r, 3000));
  }
}
function openSocket(url, then) {
  status('Đang kết nối…');
  let ws;
  try { ws = new WebSocket(url); } catch (e) { status('Địa chỉ máy chủ không hợp lệ.', 'warn'); return; }
  net.ws = ws;
  ws.onopen = () => { status('Đã kết nối.', 'ok'); then(); clearInterval(net.pingT); net.pingT = setInterval(() => { const m = { t: 'ping', ct: performance.now() }; if (net.link) sendMsg(m); else wsSend(m); }, 1000); };
  ws.onerror = () => status('Không kết nối được tới máy chủ. Kiểm tra địa chỉ, và máy chủ đã chạy chưa (npm run server).', 'warn');
  ws.onclose = () => { clearInterval(net.pingT); net.ws = null; net.nearRooms = null; renderNearList();
    const k = net.link?.kind;
    // a room in this browser, or a direct link to one, does not need the server any more: play on
    if (k === 'local') { for (const [id, e] of net.near.peers) if (e.relay || !e.conn) dropPeer(id); status('Mất kết nối máy chủ giới thiệu: người mới chưa vào được, người đã vào vẫn chơi tiếp.', 'warn'); return; }
    if (k === 'p2p') return;
    lost('Mất kết nối máy chủ'); };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } if (!onSignal(m)) onMsg(m); };
}
/** Left the room without wanting to (connection lost): back to the join screen. */
function lost(msg) {
  teardown();
  if (G.mode === 'net') { popup(msg, 'bad'); G.mode = 'match'; toMenu(); }
  net.code = null; showLobby(false); status(msg, 'warn');
}
/** Close whatever link to a room there is (direct links, the room in this browser). The server socket stays open. */
function teardown() {
  if (net.guest) { wsSend({ t: 'sig', to: net.guest.host, d: { bye: true } }); net.guest.peer.close(); clearTimeout(net.guest.timer); net.guest = null; }
  if (net.near) { for (const id of [...net.near.peers.keys()]) dropPeer(id); net.near = null; }
  if (net.link) net.link.close();
  net.link = null; net.route = '';
}

/* ---------------- playing near each other: the room runs in the host's browser ---------------- */
// messages only the server sends (introductions, relayed packets); everything else is the room talking
function onSignal(m) {
  switch (m.t) {
    case 'nearCode': hostNear(m.code); return true;
    case 'nearRooms': net.nearRooms = m.rooms; renderNearList(); return true;
    case 'nearPeer': acceptPeer(m.peer); return true;
    case 'nearOk': joinNear(m.host); return true;
    case 'nearGone':
      if (net.near) { const e = net.near.peers.get(m.peer); if (e && (e.relay || !e.conn)) dropPeer(m.peer); }
      else if (net.guest && net.guest.host === m.peer && net.link?.kind !== 'p2p') lost('Chủ phòng đã rời.');
      return true;
    case 'sig':
      // { bye }: the other side closed the room / left it; { relay }: the guest switches to going through the server
      if (net.near) { const e = net.near.peers.get(m.from); if (!e) return true; if (m.d?.bye) dropPeer(m.from, true); else if (m.d?.relay) relayPeer(m.from); else e.peer.onSignal(m.d); }
      else if (net.guest && net.guest.host === m.from) { if (m.d?.bye) { net.guest = null; lost('Chủ phòng đã đóng phòng.'); } else net.guest.peer.onSignal(m.d); }
      return true;
    case 'relay':
      if (net.near) net.near.peers.get(m.from)?.relay && net.near.peers.get(m.from).conn.onMsg(m.m);
      else if (net.link?.kind === 'relay' && net.guest?.host === m.from) onMsg(m.m);
      return true;
  }
  return false;
}
// host: the server gave us a code; open the room here and join it ourselves through an in-page link
function hostNear(code) {
  teardown();
  const hub = new RoomHub({ code, fill: false });
  net.near = { hub, peers: new Map() };
  const clone = m => JSON.parse(JSON.stringify(m)); // the same copy-on-send a real link has
  const conn = hub.connect(m => { const c = clone(m); queueMicrotask(() => onMsg(c)); });
  net.link = { kind: 'local', send: m => { const c = clone(m); queueMicrotask(() => conn.onMsg(c)); }, close: () => conn.close() };
  net.route = 'host';
  sendMsg({ t: 'create', ...myEntry() });
}
// host: someone wants in; answer their WebRTC offer and give them a seat once the link is open
function acceptPeer(id) {
  const n = net.near; if (!n) return;
  const peer = makePeer('answer', d => wsSend({ t: 'sig', to: id, d }));
  const e = { peer, conn: null, relay: false };
  n.peers.set(id, e);
  peer.onOpen = () => { if (!e.conn) e.conn = n.hub.connect(m => peer.send(m, m.t === 'snap' && !m.ev.length)); };
  peer.onMessage = m => { if (!e.relay) e.conn?.onMsg(m); };
  peer.onClose = () => { if (!e.relay) dropPeer(id); };
}
// host: the guest could not reach us directly; their packets now come through the server
function relayPeer(id) {
  const n = net.near, e = n?.peers.get(id); if (!e || e.relay) return;
  e.conn?.close(); e.peer.close(); e.relay = true;
  e.conn = n.hub.connect(m => wsSend({ t: 'relay', to: id, m }));
}
function dropPeer(id, quiet = false) {
  const e = net.near?.peers.get(id); if (!e) return;
  if (!quiet) wsSend({ t: 'sig', to: id, d: { bye: true } }); // a guest on a direct link also sees the channel close; one going through the server needs telling
  e.conn?.close(); e.peer.close(); net.near.peers.delete(id);
}
// guest: the code belongs to a room in someone's browser; connect to them directly, or through the server if that fails
function joinNear(hostId) {
  teardown();
  status('Đang nối thẳng tới chủ phòng…');
  const peer = makePeer('offer', d => wsSend({ t: 'sig', to: hostId, d }));
  const g = net.guest = { peer, host: hostId, timer: 0 };
  const useRelay = () => {
    if (net.guest !== g || net.link) return;
    peer.close(); wsSend({ t: 'sig', to: hostId, d: { relay: true } });
    net.link = { kind: 'relay', send: m => wsSend({ t: 'relay', to: hostId, m }), close() { } }; net.route = 'relay';
    sendMsg(net.joinMsg); status('Không nối thẳng được với chủ phòng (wifi chặn các máy nói chuyện với nhau, hoặc mạng di động). Gói tin đi vòng qua máy chủ, sẽ trễ hơn.', 'warn');
  };
  g.timer = setTimeout(useRelay, CONNECT_TIMEOUT);
  peer.onOpen = async () => {
    if (net.guest !== g) return;
    clearTimeout(g.timer);
    net.link = { kind: 'p2p', send: m => peer.send(m, m.t === 'in'), close: () => peer.close() };
    sendMsg(net.joinMsg);
    const r = await peer.route(); net.route = r.kind; if (net.code) renderLobby();
    status(r.kind === 'lan' ? 'Đã nối thẳng tới chủ phòng trong cùng mạng.' : 'Đã nối thẳng tới chủ phòng qua Internet.', 'ok');
  };
  peer.onMessage = m => { if (net.link?.kind === 'p2p' && net.guest === g) onMsg(m); };
  peer.onClose = () => { if (net.guest !== g) return; if (!net.link) { clearTimeout(g.timer); useRelay(); } else if (net.link.kind === 'p2p') lost('Mất kết nối với chủ phòng.'); };
}
function onMsg(m) {
  switch (m.t) {
    case 'error': status(m.msg, 'warn'); break;
    case 'pong': net.rtt = net.rtt * .7 + ((performance.now() - m.ct) / 1000) * .3; $('netPing').textContent = Math.round(net.rtt * 1000) + ' ms'; break;
    case 'lobby': { const fresh = net.code !== m.code; net.code = m.code; net.pid = m.you; net.players = m.players; net.diff = m.diff; net.size = m.size || 3; net.fill = m.fill !== false; net.host = m.players.some(p => p.pid === m.you && p.host); net.map = m.map;
      if (fresh && net.host && CFG.map !== m.map) { net.map = CFG.map; sendOpt(); } // phòng mới: dùng map đang chọn ở menu
      renderLobby(); break; }
    case 'start': onStart(m); reportNear(false); break;
    case 'snap': applySnap(m); break;
    case 'ended': break; // the end screen comes from the matchEnd event; the lobby follows
  }
}
function renderLobby() {
  showLobby(true); reportNear(true);
  $('netCodeLbl').textContent = net.route === 'host' ? 'Mã phòng · bạn bè cùng wifi tự thấy phòng, ở xa thì gửi mã này' : 'Mã phòng · gửi cho bạn bè';
  $('netRoomCode').textContent = net.code;
  $('netPlayers').innerHTML = '';
  $('netMax').textContent = net.size;
  for (let i = 0; i < net.size; i++) {
    const p = net.players[i], li = document.createElement('li');
    li.textContent = p ? p.name + (p.host ? ' · chủ phòng' : '') + (p.pid === net.pid ? ' (bạn)' : '') : net.fill ? 'Chỗ trống · bot sẽ vào thay' : 'Chỗ trống';
    if (!p) li.className = 'empty';
    $('netPlayers').appendChild(li);
  }
  $('netStart').hidden = !net.host; $('netFillRow').hidden = !net.host; $('netDiffRow').hidden = !net.host || (!net.fill && net.players.length > 1);
  $('netWait').hidden = net.host;
  $('netNearNote').hidden = net.route !== 'host';
  $('netRoute').textContent = { host: 'Phòng chạy trên máy bạn', lan: 'Nối thẳng · cùng mạng', internet: 'Nối thẳng · qua Internet', relay: 'Đi vòng qua máy chủ', server: 'Qua máy chủ' }[net.route] || '';
  document.querySelectorAll('#netDiff button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === net.diff)));
  document.querySelectorAll('#netMap button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === net.map)); b.disabled = !net.host; });
  document.querySelectorAll('#netFill button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === '1') === net.fill)));
}
// host: tell the server what to show in the room list of players on the same network
function reportNear(open) {
  if (net.route !== 'host' || !net.host) return;
  wsSend({ t: 'nearInfo', name: testerName(), players: net.players.length, size: net.size, open });
}
// rooms other people on this wifi have opened; the server pushes a new list whenever one opens, fills, starts or closes
function renderNearList() {
  const ul = $('netNearList'); ul.innerHTML = '';
  const rooms = (net.nearRooms || []).filter(r => r.code !== net.code);
  if (!rooms.length) {
    const li = document.createElement('li'); li.className = 'empty';
    li.textContent = net.nearRooms === null ? 'Đang tìm phòng…' : 'Chưa có phòng nào. Khi bạn bè dùng chung wifi bấm Tạo phòng, phòng sẽ hiện ở đây.';
    ul.appendChild(li); return;
  }
  for (const r of rooms) {
    const li = document.createElement('li'), b = document.createElement('b'), sm = document.createElement('small'), btn = document.createElement('button');
    b.textContent = 'Phòng của ' + r.name; sm.textContent = r.open ? `${r.players}/${r.size} người` : 'đang đấu';
    btn.type = 'button'; btn.className = 'cta'; btn.textContent = 'Vào'; btn.disabled = !r.open || r.players >= r.size;
    btn.onclick = () => joinCode(r.code);
    li.append(b, sm, btn); ul.appendChild(li);
  }
}
function showLobby(on) { $('netJoinBox').hidden = on; $('netLobby').hidden = !on; }
export function openNet() {
  $('menu').hidden = true; $('endScr').hidden = true; $('netScr').hidden = false;
  if (!$('netUrl').value) $('netUrl').value = defaultUrl();
  showLobby(!!(net.link && net.code));
  if (net.code) renderLobby();
  // look for rooms on this wifi right away: nobody should have to type a code or an address
  renderNearList();
  if ($('netUrl').value.trim()) connect(() => wsSend({ t: 'nearWatch', on: true }));
  else $('netMore').open = true;
}
$('netBtn').onclick = openNet;
$('netBack').onclick = () => { wsSend({ t: 'nearWatch', on: false }); $('netScr').hidden = true; $('menu').hidden = false; };
$('netCreate').onclick = () => connect(() => { teardown(); net.link = wsLink; net.route = 'server'; sendMsg({ t: 'create', ...myEntry() }); });
$('netCreateNear').onclick = () => connect(() => { if (typeof RTCPeerConnection === 'undefined') { status('Trình duyệt này không hỗ trợ nối thẳng (WebRTC). Dùng "Tạo phòng" thường.', 'warn'); return; } wsSend({ t: 'nearHost' }); });
// one code box for both kinds of room: the server answers 'nearOk' when the code is a room in someone's browser
function joinCode(code) { connect(() => { teardown(); net.joinMsg = { t: 'join', code, ...myEntry() }; net.link = wsLink; net.route = 'server'; sendMsg(net.joinMsg); }); }
$('netJoin').onclick = () => { const code = $('netCode').value.trim().toUpperCase(); if (code.length !== 4) { status('Mã phòng gồm 4 ký tự.', 'warn'); return; } joinCode(code); };
$('netLeave').onclick = () => { sendMsg({ t: 'leave' }); teardown(); net.code = null; showLobby(false); status('Đã rời phòng.'); };
$('netStart').onclick = () => sendMsg({ t: 'start', diff: net.diff, fill: net.fill, map: net.map });
// chủ phòng đổi tuỳ chọn: báo máy chủ để người trong phòng thấy, và để lần báo phòng chờ sau (có người vào) không đặt lại
const sendOpt = () => sendMsg({ t: 'opt', diff: net.diff, fill: net.fill, map: net.map });
document.querySelectorAll('#netMap').forEach(seg => seg.onclick = e => { const b = e.target.closest('button'); if (b) { net.map = b.dataset.v; renderLobby(); sendOpt(); } });
document.querySelectorAll('#netDiff button').forEach(b => b.onclick = () => { net.diff = b.dataset.v; renderLobby(); sendOpt(); });
document.querySelectorAll('#netFill button').forEach(b => b.onclick = () => { net.fill = b.dataset.v === '1'; renderLobby(); sendOpt(); });
$('netCopy').onclick = () => { try { navigator.clipboard.writeText(net.code).then(() => status('Đã sao chép mã phòng.', 'ok'), () => {}); } catch (e) { } };

/* ---------------- match ---------------- */
function onStart(m) {
  initAudio(); resetStats(); G.score = { p: 0, b: 0 }; G.mode = 'net';
  net.you = m.you; net.seq = 0; net.ack = 0; net.lastSnap = null; net.lastNow = null; net.inTick = 0; net.offset = null; net.jit = 0; net.interp = INTERP; net.corrX = net.corrZ = 0;
  sim.diff = net.diff; sim.noDamage = false; sim.setMap(m.map); setMap(sim.map.id);
  sim.setupView(m.roster.map(r => ({ id: r.id, name: r.name, short: r.short, tab: r.tab, weapon: weaponById(r.weapon), character: r.character })), m.you);
  syncCore();
  for (const b of bots) { b.hist = []; b.ghost = null; b.pose = null; }
  player.pose = null; player.name = 'Bạn'; player.short = 'Bạn';
  setupKnight(); setupViewmodel();
  $('botName').textContent = 'Phòng ' + net.code + ' · ' + m.roster.length + ' người'; $('botDiff').textContent = 'bot ' + BOT_CFG[net.diff].name; $('wpnName').textContent = player.weapon.name;
  $('trainHud').hidden = true; $('bBars').hidden = false; $('quitBtn').textContent = 'Rời trận';
  $('netScr').hidden = true; $('menu').hidden = true; $('endScr').hidden = true; $('pause').hidden = true; $('hud').hidden = false; G.paused = false;
  G.matchStart = sim.now; G.fpsFrames = 0; G.fpsTime = 0;
  setPhase('countdown');
  requestLock(); canvas.focus();
}
const unpack = row => { const o = {}; FIELDS.forEach((k, i) => o[k] = row[i]); return o; };
function applySnap(m) {
  if (G.mode !== 'net') return;
  // on a direct link, snapshots without events travel on the channel that may drop or reorder: an older one than we already have
  // still carries its events and ack, but not its positions
  if (net.lastNow !== null && m.now <= net.lastNow) { net.ack = Math.max(net.ack, m.ack); handleEvents(m.ev.filter(e => !(OWN_PREDICTED.has(e.k) && e.f === net.you))); return; }
  net.lastNow = m.now;
  syncClock(m.now); net.ack = m.ack;
  const restart = m.ev.some(e => e.k === 'roundStart');
  for (const row of m.f) {
    const s = unpack(row); const f = sim.byId(s.id); if (!f) continue;
    f.hp = s.hp; f.st = s.st; f.wins = s.wins; f.flash = Math.max(f.flash, s.flash); f.mom = s.mom; f.armor = s.armor;
    if (f === player) reconcile(f, s, restart);
    else { const h = f.hist || (f.hist = []); h.push({ at: m.now, ...s }); if (h.length > 40) h.shift(); Object.assign(f, { state: s.state, t: s.t, dur: s.dur, atkType: s.atkType, deadT: s.deadT, killType: s.killType, skSide: s.skSide, hand: s.hand }); f.pos.x = s.x; f.pos.z = s.z; f.pos.y = s.y || 0; f.yaw = s.yaw; }
  }
  sim.phase = m.phase; sim.phaseT = m.phaseT; sim.round = m.round; syncCore();
  handleEvents(m.ev.filter(e => !(OWN_PREDICTED.has(e.k) && e.f === net.you)));
}
// own fighter: trust the server for health, stamina and anything once all our actions are acknowledged; position is blended
function reconcile(f, s, force) {
  const settled = net.ack >= net.seq;
  if (force || settled && (f.state !== s.state || f.atkType !== s.atkType)) Object.assign(f, { state: s.state, t: s.t, dur: s.dur, atkType: s.atkType, riposte: s.riposte, morphed: s.morphed });
  if (s.state === 'dead' || s.state === 'stun' || s.state === 'recoil') Object.assign(f, { state: s.state, t: s.t, dur: s.dur, deadT: s.deadT, killType: s.killType });
  if (f.atkType && f.weapon[f.atkType]) f.atk = sim.atkOf(f, f.atkType);
  // the server's position is half a round-trip old; push it forward by its velocity before comparing
  const px = s.x + s.vx * net.rtt / 2, pz = s.z + s.vz * net.rtt / 2, err = Math.hypot(px - f.pos.x, pz - f.pos.z);
  if (force || err > 1.2) { f.pos.x = s.x; f.pos.z = s.z; f.vel.x = s.vx; f.vel.z = s.vz; net.corrX = net.corrZ = 0; if (force) { f.yaw = s.yaw; G.camYaw = s.yaw; } }
  else { net.corrX = px - f.pos.x; net.corrZ = pz - f.pos.z; } // spread over the next ticks (netTick), not applied in one jump per snapshot
}
/* ---------------- server clock ---------------- */
// offset = server time − local time. Each snapshot gives a sample; a packet that arrives late gives a smaller one.
// The estimate leans toward the early packets (they carry the least network delay) and drifts slowly, so the clock the
// other fighters are drawn by runs smoothly. How late packets come compared to it (jit) sets how far behind they are drawn.
const localNow = () => performance.now() / 1000;
function syncClock(srv) {
  const sample = srv - localNow();
  if (net.offset === null || Math.abs(sample - net.offset) > .5) { net.offset = sample; net.jit = 0; return; } // first snapshot, or the clock jumped: start over
  const late = net.offset - sample;
  net.offset += late < 0 ? -late * .1 : -late * .01;
  net.jit = Math.max(late, net.jit * .99);
  const want = Math.min(INTERP_MAX, Math.max(INTERP, SNAP_DT * 1.5 + net.jit * 1.5));
  net.interp += (want - net.interp) * (want > net.interp ? .2 : .02); // grow quickly when the network gets worse, shrink slowly
}
/** Server time as of now on this machine (smoothed). */
export const netNow = () => localNow() + (net.offset ?? 0);
/** The server time other fighters are drawn at: behind netNow by the interpolation delay. */
export const netViewTime = () => netNow() - net.interp;
/** One fixed client tick while playing online: predict our own fighter, send input ~30 times a second. */
export function netTick(dt) {
  if (player.state !== 'dead') player.yaw = G.camYaw;
  player.input = G.paused ? { fwd: 0, side: 0, sprint: false } : readMove();
  sim.moveHuman(player, dt); sim.predict(player, dt); sim.now += dt;
  if (net.corrX || net.corrZ) { const k = 1 - Math.exp(-dt / CORR_TAU), dx = net.corrX * k, dz = net.corrZ * k; player.pos.x += dx; player.pos.z += dz; net.corrX -= dx; net.corrZ -= dz; }
  syncCore(); handleEvents(sim.drain());
  if (++net.inTick % 2 === 0) sendMsg({ t: 'in', fwd: player.input.fwd, side: player.input.side, sprint: player.input.sprint, yaw: player.yaw, rtt: net.rtt, interp: +net.interp.toFixed(3) });
}
/** An action from this player: sent to the server (which decides) and shown locally right away. */
export function netAct(a, extra) { net.seq++; sendMsg({ t: 'act', seq: net.seq, a, ...extra }); }
hooks.netAct = netAct;
export function netLeaveMatch() { sendMsg({ t: 'leave' }); teardown(); net.code = null; G.mode = 'match'; }
