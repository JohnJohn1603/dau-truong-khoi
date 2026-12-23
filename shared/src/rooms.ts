// Phòng chơi: tạo / vào phòng bằng mã 4 ký tự, sảnh chờ, chủ phòng bấm bắt đầu, bot lấp chỗ trống (phòng tối đa 5 người).
// Không gắn với cách truyền tin: máy chủ dùng WebSocket, còn khi chơi gần nhau thì trình duyệt của người tạo phòng chạy chính
// đoạn này và nói chuyện với người khác qua WebRTC. Mỗi người nối vào là một Conn: gửi thông điệp vào bằng onMsg, nhận ra bằng send.
// Mỗi phòng chạy một Sim 60 lần/giây theo đồng hồ thật (tick bị lỡ thì chạy bù) và gửi ảnh chụp trạng thái 20 lần/giây.
// Phòng quyết định mọi thứ; người chơi chỉ gửi thao tác. Thao tác phòng thủ được lùi thời điểm theo độ trễ (tối đa 150 ms),
// và đòn trúng người chơi thật được xét muộn đúng chừng ấy để những thao tác đó kịp tính.
import { CHARACTER_LIST, DEFAULT_CHARACTER, DEFAULT_MAP, DEFAULT_TUNING, DEFAULT_WEAPON, TICK, WEAPON_LIST, characterById, mapById, weaponById, type Diff, type WeaponId } from './data.ts';
import { makeRng } from './rng.ts';
import { Sim, type Fighter } from './sim.ts';
import { FIELDS, type ClientMsg, type RosterWire, type ServerMsg } from './protocol.ts';

