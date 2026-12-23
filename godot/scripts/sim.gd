# Lõi chiến đấu, chuyển từ shared/src/sim.ts (bản web). Chạy theo bước cố định 1/60 s, không biết gì về hiển thị:
# mọi thứ cần vẽ / phát âm thanh được báo ra ngoài bằng sự kiện (events). Bản thử: đủ chém / đâm / đập, đổi đòn, nhử,
# đỡ, đỡ chuẩn, phản đòn khớp loại, lách, nhảy, địa hình cao thấp, song đao, dao găm đâm lưng, skill nhân vật,
# khí thế, nội tại. Phòng tập: no_damage.
class_name Sim
extends RefCounted

class Fighter:
	var id: int
	var is_bot: bool
	var name := "Bot"
	var character := "kaykit-knight"
	var pos := Vector3.ZERO
	var vel := Vector3.ZERO
	var yaw := 0.0
	var radius := .42
	var hp := 100.0
	var st := 100.0
	var wins := 0
	var state := "idle"
	var t := 0.0
	var dur := 0.0
	var weapon: Dictionary
	var atk = null            # Dictionary của đòn đang ra
	var atk_type = null       # "slash" | "stab" | "over" | null
	var atk_start := 0.0
	var riposte := false
	var morphed := false
	var hit_done := false
	var hit_set: Array[int] = []
	var parry_start := -9.0
	var perfect_ok := true
	var last_parry_release := -9.0
	var riposte_until := 0.0
	var last_spend := -9.0
	var buffer = null         # { type, t }
	var last_dodge := -9.0
	var dodge_ready := 0.0
	var dodge_side := 0
	var jump_at := -9.0
	var shove_t := -9.0
	var shover := -1
	var fall_y := 0.0
	var wind_mul := 1.0
	var flash := 0.0
	var dead_t := 0.0
	var walk := 0.0
	var kill_type = null
	var hand := 0
	var combo_until := 0.0
	var dash_at := -9.0
	var mom := 0.0           # khí thế 0–100
	var armor := 0.0         # giây Gồng sắt còn lại
	var quick := 0.0         # giây còn được ra đòn nhanh sau Lướt chém
	var sk_side := 1
	var sk_done := false
	var input := { fwd = 0.0, side = 0.0, sprint = false }
	func _init(i: int, bot: bool) -> void:
		id = i; is_bot = bot; name = "Bot" if bot else "Bạn"
		weapon = Data.weapon("sword")

const COMBO_WIND := .5
const COMBO_GRACE := .12
const BACKSTAB_ANG := 120.0 * PI / 180.0

var now := 0.0
var phase := "attract"
var phase_t := 0.0
var round_n := 1
var diff := "med"
var no_damage := false
var tune: Dictionary
var rng: Rng
var events: Array = []
var fighters: Array = []
var player: Fighter
var bots: Array = []
var brains: Array = []
var arena: Arena
var _last_cd := -1
var C: Dictionary          # hằng số lõi (TICK, COUNTDOWN_S...)
var JUMP: Dictionary
var TERRAIN: Dictionary
var SKILL: Dictionary
var MOM: Dictionary
const SKILL_STATES := ["kick", "stance", "lunge", "wall", "dash", "spin"]

func _init(seed: int = 1, map_id: String = "fort") -> void:
	tune = Data.J.tuning.duplicate()
	rng = Rng.new(seed)
	C = Data.J.consts; JUMP = Data.J.jump; TERRAIN = Data.J.terrain; SKILL = Data.J.skill; MOM = Data.J.mom
	set_map(map_id)

func set_map(id: String) -> void:
	arena = Arena.new(Data.maps.get(id, Data.maps["arena"]))

## Tay đôi: người đấu theo danh sách { name, weapon, character, human }.
func setup(entries: Array) -> void:
	fighters = []
	for i in entries.size():
		var e: Dictionary = entries[i]
		var f := Fighter.new(i, not e.get("human", false))
		f.name = e.get("name", f.name); f.weapon = Data.weapon(e.get("weapon", "sword")); f.character = Data.character(e.get("character", "kaykit-knight")).id
		fighters.append(f)
	player = null
	for f in fighters: if not f.is_bot and player == null: player = f
	if player == null: player = fighters[0]
	bots = fighters.filter(func(f): return f.is_bot)
	brains = bots.map(func(b): return Brain.new(self, b))

func emit(e: Dictionary) -> void: events.append(e)
func drain() -> Array:
	var e := events; events = []; return e
func by_id(id: int) -> Fighter:
	for f in fighters: if f.id == id: return f
	return null
func brain_of(f: Fighter) -> Brain:
	for b in brains: if b.f == f: return b
	return null

static func ang_wrap(d: float) -> float:
	while d > PI: d -= TAU
	while d < -PI: d += TAU
	return d

