# Bộ não bot, chuyển từ shared/src/ai.ts: đỡ, phản đòn, nhử, đổi đòn, lách, nhảy qua chém ngang, di chuyển,
# lách vật cản, giữ chỗ cao, dùng skill và khắc chế skill đối thủ. Mọi số ngẫu nhiên lấy từ sim.rng.
class_name Brain
extends RefCounted

var sim: Sim
var f
var tg = null
var aggro = null
var aggro_t := -9.0
var next_attack_at := 0.0
var threat = null          # { att, perceive_at, impact, type, decided }
var parry_at = null
var counter_at = null
var counter_type := "slash"
var release_at = null
var feint_at = null
var rip_at = null
var dodge_at = null
var dodge_side := 1
var jump_at = null
var strafe := 1
var strafe_t := 0.0
var force_type = null
var morph_to = null        # { type, at }
var countering := false
var morph_seen = null
var combo_at = null
var combo_type := "slash"
var hill = null            # { x, z, until }
var hill_check_at := 0.0
var steer_side := 1
var skill_at = null
var skill_side := 0
var skill_check_at := 0.0
var hold_until := -9.0
var back_off_until := -9.0

func _init(s: Sim, fighter) -> void:
	sim = s; f = fighter; reset()

func c() -> Dictionary: return Data.J.botCfg[sim.diff]
func react() -> float: return sim.rng.pair(c().react) * sim.tune.botReact
func other(t: String) -> String:
	var o := ["slash", "stab", "over"].filter(func(x): return x != t)
	return o[int(sim.rng.next() * 2)]
func impact_p(t: String) -> float: return Data.J.impactP[t]

func reset() -> void:
	var r := sim.rng
	next_attack_at = sim.now + r.rrange(.8, 1.4); threat = null; parry_at = null; counter_at = null; release_at = null; feint_at = null; rip_at = null
	strafe = 1 if r.chance(.5) else -1; strafe_t = sim.now + r.rrange(.8, 2); force_type = null; morph_to = null; countering = false; morph_seen = null
	dodge_at = null; jump_at = null; tg = null; aggro = null; aggro_t = -9; combo_at = null
	skill_at = null; skill_side = 0; skill_check_at = 0; hold_until = -9; back_off_until = -9

func on_enemy_attack(i: Dictionary) -> void:
	if c().parryP <= 0 or f.state == "dead": return
	aggro = i.att; aggro_t = sim.now
	threat = { att = i.att, perceive_at = sim.now + react(), impact = i.wind_end + i.rel * impact_p(i.type), type = i.type, decided = false }

func on_enemy_morph(i: Dictionary) -> void:
	var cf := c(); var r := sim.rng
	if cf.parryP <= 0 or f.state == "dead": return
	if threat and threat.att != i.att: return
	parry_at = null; counter_at = null; dodge_at = null
	var impact: float = i.wind_end + i.rel * impact_p(i.type)
	if f.state == "parry": release_at = impact + .25; threat = null; return
	if f.state == "windup" and countering and f.atk_type != i.type:
		threat = null
		if r.chance(cf.morphCounter): morph_to = { type = i.type, at = sim.now + react() }
		return
	threat = { att = i.att, perceive_at = sim.now + react(), impact = impact, type = i.type, decided = false }

func on_enemy_feint(att) -> void:
	var cf := c(); var r := sim.rng
	if not threat or threat.att != att: return
	if counter_at != null and r.chance(cf.readFeint): counter_at = null
	if dodge_at != null and r.chance(cf.readFeint): dodge_at = null
	if f.state != "parry":
		if r.chance(cf.readFeint): parry_at = null
	elif r.chance(cf.readFeint): release_at = sim.now + .12
	threat = null

