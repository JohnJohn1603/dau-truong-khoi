// Máy chủ phòng: chạy các phòng chơi qua mạng (logic phòng ở shared/src/rooms.ts), và làm "người giới thiệu" khi chơi gần nhau.
// Chơi gần nhau: trận chạy trong trình duyệt người tạo phòng. Máy chủ chỉ cấp mã phòng, ghép người vào với chủ phòng,
// chuyển thông tin WebRTC (offer / answer / ICE) giữa hai bên; nếu hai máy không nối thẳng được thì chuyển tiếp gói tin trận (relay).
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { RoomHub, newRoomCode, type ClientMsg, type ServerMsg, type SignalClientMsg, type SignalServerMsg } from '@dtk/shared';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0'; // Oracle: 127.0.0.1, chỉ Caddy (cổng 443) nói chuyện với máy chủ

interface Peer { ws: WebSocket; id: number; nearCode: string | null; partners: Set<Peer>; }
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
wss.on('connection', ws => {
  const p: Peer = { ws, id: nextId++, nearCode: null, partners: new Set() };
  peers.set(p.id, p);
  const conn = hub.connect(m => send(ws, m));
  ws.on('message', data => {
    let m: ClientMsg | SignalClientMsg; try { m = JSON.parse(String(data)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!signal(p, m as SignalClientMsg)) conn.onMsg(m as ClientMsg);
  });
  ws.on('close', () => {
    conn.close(); peers.delete(p.id);
    if (p.nearCode) { near.delete(p.nearCode); console.log(`phòng gần nhau ${p.nearCode} đóng`); }
    for (const o of p.partners) { o.partners.delete(p); send(o.ws, { t: 'nearGone', peer: p.id }); }
  });
});

/** Thông điệp giới thiệu / chuyển tiếp; trả false nếu không phải loại này (để phòng chơi trên máy chủ xử lý). */
function signal(p: Peer, m: SignalClientMsg | ClientMsg): boolean {
  switch (m.t) {
    case 'nearHost': {
      if (p.nearCode) near.delete(p.nearCode);
      p.nearCode = newRoomCode(c => near.has(c) || hub.rooms.has(c));
      near.set(p.nearCode, p); send(p.ws, { t: 'nearCode', code: p.nearCode });
      console.log(`phòng gần nhau ${p.nearCode} mở`); return true;
    }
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

http.listen(PORT, HOST, () => console.log(`Máy chủ Đấu Trường Khối chạy ở ws://${HOST}:${PORT}`));