## Góc (rad, dương = bên phải) và khoảng cách từ hướng nhìn của `from` tới điểm p.
static func rel_angle(from: Fighter, p: Vector3) -> Dictionary:
	var dx := p.x - from.pos.x; var dz := p.z - from.pos.z
	var s := sin(from.yaw); var c := cos(from.yaw)
	var x := dx * c - dz * s; var z := -dx * s - dz * c
	return { ang = atan2(x, z), dist = sqrt(dx * dx + dz * dz), z = z }

static func committed(f: Fighter) -> bool:
	return f.state == "release" or (f.state == "windup" and f.t > f.dur * .6) or (f.state == "lunge" and f.t > .3)

const SPEED_MUL := { windup = .5, release = .4, parry = .7, stun = .35, recoil = .5, dead = 0.0, kick = .4, stance = .5, lunge = .3, wall = .35, dash = .5, spin = .3 }
static func speed_mul(f: Fighter) -> float: return SPEED_MUL.get(f.state, 1.0)
func run_mul(f: Fighter) -> float:
	var p = Data.character(f.character).passive
	return (1.08 if p == "swift" else .95 if p == "sturdy" else 1.0) * f.weapon.get("moveMul", 1.0)
func has_passive(f: Fighter, p: String) -> bool: return Data.character(f.character).passive == p
func skill_of(f: Fighter): return Data.character(f.character).skill
func _gain_mom(f: Fighter, v: float) -> void: f.mom = minf(MOM.max, f.mom + v * (1.25 if has_passive(f, "zeal") else 1.0))

# ------------------------------------------------------------------ hiệp và trận
func start_match() -> void:
	round_n = 1
	for f in fighters: f.wins = 0; f.mom = MOM.start
	start_round()

func reset_fighter(f: Fighter, x: float, z: float, yaw: float) -> void:
	f.yaw = yaw; f.hp = 100; f.st = 100; f.buffer = null; f.riposte_until = 0; f.last_parry_release = -9; f.dead_t = 0; f.flash = 0
	f.kill_type = null; f.hit_set = []; f.dodge_ready = 0; f.last_dodge = -9; f.jump_at = -9; f.shove_t = -9; f.shover = -1; f.fall_y = 0; f.hand = 0; f.combo_until = 0
	f.dash_at = -9; f.armor = 0; f.quick = 0
	f.pos = Vector3(x, arena.floor_at(x, z), z); f.vel = Vector3.ZERO
	set_state(f, "idle")

func start_round() -> void:
	if round_n > 1:
		for f in fighters: f.mom = floorf(f.mom * MOM.keep)
	var pts := arena.spawn_points(fighters.size())
	for i in fighters.size(): reset_fighter(fighters[i], pts[i].x, pts[i].z, pts[i].yaw)
	for b in brains: b.reset()
	phase = "countdown"; phase_t = 0; _last_cd = -1
	emit({ k = "roundStart", round = round_n })

func _update_phase(dt: float) -> void:
	phase_t += dt
	if phase == "countdown":
		var n := int(C.COUNTDOWN_S) - floori(phase_t)
		if n > 0:
			if n != _last_cd: _last_cd = n; emit({ k = "countdown", n = n })
		else:
			phase = "fight"; phase_t = 0
			for b in brains: b.next_attack_at = now + rng.rrange(.6, 1.2)
			emit({ k = "fight", round = round_n })
	elif phase == "roundEnd" and phase_t > C.ROUND_END_S:
		for f in fighters:
			if f.wins >= C.WINS_TO_WIN:
				phase = "matchEnd"; emit({ k = "matchEnd", winner = f.id }); return
		round_n += 1; start_round()

# ------------------------------------------------------------------ một bước mô phỏng
func step(dt: float) -> void:
	now += dt
	if phase == "attract" or phase == "matchEnd":
		for f in bots: _update_fighter(f, dt)
		return
	_update_phase(dt)
	for f in fighters: if not f.is_bot: move_human(f, dt)
	for br in brains:
		var b: Fighter = br.f
		var m: Dictionary = br.update(dt)
		move(b, m.mx, m.mz, Data.J.botCfg[diff].speed * speed_mul(b) * run_mul(b), dt)
	for f in fighters: _update_fighter(f, dt)
	_separate()

func move_human(f: Fighter, dt: float) -> void:
	var fz := -sin(f.yaw); var fzz := -cos(f.yaw); var rx := cos(f.yaw); var rz := -sin(f.yaw)
	var fwd: float = f.input.fwd; var side: float = f.input.side
	if phase == "countdown" or (phase == "roundEnd" and f.state == "dead"): fwd = 0; side = 0
	var sp := 4.2 * speed_mul(f) * run_mul(f)
	if f.input.sprint and fwd > 0 and f.st > 1 and f.state == "idle": sp = 6.4 * run_mul(f); spend(f, 16 * dt)
	move(f, fz * fwd + rx * side, fzz * fwd + rz * side, sp, dt)