## Đối thủ vừa dùng skill: khắc chế theo từng loại.
func on_enemy_skill(att, sk: String) -> void:
	var cf := c(); var r := sim.rng; var now := sim.now; var S: Dictionary = sim.SKILL
	if cf.readSkill <= 0 or f.state == "dead": return
	var dist := Vector2(att.pos.x - f.pos.x, att.pos.z - f.pos.z).length()
	if dist > 6 or not r.chance(cf.readSkill): return
	var see := now + react()
	match sk:
		"lunge":
			if dist < 5.5 and f.st >= sim.tune.dodgeCost: dodge_at = maxf(see, now + S.lunge.wind - r.rrange(.02, .1)); dodge_side = -1 if r.chance(.5) else 1; parry_at = null
		"riposte":
			if f.state == "windup" and f.t < f.dur - .1: feint_at = see
			hold_until = now + S.riposte.enter + S.riposte.hold + .05; counter_at = null
		"kick":
			parry_at = null
			if f.state == "parry": release_at = see
			if r.chance(.4) and f.st >= sim.tune.dodgeCost: dodge_at = see; dodge_side = -1 if r.chance(.5) else 1
		"armor": back_off_until = now + S.armor.dur; hold_until = now + S.armor.dur * .8
		"wall": hold_until = now + S.wall.enter + S.wall.hold
		"spin": back_off_until = now + S.spin.wind + S.spin.act; parry_at = null

func on_perfect_parry() -> void:
	if sim.rng.chance(c().ripP): rip_at = sim.now + (.02 if sim.diff == "hard" else .12)

func pick_target():
	var best = null; var bd := 1e9
	for o in sim.fighters:
		if o == f or o.state == "dead": continue
		var d := Vector2(o.pos.x - f.pos.x, o.pos.z - f.pos.z).length()
		if d < bd: bd = d; best = o
	if aggro and aggro.state != "dead" and sim.now - aggro_t < 1.5: tg = aggro; return tg
	if tg and tg.state != "dead" and best:
		var dc := Vector2(tg.pos.x - f.pos.x, tg.pos.z - f.pos.z).length()
		if dc < bd * 1.5: return tg
	tg = best; return tg

static func pick(mix: Dictionary, roll: float) -> String:
	var acc := 0.0
	for k in mix:
		acc += mix[k]
		if roll <= acc: return k
	return mix.keys()[0]

