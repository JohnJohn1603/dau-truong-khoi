// Bot đấu 3 mức: đỡ, phản đòn, nhử, đổi đòn, lách, di chuyển. Mỗi bot có một bộ não riêng và tự chọn mục tiêu,
// nên dùng được cho cả tay đôi lẫn đánh tự do nhiều người. Mọi số ngẫu nhiên lấy từ sim.rng để chạy giống nhau ở mọi máy.
import { AtkType, ATK_TYPES, BOT_CFG, characterById, IMPACT_P, JUMP, SKILL, SkillId, TERRAIN } from './data.ts';
import type { Fighter, Sim } from './sim.ts';
import { floorAt, passableAt, raisedCells } from './arena.ts';

interface Threat { att: Fighter; perceiveAt: number; impact: number; type: AtkType; decided: boolean; }
export interface EnemyInfo { att: Fighter; type: AtkType; windEnd: number; rel: number; }

export class Brain {
  tg: Fighter | null = null;
  aggro: Fighter | null = null;
  aggroT = -9;
  nextAttackAt = 0;
  private threat: Threat | null = null;
  private parryAt: number | null = null;
  private counterAt: number | null = null;
  private counterType: AtkType = 'slash';
  private releaseAt: number | null = null;
  private feintAt: number | null = null;
  private ripAt: number | null = null;
  private dodgeAt: number | null = null;
  private dodgeSide = 1;
  private jumpAt: number | null = null;     // nhảy qua đòn chém ngang
  private skillSide = 0;                    // hướng lướt khi dùng Lướt chém để né
  private strafe = 1;
  private strafeT = 0;
  private forceType: AtkType | null = null;
  private morphTo: { type: AtkType; at: number } | null = null;
  private countering = false;
  private morphSeen: number | null = null;
  private skillAt: number | null = null;   // dùng skill phòng thủ (Thế phản / Tường khiên) đúng lúc đòn tới
  private skillCheckAt = 0;                 // lần xét dùng skill tấn công kế tiếp
  private holdUntil = -9;                   // chưa ra đòn trước lúc này (đối thủ đang giữ thế)
  private backOffUntil = -9;                // giữ khoảng cách tới lúc này (đối thủ đang Gồng sắt)
  private comboAt: number | null = null;    // song đao: lúc bấm nhát liên hoàn
  private comboType: AtkType = 'slash';
  private hill: { x: number; z: number; until: number } | null = null; // chỗ cao đang tìm tới (map có bệ)
  private hillCheckAt = 0;

  constructor(private sim: Sim, public f: Fighter) { this.reset(); }
  private get c() { return BOT_CFG[this.sim.diff]; }
  private get now() { return this.sim.now; }
  private react() { return this.sim.rng.pair(this.c.react) * this.sim.tune.botReact; }
  private other(t: AtkType): AtkType { const o = ATK_TYPES.filter(x => x !== t); return o[this.sim.rng.next() * 2 | 0]; }

