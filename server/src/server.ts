// Máy chủ phòng: chạy các phòng chơi qua mạng (logic phòng ở shared/src/rooms.ts), và làm "người giới thiệu" khi chơi gần nhau.
// Chơi gần nhau: trận chạy trong trình duyệt người tạo phòng. Máy chủ chỉ cấp mã phòng, cho người cùng mạng thấy phòng
// (kiểu chơi trong mạng LAN: mọi máy sau cùng một cục wifi ra Internet bằng cùng một địa chỉ), ghép người vào với chủ phòng,
// chuyển thông tin WebRTC (offer / answer / ICE) giữa hai bên; nếu hai máy không nối thẳng được thì chuyển tiếp gói tin trận (relay).
import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { RoomHub, newRoomCode, type ClientMsg, type NearRoom, type ServerMsg, type SignalClientMsg, type SignalServerMsg } from '@dtk/shared';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0'; // Oracle: 127.0.0.1, chỉ Caddy (cổng 443) nói chuyện với máy chủ

interface Peer { ws: WebSocket; id: number; net: string; watching: boolean; nearCode: string | null; info: NearRoom | null; partners: Set<Peer>; }
const near = new Map<string, Peer>();   // mã phòng gần nhau → chủ phòng
const peers = new Map<number, Peer>();
let nextId = 1;
const hub = new RoomHub({ taken: c => near.has(c), log: s => console.log(s) });
const send = (ws: WebSocket, m: ServerMsg | SignalServerMsg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };

// HTTP: trang kiểm tra sức khoẻ (GET / → ok, kèm số phòng và người đang chơi); WebSocket dùng chung cổng
const http = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify({ ok: true, rooms: hub.rooms.size, players: hub.players, near: near.size }));
});
const wss = new WebSocketServer({ server: http, maxPayload: 16384 });
wss.on('connection', (ws, req) => {
  const p: Peer = { ws, id: nextId++, net: netOf(req), watching: false, nearCode: null, info: null, partners: new Set() };
  peers.set(p.id, p);
  const conn = hub.connect(m => send(ws, m));
  ws.on('message', data => {
    let m: ClientMsg | SignalClientMsg; try { m = JSON.parse(String(data)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!signal(p, m as SignalClientMsg)) conn.onMsg(m as ClientMsg);
  });
  ws.on('close', () => {
    conn.close(); peers.delete(p.id);
    if (p.nearCode) { near.delete(p.nearCode); console.log(`phòng gần nhau ${p.nearCode} đóng`); announce(p.net); }
    for (const o of p.partners) { o.partners.delete(p); send(o.ws, { t: 'nearGone', peer: p.id }); }
  });
});

/** Thông điệp giới thiệu / chuyển tiếp; trả false nếu không phải loại này (để phòng chơi trên máy chủ xử lý). */
function signal(p: Peer, m: SignalClientMsg | ClientMsg): boolean {
  switch (m.t) {
    case 'nearHost': {
      if (p.nearCode) near.delete(p.nearCode);
      p.nearCode = newRoomCode(c => near.has(c) || hub.rooms.has(c));
      p.info = { code: p.nearCode, name: 'Phòng', players: 1, size: 5, open: true };
      near.set(p.nearCode, p); send(p.ws, { t: 'nearCode', code: p.nearCode });
      console.log(`phòng gần nhau ${p.nearCode} mở`); announce(p.net); return true;
    }
    case 'nearInfo': {
      if (!p.nearCode || !p.info) return true;
      const n = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
      p.info = { code: p.nearCode, name: String(m.name ?? '').trim().slice(0, 24) || 'Phòng', players: n(m.players, 1, 5), size: n(m.size, 2, 5), open: !!m.open };
      announce(p.net); return true;
    }
    case 'nearWatch': p.watching = !!m.on; if (p.watching) send(p.ws, { t: 'nearRooms', rooms: roomsFor(p.net) }); return true;
    case 'join': {
      // cùng một ô nhập mã: mã của phòng gần nhau thì ghép với chủ phòng, không thì để phòng trên máy chủ xử lý
      const host = near.get(String(m.code || '').toUpperCase().trim());
      if (!host || host === p) return false;
      p.partners.add(host); host.partners.add(p);
      send(host.ws, { t: 'nearPeer', peer: p.id }); send(p.ws, { t: 'nearOk', host: host.id });
      return true;
    }
    case 'sig': case 'relay': {
      const o = peers.get(Number(m.to));
      if (o && p.partners.has(o)) send(o.ws, m.t === 'sig' ? { t: 'sig', from: p.id, d: m.d } : { t: 'relay', from: p.id, m: m.m });
      return true;
    }
  }
  return false;
}

// Danh sách phòng gần nhau theo mạng, đẩy tới mọi người đang xem trong mạng đó mỗi khi có thay đổi
const roomsFor = (key: string) => [...near.values()].filter(h => h.net === key && h.info).map(h => h.info!);
function announce(key: string) {
  const rooms = roomsFor(key);
  for (const o of peers.values()) if (o.watching && o.net === key) send(o.ws, { t: 'nearRooms', rooms });
}
/** "Mạng" của một người: địa chỉ Internet họ đi ra (mọi máy sau cùng cục wifi chung một địa chỉ IPv4; IPv6 thì chung 64 bit đầu).
 *  Địa chỉ nội bộ (máy chủ chạy ngay trong mạng nhà, hoặc trên máy mình) gộp làm một mạng. */
function netOf(req: IncomingMessage) {
  const h = (k: string) => { const v = req.headers[k]; return (Array.isArray(v) ? v[0] : v)?.split(',')[0].trim(); };
  let ip = h('cf-connecting-ip') || h('true-client-ip') || h('x-forwarded-for') || req.socket.remoteAddress || '';
  ip = ip.replace(/^::ffff:/, '');
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip) || ip === '::1' || /^f[cde]/i.test(ip)) return 'lan';
  if (!ip.includes(':')) return ip;
  // IPv6: mở rộng "::" rồi lấy 4 nhóm đầu (/64, một mạng nhà)
  const [a, b = ''] = ip.split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const full = [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return full.slice(0, 4).map(x => parseInt(x || '0', 16).toString(16)).join(':');
}

http.listen(PORT, HOST, () => console.log(`Máy chủ Đấu Trường Khối chạy ở ws://${HOST}:${PORT}`));