func update(dt: float) -> Dictionary:
	var cf := c(); var r := sim.rng; var now := sim.now
	if f.state == "dead": return { mx = 0.0, mz = 0.0 }
	var pl = pick_target()
	if not pl: return { mx = 0.0, mz = 0.0 }
	var dx: float = pl.pos.x - f.pos.x; var dz: float = pl.pos.z - f.pos.z; var dist := sqrt(dx * dx + dz * dz)
	var turn_k: float = { windup = .6, release = .35, stun = .3 }.get(f.state, 1.0)
	sim.turn_toward(f, pl.pos.x, pl.pos.z, cf.turn * turn_k, dt)
	if sim.phase != "fight": return { mx = 0.0, mz = 0.0 }
	# phòng thủ
	var th = threat
	if th and not th.decided and now >= th.perceive_at:
		th.decided = true; var ta = th.att
		if ta.state == "windup" or ta.state == "release":
			var p: float = (cf.dodgeP * 2 if f.st < 35 else cf.dodgeP) * 1.5
			var sk = Data.character(f.character).skill; var S: Dictionary = sim.SKILL
			if sk in ["riposte", "wall", "dash"] and f.mom >= S[sk].cost and f.state != "windup" and r.chance(cf.skillP * .5):
				var lead: float = S.riposte.enter + r.rrange(.05, .3) if sk == "riposte" else S.wall.enter + r.rrange(.05, .4) if sk == "wall" else S.dash.wind + r.rrange(.03, .18)
				skill_at = maxf(now, th.impact - lead); skill_side = -1 if r.chance(.5) else 1
			elif cf.dodgeP > 0 and th.type == "slash" and f.state != "windup" and f.st >= sim.JUMP.cost + 10 and r.chance(cf.dodgeP * 1.2):
				jump_at = maxf(now, th.impact - r.rrange(.12, .3))
			elif cf.dodgeP > 0 and th.type != "slash" and f.state != "windup" and f.st >= sim.tune.dodgeCost and r.chance(p):
				dodge_at = maxf(now, th.impact - r.rrange(.18, .26)); dodge_side = -1 if r.chance(.5) else 1
			elif r.chance(cf.parryP):
				var ok := true
				if f.state == "windup":
					var my_impact: float = now + (f.dur - f.t) + f.atk.rel / sim.tune.atkSpeed * impact_p(f.atk_type)
					ok = my_impact > th.impact - .05 and r.chance(cf.cancelP)
				if ok and f.state != "windup" and r.chance(cf.counterP):
					counter_at = maxf(now, th.impact - r.pair(cf.cOffset) * sim.tune.counterWindow / 250.0); counter_type = th.type
				elif ok:
					parry_at = maxf(now, th.impact - r.pair(cf.offset) * sim.tune.parryWindow / 200.0); release_at = th.impact + .25 + r.next() * .2
	if skill_at != null and now >= skill_at: skill_at = null; sim.use_skill(f, skill_side); skill_side = 0; threat = null
	if jump_at != null and now >= jump_at: jump_at = null; sim.jump(f); threat = null
	if dodge_at != null and now >= dodge_at: dodge_at = null; sim.dodge(f, dodge_side); threat = null
	if counter_at != null and now >= counter_at:
		counter_at = null
		if f.state == "parry": sim.parry_release(f)
		if sim.start_attack(f, counter_type): countering = true
		threat = null
	if parry_at != null and now >= parry_at:
		parry_at = null
		if f.state != "parry": sim.parry_press(f)
	if f.state == "parry" and release_at != null and now >= release_at: release_at = null; sim.parry_release(f); threat = null
	if f.state == "parry" and release_at == null and now - f.parry_start > .9: sim.parry_release(f)
	if rip_at != null and now >= rip_at:
		rip_at = null; sim.start_attack(f, "stab" if dist > 2.4 else ("slash" if r.chance(.6) else "stab"))
	if feint_at != null and f.state == "windup" and now >= feint_at:
		feint_at = null; var t: String = f.atk_type
		if sim.feint(f) and r.chance(.6):
			force_type = ("stab" if r.chance(.5) else "over") if t == "slash" else "slash"; next_attack_at = now + .17
	if cf.morphP > 0 and f.state == "windup" and not f.morphed and not countering and not morph_to and pl.state == "windup" and pl.atk_type == f.atk_type and pl.atk_start > f.atk_start and morph_seen != pl.atk_start:
		morph_seen = pl.atk_start
		if r.chance(cf.morphP): morph_to = { type = other(f.atk_type), at = now + react() }
	if morph_to and now >= morph_to.at:
		var mt = morph_to; morph_to = null
		if f.state == "windup": sim.morph(f, mt.type)
	if combo_at != null and now >= combo_at:
		combo_at = null
		if f.hand == 0 and (f.state == "release" or f.state == "recovery"): sim.start_attack(f, combo_type)
	# skill tấn công: xét vài lần mỗi giây khi đủ khí thế
	var sk2 = Data.character(f.character).skill
	if sk2 and cf.skillP > 0 and now >= skill_check_at and f.mom >= sim.SKILL[sk2].cost:
		skill_check_at = now + .4
		var free: bool = f.state == "idle" or f.state == "parry"
		var want := false; var side := 0; var K: Dictionary = sim.SKILL
		match sk2:
			"kick": want = free and dist < K.kick.range + .5 and (pl.state in ["parry", "stance", "wall"] or pl.armor > 0)
			"lunge": want = f.state == "idle" and dist > 2.8 and dist < 4.8 and pl.state != "dodge" and r.chance(.6)
			"armor": want = f.state == "windup" and f.mom >= 100 and dist < f.weapon.slash.range + .5
			"dash": want = f.state == "idle" and dist < 3.2 and (pl.state in ["parry", "recovery"] or r.chance(.25)); side = -1 if r.chance(.5) else 1
			"wall":
				var n := 0
				for o in sim.fighters: if o != f and o.state != "dead" and Vector2(o.pos.x - f.pos.x, o.pos.z - f.pos.z).length() < 3: n += 1
				want = free and f.st > 50 and n >= 2
			"spin":
				var n := 0
				for o in sim.fighters: if o != f and o.state != "dead" and Vector2(o.pos.x - f.pos.x, o.pos.z - f.pos.z).length() < K.spin.range + .2: n += 1
				want = free and (n >= 2 or (n == 1 and (pl.state in ["recovery", "feint"] or r.chance(.3))))
		if want and r.chance(cf.skillP): sim.use_skill(f, side)
	# tấn công
	var pending_def: bool = parry_at != null or counter_at != null or dodge_at != null or jump_at != null or skill_at != null or (th != null and not th.decided)
	var rng_w: float = f.weapon.slash.range
	if f.state == "idle" and not pending_def and now >= next_attack_at and now >= hold_until and dist <= rng_w + .3 and f.st > 18:
		var type: String = force_type if force_type else pick(cf.mix, r.next()); force_type = null
		if sim.diff != "easy":
			if dist > rng_w - .05 and type == "slash": type = "stab"
			if sim.diff == "hard" and pl.state == "parry" and now - pl.parry_start > .25 and r.chance(.6): type = "over"
			if f.weapon.get("backstab", false) and absf(_rel_angle_of(pl, f)) > 2.1: type = "stab"
		if sim.start_attack(f, type):
			countering = false; morph_to = null
			if f.weapon.get("combo", false) and r.chance(.7 if sim.diff == "hard" else .4): combo_at = now + f.dur + f.atk.rel * .6; combo_type = pick(cf.mix, r.next())
			if r.chance(cf.feint): feint_at = now + f.dur * r.rrange(.45, .7)
			elif r.chance(cf.morphMix): morph_to = { type = other(type), at = now + f.dur * r.rrange(.35, .55) }
			next_attack_at = now + f.dur + f.atk.rel + f.atk.rec + r.pair(cf.cd)
	# di chuyển
	var desired := 1.85
	if f.st < 25 or now < back_off_until: desired = 4
	if pl.state == "dead": desired = 2.5
	if now > strafe_t: strafe *= -1; strafe_t = now + r.rrange(.8, 2)
	var fwd := clampf((dist - desired) * 1.6, -1, 1); var sx: float = strafe * cf.strafe * .7 if dist < 3.5 else 0.0
	var s := sin(f.yaw); var co := cos(f.yaw)
	var mx := -s * fwd + co * sx; var mz := -co * fwd - s * sx
	if not sim.arena.lv.is_empty():
		var tr = _terrain(pl, dist, mx, mz)
		if tr != null: return tr
	return steer(mx, mz)