func move(f: Fighter, wx: float, wz: float, speed: float, dt: float) -> void:
	var l := sqrt(wx * wx + wz * wz)
	if l > 1: wx /= l; wz /= l
	if f.state == "dodge":
		var d := exp(-3 * dt); f.vel.x *= d; f.vel.z *= d
	elif f.state == "lunge" and f.t >= SKILL.lunge.wind:
		f.vel.x = -sin(f.yaw) * SKILL.lunge.speed; f.vel.z = -cos(f.yaw) * SKILL.lunge.speed
	elif f.state == "dash" and f.t >= SKILL.dash.wind:
		var v: float = SKILL.dash.speed; var sd := f.sk_side; var c := cos(f.yaw); var sn := sin(f.yaw)
		f.vel.x = (c * sd * .85 - sn * .45) * v; f.vel.z = (-sn * sd * .85 - c * .45) * v
	else:
		var k: float = JUMP.air if f.vel.y != 0 else TERRAIN.shoveDrag if now < f.shove_t else 12.0
		var a := 1 - exp(-k * dt)
		f.vel.x = lerpf(f.vel.x, wx * speed, a); f.vel.z = lerpf(f.vel.z, wz * speed, a)
	f.pos.x += f.vel.x * dt; f.pos.z += f.vel.z * dt
	f.pos = arena.collide(f.pos, f.radius, f.pos.y)
	var gr := arena.floor_at(f.pos.x, f.pos.z)
	if f.vel.y != 0 or f.pos.y > gr + 1e-3:
		f.fall_y = maxf(f.fall_y, f.pos.y)
		f.vel.y -= JUMP.g * dt; f.pos.y += f.vel.y * dt
		if f.pos.y <= gr:
			if f.vel.y < -2: emit({ k = "land", f = f.id })
			f.pos.y = gr; f.vel.y = 0
			if f.fall_y - gr >= TERRAIN.fall and now < f.shove_t + .6 and f.state != "dead": _fall_hurt(f)
			f.fall_y = gr
	else:
		if gr > f.pos.y: f.pos.y = gr
		f.fall_y = f.pos.y
	f.walk += Vector2(f.vel.x, f.vel.z).length() * dt

func _separate() -> void:
	var m := .9
	for i in fighters.size():
		for j in range(i + 1, fighters.size()):
			var a: Fighter = fighters[i]; var b: Fighter = fighters[j]
			if a.state == "dead" or b.state == "dead" or absf(a.pos.y - b.pos.y) > 1.2: continue
			var dx := b.pos.x - a.pos.x; var dz := b.pos.z - a.pos.z; var d := sqrt(dx * dx + dz * dz)
			if d < m and d > 1e-4:
				var p := (m - d) / 2
				b.pos.x += dx / d * p; b.pos.z += dz / d * p; a.pos.x -= dx / d * p; a.pos.z -= dz / d * p
				if not arena.lv.is_empty():
					for f in [a, b]:
						f.pos = arena.collide(f.pos, f.radius, f.pos.y)
						var gr := arena.floor_at(f.pos.x, f.pos.z)
						if gr > f.pos.y: f.pos.y = gr

## Bot xoay về phía mục tiêu, bị giới hạn khi đòn đã vào giai đoạn cuối.
func turn_toward(f: Fighter, x: float, z: float, rate: float, dt: float) -> void:
	var want := atan2(-(x - f.pos.x), -(z - f.pos.z))
	var turn := minf(rate, C.TURN_CAP if committed(f) else 99.0)
	f.yaw += clampf(ang_wrap(want - f.yaw), -turn * dt, turn * dt)

func set_state(f: Fighter, s: String, d: float = 0.0) -> void:
	f.state = s; f.t = 0; f.dur = d

func spend(f: Fighter, a: float) -> void:
	f.st = maxf(0, f.st - a); f.last_spend = now

## Đòn loại type của f: số liệu vũ khí nhân với nhịp của lối đánh nhân vật.
func atk_of(f: Fighter, type: String) -> Dictionary:
	var a: Dictionary = f.weapon[type]
	var s: Dictionary = Data.J.style.get(Data.character(f.character).get("style", "default"), Data.J.style["default"])
	if s.wind == 1 and s.dmg == 1: return a
	var b := a.duplicate(); b.wind = a.wind * s.wind; b.dmg = a.dmg * s.dmg
	return b

