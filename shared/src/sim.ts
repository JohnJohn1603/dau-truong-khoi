// Lõi chiến đấu: trạng thái mọi người đấu, luật vung / đổi đòn / nhử / đỡ / phản đòn / lách / trúng đòn,
// và luồng hiệp. Chạy theo bước cố định, không biết gì về hiển thị: mọi thứ cần vẽ hay phát âm thanh
// được báo ra ngoài bằng sự kiện (sim.events). Client và máy chủ chạy cùng đoạn code này.
import {
  AtkType, Attack, BOT_CFG, JUMP, STYLE, TERRAIN, characterById, COUNTDOWN_S, MOM, PassiveId, SKILL, SkillId, DEFAULT_CHARACTER, DEFAULT_MAP, DEFAULT_TUNING, MapData, mapById, DEFAULT_WEAPON, Diff, DODGE_T, ROUND_END_S, Tuning, TURN_CAP, Weapon, weaponById, WINS_TO_WIN,
} from './data.ts';
import { collideArena, floorAt, spawnPoints } from './arena.ts';
import { Brain, makeBrain } from './ai.ts';
import { makeRng, Rng } from './rng.ts';

export type FState = 'idle' | 'windup' | 'release' | 'recovery' | 'parry' | 'recoil' | 'stun' | 'feint' | 'dodge' | 'dead'
  // skill nhân vật (docs/skills.md); Gồng sắt không phải trạng thái mà là f.armor
  | 'kick' | 'stance' | 'lunge' | 'wall' | 'dash' | 'spin';
export const SKILL_STATES: FState[] = ['kick', 'stance', 'lunge', 'wall', 'dash', 'spin'];
/** Song đao: nhát hai vào đòn bằng ×COMBO_WIND thời gian thường; còn bấm được tới COMBO_GRACE giây sau khi nhát đầu hồi xong. */
export const COMBO_WIND = .5, COMBO_GRACE = .12;
/** Đâm lưng: góc (rad) tính từ hướng nhìn của người bị đánh tới kẻ tấn công, quá góc này là sau lưng. */
export const BACKSTAB_ANG = 120 * Math.PI / 180;
export type Phase = 'attract' | 'countdown' | 'fight' | 'roundEnd' | 'matchEnd';
export interface Vec { x: number; y: number; z: number; }
/** Thao tác di chuyển của người chơi thật trong một tick. */
export interface MoveInput { fwd: number; side: number; sprint: boolean; }

export interface Fighter {
  id: number; isBot: boolean; name: string; short: string; tab: number;
  character: string; // id nhân vật (chỉ là hình, lõi không dùng)
  pos: Vec; vel: Vec; yaw: number; radius: number;
  hp: number; st: number; wins: number;
  state: FState; t: number; dur: number;
  weapon: Weapon; atk: Attack | null; atkType: AtkType | null; atkStart: number;
  riposte: boolean; morphed: boolean; hitDone: boolean; hitSet: number[];
  parryStart: number; perfectOK: boolean; lastParryRelease: number; riposteUntil: number;
  lastSpend: number; buffer: { type: AtkType; t: number } | null;
  lastDodge: number; dodgeReady: number; dodgeSide: number;
  /** lúc bật nhảy / lúc bắt đầu Lướt chém (giây sim), để xét né khi đòn tới muộn vì bù độ trễ */
  jumpAt: number; dashAt: number;
  shoveT: number; shover: number; fallY: number; // bị hất (tới lúc nào, bởi ai), độ cao lúc bắt đầu rơi
  windMul: number; flash: number; deadT: number; walk: number; killType: AtkType | null;
  /** khí thế (0–100); giây Gồng sắt còn lại; giây còn được ra đòn nhanh sau Lướt chém; hướng lướt; đòn đạp / lao đã xét chưa */
  mom: number; armor: number; quick: number; skSide: number; skDone: boolean;
  /** tay đang ra đòn (0 phải, 1 trái: đòn liên hoàn của song đao); hạn bấm đòn liên hoàn */
  hand: number; comboUntil: number;
  input: MoveInput;
}

/** Sự kiện cho client vẽ / phát âm / thống kê, và sau này cho máy chủ gửi đi. att / def / f là id người đấu. */
export type SimEvent =
  | { k: 'swing'; f: number; type: AtkType }
  | { k: 'morph'; f: number; type: AtkType }
  | { k: 'release'; f: number; heavy: boolean }
  | { k: 'feint'; f: number; baited: boolean }
  | { k: 'dodge'; f: number }
  | { k: 'jump'; f: number }
  | { k: 'land'; f: number }
  | { k: 'fall'; f: number; att: number | null }
  | { k: 'noStamina'; f: number }
  | { k: 'dodgeNotReady'; f: number }
  | { k: 'skill'; f: number; s: SkillId }
  | { k: 'skillFail'; f: number }
  | { k: 'kick'; att: number; def: number; broke: boolean }
  | { k: 'stanceCounter'; att: number; def: number; type: AtkType }
  | { k: 'combo'; f: number; type: AtkType }
  | { k: 'backstab'; att: number; def: number }
  | { k: 'dodgeOut'; att: number; def: number; type: AtkType; how?: 'jump' | 'dash' }
  | { k: 'whiff'; att: number; type: AtkType }
  | { k: 'counter'; att: number; def: number; type: AtkType; early: number }
  | { k: 'perfect'; att: number; def: number; type: AtkType; early: number }
  | { k: 'block'; att: number; def: number; type: AtkType; early: number }
  | { k: 'guardBreak'; att: number; def: number; type: AtkType; dmg: number }
  | { k: 'hit'; att: number; def: number; type: AtkType; dmg: number; defState: FState; defAtkType: AtkType | null; early: number; morphBait: boolean }
  | { k: 'interrupt'; att: number; def: number }
  | { k: 'stun'; att: number; def: number }
  | { k: 'kill'; att: number; def: number; type: AtkType }
  | { k: 'roundStart'; round: number }
  | { k: 'countdown'; n: number }
  | { k: 'fight'; round: number }
  | { k: 'roundEnd'; winner: number | null }
  | { k: 'matchEnd'; winner: number | null };

/** Người điều khiển thay cho bộ não bot (ví dụ phòng tập). */
export interface Controller { update(dt: number): { mx: number; mz: number; speed: number }; }