func _rel_angle_of(from, to) -> float:
	var dx: float = to.pos.x - from.pos.x; var dz: float = to.pos.z - from.pos.z; var s := sin(from.yaw); var c2 := cos(from.yaw)
	return atan2(dx * c2 - dz * s, -dx * s - dz * c2)

## Map có bệ: giữ chỗ cao, không đứng dưới chân người đang ở trên, tìm bậc để leo. null: đi như bình thường.
func _terrain(pl, dist: float, mx: float, mz: float):
	var ar := sim.arena; var now := sim.now; var r := sim.rng; var up: float = pl.pos.y - f.pos.y
	if f.vel.y != 0: return null
	if up <= -.4 and dist < 6:
		hill = null
		var l := sqrt(mx * mx + mz * mz)
		if l < .05: return null
		var down := func(ddx: float, ddz: float) -> bool: return ar.floor_at(f.pos.x + ddx * .7, f.pos.z + ddz * .7) < f.pos.y - .3
		if not down.call(mx / l, mz / l): return null
		var s := sin(f.yaw); var co := cos(f.yaw)
		if not down.call(co * strafe, -s * strafe): return steer(co * strafe * .6, -s * strafe * .6)
		return { mx = 0.0, mz = 0.0 }
	if up > sim.TERRAIN.step:
		var st = _stair_near(f.pos.y, Vector2(pl.pos.x, pl.pos.z), 6)
		if st: return _go_to(st.x, st.z)
		if dist < 3.2: return steer(-(pl.pos.x - f.pos.x) / maxf(dist, .1), -(pl.pos.z - f.pos.z) / maxf(dist, .1))
		return null
	if absf(up) < .3 and now >= hill_check_at:
		hill_check_at = now + 1
		if not hill and dist > 3 and r.chance(.15 if sim.diff == "easy" else .55 if sim.diff == "hard" else .35):
			var best = null; var bd := 1e9
			for cc in ar.raised_cells():
				if cc.y < f.pos.y + .9: continue
				var d1 := Vector2(cc.x - f.pos.x, cc.z - f.pos.z).length()
				var d := d1 + Vector2(cc.x - pl.pos.x, cc.z - pl.pos.z).length() * .5
				if d < bd and d1 < 7: bd = d; best = cc
			if best: hill = { x = best.x, z = best.z, until = now + 5 }
	if hill:
		if now > hill.until or dist < 2.4 or ar.floor_at(f.pos.x, f.pos.z) >= ar.floor_at(hill.x, hill.z): hill = null; return null
		if ar.floor_at(hill.x, hill.z) - f.pos.y > sim.TERRAIN.step:
			var st = _stair_near(f.pos.y, Vector2(hill.x, hill.z), 7)
			if st: return _go_to(st.x, st.z)
			hill = null; return null
		return _go_to(hill.x, hill.z)
	return null