# ------------------------------------------------------------------ thao tác
func start_attack(f: Fighter, type: String) -> bool:
	if phase != "fight" or f.state == "dead": return false
	if f.state == "windup":
		if type != f.atk_type and not f.morphed and f.hand == 0: return morph(f, type)
		return false
	var combo: bool = f.weapon.get("combo", false)
	if combo and f.hand == 0 and now <= f.combo_until and (f.state == "recovery" or f.state == "idle"): return _combo(f, type)
	if combo and f.hand == 0 and f.state == "release": f.buffer = { type = type, t = now }; return false
	var from_wall: bool = f.state == "wall" and f.t >= SKILL.wall.enter
	if f.state != "idle" and f.state != "parry" and not from_wall:
		if f.state in ["recovery", "recoil", "feint", "release", "stun", "dodge"] or f.state in SKILL_STATES: f.buffer = { type = type, t = now }
		return false
	var a := atk_of(f, type)
	if f.st < 1: emit({ k = "noStamina", f = f.id }); return false
	if f.state == "parry": f.last_parry_release = now
	var rip := now < f.riposte_until; f.riposte_until = 0
	spend(f, a.cost)
	f.atk_type = type; f.atk = a; f.riposte = rip; f.hit_done = false; f.hit_set = []; f.atk_start = now; f.morphed = false; f.hand = 0; f.combo_until = 0
	var quick: float = SKILL.dash.quickMul if f.quick > 0 else 1.0; f.quick = 0
	set_state(f, "windup", a.wind / tune.atkSpeed * (.7 if rip else 1.0) * quick * f.wind_mul)
	emit({ k = "swing", f = f.id, type = type })
	_notify_brains("attack", f, { type = type, wind_end = now + f.dur, rel = a.rel / tune.atkSpeed })
	return true

func _combo(f: Fighter, type: String) -> bool:
	var a := atk_of(f, type)
	if f.st < 1: emit({ k = "noStamina", f = f.id }); return false
	spend(f, a.cost); f.buffer = null
	f.atk_type = type; f.atk = a; f.riposte = false; f.hit_done = false; f.hit_set = []; f.atk_start = now; f.morphed = false; f.hand = 1; f.combo_until = 0
	set_state(f, "windup", maxf(.25, a.wind * COMBO_WIND) / tune.atkSpeed)
	emit({ k = "combo", f = f.id, type = type }); emit({ k = "swing", f = f.id, type = type })
	_notify_brains("attack", f, { type = type, wind_end = now + f.dur, rel = a.rel / tune.atkSpeed })
	return true

func morph(f: Fighter, type: String) -> bool:
	if f.state != "windup" or f.morphed or f.t > f.dur - .06 or f.st < 1: return false
	var a := atk_of(f, type); spend(f, 6)
	var rem := maxf(.22, a.wind / tune.atkSpeed * f.wind_mul - f.t) + .1
	f.atk_type = type; f.atk = a; f.morphed = true; f.riposte = false; f.hit_done = false; f.hit_set = []; f.atk_start = now
	set_state(f, "windup", rem)
	emit({ k = "morph", f = f.id, type = type })
	_notify_brains("morph", f, { type = type, wind_end = now + rem, rel = a.rel / tune.atkSpeed })
	return true

func feint(f: Fighter) -> bool:
	if f.state != "windup" or f.t > f.dur - .06: return false
	spend(f, 5.6 if has_passive(f, "sly") else 8.0); set_state(f, "feint", .15)
	var baited := false
	for o in fighters:
		if o != f and ((o.state == "parry" and o.parry_start >= f.atk_start) or (o.state == "windup" and o.atk_start >= f.atk_start)): baited = true
	emit({ k = "feint", f = f.id, baited = baited })
	_notify_brains("feint", f, {})
	return true

func parry_press(f: Fighter) -> bool:
	if f.state in ["dead", "stun", "release", "dodge", "parry"] or (f.state == "recoil" and f.t < .2) or f.state in SKILL_STATES: return false
	if phase != "fight" and phase != "countdown": return false
	if f.state == "windup" and not feint(f): return false
	f.perfect_ok = (now - f.last_parry_release) > .35
	f.buffer = null; set_state(f, "parry"); f.parry_start = now
	return true

func parry_release(f: Fighter) -> void:
	if f.state == "parry": set_state(f, "idle"); f.last_parry_release = now

func jump(f: Fighter) -> bool:
	if phase != "fight" or f.vel.y != 0 or f.pos.y > arena.floor_at(f.pos.x, f.pos.z) + 1e-3: return false
	if f.state != "idle" and f.state != "windup" and f.state != "feint": return false
	if f.st < JUMP.cost: emit({ k = "noStamina", f = f.id }); return false
	spend(f, JUMP.cost); f.vel.y = JUMP.v; f.jump_at = now; emit({ k = "jump", f = f.id })
	return true