export const ROOM_SIZE = 5;
const SNAP_EVERY = 3;          // 60 Hz / 3 = 20 ảnh chụp mỗi giây
const INTERP = .1;             // client hiển thị người khác chậm ~100 ms để mượt (client báo con số thật, tự điều chỉnh theo độ dao động mạng)
const MAX_COMP = .15;          // bù độ trễ tối đa
const MAX_CATCHUP = 10;        // mỗi lượt chạy bù tối đa 10 tick (~170 ms); chậm hơn nữa thì bỏ qua phần thời gian đó
// ba bot đầu mang đúng nhân vật theo tên; hai bot sau chọn nhân vật ngẫu nhiên trong danh mục (để nhân vật mới cũng xuất hiện)
const FFA_BOTS = [{ name: 'Chiến Binh Man', short: 'Man', tab: 0x4b5a78, character: 'kaykit-barbarian' }, { name: 'Đạo Tặc', short: 'Đạo', tab: 0x8e2222, character: 'kaykit-rogue' }, { name: 'Pháp Sư', short: 'Pháp', tab: 0x8a7a4a, character: 'kaykit-mage' }, { name: 'Thợ Săn Rừng', short: 'Rừng', tab: 0x2f6a6a, character: '' }, { name: 'Vệ Binh Tro', short: 'Tro', tab: 0x5a4a44, character: '' }];
const HUMAN_TABS = [0x3d6b4a, 0x6a4b8a, 0x8a6a2a, 0x2a5a8a, 0x8a3a6a];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newRoomCode = (taken: (c: string) => boolean) => { let s; do { s = Array.from({ length: 4 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join(''); } while (taken(s)); return s; };

// hẹn giờ và đồng hồ có ở cả Node lẫn trình duyệt; khai báo ở đây vì lõi dùng chung không kéo kiểu của môi trường nào vào
type Timer = unknown;
declare const performance: { now(): number };
declare function setTimeout(fn: () => void, ms: number): Timer;
declare function clearTimeout(t: Timer): void;
interface Client { send: (m: ServerMsg) => void; pid: number; name: string; weapon: WeaponId; character: string; room: Room | null; rtt: number; interp: number; fid: number | null; ack: number; }
interface Room { code: string; clients: Client[]; host: Client; diff: Diff; map: string; fill: boolean; sim: Sim | null; loop: Timer | null; tick: number; t0: number; }
/** Một người nối vào phòng: đưa thông điệp của họ vào bằng onMsg, gọi close khi họ ngắt. */
export interface Conn { onMsg(m: ClientMsg): void; close(): void; }

export interface HubOptions {
  /** Mã phòng cố định (chơi gần nhau: mã do máy chủ giới thiệu cấp, chỉ có một phòng). Bỏ trống thì mỗi phòng một mã ngẫu nhiên. */
  code?: string;
  /** Lấp chỗ trống bằng bot khi phòng mới mở (chủ phòng đổi được ở sảnh). */
  fill?: boolean;
  /** Mã đang được dùng ở nơi khác (máy chủ: mã phòng chơi gần nhau), để mã phòng mới không trùng. */
  taken?: (code: string) => boolean;
  log?: (s: string) => void;
}

export class RoomHub {
  rooms = new Map<string, Room>();
  private nextPid = 1;
  constructor(private opt: HubOptions = {}) { }
  get players() { return [...this.rooms.values()].reduce((n, r) => n + r.clients.length, 0); }

  connect(send: (m: ServerMsg) => void): Conn {
    const c: Client = { send, pid: this.nextPid++, name: 'Người chơi', weapon: DEFAULT_WEAPON, character: DEFAULT_CHARACTER, room: null, rtt: .08, interp: INTERP, fid: null, ack: 0 };
    return { onMsg: m => { if (m && typeof m === 'object') this.onMsg(c, m); }, close: () => this.leave(c) };
  }

  private log(s: string) { this.opt.log?.(s); }
  private comp(c: Client) { return Math.min(c.rtt + c.interp, MAX_COMP); }

  private lobby(r: Room) {
    const players = r.clients.map(c => ({ pid: c.pid, name: c.name, host: c === r.host }));
    for (const c of r.clients) c.send({ t: 'lobby', code: r.code, you: c.pid, players, diff: r.diff, size: ROOM_SIZE, fill: r.fill, map: r.map });
  }

  private startRoom(r: Room) {
    if (r.sim) return;
    const seed = (Math.random() * 2 ** 31) | 0;
    // bot chọn vũ khí trong danh mục; dùng bộ ngẫu nhiên riêng để không làm lệch chuỗi ngẫu nhiên của trận
    const pickRng = makeRng(seed ^ 0x5eed);
    const pickW = () => WEAPON_LIST[Math.floor(pickRng.next() * WEAPON_LIST.length) % WEAPON_LIST.length];
    const pickC = () => CHARACTER_LIST[Math.floor(pickRng.next() * CHARACTER_LIST.length) % CHARACTER_LIST.length].id;
    const entries = r.clients.map((c, i) => ({ name: c.name, short: c.name.slice(0, 6), tab: HUMAN_TABS[i % HUMAN_TABS.length], weapon: weaponById(c.weapon), character: c.character, human: true }));
    // không lấp bằng bot thì vẫn cần ít nhất một đối thủ
    const size = r.fill ? ROOM_SIZE : Math.max(2, entries.length);
    for (let i = 0; entries.length < size; i++) entries.push({ ...FFA_BOTS[i], character: FFA_BOTS[i].character || pickC(), weapon: pickW(), human: false });
    const sim = new Sim({ ...DEFAULT_TUNING }, seed);
    sim.diff = r.diff; sim.setMap(r.map);
    sim.setupRoom(entries);
    r.clients.forEach((c, i) => { c.fid = i; c.ack = 0; });
    sim.graceFor = (f: Fighter) => { const c = r.clients.find(c => c.fid === f.id); return c ? this.comp(c) : 0; };
    sim.startMatch();
    r.sim = sim; r.tick = 0; r.t0 = performance.now();
    const roster: RosterWire[] = sim.fighters.map(f => ({ id: f.id, name: f.name, short: f.short, tab: f.tab, weapon: f.weapon.id, character: f.character, human: !f.isBot }));
    for (const c of r.clients) c.send({ t: 'start', roster, you: c.fid!, tune: sim.tune, map: sim.map.id });
    this.pump(r);
  }

  // Vòng lặp bám theo đồng hồ thật: hẹn giờ của Node / trình duyệt không đều (mỗi lần lệch 1 ms trở lên, và khi máy bận thì lỡ hẳn tick),
  // nên mỗi lượt tính số tick đáng lẽ đã chạy kể từ đầu trận rồi chạy cho đủ. Ảnh chụp gửi một lần sau lượt, nếu lượt đó vượt qua mốc 3 tick.
  private pump(r: Room) {
    r.loop = null;
    const sim = r.sim; if (!sim) return;
    const ms = TICK * 1000;
    let due = Math.floor((performance.now() - r.t0) / ms);
    if (due - r.tick > MAX_CATCHUP) { r.t0 += (due - r.tick - MAX_CATCHUP) * ms; due = r.tick + MAX_CATCHUP; } // máy khựng quá lâu: không cố đuổi
    let snap = false;
    while (r.tick < due) {
      sim.step(TICK); r.tick++;
      if (r.tick % SNAP_EVERY === 0) snap = true;
      if (sim.phase === 'matchEnd') { this.sendSnap(r); this.endRoom(r); return; }
    }
    if (snap) this.sendSnap(r);
    // hẹn lượt sau đúng lúc tick kế tiếp tới hạn
    r.loop = setTimeout(() => this.pump(r), Math.max(1, r.t0 + (r.tick + 1) * ms - performance.now()));
  }

  private sendSnap(r: Room) {
    const sim = r.sim!;
    const ev = sim.drain();
    const f = sim.fighters.map(x => FIELDS.map(k => k === 'x' ? round3(x.pos.x) : k === 'z' ? round3(x.pos.z) : k === 'vx' ? round3(x.vel.x) : k === 'vz' ? round3(x.vel.z) : k === 'y' ? round3(x.pos.y)
      : typeof (x as any)[k] === 'number' ? round3((x as any)[k]) : (x as any)[k] ?? null));
    for (const c of r.clients) c.send({ t: 'snap', now: round3(sim.now), phase: sim.phase, phaseT: round3(sim.phaseT), round: sim.round, f, ev, ack: c.ack });
  }

  private endRoom(r: Room) {
    if (r.loop) clearTimeout(r.loop);
    r.loop = null; r.sim = null;
    for (const c of r.clients) { c.fid = null; c.send({ t: 'ended' }); }
    this.lobby(r);
  }

  private leave(c: Client) {
    const r = c.room; if (!r) return;
    r.clients = r.clients.filter(x => x !== c); c.room = null;
    if (r.sim && c.fid !== null) r.sim.toBot(r.sim.byId(c.fid)); // rời giữa trận: bot điều khiển thay
    c.fid = null;
    if (!r.clients.length) { if (r.loop) clearTimeout(r.loop); r.loop = null; r.sim = null; this.rooms.delete(r.code); this.log(`phòng ${r.code} đóng`); return; }
    if (r.host === c) r.host = r.clients[0];
    if (!r.sim) this.lobby(r);
  }

  private onMsg(c: Client, m: ClientMsg) {
    const r = c.room;
    switch (m.t) {
      case 'ping': c.send({ t: 'pong', ct: m.ct }); break;
      case 'create': {
        this.leave(c); c.name = cleanName(m.name); c.weapon = weaponById(m.weapon).id; c.character = characterById(m.character).id;
        const code = this.opt.code ?? newRoomCode(s => this.rooms.has(s) || !!this.opt.taken?.(s));
        if (this.rooms.has(code)) { c.send({ t: 'error', msg: 'Phòng đã được tạo.' }); break; }
        const room: Room = { code, clients: [c], host: c, diff: 'med', map: DEFAULT_MAP, fill: this.opt.fill ?? true, sim: null, loop: null, tick: 0, t0: 0 };
        this.rooms.set(room.code, room); c.room = room; this.lobby(room); this.log(`phòng ${room.code} mở bởi ${c.name}`); break;
      }
      case 'join': {
        const room = this.rooms.get(String(m.code || '').toUpperCase().trim());
        if (!room) { c.send({ t: 'error', msg: 'Không có phòng nào với mã này.' }); break; }
        if (room.sim) { c.send({ t: 'error', msg: 'Phòng đang trong trận, chờ trận xong rồi vào lại.' }); break; }
        if (room.clients.length >= ROOM_SIZE) { c.send({ t: 'error', msg: `Phòng đã đủ ${ROOM_SIZE} người.` }); break; }
        this.leave(c); c.name = cleanName(m.name); c.weapon = weaponById(m.weapon).id; c.character = characterById(m.character).id; room.clients.push(c); c.room = room; this.lobby(room); break;
      }
      case 'opt': case 'start':
        if (r && r.host === c && !r.sim) {
          if (['easy', 'med', 'hard'].includes(m.diff)) r.diff = m.diff; if (typeof m.fill === 'boolean') r.fill = m.fill; if (m.map !== undefined) r.map = mapById(m.map).id;
          if (m.t === 'start') this.startRoom(r); else this.lobby(r);
        }
        break;
      case 'leave': this.leave(c); break;
      case 'in': {
        if (typeof m.rtt === 'number' && m.rtt >= 0 && m.rtt < 2) c.rtt = c.rtt * .8 + m.rtt * .2;
        if (typeof m.interp === 'number' && m.interp >= 0 && m.interp < .5) c.interp = m.interp;
        const f = r?.sim && c.fid !== null ? r.sim.byId(c.fid) : null; if (!f || f.isBot) break;
        const cl = (v: unknown) => Math.max(-1, Math.min(1, Number(v) || 0));
        f.input = { fwd: cl(m.fwd), side: cl(m.side), sprint: !!m.sprint };
        if (f.state !== 'dead' && Number.isFinite(m.yaw)) f.yaw = turnLimited(f, Number(m.yaw));
        break;
      }
      case 'act': {
        const sim = r?.sim; const f = sim && c.fid !== null ? sim.byId(c.fid) : null; if (!sim || !f || f.isBot) break;
        c.ack = Math.max(c.ack, Number(m.seq) || 0);
        const back = this.comp(c);
        if (m.a === 'attack' && (m.type === 'slash' || m.type === 'stab' || m.type === 'over')) sim.startAttack(f, m.type, back);
        else if (m.a === 'parry') sim.parryPress(f, back);
        else if (m.a === 'parryUp') sim.parryRelease(f);
        else if (m.a === 'feint') sim.feint(f);
        else if (m.a === 'dodge') sim.dodge(f, Math.sign(Number(m.side) || 0), back);
        else if (m.a === 'skill') sim.useSkill(f, Math.sign(Number(m.side) || 0), back);
        else if (m.a === 'jump') sim.jump(f);
        break;
      }
    }
  }
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const cleanName = (n: unknown) => String(n ?? '').trim().slice(0, 20) || 'Người chơi';
// chống xoay nhanh bất thường khi đòn đã vào giai đoạn cuối (luật giới hạn xoay áp cho cả người chơi thật)
function turnLimited(f: Fighter, yaw: number) {
  const committed = f.state === 'release' || (f.state === 'windup' && f.t > f.dur * .6);
  if (!committed) return yaw;
  let d = yaw - f.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const cap = 1.2 * (1 / 30) * 1.5; // ~ một gói input, có dư cho dao động mạng
  return f.yaw + Math.max(-cap, Math.min(cap, d));
}