func _stair_near(y: float, goal: Vector2, max_d: float):
	var best = null; var bd := 1e9
	for cc in sim.arena.raised_cells():
		if absf(cc.y - (y + sim.TERRAIN.level)) > .01: continue
		var d := Vector2(cc.x - f.pos.x, cc.z - f.pos.z).length()
		if d > max_d: continue
		var v := d + Vector2(cc.x - goal.x, cc.z - goal.y).length() * .7
		if v < bd: bd = v; best = cc
	return best

func _go_to(x: float, z: float) -> Dictionary:
	var v := Vector2(x - f.pos.x, z - f.pos.z)
	var l := maxf(v.length(), 1e-6)
	return steer(v.x / l, v.y / l)

## Lách vật cản: thử hướng muốn đi, bị chắn thì xoay dần sang bên (giữ bên đã chọn).
func steer(mx: float, mz: float) -> Dictionary:
	var l := sqrt(mx * mx + mz * mz)
	if l < .05: return { mx = mx, mz = mz }
	var ux := mx / l; var uz := mz / l
	var free := func(ddx: float, ddz: float) -> bool:
		for d in [.45, .9]:
			for o in [-.32, 0.0, .32]:
				if not sim.arena.passable_at(f.pos.x + ddx * d - ddz * o, f.pos.z + ddz * d + ddx * o, f.pos.y): return false
		return true
	if free.call(ux, uz): return { mx = mx, mz = mz }
	for a in [.45, .9, 1.35, 1.8]:
		for sg in [steer_side, -steer_side]:
			var c2 := cos(a * sg); var sn := sin(a * sg); var ddx := ux * c2 - uz * sn; var ddz := ux * sn + uz * c2
			if free.call(ddx, ddz): steer_side = sg; return { mx = ddx * l, mz = ddz * l }
	return { mx = mx, mz = mz }