  reset() {
    const r = this.sim.rng;
    Object.assign(this, {
      nextAttackAt: this.now + r.range(.8, 1.4), threat: null, parryAt: null, counterAt: null, releaseAt: null, feintAt: null, ripAt: null,
      strafe: r.chance(.5) ? 1 : -1, strafeT: this.now + r.range(.8, 2), forceType: null, morphTo: null, countering: false, morphSeen: null,
      dodgeAt: null, jumpAt: null, skillSide: 0, tg: null, aggro: null, aggroT: -9, skillAt: null, skillCheckAt: 0, holdUntil: -9, backOffUntil: -9, comboAt: null,
    });
  }
  /** Có người đang vung đòn vào mình. */
  onEnemyAttack(i: EnemyInfo) {
    if (this.c.parryP <= 0 || this.f.state === 'dead') return;
    this.aggro = i.att; this.aggroT = this.now;
    this.threat = { att: i.att, perceiveAt: this.now + this.react(), impact: i.windEnd + i.rel * IMPACT_P[i.type], type: i.type, decided: false };
  }
  onEnemyMorph(i: EnemyInfo) {
    const c = this.c, me = this.f, r = this.sim.rng;
    if (c.parryP <= 0 || me.state === 'dead') return;
    if (this.threat && this.threat.att !== i.att) return;
    this.parryAt = this.counterAt = this.dodgeAt = null;
    const impact = i.windEnd + i.rel * IMPACT_P[i.type];
    if (me.state === 'parry') { this.releaseAt = impact + .25; this.threat = null; return; }
    if (me.state === 'windup' && this.countering && me.atkType !== i.type) {
      this.threat = null; if (r.chance(c.morphCounter)) this.morphTo = { type: i.type, at: this.now + this.react() }; return;
    }
    this.threat = { att: i.att, perceiveAt: this.now + this.react(), impact, type: i.type, decided: false };
  }
  onEnemyFeint(att: Fighter) {
    const c = this.c, r = this.sim.rng;
    if (!this.threat || this.threat.att !== att) return;
    if (this.counterAt !== null && r.chance(c.readFeint)) this.counterAt = null;
    if (this.dodgeAt !== null && r.chance(c.readFeint)) this.dodgeAt = null;
    if (this.f.state !== 'parry') { if (r.chance(c.readFeint)) this.parryAt = null; }
    else if (r.chance(c.readFeint)) this.releaseAt = this.now + .12;
    this.threat = null;
  }
  /** Đối thủ vừa dùng skill: khắc chế theo từng loại (lách khi lao tới, nhử khi gặp Thế phản, buông đỡ khi bị đạp, lùi khi Gồng sắt). */
  onEnemySkill(att: Fighter, sk: SkillId) {
    const c = this.c, me = this.f, r = this.sim.rng, now = this.now;
    if (c.readSkill <= 0 || me.state === 'dead') return;
    const dist = Math.hypot(att.pos.x - me.pos.x, att.pos.z - me.pos.z);
    if (dist > 6 || !r.chance(c.readSkill)) return;
    const see = now + this.react();
    switch (sk) {
      case 'lunge': // lách ngang ngay trước khi lao tới
        if (dist < 5.5 && me.st >= this.sim.tune.dodgeCost) { this.dodgeAt = Math.max(see, now + SKILL.lunge.wind - r.range(.02, .1)); this.dodgeSide = r.chance(.5) ? -1 : 1; this.parryAt = null; }
        break;
      case 'riposte': // đang vung vào Thế phản thì nhử; chưa vung thì chờ hết thế
        if (me.state === 'windup' && me.t < me.dur - .1) this.feintAt = see;
        this.holdUntil = now + SKILL.riposte.enter + SKILL.riposte.hold + .05; this.counterAt = null;
        break;
      case 'kick': // đang đỡ thì buông ra, có khi lách
        this.parryAt = null;
        if (me.state === 'parry') this.releaseAt = see;
        if (r.chance(.4) && me.st >= this.sim.tune.dodgeCost) { this.dodgeAt = see; this.dodgeSide = r.chance(.5) ? -1 : 1; }
        break;
      case 'armor': this.backOffUntil = now + SKILL.armor.dur; this.holdUntil = now + SKILL.armor.dur * .8; break;
      case 'wall': this.holdUntil = now + SKILL.wall.enter + SKILL.wall.hold; break;
      case 'dash': break;
      case 'spin': this.backOffUntil = now + SKILL.spin.wind + SKILL.spin.act; this.parryAt = null; break; // lùi ra khỏi vòng chém
    }
  }
  /** Đỡ chuẩn không cho phản đòn nhanh: bot chỉ đánh ngay từ thế đỡ. */
  onPerfectParry() { if (this.sim.rng.chance(this.c.ripP)) this.ripAt = this.now + (this.sim.diff === 'hard' ? .02 : .12); }

  /** Đối thủ gần nhất còn sống; giữ mục tiêu hiện tại trừ khi người khác gần hơn hẳn hoặc vừa đánh mình. */
  private pickTarget(): Fighter | null {
    const me = this.f; let best: Fighter | null = null, bd = 1e9;
    for (const o of this.sim.fighters) { if (o === me || o.state === 'dead') continue; const d = Math.hypot(o.pos.x - me.pos.x, o.pos.z - me.pos.z); if (d < bd) { bd = d; best = o; } }
    if (this.aggro && this.aggro.state !== 'dead' && this.now - this.aggroT < 1.5) return this.tg = this.aggro;
    const cur = this.tg;
    if (cur && cur.state !== 'dead' && best) { const dc = Math.hypot(cur.pos.x - me.pos.x, cur.pos.z - me.pos.z); if (dc < bd * 1.5) return cur; }
    return this.tg = best;
  }