func dodge(f: Fighter, side: int) -> bool:
	if phase != "fight" or f.state == "dead": return false
	var ok := f.state == "idle" or f.state == "parry" or f.state == "feint" or (f.state == "recovery" and f.t > f.dur * .6)
	if not ok or side == 0: return false
	if now < f.dodge_ready: emit({ k = "dodgeNotReady", f = f.id }); return false
	var cost: float = tune.dodgeCost * (.7 if has_passive(f, "nimble") else 1.0) * f.weapon.get("dodgeMul", 1.0)
	if f.st < cost: emit({ k = "noStamina", f = f.id }); return false
	side = signi(side)
	if f.state == "parry": parry_release(f)
	spend(f, cost); f.buffer = null
	var c := cos(f.yaw); var s := sin(f.yaw); var sp := 9.5
	f.vel.x = c * side * sp; f.vel.z = -s * side * sp
	f.dodge_side = side; f.last_dodge = now; f.dodge_ready = now + tune.dodgeCD
	set_state(f, "dodge", C.DODGE_T)
	emit({ k = "dodge", f = f.id })
	return true

## Dùng skill của nhân vật. side: hướng lướt cho Lướt chém (-1 trái, 1 phải).
func use_skill(f: Fighter, side: int = 0) -> bool:
	var sk = skill_of(f)
	if sk == null or phase != "fight" or f.state == "dead": return false
	var free := f.state == "idle" or f.state == "parry" or (f.state == "recovery" and f.t > f.dur * .6)
	if not (free or (sk == "armor" and (f.state == "windup" or f.state == "recovery"))): return false
	var D: Dictionary = SKILL[sk]
	if f.mom < D.cost: emit({ k = "skillFail", f = f.id }); return false
	if sk == "armor" and f.armor > 0: return false
	f.mom -= D.cost; f.buffer = null
	if f.state == "parry": parry_release(f)
	f.sk_done = false
	match sk:
		"kick": set_state(f, "kick", SKILL.kick.wind + SKILL.kick.act + SKILL.kick.rec)
		"riposte": set_state(f, "stance", SKILL.riposte.enter + SKILL.riposte.hold)
		"lunge":
			var a: Dictionary = f.weapon.stab.duplicate(); a.dmg *= SKILL.lunge.dmgMul; a.range = SKILL.lunge.reach; a.arc = SKILL.lunge.arc
			f.atk_type = "stab"; f.atk = a; f.riposte = false; f.morphed = false; f.hit_done = false; f.hit_set = []; f.atk_start = now
			set_state(f, "lunge", SKILL.lunge.wind + SKILL.lunge.dash)
		"armor": f.armor = SKILL.armor.dur
		"wall": set_state(f, "wall", SKILL.wall.enter + SKILL.wall.hold)
		"spin":
			var a: Dictionary = f.weapon.slash.duplicate(); var S: Dictionary = SKILL.spin; a.dmg *= S.dmgMul; a.range = S.range
			f.atk_type = "slash"; f.atk = a; f.riposte = false; f.morphed = false; f.hit_done = false; f.hit_set = []; f.atk_start = now
			set_state(f, "spin", S.wind + S.act + S.rec)
			_notify_brains("attack", f, { type = "slash", wind_end = now + S.wind, rel = S.act })
		"dash": f.sk_side = -1 if side < 0 else 1; f.dash_at = now; set_state(f, "dash", SKILL.dash.wind + SKILL.dash.dash)
	emit({ k = "skill", f = f.id, s = sk })
	for b in brains: if b.f != f and b.f.state != "dead": b.on_enemy_skill(f, sk)
	return true

func _kick_hit(att: Fighter, def: Fighter) -> void:
	var K: Dictionary = SKILL.kick
	var guarding := def.state == "parry" or def.state == "stance" or def.state == "wall" or def.armor > 0
	if guarding:
		def.st = maxf(0, def.st - K.stam); def.armor = 0; def.buffer = null; def.last_spend = now
		set_state(def, "stun", K.stun); _gain_mom(att, MOM.kickBreak)
	_shove(att, def, K.push)
	var br := brain_of(def); if br: br.aggro = att; br.aggro_t = now
	emit({ k = "kick", att = att.id, def = def.id, broke = guarding })

## Đòn loại type chạm def lúc t có bị né không: nhảy qua chém ngang, hoặc đang lướt trong Lướt chém.
func _evade_at(def: Fighter, type: String, t: float):
	var ja := t - def.jump_at
	if type == "slash" and ja >= JUMP.clear[0] and ja <= JUMP.clear[1]: return "jump"
	var da: float = t - def.dash_at - SKILL.dash.wind
	if da >= 0 and da <= SKILL.dash.dash and def.state in ["dash", "idle", "windup"]: return "dash"
	return null