export interface RosterEntry { name: string; short: string; tab: number; weapon: Weapon; character?: string; }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const angWrap = (d: number) => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export function makeFighter(id: number, isBot: boolean): Fighter {
  return {
    id, isBot, name: isBot ? 'Bot' : 'Bạn', short: isBot ? 'Bot' : 'Bạn', tab: 0x4b5a78, character: DEFAULT_CHARACTER,
    pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: .42,
    hp: 100, st: 100, wins: 0, state: 'idle', t: 0, dur: 0,
    weapon: weaponById(DEFAULT_WEAPON), atk: null, atkType: null, atkStart: 0,
    riposte: false, morphed: false, hitDone: false, hitSet: [],
    parryStart: -9, perfectOK: true, lastParryRelease: -9, riposteUntil: 0,
    lastSpend: -9, buffer: null, lastDodge: -9, dodgeReady: 0, dodgeSide: 0, jumpAt: -9, dashAt: -9, shoveT: -9, shover: -1, fallY: 0,
    windMul: 1, flash: 0, deadT: 0, walk: 0, killType: null,
    mom: 0, armor: 0, quick: 0, skSide: 1, skDone: false, hand: 0, comboUntil: 0,
    input: { fwd: 0, side: 0, sprint: false },
  };
}

/** Góc (rad, dương = bên phải) và khoảng cách từ hướng nhìn của `from` tới điểm p. */
export function relAngle(from: Fighter, p: Vec) {
  const dx = p.x - from.pos.x, dz = p.z - from.pos.z, s = Math.sin(from.yaw), c = Math.cos(from.yaw);
  const x = dx * c - dz * s, z = -dx * s - dz * c;
  return { ang: Math.atan2(x, z), dist: Math.hypot(dx, dz), z };
}
export const committed = (f: Fighter) => f.state === 'release' || (f.state === 'windup' && f.t > f.dur * .6) || (f.state === 'lunge' && f.t > .3);
export const speedMul = (f: Fighter) => ({ windup: .5, release: .4, parry: .7, stun: .35, recoil: .5, dead: 0, kick: .4, stance: .5, lunge: .3, wall: .35, dash: .5, spin: .3 } as Partial<Record<FState, number>>)[f.state] ?? 1;
/** Skill chủ động và nội tại của người đấu (theo nhân vật). */
export const skillOf = (f: Fighter): SkillId | null => characterById(f.character).skill;
export const passiveOf = (f: Fighter): PassiveId | null => characterById(f.character).passive;
const has = (f: Fighter, p: PassiveId) => passiveOf(f) === p;
/** Hệ số tốc độ chạy theo nội tại và vũ khí. */
export const runMul = (f: Fighter) => (has(f, 'swift') ? 1.08 : has(f, 'sturdy') ? .95 : 1) * (f.weapon.moveMul ?? 1);

export class Sim {
  now = 0;
  phase: Phase = 'attract';
  phaseT = 0;
  round = 1;
  diff: Diff = 'med';
  /** Phòng tập: đòn trúng không trừ máu, hiệp không kết thúc. */
  noDamage = false;
  tune: Tuning;
  rng: Rng;
  events: SimEvent[] = [];
  player: Fighter;
  bots: Fighter[];
  fighters: Fighter[];
  brains: Brain[] = [];
  controllers = new Map<Fighter, Controller>();
  /** Bù độ trễ (giây) cho một người chơi thật: đòn trúng họ được xét muộn đúng chừng ấy, để thao tác đỡ / phản / lách
   *  họ bấm khi nhìn thấy đòn (đã đến máy chủ trễ) vẫn được tính. 0 = xét ngay (chơi đơn, bot). */
  graceFor: (f: Fighter) => number = () => 0;
  private pending: { att: Fighter; def: Fighter; at: number; due: number; type: AtkType; atk: Attack }[] = [];
  private lastCd = -1;

  /** Map đang đấu: va chạm và chỗ xuất phát. Đổi bằng setMap trước khi bắt đầu trận. */
  map: MapData = mapById(DEFAULT_MAP);
  setMap(id: unknown) { this.map = mapById(id); }

  constructor(tune: Tuning = { ...DEFAULT_TUNING }, seed = 1) {
    this.tune = tune;
    this.rng = makeRng(seed);
    this.player = makeFighter(0, false);
    this.bots = [makeFighter(1, true)];
    this.fighters = [this.player, ...this.bots];
    this.setRoster([{ name: 'Bot', short: 'Bot', tab: 0x4b5a78, weapon: weaponById(DEFAULT_WEAPON) }]);
  }

  emit(e: SimEvent) { this.events.push(e); }
  byId(id: number) { return this.fighters.find(f => f.id === id)!; }
  brainOf(f: Fighter) { return this.brains.find(b => b.f === f) || null; }

  /** Một bot cho tay đôi / phòng tập, nhiều bot cho đánh tự do. bots[0] luôn giữ nguyên đối tượng. */
  setRoster(entries: RosterEntry[]) {
    while (this.bots.length < entries.length) this.bots.push(makeFighter(this.bots.length + 1, true));
    this.bots.length = entries.length;
    this.fighters = [this.player, ...this.bots];
    entries.forEach((e, i) => { const b = this.bots[i]; Object.assign(b, { name: e.name, short: e.short, tab: e.tab, weapon: e.weapon, character: characterById(e.character).id, windMul: 1, wins: 0 }); });
    this.player.wins = 0;
    this.brains = this.bots.map(b => makeBrain(this, b));
    this.controllers.clear();
    this.player.id = 0; this.player.isBot = false; this.bots.forEach((b, i) => { b.id = i + 1; b.isBot = true; });
  }
  /** Máy chủ: một trận gồm cả người thật lẫn bot, id theo thứ tự danh sách. */
  setupRoom(entries: (RosterEntry & { human: boolean })[]) {
    this.fighters = entries.map((e, i) => Object.assign(makeFighter(i, !e.human), { name: e.name, short: e.short, tab: e.tab, weapon: e.weapon, character: characterById(e.character).id }));
    this.player = this.fighters.find(f => !f.isBot) || this.fighters[0];
    this.bots = this.fighters.filter(f => f.isBot);
    this.brains = this.bots.map(b => makeBrain(this, b));
    this.controllers.clear(); this.pending = [];
  }
  /** Client chơi qua mạng: dựng lại danh sách người đấu theo máy chủ. `player` là người trên máy này, `bots` là mọi người khác.
   *  Giữ nguyên các đối tượng cũ (player, bots[0]) để phần hiển thị không phải đổi tham chiếu. Không có bộ não: máy chủ quyết định. */
  setupView(entries: (RosterEntry & { id: number })[], localId: number) {
    const others = entries.filter(e => e.id !== localId), me = entries.find(e => e.id === localId)!;
    while (this.bots.length < others.length) this.bots.push(makeFighter(100 + this.bots.length, true));
    this.bots.length = others.length;
    Object.assign(this.player, { id: localId, isBot: false, name: me.name, short: me.short, tab: me.tab, weapon: me.weapon, character: characterById(me.character).id, wins: 0 });
    others.forEach((e, i) => Object.assign(this.bots[i], { id: e.id, isBot: true, name: e.name, short: e.short, tab: e.tab, weapon: e.weapon, character: characterById(e.character).id, wins: 0, windMul: 1 }));
    this.fighters = [this.player, ...this.bots];
    this.brains = []; this.controllers.clear(); this.pending = [];
  }
  /** Người chơi rời trận: bot điều khiển thay. */
  toBot(f: Fighter) {
    if (f.isBot) return;
    f.isBot = true; f.input = { fwd: 0, side: 0, sprint: false };
    this.bots.push(f); this.brains.push(makeBrain(this, f));
  }