  update(dt: number): { mx: number; mz: number } {
    const c = this.c, f = this.f, sim = this.sim, r = sim.rng, now = this.now;
    if (f.state === 'dead') return { mx: 0, mz: 0 };
    const pl = this.pickTarget(); if (!pl) return { mx: 0, mz: 0 };
    const dx = pl.pos.x - f.pos.x, dz = pl.pos.z - f.pos.z, dist = Math.hypot(dx, dz);
    sim.turnToward(f, pl.pos.x, pl.pos.z, c.turn * (({ windup: .6, release: .35, stun: .3 } as Record<string, number>)[f.state] ?? 1), dt);
    if (sim.phase !== 'fight') return { mx: 0, mz: 0 };
    // phòng thủ
    const th = this.threat;
    if (th && !th.decided && now >= th.perceiveAt) {
      th.decided = true; const ta = th.att;
      if (ta.state === 'windup' || ta.state === 'release') {
        // lách ngang trước đòn đâm / đập hẹp (chém ngang quá rộng để lách); hay lách hơn khi thể lực thấp
        const p = (f.st < 35 ? c.dodgeP * 2 : c.dodgeP) * 1.5, sk = characterById(f.character).skill;
        if ((sk === 'riposte' || sk === 'wall' || sk === 'dash') && f.mom >= SKILL[sk].cost && f.state !== 'windup' && r.chance(c.skillP * .5)) {
          this.skillAt = Math.max(now, th.impact - (sk === 'riposte' ? SKILL.riposte.enter + r.range(.05, .3) : sk === 'wall' ? SKILL.wall.enter + r.range(.05, .4) : SKILL.dash.wind + r.range(.03, .18)));
          this.skillSide = r.chance(.5) ? -1 : 1;
        } else if (c.dodgeP > 0 && th.type === 'slash' && f.state !== 'windup' && f.st >= JUMP.cost + 10 && r.chance(c.dodgeP * 1.2)) {
          this.jumpAt = Math.max(now, th.impact - r.range(.12, .3)); // nhảy qua chém ngang
        } else if (c.dodgeP > 0 && th.type !== 'slash' && f.state !== 'windup' && f.st >= sim.tune.dodgeCost && r.chance(p)) {
          this.dodgeAt = Math.max(now, th.impact - r.range(.18, .26)); this.dodgeSide = r.chance(.5) ? -1 : 1;
        } else if (r.chance(c.parryP)) {
          let ok = true;
          if (f.state === 'windup') { const myImpact = now + (f.dur - f.t) + f.atk!.rel / sim.tune.atkSpeed * IMPACT_P[f.atkType!]; ok = myImpact > th.impact - .05 && r.chance(c.cancelP); }
          if (ok && f.state !== 'windup' && r.chance(c.counterP)) { this.counterAt = Math.max(now, th.impact - r.pair(c.cOffset) * sim.tune.counterWindow / 250); this.counterType = th.type; }
          else if (ok) { this.parryAt = Math.max(now, th.impact - r.pair(c.offset) * sim.tune.parryWindow / 200); this.releaseAt = th.impact + .25 + r.next() * .2; }
        }
      }
    }
    if (this.skillAt !== null && now >= this.skillAt) { this.skillAt = null; sim.useSkill(f, this.skillSide); this.skillSide = 0; this.threat = null; }
    if (this.jumpAt !== null && now >= this.jumpAt) { this.jumpAt = null; sim.jump(f); this.threat = null; }
    if (this.dodgeAt !== null && now >= this.dodgeAt) { this.dodgeAt = null; sim.dodge(f, this.dodgeSide); this.threat = null; }
    if (this.counterAt !== null && now >= this.counterAt) { this.counterAt = null; if (f.state === 'parry') sim.parryRelease(f); if (sim.startAttack(f, this.counterType)) this.countering = true; this.threat = null; }
    if (this.parryAt !== null && now >= this.parryAt) { this.parryAt = null; if (f.state !== 'parry') sim.parryPress(f); }
    if (f.state === 'parry' && this.releaseAt !== null && now >= this.releaseAt) { this.releaseAt = null; sim.parryRelease(f); this.threat = null; }
    if (f.state === 'parry' && this.releaseAt === null && now - f.parryStart > .9) sim.parryRelease(f);
    // đánh ngay từ thế đỡ
    if (this.ripAt !== null && now >= this.ripAt) { this.ripAt = null; sim.startAttack(f, dist > 2.4 ? 'stab' : (r.chance(.6) ? 'slash' : 'stab')); }
    // nhử
    if (this.feintAt !== null && f.state === 'windup' && now >= this.feintAt) {
      this.feintAt = null; const t = f.atkType!;
      if (sim.feint(f) && r.chance(.6)) { this.forceType = t === 'slash' ? (r.chance(.5) ? 'stab' : 'over') : 'slash'; this.nextAttackAt = now + .17; }
    }
    // đổi đòn: khi thấy mục tiêu chuẩn bị phản đòn khớp loại, hoặc đổi đòn đã tính trước để lừa
    if (c.morphP > 0 && f.state === 'windup' && !f.morphed && !this.countering && !this.morphTo && pl.state === 'windup' && pl.atkType === f.atkType && pl.atkStart > f.atkStart && this.morphSeen !== pl.atkStart) {
      this.morphSeen = pl.atkStart;
      if (r.chance(c.morphP)) this.morphTo = { type: this.other(f.atkType!), at: now + this.react() };
    }
    if (this.morphTo && now >= this.morphTo.at) { const m = this.morphTo; this.morphTo = null; if (f.state === 'windup') sim.morph(f, m.type); }
    // song đao: nhát liên hoàn ngay sau nhát đầu (nhát đầu bị đỡ thì thôi)
    if (this.comboAt !== null && now >= this.comboAt) { this.comboAt = null; if (f.hand === 0 && (f.state === 'release' || f.state === 'recovery')) sim.startAttack(f, this.comboType); }
    // skill tấn công: xét vài lần mỗi giây khi đủ khí thế
    const sk = characterById(f.character).skill;
    if (sk && c.skillP > 0 && now >= this.skillCheckAt && f.mom >= SKILL[sk].cost) {
      this.skillCheckAt = now + .4;
      const free = f.state === 'idle' || f.state === 'parry';
      let want = false, side = 0;
      switch (sk) {
        case 'kick': want = free && dist < SKILL.kick.range + .5 && (pl.state === 'parry' || pl.state === 'stance' || pl.state === 'wall' || pl.armor > 0); break;
        case 'lunge': want = f.state === 'idle' && dist > 2.8 && dist < 4.8 && pl.state !== 'dodge' && r.chance(.6); break;
        case 'armor': want = f.state === 'windup' && f.mom >= 100 && dist < f.weapon.slash.range + .5; break;
        case 'dash': want = f.state === 'idle' && dist < 3.2 && (pl.state === 'parry' || pl.state === 'recovery' || r.chance(.25)); side = r.chance(.5) ? -1 : 1; break;
        case 'wall': want = free && f.st > 50 && sim.fighters.filter(o => o !== f && o.state !== 'dead' && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 3).length >= 2; break;
        case 'riposte': break; // dùng khi thấy đòn tới (phần phòng thủ ở trên)
        case 'spin': {
          const near = sim.fighters.filter(o => o !== f && o.state !== 'dead' && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < SKILL.spin.range + .2).length;
          want = free && (near >= 2 || (near === 1 && (pl.state === 'recovery' || pl.state === 'feint' || r.chance(.3))));
          break;
        }
      }
      if (want && r.chance(c.skillP)) sim.useSkill(f, side);
    }
    // tấn công
    const pendingDef = this.parryAt !== null || this.counterAt !== null || this.dodgeAt !== null || this.jumpAt !== null || this.skillAt !== null || (th && !th.decided);
    const range = f.weapon.slash.range;
    if (f.state === 'idle' && !pendingDef && now >= this.nextAttackAt && now >= this.holdUntil && dist <= range + .3 && f.st > 18) {
      let type = this.forceType || pick(c.mix, r.next()); this.forceType = null;
      if (sim.diff !== 'easy') {
        if (dist > range - .05 && type === 'slash') type = 'stab';
        if (sim.diff === 'hard' && pl.state === 'parry' && now - pl.parryStart > .25 && r.chance(.6)) type = 'over';
        // dao găm: thấy lưng đối thủ thì đâm
        if (f.weapon.backstab && Math.abs(relAngleOf(pl, f)) > 2.1) type = 'stab';
      }
      if (sim.startAttack(f, type)) {
        this.countering = false; this.morphTo = null;
        if (f.weapon.combo && r.chance(sim.diff === 'hard' ? .7 : .4)) { this.comboAt = now + f.dur + f.atk!.rel * .6; this.comboType = pick(c.mix, r.next()); }
        if (r.chance(c.feint)) this.feintAt = now + f.dur * r.range(.45, .7);
        else if (r.chance(c.morphMix)) this.morphTo = { type: this.other(type), at: now + f.dur * r.range(.35, .55) };
        this.nextAttackAt = now + f.dur + f.atk!.rel + f.atk!.rec + r.pair(c.cd);
      }
    }
    // di chuyển
    let desired = 1.85; if (f.st < 25 || now < this.backOffUntil) desired = 4; if (pl.state === 'dead') desired = 2.5;
    if (now > this.strafeT) { this.strafe *= -1; this.strafeT = now + r.range(.8, 2); }
    const fwd = Math.max(-1, Math.min(1, (dist - desired) * 1.6)), sx = dist < 3.5 ? this.strafe * c.strafe * .7 : 0;
    const s = Math.sin(f.yaw), co = Math.cos(f.yaw);
    if (sim.map.height) { const t = this.terrain(pl, dist, -s * fwd + co * sx, -co * fwd - s * sx); if (t) return t; }
    return this.steer(-s * fwd + co * sx, -co * fwd - s * sx);
  }
  /** Map có bệ: giữ chỗ cao, không đứng dưới chân người đang ở trên, tìm bậc để leo lên. null: đi như bình thường. */
  private terrain(pl: Fighter, dist: number, mx: number, mz: number): { mx: number; mz: number } | null {
    const f = this.f, m = this.sim.map, now = this.now, r = this.sim.rng, up = pl.pos.y - f.pos.y;
    if (f.vel.y !== 0) return null;
    // đang đứng cao hơn: không tự bước xuống, chờ đối thủ leo lên (vẫn đánh khi tới tầm)
    if (up <= -.4 && dist < 6) {
      this.hill = null;
      const L = Math.hypot(mx, mz); if (L < .05) return null;
      const down = (dx: number, dz: number) => floorAt(m, f.pos.x + dx * .7, f.pos.z + dz * .7) < f.pos.y - .3;
      if (!down(mx / L, mz / L)) return null;
      const s = Math.sin(f.yaw), co = Math.cos(f.yaw), sx = this.strafe; // chỉ đi ngang dọc mép
      if (!down(co * sx, -s * sx)) return this.steer(co * sx * .6, -s * sx * .6);
      return { mx: 0, mz: 0 };
    }
    // đối thủ ở trên cao hơn một bậc: tìm bậc gần nhất để lên, không có thì lùi ra cho đối thủ phải xuống
    if (up > TERRAIN.step) {
      const st = this.stairNear(f.pos.y, pl, 6);
      if (st) return this.goTo(st.x, st.z, 1);
      if (dist < 3.2) return this.steer(-(pl.pos.x - f.pos.x) / Math.max(dist, .1), -(pl.pos.z - f.pos.z) / Math.max(dist, .1));
      return null;
    }
    // ngang tầm, chưa giáp mặt: đôi khi tìm chỗ cao gần đó đứng chờ
    if (Math.abs(up) < .3 && now >= this.hillCheckAt) {
      this.hillCheckAt = now + 1;
      if (!this.hill && dist > 3 && r.chance(this.sim.diff === 'easy' ? .15 : this.sim.diff === 'hard' ? .55 : .35)) {
        let best = null as { x: number; z: number; y: number } | null, bd = 1e9;
        for (const c of raisedCells(m)) { if (c.y < f.pos.y + .9) continue; const d = Math.hypot(c.x - f.pos.x, c.z - f.pos.z) + Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z) * .5; if (d < bd && Math.hypot(c.x - f.pos.x, c.z - f.pos.z) < 7) { bd = d; best = c; } }
        if (best) this.hill = { x: best.x, z: best.z, until: now + 5 };
      }
    }
    const h = this.hill;
    if (h) {
      if (now > h.until || dist < 2.4 || floorAt(m, f.pos.x, f.pos.z) >= floorAt(m, h.x, h.z)) { this.hill = null; return null; }
      if (floorAt(m, h.x, h.z) - f.pos.y > TERRAIN.step) { const st = this.stairNear(f.pos.y, h, 7); if (st) return this.goTo(st.x, st.z, 1); this.hill = null; return null; }
      return this.goTo(h.x, h.z, 1);
    }
    return null;
  }
  /** Ô bậc (cao hơn y đúng nửa mét) gần nhất, ưu tiên ô gần đích. */
  private stairNear(y: number, goal: { pos?: { x: number; z: number }; x?: number; z?: number }, maxD: number) {
    const f = this.f, gx = goal.pos ? goal.pos.x : goal.x!, gz = goal.pos ? goal.pos.z : goal.z!;
    let best = null as { x: number; z: number; y: number } | null, bd = 1e9;
    for (const c of raisedCells(this.sim.map)) {
      if (Math.abs(c.y - (y + TERRAIN.level)) > .01) continue;
      const d = Math.hypot(c.x - f.pos.x, c.z - f.pos.z); if (d > maxD) continue;
      const v = d + Math.hypot(c.x - gx, c.z - gz) * .7; if (v < bd) { bd = v; best = c; }
    }
    return best;
  }
  private goTo(x: number, z: number, speed: number) {
    const dx = x - this.f.pos.x, dz = z - this.f.pos.z, L = Math.hypot(dx, dz) || 1;
    return this.steer(dx / L * speed, dz / L * speed);
  }
  private steerSide = 1;
  /** Lách vật cản: thử hướng muốn đi, bị cột / tường chắn thì xoay dần sang bên (giữ bên đã chọn để không lắc qua lại). */
  private steer(mx: number, mz: number): { mx: number; mz: number } {
    const m = this.sim.map, f = this.f, L = Math.hypot(mx, mz);
    if (L < .05) return { mx, mz };
    const ux = mx / L, uz = mz / L;
    const free = (dx: number, dz: number) => {
      for (const d of [.45, .9]) for (const o of [-.32, 0, .32]) if (!passableAt(m, f.pos.x + dx * d - dz * o, f.pos.z + dz * d + dx * o, f.pos.y)) return false;
      return true;
    };
    if (free(ux, uz)) return { mx, mz };
    for (const a of [.45, .9, 1.35, 1.8]) for (const sg of [this.steerSide, -this.steerSide]) {
      const c = Math.cos(a * sg), sn = Math.sin(a * sg), dx = ux * c - uz * sn, dz = ux * sn + uz * c;
      if (free(dx, dz)) { this.steerSide = sg; return { mx: dx * L, mz: dz * L }; }
    }
    return { mx, mz };
  }
}
/** Góc (rad) từ hướng nhìn của `from` tới vị trí của `to`. */
function relAngleOf(from: Fighter, to: Fighter) {
  const dx = to.pos.x - from.pos.x, dz = to.pos.z - from.pos.z, s = Math.sin(from.yaw), c = Math.cos(from.yaw);
  return Math.atan2(dx * c - dz * s, -dx * s - dz * c);
}
function pick(mix: Partial<Record<AtkType, number>>, roll: number): AtkType {
  let acc = 0; for (const k of Object.keys(mix) as AtkType[]) { acc += mix[k]!; if (roll <= acc) return k; }
  return Object.keys(mix)[0] as AtkType;
}
export const makeBrain = (sim: Sim, f: Fighter) => new Brain(sim, f);