# ------------------------------------------------------------------ cập nhật một người đấu
func _update_fighter(f: Fighter, dt: float) -> void:
	f.t += dt; f.flash = maxf(0, f.flash - dt * 4)
	match f.state:
		"windup":
			if f.t >= f.dur:
				set_state(f, "release", f.atk.rel / tune.atkSpeed)
				emit({ k = "release", f = f.id, heavy = f.atk_type == "over" or f.weapon.heavy })
		"release":
			var p0 := clampf((f.t - dt) / f.dur, 0, 1); var p1 := clampf(f.t / f.dur, 0, 1)
			for o in fighters:
				if f.hit_done or f.state != "release": break
				if o == f or o.state == "dead" or o.id in f.hit_set: continue
				_hit_check(f, o, p0, p1)
			if f.state == "release" and f.t >= f.dur and f.weapon.get("combo", false) and f.hand == 0: f.combo_until = now + f.atk.rec / tune.atkSpeed + COMBO_GRACE
			if f.state == "release" and f.t >= f.dur:
				if not f.hit_done and f.hit_set.is_empty():
					var dodged = null; var dashed = null
					for o in fighters:
						if o == f or o.state == "dead" or Vector2(o.pos.x - f.pos.x, o.pos.z - f.pos.z).length() >= f.atk.range + 2.5: continue
						if o.last_dodge >= f.atk_start - .05: dodged = o
						elif o.dash_at >= f.atk_start - .3: dashed = o
					if dodged: emit({ k = "dodgeOut", att = f.id, def = dodged.id, type = f.atk_type })
					elif dashed: emit({ k = "dodgeOut", att = f.id, def = dashed.id, type = f.atk_type, how = "dash" })
					else: emit({ k = "whiff", att = f.id, type = f.atk_type })
				set_state(f, "recovery", f.atk.rec / tune.atkSpeed)
				if f.buffer and f.weapon.get("combo", false) and f.hand == 0 and now - f.buffer.t < .4:
					var b = f.buffer; f.buffer = null; _combo(f, b.type)
		"recovery", "feint", "recoil", "stun", "dodge", "wall":
			if f.t >= f.dur: set_state(f, "idle")
		"kick":
			if not f.sk_done and f.t >= SKILL.kick.wind:
				f.sk_done = true
				var best: Fighter = null; var bd := 1e9
				for o in fighters:
					if o == f or o.state == "dead" or absf(o.pos.y - f.pos.y) > TERRAIN.reach: continue
					var r := rel_angle(f, o.pos)
					if r.dist - o.radius > SKILL.kick.range or absf(r.ang) > SKILL.kick.arc * PI / 360 + atan2(o.radius, maxf(r.dist, .3)): continue
					if r.dist < bd: bd = r.dist; best = o
				if best: _kick_hit(f, best)
			if f.t >= f.dur: set_state(f, "idle")
		"stance":
			if f.t >= f.dur: set_state(f, "recovery", SKILL.riposte.rec)
		"lunge":
			if f.t >= SKILL.lunge.wind:
				for o in fighters:
					if f.hit_done or f.state != "lunge": break
					if o == f or o.state == "dead" or o.id in f.hit_set: continue
					_hit_check(f, o, 1, 1)
			if f.state == "lunge" and f.t >= f.dur:
				if f.hit_set.is_empty(): emit({ k = "whiff", att = f.id, type = "stab" })
				f.vel.x *= .3; f.vel.z *= .3; set_state(f, "recovery", SKILL.lunge.rec)
		"spin":
			var S: Dictionary = SKILL.spin
			if f.t >= S.wind and f.t - dt < S.wind + S.act:
				for o in fighters:
					if f.state != "spin": break
					if o == f or o.state == "dead" or o.id in f.hit_set: continue
					if Vector2(o.pos.x - f.pos.x, o.pos.z - f.pos.z).length() - o.radius > S.range or absf(o.pos.y - f.pos.y) > TERRAIN.reach: continue
					var how = _evade_at(o, "slash", now)
					if how: f.hit_set.append(o.id); emit({ k = "dodgeOut", att = f.id, def = o.id, type = "slash", how = how }); continue
					_resolve_hit(f, o, f.atk, "slash")
			if f.state == "spin" and f.t >= f.dur: set_state(f, "idle")
		"dash":
			if f.t >= f.dur: f.vel.x *= .3; f.vel.z *= .3; f.quick = SKILL.dash.quick; set_state(f, "idle")
		"parry":
			if now - f.parry_start > tune.parryWindow / 1000.0: f.st = maxf(0, f.st - 5 * dt)
		"dead":
			f.dead_t += dt
	if f.state == "idle" and f.buffer:
		if now - f.buffer.t < .3:
			var b = f.buffer; f.buffer = null; start_attack(f, b.type)
		else: f.buffer = null
	if f.state != "parry" and f.state != "wall" and f.state != "dead" and now - f.last_spend > .8:
		f.st = minf(100, f.st + tune.stamRegen * (1.2 if has_passive(f, "enduring") else 1.0) * dt)
	f.armor = maxf(0, f.armor - dt); f.quick = maxf(0, f.quick - dt)