  // ---------------------------------------------------------------- hiệp và trận
  startMatch() { this.round = 1; for (const f of this.fighters) { f.wins = 0; f.mom = MOM.start; } this.startRound(); }
  resetFighter(f: Fighter, x: number, z: number, yaw: number) {
    Object.assign(f, { yaw, hp: 100, st: 100, buffer: null, riposteUntil: 0, lastParryRelease: -9, deadT: 0, flash: 0, killType: null, hitSet: [], dodgeReady: 0, lastDodge: -9, jumpAt: -9, dashAt: -9, shoveT: -9, shover: -1, fallY: 0, armor: 0, quick: 0, hand: 0, comboUntil: 0 });
    f.pos.x = x; f.pos.z = z; f.pos.y = floorAt(this.map, x, z); f.vel.x = f.vel.z = f.vel.y = 0;
    this.setState(f, 'idle');
  }
  startRound() {
    const fs = this.fighters;
    if (this.round > 1) for (const f of fs) f.mom = Math.floor(f.mom * MOM.keep); // sang hiệp mới giữ một nửa khí thế
    // chỗ xuất phát theo map: tay đôi hai chỗ "duel", đông hơn thì các chỗ trải đều, cùng nhìn vào giữa
    spawnPoints(this.map, fs.length).forEach((p, i) => this.resetFighter(fs[i], p.x, p.z, p.yaw));
    for (const b of this.brains) b.reset();
    this.phase = 'countdown'; this.phaseT = 0; this.lastCd = -1;
    this.emit({ k: 'roundStart', round: this.round });
  }
  private updatePhase(dt: number) {
    this.phaseT += dt;
    if (this.phase === 'countdown') {
      const n = COUNTDOWN_S - Math.floor(this.phaseT);
      if (n > 0) { if (n !== this.lastCd) { this.lastCd = n; this.emit({ k: 'countdown', n }); } }
      else {
        this.phase = 'fight'; this.phaseT = 0;
        for (const b of this.brains) b.nextAttackAt = this.now + this.rng.range(.6, 1.2);
        this.emit({ k: 'fight', round: this.round });
      }
    } else if (this.phase === 'roundEnd' && this.phaseT > ROUND_END_S) {
      const champ = this.fighters.find(f => f.wins >= WINS_TO_WIN);
      if (champ) { this.phase = 'matchEnd'; this.emit({ k: 'matchEnd', winner: champ.id }); }
      else { this.round++; this.startRound(); }
    }
  }

  // ---------------------------------------------------------------- một bước mô phỏng
  step(dt: number) {
    this.now += dt;
    if (this.phase === 'attract' || this.phase === 'matchEnd') { for (const f of this.bots) this.updateFighter(f, dt); return; }
    this.updatePhase(dt);
    // người chơi thật: di chuyển theo input, nhìn theo yaw client gửi lên
    for (const f of this.fighters) if (!f.isBot) this.moveHuman(f, dt);
    for (const b of this.bots) {
      const ctl = this.controllers.get(b);
      if (ctl) { const m = ctl.update(dt); this.move(b, m.mx, m.mz, m.speed * speedMul(b), dt); continue; }
      const br = this.brainOf(b); if (!br) continue;
      const m = br.update(dt); this.move(b, m.mx, m.mz, BOT_CFG[this.diff].speed * speedMul(b) * runMul(b), dt);
    }
    for (const f of this.fighters) this.updateFighter(f, dt);
    this.resolvePending();
    this.separate();
  }
  /** Xét các đòn trúng người chơi thật đã chờ đủ thời gian bù độ trễ. */
  private resolvePending() {
    if (!this.pending.length) return;
    const due = this.pending.filter(p => this.now >= p.due); if (!due.length) return;
    this.pending = this.pending.filter(p => this.now < p.due);
    for (const p of due) {
      if (p.att.state === 'dead' || p.def.state === 'dead' || this.phase !== 'fight') continue;
      // đã lách (tính theo lúc bấm) trước khi đòn chạm → thoát
      if (p.def.state === 'dodge' && p.def.lastDodge <= p.at + 1e-3) { this.emit({ k: 'dodgeOut', att: p.att.id, def: p.def.id, type: p.type }); continue; }
      const how = this.evadeAt(p.def, p.type, p.at); if (how) { this.emit({ k: 'dodgeOut', att: p.att.id, def: p.def.id, type: p.type, how }); continue; }
      this.resolveHit(p.att, p.def, p.at, p.atk, p.type);
    }
  }