func _hit_check(att: Fighter, def: Fighter, p0: float, p1: float) -> void:
	var a: Dictionary = att.atk; var r := rel_angle(att, def.pos)
	if r.dist - def.radius > a.range or r.z < -.2 or absf(att.pos.y - def.pos.y) > TERRAIN.reach: return
	var tol := atan2(def.radius * (1.0 if att.atk_type == "slash" else .7), maxf(r.dist, .3)); var half: float = a.arc * PI / 360
	var hit := false
	if att.atk_type == "slash":
		var b0 := half - 2 * half * p0; var b1 := half - 2 * half * p1
		hit = r.ang <= b0 + tol and r.ang >= b1 - tol
	elif att.atk_type == "stab": hit = p1 >= .3 and absf(r.ang) <= half + tol
	else: hit = p1 >= .55 and absf(r.ang) <= half + tol
	if not hit: return
	var how = _evade_at(def, att.atk_type, now)
	if how:
		att.hit_set.append(def.id); emit({ k = "dodgeOut", att = att.id, def = def.id, type = att.atk_type, how = how }); return
	_resolve_hit(att, def, a, att.atk_type)

func _resolve_hit(att: Fighter, def: Fighter, a: Dictionary, type: String) -> void:
	if not def.id in att.hit_set: att.hit_set.append(def.id)
	att.hit_done = true
	var front: bool = absf(rel_angle(def, att.pos).ang) < def.weapon.get("guardArc", 80) * PI / 180
	var dmg: float = a.dmg * tune.dmgMul
	var early := roundi((now - def.atk_start) * 1000)
	# phản đòn khớp loại
	if def.state == "windup" and def.atk_type == type and front and def.atk_start <= now + 1e-3 and (now - def.atk_start) * 1000 <= tune.counterWindow:
		set_state(att, "recoil", .45); att.buffer = null
		def.st = minf(100, def.st + def.atk.cost); def.riposte = true; def.hit_done = false; def.hit_set = []
		set_state(def, "windup", def.atk.wind / tune.atkSpeed * .45)
		emit({ k = "counter", att = att.id, def = def.id, type = type, early = early })
		return
	# Thế phản đã vào thế: không mất máu, kẻ tấn công bị bật, người giữ thế tự phản một nhát nhanh cùng loại
	if def.state == "stance" and def.t >= SKILL.riposte.enter and front:
		set_state(att, "recoil", SKILL.riposte.recoil); att.buffer = null
		var wa := atk_of(def, type).duplicate(); wa.dmg *= SKILL.riposte.dmgMul
		_gain_mom(def, MOM.stanceCounter)
		def.atk_type = type; def.atk = wa; def.riposte = true; def.morphed = false; def.hit_done = false; def.hit_set = []; def.atk_start = now
		set_state(def, "windup", wa.wind / tune.atkSpeed * SKILL.riposte.windMul)
		emit({ k = "stanceCounter", att = att.id, def = def.id, type = type })
		_notify_brains("attack", def, { type = type, wind_end = now + def.dur, rel = wa.rel / tune.atkSpeed })
		return
	# Tường khiên: đỡ mọi hướng, tốn hơn, không có đỡ chuẩn
	if def.state == "wall" and def.t >= SKILL.wall.enter:
		var wcost: float = dmg * .55 * (1.6 if type == "over" else 1.0) * def.weapon.blockCost * att.weapon.drainMul * SKILL.wall.costMul * (.75 if has_passive(def, "steady") else 1.0)
		if def.st >= wcost:
			spend(def, wcost); set_state(att, "recoil", SKILL.wall.recoil); att.buffer = null
			_gain_mom(def, MOM.parry)
			emit({ k = "block", att = att.id, def = def.id, type = type, early = 0 })
			var wb := brain_of(def); if wb: wb.on_perfect_parry()
			return
		def.st = 0; set_state(def, "stun", .8)
		emit({ k = "guardBreak", att = att.id, def = def.id, type = type, dmg = dmg * .5 })
		_damage(def, dmg * .5, att)
		return
	if def.state == "parry" and front and def.parry_start <= now + 1e-3:
		var p_early := roundi((now - def.parry_start) * 1000)
		if def.perfect_ok and p_early <= tune.parryWindow:
			if att.state in ["release", "recovery", "lunge"]: set_state(att, "recovery", a.rec / tune.atkSpeed)
			att.buffer = null
			_gain_mom(def, MOM.parry)
			emit({ k = "perfect", att = att.id, def = def.id, type = type, early = p_early })
			var br := brain_of(def); if br: br.on_perfect_parry()
			return
		var cost: float = dmg * .55 * (1.6 if type == "over" else 1.0) * def.weapon.blockCost * att.weapon.drainMul * (.75 if has_passive(def, "steady") else 1.0)
		if def.st >= cost:
			spend(def, cost)
			if att.state in ["release", "recovery", "lunge"]: set_state(att, "recovery", a.rec / tune.atkSpeed * .8)
			_gain_mom(def, MOM.parry)
			var d := _dir_from(att, def); def.vel.x += d.x * 2; def.vel.z += d.y * 2
			emit({ k = "block", att = att.id, def = def.id, type = type, early = p_early })
			return
		def.st = 0; set_state(def, "stun", .8)
		emit({ k = "guardBreak", att = att.id, def = def.id, type = type, dmg = dmg * .5 })
		_damage(def, dmg * .5, att)
		return
	if att.weapon.get("backstab", false) and type == "stab" and absf(rel_angle(def, att.pos).ang) > BACKSTAB_ANG:
		emit({ k = "backstab", att = att.id, def = def.id })
		emit({ k = "hit", att = att.id, def = def.id, type = type, dmg = def.hp, defState = def.state, early = early, morphBait = false })
		_gain_mom(att, MOM.hit); _damage(def, 1e4, att)
		return
	var def_state := def.state
	var morph_bait: bool = att.morphed and def.state == "windup" and def.atk_type != type
	if type == "slash" and att.state == "release" and att.atk_type == "slash": att.hit_done = false
	emit({ k = "hit", att = att.id, def = def.id, type = type, dmg = dmg, defState = def_state, defAtkType = def.atk_type, early = early, morphBait = morph_bait })
	_gain_mom(att, MOM.hit); _gain_mom(def, MOM.taken)
	_damage(def, dmg, att)
	if def.state == "dead": return
	if att.state == "lunge":
		set_state(att, "recovery", a.rec / tune.atkSpeed); att.vel.x *= .2; att.vel.z *= .2; _shove(att, def, SKILL.lunge.push)
	if def.armor > 0: return # Gồng sắt: không bị ngắt, không bị choáng
	if def.state == "windup" or def.state in SKILL_STATES: set_state(def, "stun", .25); emit({ k = "interrupt", att = att.id, def = def.id })
	elif type == "over" and def.state != "stun" and def.state != "dodge":
		set_state(def, "stun", a.stun); emit({ k = "stun", att = att.id, def = def.id })
		if not arena.lv.is_empty(): _shove(att, def, 2.5)