  /** Di chuyển một người chơi thật theo f.input và f.yaw (dùng cả ở máy chủ lẫn khi client tự dự đoán). */
  moveHuman(f: Fighter, dt: number) {
    const fz = -Math.sin(f.yaw), fzz = -Math.cos(f.yaw), rx = Math.cos(f.yaw), rz = -Math.sin(f.yaw);
    let { fwd, side } = f.input; if (this.phase === 'countdown' || this.phase === 'roundEnd' && f.state === 'dead') fwd = side = 0;
    let sp = 4.2 * speedMul(f) * runMul(f);
    if (f.input.sprint && fwd > 0 && f.st > 1 && f.state === 'idle') { sp = 6.4 * runMul(f); this.spend(f, 16 * dt); }
    this.move(f, fz * fwd + rx * side, fzz * fwd + rz * side, sp, dt);
  }
  /** Client chơi qua mạng: chạy bộ đếm trạng thái của chính mình (vào đòn → ra đòn → hồi…) mà không xét trúng ai; máy chủ quyết định đòn trúng. */
  predict(f: Fighter, dt: number) { this.updateFighter(f, dt, false); }
  move(f: Fighter, wx: number, wz: number, speed: number, dt: number) {
    const len = Math.hypot(wx, wz); if (len > 1) { wx /= len; wz /= len; }
    if (f.state === 'dodge') { const d = Math.exp(-3 * dt); f.vel.x *= d; f.vel.z *= d; } // giữ đà lướt, bỏ qua điều khiển
    else if (f.state === 'lunge' && f.t >= SKILL.lunge.wind) { const v = SKILL.lunge.speed; f.vel.x = -Math.sin(f.yaw) * v; f.vel.z = -Math.cos(f.yaw) * v; } // lao thẳng, không đổi hướng
    else if (f.state === 'dash' && f.t >= SKILL.dash.wind) { // lướt vòng: chủ yếu sang ngang, hơi tiến lên
      const v = SKILL.dash.speed, sd = f.skSide, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      f.vel.x = (c * sd * .85 - s * .45) * v; f.vel.z = (-s * sd * .85 - c * .45) * v;
    }
    else { const a = 1 - Math.exp(-(f.vel.y !== 0 ? JUMP.air : this.now < f.shoveT ? TERRAIN.shoveDrag : 12) * dt); f.vel.x = lerp(f.vel.x, wx * speed, a); f.vel.z = lerp(f.vel.z, wz * speed, a); } // trên không: đổi hướng chậm
    f.pos.x += f.vel.x * dt; f.pos.z += f.vel.z * dt;
    collideArena(f.pos, f.radius, this.map, f.pos.y);
    const gr = floorAt(this.map, f.pos.x, f.pos.z);
    if (f.vel.y !== 0 || f.pos.y > gr + 1e-3) { // trên không: đang nhảy, hoặc bước khỏi mép bệ
      f.fallY = Math.max(f.fallY, f.pos.y);
      f.vel.y -= JUMP.g * dt; f.pos.y += f.vel.y * dt;
      if (f.pos.y <= gr) {
        if (f.vel.y < -2) this.emit({ k: 'land', f: f.id });
        f.pos.y = gr; f.vel.y = 0;
        // bị hất khỏi bệ cao: ngã choáng
        if (f.fallY - gr >= TERRAIN.fall && this.now < f.shoveT + .6 && f.state !== 'dead') this.fallHurt(f);
        f.fallY = gr;
      }
    } else { if (gr > f.pos.y) f.pos.y = gr; f.fallY = f.pos.y; } // bước lên bậc
    f.walk += Math.hypot(f.vel.x, f.vel.z) * dt;
  }
  private separate() {
    const m = .9, fs = this.fighters;
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const a = fs[i], b = fs[j]; if (a.state === 'dead' || b.state === 'dead' || Math.abs(a.pos.y - b.pos.y) > 1.2) continue; // một người trên bệ, một người dưới: không xô nhau
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d < m && d > 1e-4) {
        const p = (m - d) / 2; b.pos.x += dx / d * p; b.pos.z += dz / d * p; a.pos.x -= dx / d * p; a.pos.z -= dz / d * p;
        if (this.map.height) for (const f of [a, b]) { // không xô nhau lọt vào trong bệ; bị xô lên bậc thì đứng lên bậc
          collideArena(f.pos, f.radius, this.map, f.pos.y);
          const gr = floorAt(this.map, f.pos.x, f.pos.z); if (gr > f.pos.y) f.pos.y = gr;
        }
      }
    }
  }
  /** Bot xoay về phía mục tiêu, bị giới hạn khi đòn đã vào giai đoạn cuối. */
  turnToward(f: Fighter, x: number, z: number, rate: number, dt: number) {
    const want = Math.atan2(-(x - f.pos.x), -(z - f.pos.z));
    const turn = Math.min(rate, committed(f) ? TURN_CAP : 99);
    f.yaw += clamp(angWrap(want - f.yaw), -turn * dt, turn * dt);
  }

  // ---------------------------------------------------------------- thao tác
  setState(f: Fighter, s: FState, dur = 0) { f.state = s; f.t = 0; f.dur = dur; }
  spend(f: Fighter, a: number) { f.st = Math.max(0, f.st - a); f.lastSpend = this.now; }

  /** `back`: số giây lùi thời điểm bấm (bù độ trễ), chỉ ảnh hưởng việc xét phản đòn khớp loại. */
  /** Đòn loại type của f: số liệu vũ khí nhân với nhịp của lối đánh nhân vật (nặng: chậm mà mạnh, nhanh: nhanh mà nhẹ). */
  atkOf(f: Fighter, type: AtkType): Attack {
    const a = f.weapon[type], s = STYLE[characterById(f.character).style] ?? STYLE.default;
    return s.wind === 1 && s.dmg === 1 ? a : { ...a, wind: a.wind * s.wind, dmg: a.dmg * s.dmg };
  }
  startAttack(f: Fighter, type: AtkType, back = 0): boolean {
    if (this.phase !== 'fight' || f.state === 'dead') return false;
    if (f.state === 'windup') { if (type !== f.atkType && !f.morphed && f.hand === 0) return this.morph(f, type, back); return false; }
    if (f.weapon.combo && f.hand === 0 && this.now <= f.comboUntil && (f.state === 'recovery' || f.state === 'idle')) return this.combo(f, type, back);
    if (f.weapon.combo && f.hand === 0 && f.state === 'release') { f.buffer = { type, t: this.now }; return false; } // nhát hai ra ngay khi nhát đầu chém xong
    const fromWall = f.state === 'wall' && f.t >= SKILL.wall.enter; // ra đòn thẳng từ Tường khiên
    if (f.state !== 'idle' && f.state !== 'parry' && !fromWall) {
      if (['recovery', 'recoil', 'feint', 'release', 'stun', 'dodge', ...SKILL_STATES].includes(f.state)) f.buffer = { type, t: this.now };
      return false;
    }
    const a = this.atkOf(f, type);
    if (f.st < 1) { this.emit({ k: 'noStamina', f: f.id }); return false; }
    if (f.state === 'parry') f.lastParryRelease = this.now;
    const rip = this.now < f.riposteUntil; f.riposteUntil = 0;
    this.spend(f, a.cost);
    Object.assign(f, { atkType: type, atk: a, riposte: rip, hitDone: false, hitSet: [], atkStart: this.now - back, morphed: false, hand: 0, comboUntil: 0 });
    const quick = f.quick > 0 ? SKILL.dash.quickMul : 1; f.quick = 0; // đòn ngay sau Lướt chém ra nhanh hơn
    this.setState(f, 'windup', a.wind / this.tune.atkSpeed * (rip ? .7 : 1) * quick * f.windMul);
    this.emit({ k: 'swing', f: f.id, type });
    this.notifyBrains('attack', f, { type, windEnd: this.now + f.dur, rel: a.rel / this.tune.atkSpeed });
    return true;
  }
  /** Song đao: nhát thứ hai bằng lưỡi tay trái, bấm trong lúc nhát đầu đang hồi. Vào đòn nhanh gấp đôi, không đổi đòn được. */
  combo(f: Fighter, type: AtkType, back = 0): boolean {
    const a = this.atkOf(f, type);
    if (f.st < 1) { this.emit({ k: 'noStamina', f: f.id }); return false; }
    this.spend(f, a.cost); f.buffer = null;
    Object.assign(f, { atkType: type, atk: a, riposte: false, hitDone: false, hitSet: [], atkStart: this.now - back, morphed: false, hand: 1, comboUntil: 0 });
    this.setState(f, 'windup', Math.max(.25, a.wind * COMBO_WIND) / this.tune.atkSpeed);
    this.emit({ k: 'combo', f: f.id, type }); this.emit({ k: 'swing', f: f.id, type });
    this.notifyBrains('attack', f, { type, windEnd: this.now + f.dur, rel: a.rel / this.tune.atkSpeed });
    return true;
  }
  /** Đổi đòn giữa chừng: tốn 6 thể lực, chậm thêm ~0,1 giây, mỗi đòn đổi một lần. */
  morph(f: Fighter, type: AtkType, back = 0): boolean {
    if (f.state !== 'windup' || f.morphed || f.t > f.dur - .06 || f.st < 1) return false;
    const a = this.atkOf(f, type); this.spend(f, 6);
    const rem = Math.max(.22, a.wind / this.tune.atkSpeed * f.windMul - f.t) + .1;
    Object.assign(f, { atkType: type, atk: a, morphed: true, riposte: false, hitDone: false, hitSet: [], atkStart: this.now - back });
    this.setState(f, 'windup', rem);
    this.emit({ k: 'morph', f: f.id, type });
    this.notifyBrains('morph', f, { type, windEnd: this.now + rem, rel: a.rel / this.tune.atkSpeed });
    return true;
  }
  feint(f: Fighter): boolean {
    if (f.state !== 'windup' || f.t > f.dur - .06) return false;
    this.spend(f, has(f, 'sly') ? 5.6 : 8); this.setState(f, 'feint', .15);
    const baited = this.fighters.some(o => o !== f && ((o.state === 'parry' && o.parryStart >= f.atkStart) || (o.state === 'windup' && o.atkStart >= f.atkStart)));
    this.emit({ k: 'feint', f: f.id, baited });
    this.notifyBrains('feint', f);
    return true;
  }
  parryPress(f: Fighter, back = 0): boolean {
    if (f.state === 'dead' || f.state === 'stun' || f.state === 'release' || f.state === 'dodge' || (f.state === 'recoil' && f.t < .2) || f.state === 'parry' || SKILL_STATES.includes(f.state)) return false;
    if (this.phase !== 'fight' && this.phase !== 'countdown') return false;
    if (f.state === 'windup' && !this.feint(f)) return false;
    f.perfectOK = (this.now - f.lastParryRelease) > .35; // bấm đỡ liên tục thì mất khoảng đỡ chuẩn
    f.buffer = null; this.setState(f, 'parry'); f.parryStart = this.now - back;
    return true;
  }
  parryRelease(f: Fighter) { if (f.state === 'parry') { this.setState(f, 'idle'); f.lastParryRelease = this.now; } }
  /** Lách sang trái (side<0) hoặc phải (side>0). Không có lách lùi / tiến. Không bất tử: chỉ thoát khi ra khỏi tầm hoặc cung đòn. */
  /** Nhảy: chỉ khi đứng trên đất, đang đứng thủ / lấy đà / nhử. Nhảy đúng lúc thì qua được đòn chém ngang (không qua đâm, đập). */
  jump(f: Fighter): boolean {
    if (this.phase !== 'fight' || f.vel.y !== 0 || f.pos.y > floorAt(this.map, f.pos.x, f.pos.z) + 1e-3) return false;
    if (f.state !== 'idle' && f.state !== 'windup' && f.state !== 'feint') return false;
    if (f.st < JUMP.cost) { this.emit({ k: 'noStamina', f: f.id }); return false; }
    this.spend(f, JUMP.cost); f.vel.y = JUMP.v; f.jumpAt = this.now; this.emit({ k: 'jump', f: f.id });
    return true;
  }
  dodge(f: Fighter, side: number, back = 0): boolean {
    if (this.phase !== 'fight' || f.state === 'dead') return false;
    const ok = f.state === 'idle' || f.state === 'parry' || f.state === 'feint' || (f.state === 'recovery' && f.t > f.dur * .6);
    if (!ok || Math.abs(side) < .5) return false;
    if (this.now < f.dodgeReady) { this.emit({ k: 'dodgeNotReady', f: f.id }); return false; }
    const cost = this.tune.dodgeCost * (has(f, 'nimble') ? .7 : 1) * (f.weapon.dodgeMul ?? 1);
    if (f.st < cost) { this.emit({ k: 'noStamina', f: f.id }); return false; }
    side = Math.sign(side);
    if (f.state === 'parry') this.parryRelease(f);
    this.spend(f, cost); f.buffer = null;
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw), sp = 9.5;
    f.vel.x = c * side * sp; f.vel.z = -s * side * sp;
    f.dodgeSide = side; f.lastDodge = this.now - back; f.dodgeReady = this.now + this.tune.dodgeCD;
    this.setState(f, 'dodge', DODGE_T);
    this.emit({ k: 'dodge', f: f.id });
    return true;
  }

  /** Dùng skill của nhân vật. side: hướng lướt cho Lướt chém (-1 trái, 1 phải, 0 = phải). */
  useSkill(f: Fighter, side = 0, back = 0): boolean {
    const sk = skillOf(f);
    if (!sk || this.phase !== 'fight' || f.state === 'dead') return false;
    const free = f.state === 'idle' || f.state === 'parry' || (f.state === 'recovery' && f.t > f.dur * .6);
    if (!(free || (sk === 'armor' && (f.state === 'windup' || f.state === 'recovery')))) return false;
    const D = SKILL[sk];
    if (f.mom < D.cost) { this.emit({ k: 'skillFail', f: f.id }); return false; }
    if (sk === 'armor' && f.armor > 0) return false;
    f.mom -= D.cost; f.buffer = null;
    if (f.state === 'parry') this.parryRelease(f);
    f.skDone = false;
    switch (sk) {
      case 'kick': this.setState(f, 'kick', SKILL.kick.wind + SKILL.kick.act + SKILL.kick.rec); break;
      case 'riposte': this.setState(f, 'stance', SKILL.riposte.enter + SKILL.riposte.hold); break;
      case 'lunge': {
        const a = f.weapon.stab;
        Object.assign(f, { atkType: 'stab', atk: { ...a, dmg: a.dmg * SKILL.lunge.dmgMul, range: SKILL.lunge.reach, arc: SKILL.lunge.arc }, riposte: false, morphed: false, hitDone: false, hitSet: [], atkStart: this.now - back });
        this.setState(f, 'lunge', SKILL.lunge.wind + SKILL.lunge.dash); break;
      }
      case 'armor': f.armor = SKILL.armor.dur; break;
      case 'wall': this.setState(f, 'wall', SKILL.wall.enter + SKILL.wall.hold); break;
      case 'spin': {
        const a = f.weapon.slash, S = SKILL.spin;
        Object.assign(f, { atkType: 'slash', atk: { ...a, dmg: a.dmg * S.dmgMul, range: S.range }, riposte: false, morphed: false, hitDone: false, hitSet: [], atkStart: this.now - back });
        this.setState(f, 'spin', S.wind + S.act + S.rec);
        this.notifyBrains('attack', f, { type: 'slash', windEnd: this.now + S.wind, rel: S.act });
        break;
      }
      case 'dash': f.skSide = side < 0 ? -1 : 1; f.dashAt = this.now; this.setState(f, 'dash', SKILL.dash.wind + SKILL.dash.dash); break;
    }
    this.emit({ k: 'skill', f: f.id, s: sk });
    for (const b of this.brains) if (b.f !== f && b.f.state !== 'dead') b.onEnemySkill(f, sk);
    return true;
  }
  /** Đạp khiên chạm người: phá mọi thế giữ (đỡ, Thế phản, Tường khiên, Gồng sắt), còn không thì chỉ đẩy lùi. */
  /** Đẩy def ra xa att với vận tốc v. Map có bệ: đà giữ lâu hơn (có thể văng khỏi mép), ghi lại ai đẩy. */
  private shove(att: Fighter, def: Fighter, v: number) {
    const d = this.dirFrom(att, def); def.vel.x += d.x * v; def.vel.z += d.z * v;
    if (this.map.height) { def.shoveT = this.now + TERRAIN.shove; def.shover = att.id; }
  }
  private fallHurt(f: Fighter) {
    const by = this.now < f.shoveT + .6 ? this.fighters.find(o => o.id === f.shover) ?? null : null;
    this.emit({ k: 'fall', f: f.id, att: by ? by.id : null });
    if (f.armor <= 0) { f.buffer = null; this.setState(f, 'stun', TERRAIN.fallStun); }
    if (by && by !== f) this.damage(f, TERRAIN.fallDmg, by);
    f.shoveT = -9;
  }
  private kickHit(att: Fighter, def: Fighter) {
    const d = this.dirFrom(att, def), K = SKILL.kick;
    const guarding = def.state === 'parry' || def.state === 'stance' || def.state === 'wall' || def.armor > 0;
    if (guarding) {
      def.st = Math.max(0, def.st - K.stam); def.armor = 0; def.buffer = null; def.lastSpend = this.now;
      this.setState(def, 'stun', K.stun); this.gainMom(att, MOM.kickBreak);
    }
    this.shove(att, def, K.push);
    const br = this.brainOf(def); if (br) { br.aggro = att; br.aggroT = this.now; }
    this.emit({ k: 'kick', att: att.id, def: def.id, broke: guarding });
  }

  // ---------------------------------------------------------------- cập nhật một người đấu
  private updateFighter(f: Fighter, dt: number, checkHits = true) {
    f.t += dt; f.flash = Math.max(0, f.flash - dt * 4);
    switch (f.state) {
      case 'windup':
        if (f.t >= f.dur) { this.setState(f, 'release', f.atk!.rel / this.tune.atkSpeed); this.emit({ k: 'release', f: f.id, heavy: f.atkType === 'over' || f.weapon.heavy }); }
        break;
      case 'release': {
        const p0 = clamp((f.t - dt) / f.dur, 0, 1), p1 = clamp(f.t / f.dur, 0, 1);
        // lưỡi quét qua mọi người trong tầm: chém có thể trúng nhiều người (mỗi người một lần), đâm và đập dừng ở người đầu tiên
        for (const o of this.fighters) {
          if (!checkHits || f.hitDone || f.state !== 'release') break;
          if (o === f || o.state === 'dead' || f.hitSet.includes(o.id)) continue;
          this.hitCheck(f, o, p0, p1);
        }
        if (f.state === 'release' && f.t >= f.dur && f.weapon.combo && f.hand === 0) f.comboUntil = this.now + f.atk!.rec / this.tune.atkSpeed + COMBO_GRACE;
        if (f.state === 'release' && f.t >= f.dur) {
          if (checkHits && !f.hitDone && !f.hitSet.length) {
            const near = (o: Fighter) => o !== f && o.state !== 'dead' && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < f.atk!.range + 2.5;
            const o = this.fighters.find(o => near(o) && o.lastDodge >= f.atkStart - .05), d = o ? null : this.fighters.find(o => near(o) && o.dashAt >= f.atkStart - .3);
            this.emit(o ? { k: 'dodgeOut', att: f.id, def: o.id, type: f.atkType! } : d ? { k: 'dodgeOut', att: f.id, def: d.id, type: f.atkType!, how: 'dash' } : { k: 'whiff', att: f.id, type: f.atkType! });
          }
          this.setState(f, 'recovery', f.atk!.rec / this.tune.atkSpeed);
          // đã bấm đòn trong lúc nhát đầu của song đao đang chém: ra nhát hai ngay
          if (f.buffer && f.weapon.combo && f.hand === 0 && this.now - f.buffer.t < .4) { const b = f.buffer; f.buffer = null; this.combo(f, b.type); }
        }
        break;
      }
      case 'recovery': case 'feint': case 'recoil': case 'stun': case 'dodge': case 'wall':
        if (f.t >= f.dur) this.setState(f, 'idle');
        break;
      case 'kick':
        if (!f.skDone && f.t >= SKILL.kick.wind) {
          f.skDone = true;
          if (checkHits) { // người gần nhất trong cung đạp trước mặt
            let best: Fighter | null = null, bd = 1e9;
            for (const o of this.fighters) {
              if (o === f || o.state === 'dead' || Math.abs(o.pos.y - f.pos.y) > TERRAIN.reach) continue;
              const { ang, dist } = relAngle(f, o.pos);
              if (dist - o.radius > SKILL.kick.range || Math.abs(ang) > SKILL.kick.arc * Math.PI / 360 + Math.atan2(o.radius, Math.max(dist, .3))) continue;
              if (dist < bd) { bd = dist; best = o; }
            }
            if (best) this.kickHit(f, best);
          }
        }
        if (f.t >= f.dur) this.setState(f, 'idle');
        break;
      case 'stance': // không ai đánh vào thế: kẹt lúc thu thế
        if (f.t >= f.dur) this.setState(f, 'recovery', SKILL.riposte.rec);
        break;
      case 'lunge':
        if (f.t >= SKILL.lunge.wind) for (const o of this.fighters) {
          if (!checkHits || f.hitDone || f.state !== 'lunge') break;
          if (o === f || o.state === 'dead' || f.hitSet.includes(o.id)) continue;
          this.hitCheck(f, o, 1, 1);
        }
        if (f.state === 'lunge' && f.t >= f.dur) { // hết đường lao
          if (checkHits && !f.hitSet.length) this.emit({ k: 'whiff', att: f.id, type: 'stab' });
          f.vel.x *= .3; f.vel.z *= .3; this.setState(f, 'recovery', SKILL.lunge.rec);
        }
        break;
      case 'spin': { // vòng chém: mọi người trong tầm, mỗi người một lần, ở bất kỳ hướng nào
        const S = SKILL.spin;
        if (checkHits && f.t >= S.wind && f.t - dt < S.wind + S.act) for (const o of this.fighters) {
          if (f.state !== 'spin') break;
          if (o === f || o.state === 'dead' || f.hitSet.includes(o.id)) continue;
          if (Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) - o.radius > S.range || Math.abs(o.pos.y - f.pos.y) > TERRAIN.reach) continue;
          const how = this.evadeAt(o, 'slash', this.now);
          if (how) { f.hitSet.push(o.id); this.emit({ k: 'dodgeOut', att: f.id, def: o.id, type: 'slash', how }); continue; }
          const g = o.isBot ? 0 : this.graceFor(o);
          if (g > 0) { f.hitSet.push(o.id); this.pending.push({ att: f, def: o, at: this.now, due: this.now + g, type: 'slash', atk: f.atk! }); continue; }
          this.resolveHit(f, o, this.now, f.atk!, 'slash');
        }
        if (f.state === 'spin' && f.t >= f.dur) this.setState(f, 'idle');
        break;
      }
      case 'dash':
        if (f.t >= f.dur) { f.vel.x *= .3; f.vel.z *= .3; f.quick = SKILL.dash.quick; this.setState(f, 'idle'); }
        break;
      case 'parry':
        if (this.now - f.parryStart > this.tune.parryWindow / 1000) f.st = Math.max(0, f.st - 5 * dt);
        break;
      case 'dead': f.deadT += dt; break;
    }
    if (f.state === 'idle' && f.buffer) {
      if (this.now - f.buffer.t < .3) { const b = f.buffer; f.buffer = null; this.startAttack(f, b.type); } else f.buffer = null;
    }
    if (f.state !== 'parry' && f.state !== 'wall' && f.state !== 'dead' && this.now - f.lastSpend > .8) f.st = Math.min(100, f.st + this.tune.stamRegen * (has(f, 'enduring') ? 1.2 : 1) * dt);
    f.armor = Math.max(0, f.armor - dt); f.quick = Math.max(0, f.quick - dt);
  }

  private hitCheck(att: Fighter, def: Fighter, p0: number, p1: number) {
    const a = att.atk!, { ang, dist, z } = relAngle(att, def.pos);
    if (dist - def.radius > a.range || z < -.2 || Math.abs(att.pos.y - def.pos.y) > TERRAIN.reach) return;
    // đâm và đập phải chạm đúng thân người (×0,7 bán kính va chạm), chém tính cả vòng va chạm
    const tol = Math.atan2(def.radius * (att.atkType === 'slash' ? 1 : .7), Math.max(dist, .3)), half = a.arc * Math.PI / 360;
    let hit = false;
    if (att.atkType === 'slash') { const b0 = half - 2 * half * p0, b1 = half - 2 * half * p1; hit = ang <= b0 + tol && ang >= b1 - tol; }
    else if (att.atkType === 'stab') hit = p1 >= .3 && Math.abs(ang) <= half + tol;
    else hit = p1 >= .55 && Math.abs(ang) <= half + tol;
    if (!hit) return;
    const how = this.evadeAt(def, att.atkType!, this.now);
    if (how) { att.hitSet.push(def.id); this.emit({ k: 'dodgeOut', att: att.id, def: def.id, type: att.atkType!, how }); return; }
    const g = def.isBot ? 0 : this.graceFor(def);
    if (g > 0) { // chờ thao tác của người bị đánh (có thể đã bấm nhưng chưa tới máy chủ)
      att.hitSet.push(def.id); if (att.atkType !== 'slash') att.hitDone = true;
      this.pending.push({ att, def, at: this.now, due: this.now + g, type: att.atkType!, atk: att.atk! });
      return;
    }
    this.resolveHit(att, def, this.now, att.atk!, att.atkType!);
  }

  /** Cộng khí thế (nội tại Hăng máu: nhiều hơn 25%). */
  private gainMom(f: Fighter, v: number) { f.mom = Math.min(MOM.max, f.mom + v * (has(f, 'zeal') ? 1.25 : 1)); }
  /** Đòn loại type chạm def lúc t có bị né không: nhảy qua đòn chém ngang (đang ở trên cao), hoặc đang lướt trong Lướt chém (mọi đòn). */
  private evadeAt(def: Fighter, type: AtkType, t: number): 'jump' | 'dash' | null {
    const ja = t - def.jumpAt; // thời gian từ lúc bật nhảy tới lúc chạm: đủ cao trong khoảng JUMP.clear
    if (type === 'slash' && ja >= JUMP.clear[0] && ja <= JUMP.clear[1]) return 'jump';
    const da = t - def.dashAt - SKILL.dash.wind;
    if (da >= 0 && da <= SKILL.dash.dash && (def.state === 'dash' || def.state === 'idle' || def.state === 'windup')) return 'dash';
    return null;
  }
  /** tImp: thời điểm lưỡi chạm (bằng now, hoặc sớm hơn khi xét muộn để bù độ trễ). Mọi phép so thời gian dùng tImp. */
  private resolveHit(att: Fighter, def: Fighter, tImp: number, a: Attack, type: AtkType) {
    if (!att.hitSet.includes(def.id)) att.hitSet.push(def.id); att.hitDone = true;
    const now = tImp, T = this.tune;
    const front = Math.abs(relAngle(def, att.pos).ang) < (def.weapon.guardArc ?? 80) * Math.PI / 180;
    const dmg = a.dmg * T.dmgMul;
    const early = Math.round((now - def.atkStart) * 1000);
    // Phản đòn khớp loại: người bị đánh vừa ra đúng loại đòn đó ngay trước khi chạm → gạt miễn phí, kẻ tấn công bị bật, đòn của mình thành đòn phản nhanh
    if (def.state === 'windup' && def.atkType === type && front && def.atkStart <= now + 1e-3 && (now - def.atkStart) * 1000 <= T.counterWindow) {
      this.setState(att, 'recoil', .45); att.buffer = null;
      def.st = Math.min(100, def.st + def.atk!.cost); def.riposte = true; def.hitDone = false; def.hitSet = [];
      this.setState(def, 'windup', def.atk!.wind / T.atkSpeed * .45);
      this.emit({ k: 'counter', att: att.id, def: def.id, type, early });
      return;
    }
    // Thế phản đã vào thế: không mất máu, kẻ tấn công bị bật, người giữ thế tự phản một nhát nhanh cùng loại
    if (def.state === 'stance' && def.t >= SKILL.riposte.enter && front) {
      this.setState(att, 'recoil', SKILL.riposte.recoil); att.buffer = null; // bật ngắn: kẻ tấn công vẫn kịp đỡ nhát phản
      const R = SKILL.riposte, wa = this.atkOf(def, type);
      this.gainMom(def, MOM.stanceCounter);
      Object.assign(def, { atkType: type, atk: { ...wa, dmg: wa.dmg * R.dmgMul }, riposte: true, morphed: false, hitDone: false, hitSet: [], atkStart: now });
      this.setState(def, 'windup', wa.wind / T.atkSpeed * R.windMul);
      this.emit({ k: 'stanceCounter', att: att.id, def: def.id, type });
      this.notifyBrains('attack', def, { type, windEnd: this.now + def.dur, rel: wa.rel / T.atkSpeed });
      return;
    }
    // Tường khiên: đỡ mọi hướng, tốn gấp đôi thể lực, không có đỡ chuẩn
    if (def.state === 'wall' && def.t >= SKILL.wall.enter) {
      const cost = dmg * .55 * (type === 'over' ? 1.6 : 1) * def.weapon.blockCost * att.weapon.drainMul * SKILL.wall.costMul * (has(def, 'steady') ? .75 : 1);
      if (def.st >= cost) {
        this.spend(def, cost); this.setState(att, 'recoil', SKILL.wall.recoil); att.buffer = null; // đòn bật khỏi khiên
        this.gainMom(def, MOM.parry);
        this.emit({ k: 'block', att: att.id, def: def.id, type, early: 0 });
        this.brainOf(def)?.onPerfectParry();
        return;
      }
      def.st = 0; this.setState(def, 'stun', .8);
      this.emit({ k: 'guardBreak', att: att.id, def: def.id, type, dmg: dmg * .5 });
      this.damage(def, dmg * .5, att);
      return;
    }
    if (def.state === 'parry' && front && def.parryStart <= now + 1e-3) {
      const pEarly = Math.round((now - def.parryStart) * 1000);
      if (def.perfectOK && pEarly <= T.parryWindow) { // đỡ chuẩn: không tốn thể lực, không có phản đòn nhanh
        if (att.state === 'release' || att.state === 'recovery' || att.state === 'lunge') this.setState(att, 'recovery', a.rec / T.atkSpeed); att.buffer = null;
        this.gainMom(def, MOM.parry);
        this.emit({ k: 'perfect', att: att.id, def: def.id, type, early: pEarly });
        this.brainOf(def)?.onPerfectParry();
        return;
      }
      const cost = dmg * .55 * (type === 'over' ? 1.6 : 1) * def.weapon.blockCost * att.weapon.drainMul * (has(def, 'steady') ? .75 : 1);
      if (def.st >= cost) {
        this.spend(def, cost); if (att.state === 'release' || att.state === 'recovery' || att.state === 'lunge') this.setState(att, 'recovery', a.rec / T.atkSpeed * .8);
        this.gainMom(def, MOM.parry);
        const d = this.dirFrom(att, def); def.vel.x += d.x * 2; def.vel.z += d.z * 2;
        this.emit({ k: 'block', att: att.id, def: def.id, type, early: pEarly });
        return;
      }
      def.st = 0; this.setState(def, 'stun', .8);
      this.emit({ k: 'guardBreak', att: att.id, def: def.id, type, dmg: dmg * .5 });
      this.damage(def, dmg * .5, att);
      return;
    }
    // dao găm đâm trúng sau lưng (kẻ tấn công nằm trong 120° phía sau người bị đánh): hạ gục ngay. Chỉ Tường khiên (đỡ mọi hướng) chặn được, đã xét ở trên
    if (att.weapon.backstab && type === 'stab' && Math.abs(relAngle(def, att.pos).ang) > BACKSTAB_ANG) {
      this.emit({ k: 'backstab', att: att.id, def: def.id });
      this.emit({ k: 'hit', att: att.id, def: def.id, type, dmg: def.hp, defState: def.state, defAtkType: def.atkType, early, morphBait: false });
      this.gainMom(att, MOM.hit); this.damage(def, 1e4, att);
      return;
    }
    const defState = def.state, defAtkType = def.atkType;
    const morphBait = att.morphed && def.state === 'windup' && def.atkType !== type;
    if (type === 'slash' && att.state === 'release' && att.atkType === 'slash') att.hitDone = false; // một nhát chém gọn tiếp tục quét qua người khác
    this.emit({ k: 'hit', att: att.id, def: def.id, type, dmg, defState, defAtkType, early, morphBait });
    this.gainMom(att, MOM.hit); this.gainMom(def, MOM.taken);
    this.damage(def, dmg, att);
    if (def.state === 'dead') return;
    if (att.state === 'lunge') { this.setState(att, 'recovery', a.rec / T.atkSpeed); att.vel.x *= .2; att.vel.z *= .2; this.shove(att, def, SKILL.lunge.push); }
    if (def.armor > 0) return; // Gồng sắt: không bị ngắt, không bị choáng
    if (def.state === 'windup' || SKILL_STATES.includes(def.state)) { this.setState(def, 'stun', .25); this.emit({ k: 'interrupt', att: att.id, def: def.id }); }
    else if (type === 'over' && def.state !== 'stun' && def.state !== 'dodge') { this.setState(def, 'stun', a.stun!); this.emit({ k: 'stun', att: att.id, def: def.id }); if (this.map.height) this.shove(att, def, 2.5); }
  }
  private dirFrom(a: Fighter, b: Fighter) { const x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; }
  private damage(def: Fighter, dmg: number, att: Fighter) {
    def.flash = 1;
    const br = this.brainOf(def); if (br) { br.aggro = att; br.aggroT = this.now; }
    if (this.noDamage) return;
    if (has(def, 'sturdy')) dmg *= .95;
    if (att.pos.y - def.pos.y >= TERRAIN.high) dmg *= TERRAIN.highMul; // đánh từ trên cao
    def.hp = Math.max(0, def.hp - dmg);
    const d = this.dirFrom(att, def); def.vel.x += d.x * 3; def.vel.z += d.z * 3;
    if (def.hp <= 0) { def.killType = att.atkType; this.kill(def, att); }
  }
  /** Hiệp kết thúc khi còn tối đa một người đứng; người đó thắng hiệp. */
  private kill(f: Fighter, att: Fighter) {
    this.setState(f, 'dead'); f.deadT = 0;
    this.emit({ k: 'kill', att: att.id, def: f.id, type: att.atkType! });
    const alive = this.fighters.filter(o => o.state !== 'dead');
    if (alive.length <= 1) {
      const w = alive[0] || null; if (w) w.wins++;
      this.phase = 'roundEnd'; this.phaseT = 0;
      this.emit({ k: 'roundEnd', winner: w ? w.id : null });
    }
  }

  /** Báo cho các bot có khả năng là mục tiêu (trong tầm, trước mặt kẻ tấn công) rằng có đòn sắp tới. */
  private notifyBrains(kind: 'attack' | 'morph' | 'feint', att: Fighter, info?: { type: AtkType; windEnd: number; rel: number }) {
    for (const b of this.brains) {
      const me = b.f; if (me === att || me.state === 'dead') continue;
      if (kind === 'feint') { b.onEnemyFeint(att); continue; }
      const { ang, dist } = relAngle(att, me.pos);
      if (dist > att.weapon.slash.range + 1 || Math.abs(ang) > Math.PI / 3.2) continue;
      if (kind === 'attack') b.onEnemyAttack({ att, ...info! }); else b.onEnemyMorph({ att, ...info! });
    }
  }

  /** Lấy và xoá các sự kiện từ lần gọi trước. */
  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }
}