func _dir_from(a: Fighter, b: Fighter) -> Vector2:
	var v := Vector2(b.pos.x - a.pos.x, b.pos.z - a.pos.z)
	return v.normalized() if v.length() > 0 else Vector2(0, 1)

func _shove(att: Fighter, def: Fighter, v: float) -> void:
	var d := _dir_from(att, def); def.vel.x += d.x * v; def.vel.z += d.y * v
	if not arena.lv.is_empty(): def.shove_t = now + TERRAIN.shove; def.shover = att.id

func _fall_hurt(f: Fighter) -> void:
	var by: Fighter = by_id(f.shover) if now < f.shove_t + .6 else null
	emit({ k = "fall", f = f.id, att = by.id if by else null })
	if f.armor <= 0: f.buffer = null; set_state(f, "stun", TERRAIN.fallStun)
	if by and by != f: _damage(f, TERRAIN.fallDmg, by)
	f.shove_t = -9

func _damage(def: Fighter, dmg: float, att: Fighter) -> void:
	def.flash = 1
	var br := brain_of(def); if br: br.aggro = att; br.aggro_t = now
	if no_damage: return
	if has_passive(def, "sturdy"): dmg *= .95
	if att.pos.y - def.pos.y >= TERRAIN.high: dmg *= TERRAIN.highMul
	def.hp = maxf(0, def.hp - dmg)
	var d := _dir_from(att, def); def.vel.x += d.x * 3; def.vel.z += d.y * 3
	if def.hp <= 0: def.kill_type = att.atk_type; _kill(def, att)

func _kill(f: Fighter, att: Fighter) -> void:
	set_state(f, "dead"); f.dead_t = 0
	emit({ k = "kill", att = att.id, def = f.id, type = att.atk_type })
	var alive := fighters.filter(func(o): return o.state != "dead")
	if alive.size() <= 1:
		var w: Fighter = alive[0] if alive.size() else null
		if w: w.wins += 1
		phase = "roundEnd"; phase_t = 0
		emit({ k = "roundEnd", winner = w.id if w else null })

func _notify_brains(kind: String, att: Fighter, info: Dictionary) -> void:
	for b in brains:
		var me: Fighter = b.f
		if me == att or me.state == "dead": continue
		if kind == "feint": b.on_enemy_feint(att); continue
		var r := rel_angle(att, me.pos)
		if r.dist > att.weapon.slash.range + 1 or absf(r.ang) > PI / 3.2: continue
		info.att = att
		if kind == "attack": b.on_enemy_attack(info)
		else: b.on_enemy_morph(info)
