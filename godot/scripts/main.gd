# Màn chơi: menu (chế độ, nhân vật, vũ khí, map, độ khó) → trận góc nhìn thứ nhất bằng chính thân nhân vật (đầu ẩn đi).
# Chế độ: tay đôi với bot, đánh tự do 4 người, phòng tập (đòn không trừ máu). Phím giống bản web:
#   chuột trái chém ngang, E / lăn xuống đâm, R / lăn lên đập, chuột phải / F đỡ, Q nhử, Space nhảy,
#   bấm đúp A / D lách, V skill (giữ A / D để chọn hướng), Shift chạy nhanh, Esc tạm dừng.
# Chạy tự động để kiểm tra (bỏ qua menu, người chơi cũng là bot):
#   godot --path godot -- --auto [--map fort] [--char kaykit-knight] [--weapon sword] [--mode duel|ffa|train] [--shot f.png --at 12.5,14]
extends Node3D

const DBL_TAP_MS := 260
const MODES := { "duel": "Tay đôi", "ffa": "Đánh tự do (4 người)", "train": "Phòng tập" }
const TYPE_NAME := { "slash": "Chém", "stab": "Đâm", "over": "Đập" }

var sim: Sim
var world: World
var sfx: Sfx
var views: Array = []
var cam: Camera3D
var me                     # Sim.Fighter của người chơi
var pitch := 0.0
var auto := false
var shot_path := ""
var shot_at: Array = []
var shot_i := 0
var acc := 0.0
var shake := 0.0
var cfg := { mode = "duel", char = "kaykit-knight", weapon = "sword", map = "fort", diff = "med", gfx = "med" }
var last_tap := { code = 0, t = 0 }
var rmb := false
var fkey := false
var hud := {}
var menu: Control
var pause: Control
var msg_t := 0.0
var hitstop := 0.0
var slowmo := 0.0
var in_match := false
var steps := {}
var cam_y := 0.0
var vm: ViewModel           # tay cầm góc nhìn thứ nhất
var fx: CombatFx
var hurt := 0.0             # viền đỏ khi bị đánh
var hurt_roll := 0.0
var death_head := Basis()   # hướng xương đầu lúc vừa bị hạ gục
var cam_kick := 0.0         # camera giật nhẹ khi đòn mình trúng
var marker_t := 9.0         # dấu trúng ở tâm ngắm
var marker_kill := false
var bench := 0.0           # kiểm tra: chạy N giây rồi in thời gian khung (trung bình, tệ nhất)
var bench_ft: Array = []
var bench_gpu: Array = []
var shot_when := ""
var force_skill := -1.0     # kiểm tra: dùng skill lúc T (nạp đầy khí thế)
var force_die := -1.0       # kiểm tra: người chơi bị hạ gục lúc T         # kiểm tra: chỉ chụp khi người chơi đang ở trạng thái này (vd. parry)

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var i := 0
	while i < a.size():
		match a[i]:
			"--auto": auto = true
			"--map": i += 1; cfg.map = a[i]
			"--weapon": i += 1; cfg.weapon = a[i]
			"--char": i += 1; cfg.char = a[i]
			"--mode": i += 1; cfg.mode = a[i]
			"--diff": i += 1; cfg.diff = a[i]
			"--gfx": i += 1; cfg.gfx = a[i]
			"--shot": i += 1; shot_path = a[i]
			"--at": i += 1; shot_at = Array(a[i].split(",")).map(func(x): return float(x))
			"--when": i += 1; shot_when = a[i]
			"--skill-at": i += 1; force_skill = float(a[i])
			"--die-at": i += 1; force_die = float(a[i])
			"--cam-tilt": i += 1; ViewModel.tilt = float(a[i])
			"--voxel-weapons": WeaponModel.voxel = true
			"--fp-arms": i += 1; ViewModel.block_arms = a[i]   # all | two | spear | off (tay khối góc nhìn thứ nhất)
			"--fists": i += 1; ViewModel.fist_style = a[i]   # psx | block (bàn tay có ngón / nắm tay khối)
			"--arms": i += 1; ViewModel.arm_style = a[i]   # cube | finger (tay khối vuông / tay hai đoạn + bàn tay có ngón)
			"--hands": i += 1; ViewModel.hand_model = a[i]   # quat | psx (găng hoạt hình bốn ngón liền / tay có ngón)
			"--bench": i += 1; bench = float(a[i])
		i += 1
	process_mode = Node.PROCESS_MODE_ALWAYS # Esc vẫn nhận khi tạm dừng
	world = World.new(); add_child(world); world.quality = cfg.gfx
	sfx = Sfx.new(); add_child(sfx)
	fx = CombatFx.new(); add_child(fx)
	cam = Camera3D.new(); cam.fov = 85; cam.near = .03; add_child(cam)
	_build_hud()
	_build_menu()
	if auto: _start(7)
	else:
		_show_menu(true)
		if shot_path != "": # chụp menu
			for k in 30: await get_tree().process_frame
			get_viewport().get_texture().get_image().save_png(shot_path); get_tree().quit()

# ------------------------------------------------------------------ trận
func _start(seed: int) -> void:
	for v in views: v.queue_free()
	views.clear()
	sim = Sim.new(seed, cfg.map); sim.diff = cfg.diff
	var entries := [{ name = "Bạn", weapon = cfg.weapon, character = cfg.char, human = not auto }]
	var chars: Array = Data.characters.keys().filter(func(c): return c != cfg.char); var weps := Data.weapons.keys()
	var rng := RandomNumberGenerator.new(); rng.seed = seed
	for k in (3 if cfg.mode == "ffa" else 1):
		var c: String = "kaykit-barbarian" if auto and cfg.mode != "ffa" else chars[rng.randi() % chars.size()]
		var w: String = "sword" if auto and cfg.mode != "ffa" else weps[rng.randi() % weps.size()]
		entries.append({ name = Data.character(c).name, weapon = w, character = c })
	sim.setup(entries)
	sim.no_damage = cfg.mode == "train"
	me = sim.fighters[0]
	world.build_map(Data.maps[cfg.map])
	for f in sim.fighters:
		var v := FighterView.new(); add_child(v); v.setup(f); views.append(v)
	views[0].make_first_person()
	if vm: vm.queue_free()
	vm = ViewModel.new(); cam.add_child(vm); vm.setup(me)
	sim.start_match()
	pitch = 0; steps.clear(); cam_y = me.pos.y + 1.5
	in_match = true
	hud.root.visible = true
	_score()
	if not auto: Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _foe():
	var best = null; var bd := 1e9
	for f in sim.fighters:
		if f == me or f.state == "dead": continue
		var d: float = Vector2(f.pos.x - me.pos.x, f.pos.z - me.pos.z).length()
		if d < bd: bd = d; best = f
	return best if best else sim.fighters[1]

# ------------------------------------------------------------------ điều khiển
func _input(e: InputEvent) -> void:
	if auto or not in_match: return
	if e is InputEventKey and e.pressed and not e.echo and e.physical_keycode == KEY_ESCAPE:
		_set_paused(not get_tree().paused); return
	if get_tree().paused: return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		me.yaw -= e.relative.x * .0022
		pitch = clampf(pitch - e.relative.y * .0022, -1.2, 1.2)
	elif e is InputEventMouseButton:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			if e.pressed: Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			return
		if e.pressed:
			match e.button_index:
				MOUSE_BUTTON_LEFT: sim.start_attack(me, "slash")
				MOUSE_BUTTON_RIGHT: rmb = true; sim.parry_press(me)
				MOUSE_BUTTON_WHEEL_UP: sim.start_attack(me, "over")
				MOUSE_BUTTON_WHEEL_DOWN: sim.start_attack(me, "stab")
		elif e.button_index == MOUSE_BUTTON_RIGHT:
			rmb = false
			if not fkey: sim.parry_release(me)
	elif e is InputEventKey:
		var k: Key = e.physical_keycode
		if e.pressed and not e.echo:
			match k:
				KEY_E: sim.start_attack(me, "stab")
				KEY_R: sim.start_attack(me, "over")
				KEY_Q: sim.feint(me)
				KEY_T: # mức nghiêng camera khi chém: 100% → 50% → tắt
					ViewModel.tilt = 0.5 if ViewModel.tilt > .75 else 0.0 if ViewModel.tilt > .25 else 1.0
					_say("Nghiêng camera khi chém: %d%%" % roundi(ViewModel.tilt * 100))
				KEY_SPACE: sim.jump(me)
				KEY_F: fkey = true; sim.parry_press(me)
				KEY_V: sim.use_skill(me, -1 if Input.is_physical_key_pressed(KEY_A) else 1 if Input.is_physical_key_pressed(KEY_D) else 0)
				KEY_ENTER: if sim.phase == "matchEnd": _start(int(Time.get_unix_time_from_system()))
				KEY_A, KEY_D:
					var t := Time.get_ticks_msec()
					if last_tap.code == k and t - last_tap.t < DBL_TAP_MS: sim.dodge(me, -1 if k == KEY_A else 1); last_tap.code = 0
					else: last_tap = { code = k, t = t }
		elif not e.pressed and k == KEY_F:
			fkey = false
			if not rmb: sim.parry_release(me)

func _read_move() -> void:
	if auto: return
	var fwd := 0.0; var side := 0.0
	if not get_tree().paused:
		if Input.is_physical_key_pressed(KEY_W): fwd += 1
		if Input.is_physical_key_pressed(KEY_S): fwd -= 1
		if Input.is_physical_key_pressed(KEY_D): side += 1
		if Input.is_physical_key_pressed(KEY_A): side -= 1
	me.input = { fwd = fwd, side = side, sprint = Input.is_physical_key_pressed(KEY_SHIFT) }

# ------------------------------------------------------------------ vòng lặp
func _process(dt: float) -> void:
	if not in_match or get_tree().paused: return
	if bench > 0:
		if bench_ft.is_empty(): RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
		bench_gpu.append(RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid()))
		bench_ft.append(dt * 1000)
		if dt > .025 and bench_ft.size() > 30: print("chậm %.0f ms lúc %.2f s, sự kiện gần nhất: %s" % [dt * 1000, sim.now, last_ev])
		if sim.now >= bench:
			var ft := bench_ft.slice(30); ft.sort()
			var avg: float = ft.reduce(func(a, b): return a + b, 0.0) / ft.size()
			var g := bench_gpu.slice(30).filter(func(x): return x > 0 and x < 1000); g.sort()
			print("card đồ hoạ: trung bình %.1f ms, 95%% %.1f ms, tệ nhất %.1f ms" % [g.reduce(func(a, b): return a + b, 0.0) / g.size(), g[int(g.size() * .95)], g[-1]])
			print("khung: trung bình %.1f ms, 99%% %.1f ms, tệ nhất %.1f ms, %d khung > 25 ms" % [avg, ft[int(ft.size() * .99)], ft[-1], ft.filter(func(x): return x > 25).size()])
			get_tree().quit()
	dt = minf(dt, .1)
	if shot_path != "": dt = 1.0 / 60 # chụp ảnh: chạy đúng nhịp lõi, không phụ thuộc tốc độ máy
	_read_move()
	if hitstop > 0: hitstop -= dt; dt *= .15 # khựng một nhịp khi trúng đòn nặng
	# chậm hình: Engine.time_scale làm chậm cả lõi lẫn hoạt ảnh và thân vật lý; đếm ngược theo thời gian thật
	if slowmo > 0:
		slowmo -= dt / maxf(Engine.time_scale, .1)
		Engine.time_scale = .3 if slowmo > .25 else lerpf(1, .3, maxf(slowmo, 0) / .25)
	else: Engine.time_scale = 1.0
	acc += dt
	while acc >= 1.0 / 60:
		acc -= 1.0 / 60
		if force_skill > 0 and sim.now >= force_skill and sim.phase == "fight":
			me.mom = 100; me.state = "idle"; sim.use_skill(me, 1); force_skill = -1
		if force_die > 0 and sim.now >= force_die and sim.phase == "fight" and me.state != "dead":
			var fo = _foe(); fo.atk_type = "slash"; sim._kill(me, fo); force_die = -1
		sim.step(1.0 / 60)
		for e in sim.drain(): _on_event(e)
	if auto: pitch = lerpf(pitch, -.1, .1)
	for v in views: v.update(dt)
	vm.update(dt, me.yaw, pitch)
	_footsteps()
	_camera(dt)
	_update_hud(dt)
	if shot_path != "" and shot_i < shot_at.size() and sim.now >= shot_at[shot_i] and (shot_when == "" or me.state == shot_when or sim.now > shot_at[shot_i] + 20):
		var path := shot_path.replace(".png", "_%d.png" % shot_i) if shot_at.size() > 1 else shot_path
		shot_i += 1
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(path)
		var fo = _foe()
		print("đã chụp ", path, " lúc ", snappedf(sim.now, .01), " s, ", me.state, "/", me.atk_type, " — ", fo.state, "/", fo.atk_type, " · ", Engine.get_frames_per_second(), " khung/giây")
		if shot_i >= shot_at.size(): get_tree().quit()

func _camera(dt: float) -> void:
	var v: FighterView = views[0]
	shake = maxf(0, shake - dt * 3)
	var jitter := Vector3(randf() - .5, randf() - .5, 0) * shake * .08
	var eye: Vector3 = v.eye_pos() if not v.ragdolling else cam.position
	if not v.ragdolling:
		# lên bậc: mắt đi lên mượt thay vì giật
		cam_y = lerpf(cam_y, eye.y, 1 - exp(-14 * dt)) if absf(cam_y - eye.y) < 1.5 else eye.y
		eye.y = cam_y
		eye += Vector3(-sin(me.yaw), 0, -cos(me.yaw)) * .06 + Vector3(0, .02, 0)
	cam.position = eye + jitter
	hurt_roll = lerpf(hurt_roll, 0, 1 - exp(-6 * dt)); cam_kick = lerpf(cam_kick, 0, 1 - exp(-12 * dt))
	cam_kick += vm.cam_kick_once; vm.cam_kick_once = 0
	cam.rotation = Vector3(pitch + cam_kick + vm.cam_rot.x, me.yaw + vm.cam_rot.y, hurt_roll + vm.cam_rot.z)
	cam.position += cam.basis * vm.cam_pos
	cam.fov = 85 + vm.fov_add
	if me.state == "dead":
		# bị hạ gục: camera bám theo đầu đang ngã (xoay của xương đầu so với lúc vừa chết), mắt hạ sát đất
		if death_head == Basis(): death_head = v.head_basis()
		# chỉ bám ~40% độ xoay của đầu (bám hết thì ngã ngửa là nhìn thẳng lên trời, lật ngang), giới hạn ~35°
		var tq := (v.head_basis() * death_head.inverse()).get_rotation_quaternion()
		var ang := minf(tq.get_angle() * .4, .6)
		var k := clampf(me.dead_t / .3, 0, 1)
		if tq.get_angle() > .001: cam.basis = Basis(Quaternion(tq.get_axis().normalized(), ang * k)) * cam.basis
		cam.position = cam.position.lerp(me.pos + Vector3(0, .3, 0) + (cam.position - me.pos) * Vector3(1, 0, 1), clampf((me.dead_t - .4) / 1.2, 0, 1) * .3)
	else: death_head = Basis()
	hud.dark.color.a = clampf((me.dead_t - .7) / 1.6, 0, .55) if me.state == "dead" else 0.0

func _footsteps() -> void:
	for f in sim.fighters:
		if f.state == "dead" or f.vel.y != 0: steps[f.id] = f.walk; continue
		var last: float = steps.get(f.id, f.walk)
		if f.walk < last: steps[f.id] = f.walk; continue
		if f.walk - last >= 1.1:
			steps[f.id] = f.walk
			var d: float = 0.0 if f == me else Vector2(f.pos.x - me.pos.x, f.pos.z - me.pos.z).length()
			if d < 18: sfx.step((.22 if f == me else .3) / (1 + d / 4))

# ------------------------------------------------------------------ sự kiện: tiếng, hiệu ứng, chữ
func _is_me(id) -> bool: return id == me.id

func _view(id) -> FighterView: return views[sim.fighters.find(sim.by_id(id))]
func _chest(f) -> Vector3: return f.pos + Vector3(0, 1.05, 0)
func _dir(att, def) -> Vector3: return Vector3(def.pos.x - att.pos.x, 0, def.pos.z - att.pos.z).normalized()

## Điểm chạm thật: chỗ trên lưỡi kẻ đánh gần ngực người bị đánh nhất.
func _contact(e: Dictionary) -> Vector3:
	var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
	var p := _view(e.att).blade_point_near(_chest(d))
	if p.distance_to(_chest(d)) > 1.2: p = _chest(d) - _dir(a, d) * .3 # lưỡi đã đi quá xa (đòn trúng đầu khung): lấy mép thân
	return p

## Hướng lưỡi đi lúc chạm (máu phun theo hướng này).
func _swing_dir(e: Dictionary) -> Vector3:
	var v := _view(e.att).tip_vel
	var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
	return (v.normalized() * .7 + _dir(a, d) * .5).normalized() if v.length() > 1 else _dir(a, d)

var last_ev: Array = []
func _on_event(e: Dictionary) -> void:
	if bench > 0:
		last_ev.append(e.k); if last_ev.size() > 4: last_ev.pop_front()
		var t0 := Time.get_ticks_usec(); _on_event2(e)
		var us := Time.get_ticks_usec() - t0
		if us > 4000: print("sự kiện %s tốn %.1f ms" % [e.k, us / 1000.0])
		return
	_on_event2(e)

func _on_event2(e: Dictionary) -> void:
	match e.k:
		"swing", "morph": sfx.tell(e.type, not _is_me(e.f))
		"release": sfx.whoosh(e.heavy, not _is_me(e.f))
		"feint":
			sfx.feint()
			if _is_me(e.f) and e.baited: _say("Nhử trúng")
		"dodge": sfx.dodge(not _is_me(e.f)); fx.dust(sim.by_id(e.f).pos, 6)
		"land": fx.dust(sim.by_id(e.f).pos, 5)
		"skill":
			sfx.skill(e.s, not _is_me(e.f))
			if _is_me(e.f): _say(Data.J.skill[e.s].name)
			else: _say("%s: %s" % [sim.by_id(e.f).name, Data.J.skill[e.s].name], .8)
		"skillFail": if _is_me(e.f): _say("Chưa đủ khí thế")
		"noStamina": if _is_me(e.f): _say("Hết thể lực")
		"hit":
			var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
			var heavy: bool = e.type == "over" or e.dmg >= 30
			sfx.hit()
			var at := _contact(e)
			fx.blood_hit(at, _swing_dir(e), e.dmg, not _is_me(e.att))
			_view(e.def).react("heavy" if heavy else "hit", _dir(a, d), e.dmg / 25.0)
			if e.dmg > 0 and not _is_me(e.def):
				fx.number(d.pos + Vector3(0, 1.85, 0), str(roundi(e.dmg)), Color(1, .62, .25) if heavy else Color(1, 1, 1), 1.25 if heavy else 1.0)
			if e.dmg > 0 and randf() < .5: fx.pool(Vector3(d.pos.x, d.pos.y, d.pos.z) + _dir(a, d) * .3, .35 + e.dmg / 80.0)
			hitstop = maxf(hitstop, .035 + e.dmg / 700.0 + (.03 if heavy else 0.0)) # khựng theo độ nặng
			if _is_me(e.def):
				shake = maxf(shake, .7 + e.dmg / 50.0); hurt = 1.0; vm.kick("hit"); _hurt_from(a)
			elif _is_me(e.att):
				marker_t = 0; marker_kill = false; cam_kick = .018 + e.dmg / 2500.0; vm.kick("connect")
		"backstab":
			sfx.break_guard(); hitstop = .1
			fx.number(sim.by_id(e.def).pos + Vector3(0, 2.25, 0), "ĐÂM LƯNG", Color(1, .3, .25), .8)
			if _is_me(e.att): _say("Đâm lưng!")
		"kick":
			var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
			_view(e.def).react("hit" if e.broke else "block", _dir(a, d), 1.2)
			if e.broke: sfx.break_guard(); fx.sparks(_chest(d), -_dir(a, d), true); fx.number(d.pos + Vector3(0, 2.1, 0), "VỠ THẾ", Color(1, .55, .2), .8)
			else: sfx.thud()
			if _is_me(e.def): _say("Bị đạp vỡ thế" if e.broke else "Bị đạp lùi"); vm.kick("hit"); shake = maxf(shake, .5)
			elif _is_me(e.att) and e.broke: _say("Đạp vỡ thế")
		"block", "perfect", "counter", "stanceCounter":
			var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
			var strong: bool = e.k != "block"
			var at := _view(e.def).blade_point_near(_view(e.att).blade_ends()[1] if _view(e.att).blade_ends().size() else _chest(d))
			if at.distance_to(_chest(d)) > 1.3: at = (_chest(a) + _chest(d)) / 2
			fx.sparks(at, -_dir(a, d) + Vector3(0, .4, 0), strong)
			if strong: sfx.clang(true); hitstop = maxf(hitstop, .07)
			else: sfx.block(); hitstop = maxf(hitstop, .03)
			_view(e.def).react("block", _dir(a, d), 1.0)
			if strong: _view(e.att).react("bounce", -_dir(a, d), 1.0)
			var label: String = { "block": "Chặn", "perfect": "Đỡ chuẩn!", "counter": "Phản đòn!", "stanceCounter": "Thế phản!" }[e.k]
			var col: Color = { "block": Color(.8, .85, .9), "perfect": Color(1, .85, .3), "counter": Color(.55, .85, 1), "stanceCounter": Color(.55, .85, 1) }[e.k]
			if not _is_me(e.def): fx.number(d.pos + Vector3(0, 2.0, 0), label, col, .7)
			if _is_me(e.def):
				vm.kick("block" if e.k == "block" else "perfect")
				if strong: _say(label)
			elif _is_me(e.att):
				if strong: vm.kick("bounced"); _say("Bị phản đòn" if e.k != "perfect" else "Bị đỡ chuẩn"); shake = maxf(shake, .3)
				else: vm.kick("block")
		"guardBreak":
			sfx.break_guard()
			var d: Sim.Fighter = sim.by_id(e.def)
			if not _is_me(e.def): fx.number(d.pos + Vector3(0, 2.2, 0), "VỠ THẾ ĐỠ", Color(1, .55, .2), .8)
			else: _say("Vỡ thế đỡ!")
		"dodgeOut":
			var d: Sim.Fighter = sim.by_id(e.def)
			var txt: String = "Nhảy qua" if e.get("how") == "jump" else "Lướt qua" if e.get("how") == "dash" else "Lách"
			if _is_me(e.def): _say(txt)
			else: fx.number(d.pos + Vector3(0, 2.0, 0), txt, Color(.75, 1, .75), .65)
		"whiff": if _is_me(e.att): pass
		"interrupt": if _is_me(e.att): _say("Ngắt đòn")
		"fall": if _is_me(e.f): _say("Ngã khỏi bệ")
		"countdown":
			_say(str(e.n), 1.0); sfx.tick()
			if e.n == 3 and sim.round_n == 1: fx.warm(cam)
		"fight": _say("Hiệp %d" % e.round, .8); sfx.bell()
		"roundStart": _score(); fx.clear()
		"kill":
			sfx.boom()
			var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
			var dir := _dir(a, d)
			var side := Vector3(-dir.z, 0, dir.x) * (1.0 if e.type == "slash" else 0.0)
			_view(e.def).dead_push = dir * (5.0 if e.type == "over" else 3.6) + side * 2.0 + Vector3(0, -1.5 if e.type == "over" else .1, 0)
			if not _is_me(e.def): fx.blood_hit(_chest(d), dir, 45) # chính mình: mảnh máu bay sát ống kính trông như khối to
			fx.pool(d.pos + dir * .6, 1.3)
			if not _is_me(e.def): fx.number(d.pos + Vector3(0, 2.3, 0), "HẠ GỤC", Color(1, .25, .2), 1.1)
			if _is_me(e.att): _say("Hạ gục %s!" % d.name, 1.6); marker_t = 0; marker_kill = true
			elif _is_me(e.def): _say("Bị %s hạ gục" % a.name, 2.0)
			# chậm hình ở nhát kết thúc hiệp, hoặc khi chính mình hạ gục / bị hạ gục
			if _is_me(e.att) or _is_me(e.def) or sim.phase == "roundEnd": slowmo = .9
		"roundEnd": _score()
		"matchEnd":
			_say(("THẮNG TRẬN" if _is_me(e.winner) else "THUA TRẬN") + "\nEnter: đấu lại · Esc: menu", 99.0)

## Bị đánh: camera nghiêng về phía bị đánh, viền đỏ.
func _hurt_from(a) -> void:
	var r := Sim.rel_angle(me, a.pos)
	hurt_roll = clampf(-r.ang, -1, 1) * .06

# ------------------------------------------------------------------ HUD, menu
func _bar(parent: Control, col: Color, pos: Vector2, w: float, h := 14) -> ProgressBar:
	var b := ProgressBar.new(); b.show_percentage = false; b.position = pos; b.size = Vector2(w, h); b.max_value = 100; b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var bg := StyleBoxFlat.new(); bg.bg_color = Color(0, 0, 0, .45); bg.set_corner_radius_all(3)
	var fg := StyleBoxFlat.new(); fg.bg_color = col; fg.set_corner_radius_all(3)
	b.add_theme_stylebox_override("background", bg); b.add_theme_stylebox_override("fill", fg)
	parent.add_child(b); return b

func _label(parent: Control, size: int, pos: Vector2, w: float, align := HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l := Label.new(); l.position = pos; l.size = Vector2(w, size * 1.6); l.horizontal_alignment = align; l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.add_theme_font_size_override("font_size", size); l.add_theme_color_override("font_outline_color", Color(0, 0, 0, .8)); l.add_theme_constant_override("outline_size", 6)
	parent.add_child(l); return l

func _anchor(parent: Control, preset: int) -> Control:
	var c := Control.new(); c.set_anchors_preset(preset); c.mouse_filter = Control.MOUSE_FILTER_IGNORE; parent.add_child(c); return c

func _build_hud() -> void:
	var cl := CanvasLayer.new(); add_child(cl)
	var root := Control.new(); root.set_anchors_preset(Control.PRESET_FULL_RECT); root.mouse_filter = Control.MOUSE_FILTER_IGNORE; cl.add_child(root)
	hud.root = root; root.visible = false
	hud.me_name = _label(root, 18, Vector2(24, 16), 420)
	hud.me_hp = _bar(root, Color(.78, .18, .16), Vector2(24, 46), 300)
	hud.me_st = _bar(root, Color(.85, .72, .25), Vector2(24, 64), 300, 10)
	hud.me_mom = _bar(root, Color(.55, .4, .95), Vector2(24, 78), 300, 8)
	hud.skill = _label(root, 14, Vector2(24, 88), 400)
	var right := _anchor(root, Control.PRESET_TOP_RIGHT)
	hud.foe_name = _label(right, 18, Vector2(-424, 16), 400, HORIZONTAL_ALIGNMENT_RIGHT)
	hud.foe_hp = _bar(right, Color(.78, .18, .16), Vector2(-324, 46), 300)
	hud.foe_st = _bar(right, Color(.85, .72, .25), Vector2(-324, 64), 300, 10)
	hud.foe_atk = _label(right, 18, Vector2(-384, 78), 360, HORIZONTAL_ALIGNMENT_RIGHT)
	var top := _anchor(root, Control.PRESET_CENTER_TOP)
	hud.round = _label(top, 20, Vector2(-300, 14), 600, HORIZONTAL_ALIGNMENT_CENTER)
	var mid := _anchor(root, Control.PRESET_CENTER)
	hud.msg = _label(mid, 34, Vector2(-400, 60), 800, HORIZONTAL_ALIGNMENT_CENTER)
	# dựng sẵn glyph tiếng Việt có dấu ở cỡ chữ thông báo (lần đầu hiện "Hạ gục …" mới dựng thì khựng ~30 ms)
	var vn := "aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợuùúủũụưừứửữựyỳýỷỹỵđ"
	hud.msg.text = vn + vn.to_upper() + " !?:·0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
	hud.msg.modulate.a = 0.01
	# dấu trúng: bốn vạch chéo quanh tâm ngắm
	hud.marker = []
	for i in 4:
		var holder := Control.new(); holder.mouse_filter = Control.MOUSE_FILTER_IGNORE; holder.rotation = PI / 4 + i * PI / 2; mid.add_child(holder)
		var m := ColorRect.new(); m.mouse_filter = Control.MOUSE_FILTER_IGNORE; m.size = Vector2(12, 3); m.position = Vector2(7, -1.5); m.visible = false
		holder.add_child(m); hud.marker.append(m)
	# viền đỏ khi bị đánh
	var vg := TextureRect.new(); vg.mouse_filter = Control.MOUSE_FILTER_IGNORE; vg.set_anchors_preset(Control.PRESET_FULL_RECT)
	var gt := GradientTexture2D.new(); gt.fill = GradientTexture2D.FILL_RADIAL; gt.fill_from = Vector2(.5, .5); gt.fill_to = Vector2(1.05, .5)
	var gr := Gradient.new(); gr.set_color(0, Color(.6, 0, 0, 0)); gr.set_color(1, Color(.6, 0, 0, .75)); gr.add_point(.55, Color(.6, 0, 0, 0)); gt.gradient = gr
	vg.texture = gt; vg.stretch_mode = TextureRect.STRETCH_SCALE; vg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; vg.modulate.a = 0
	root.add_child(vg); root.move_child(vg, 0); hud.vignette = vg
	# tối dần khi bị hạ gục
	var dk := ColorRect.new(); dk.mouse_filter = Control.MOUSE_FILTER_IGNORE; dk.set_anchors_preset(Control.PRESET_FULL_RECT); dk.color = Color(0, 0, 0, 0)
	root.add_child(dk); root.move_child(dk, 1); hud.dark = dk
	var dot := ColorRect.new(); dot.mouse_filter = Control.MOUSE_FILTER_IGNORE; dot.color = Color(1, 1, 1, .8); dot.size = Vector2(4, 4); dot.position = Vector2(-2, -2); mid.add_child(dot); hud.dot = dot
	var bottom := _anchor(root, Control.PRESET_BOTTOM_LEFT)
	hud.help = _label(bottom, 14, Vector2(24, -40), 1400)
	hud.help.text = "Chuột trái chém · E đâm · R đập · chuột phải / F đỡ · Q nhử · Space nhảy · bấm đúp A/D lách · V skill · Esc tạm dừng"
	hud.help.modulate = Color(1, 1, 1, .7)
	pause = _panel(cl, "Tạm dừng")
	var vb: VBoxContainer = pause.get_meta("box")
	_button(vb, "Tiếp tục", func(): _set_paused(false))
	_button(vb, "Đấu lại", func(): _set_paused(false); _start(int(Time.get_unix_time_from_system())))
	_button(vb, "Về menu", func(): _set_paused(false); _show_menu(true))
	_button(vb, "Thoát game", func(): get_tree().quit())
	pause.visible = false

func _panel(parent: Node, title: String) -> Control:
	var bg := ColorRect.new(); bg.color = Color(.04, .05, .08, .5); bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.process_mode = Node.PROCESS_MODE_ALWAYS; parent.add_child(bg)
	var c := CenterContainer.new(); c.set_anchors_preset(Control.PRESET_FULL_RECT); bg.add_child(c)
	var vb := VBoxContainer.new(); vb.custom_minimum_size = Vector2(460, 0); vb.add_theme_constant_override("separation", 10); c.add_child(vb)
	var t := Label.new(); t.text = title; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; t.add_theme_font_size_override("font_size", 40); vb.add_child(t)
	bg.set_meta("box", vb)
	return bg

func _button(parent: Control, text: String, cb: Callable) -> Button:
	var b := Button.new(); b.text = text; b.add_theme_font_size_override("font_size", 20); b.custom_minimum_size = Vector2(0, 42)
	b.pressed.connect(cb); parent.add_child(b); return b

func _option(parent: Control, label: String, items: Array, current: String, cb: Callable) -> OptionButton:
	var h := HBoxContainer.new(); parent.add_child(h)
	var l := Label.new(); l.text = label; l.custom_minimum_size = Vector2(130, 0); l.add_theme_font_size_override("font_size", 18); h.add_child(l)
	var o := OptionButton.new(); o.size_flags_horizontal = Control.SIZE_EXPAND_FILL; o.add_theme_font_size_override("font_size", 18)
	for it in items: o.add_item(it[1]); o.set_item_metadata(o.item_count - 1, it[0])
	for i in o.item_count: if o.get_item_metadata(i) == current: o.select(i)
	o.item_selected.connect(func(i): cb.call(o.get_item_metadata(i)); _menu_info())
	h.add_child(o); return o

func _sorted(d: Dictionary) -> Array:
	var v := d.values(); v.sort_custom(func(a, b): return a.get("order", 0) < b.get("order", 0))
	return v.map(func(x): return [x.id, x.name])

func _build_menu() -> void:
	var cl := CanvasLayer.new(); add_child(cl)
	menu = _panel(cl, "Đấu Trường Khối")
	var vb: VBoxContainer = menu.get_meta("box")
	vb.custom_minimum_size = Vector2(560, 0)
	_option(vb, "Chế độ", MODES.keys().map(func(k): return [k, MODES[k]]), cfg.mode, func(v): cfg.mode = v)
	_option(vb, "Nhân vật", _sorted(Data.characters), cfg.char, func(v): cfg.char = v)
	_option(vb, "Vũ khí", _sorted(Data.weapons), cfg.weapon, func(v): cfg.weapon = v)
	_option(vb, "Map", _sorted(Data.maps), cfg.map, func(v): cfg.map = v)
	_option(vb, "Bot", ["easy", "med", "hard"].map(func(k): return [k, Data.J.botCfg[k].name]), cfg.diff, func(v): cfg.diff = v)
	_option(vb, "Đồ hoạ", [["high", "Cao (máy mạnh)"], ["med", "Vừa"], ["low", "Thấp (máy yếu)"]], cfg.gfx, func(v): cfg.gfx = v; world.quality = v; world.build_map(Data.maps[cfg.map]))
	var info := Label.new(); info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; info.add_theme_font_size_override("font_size", 16); info.modulate = Color(1, 1, 1, .8)
	vb.add_child(info); menu.set_meta("info", info)
	_button(vb, "Vào trận", func(): _show_menu(false); _start(int(Time.get_unix_time_from_system())))
	_button(vb, "Thoát game", func(): get_tree().quit())
	_menu_info()
	menu.visible = false

func _menu_info() -> void:
	var c: Dictionary = Data.character(cfg.char); var w: Dictionary = Data.weapon(cfg.weapon)
	var sk: Dictionary = Data.J.skill[c.skill]; var pa: Dictionary = Data.J.passive[c.passive]
	(menu.get_meta("info") as Label).text = "%s — skill %s: %s (%d khí thế). Nội tại %s: %s.\n%s — %s.\nMap: %s." % [
		c.name, sk.name, sk.desc, sk.cost, pa.name, pa.desc, w.name, w.get("desc", ""), Data.maps[cfg.map].visual.desc]

func _show_menu(v: bool) -> void:
	menu.visible = v
	if v:
		in_match = false; hud.root.visible = false; Engine.time_scale = 1
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		for x in views: x.queue_free()
		views.clear()
		if vm: vm.queue_free(); vm = null
		world.build_map(Data.maps[cfg.map])
		cam.rotation = Vector3.ZERO
		cam.look_at_from_position(Vector3(13, 8, 13), Vector3.ZERO)

func _set_paused(v: bool) -> void:
	get_tree().paused = v; pause.visible = v
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if v else Input.MOUSE_MODE_CAPTURED

func _score() -> void:
	if not sim: return
	if cfg.mode == "train": hud.round.text = "Phòng tập — đòn không trừ máu"; return
	if sim.fighters.size() == 2:
		hud.round.text = "Hiệp %d — %d : %d" % [sim.round_n, me.wins, sim.fighters[1].wins]
	else:
		var parts := sim.fighters.map(func(f): return "%s %d" % ["Bạn" if f == me else f.name, f.wins])
		hud.round.text = "Hiệp %d — %s" % [sim.round_n, " · ".join(parts)]

func _say(t: String, dur := 1.1) -> void:
	if t == "": return
	hud.msg.text = t; msg_t = dur

func _update_hud(dt: float) -> void:
	var foe = _foe()
	var c: Dictionary = Data.character(me.character)
	hud.me_name.text = "Bạn — %s, %s" % [c.name, me.weapon.name]
	hud.me_hp.value = me.hp; hud.me_st.value = me.st; hud.me_mom.value = me.mom
	var sk: Dictionary = Data.J.skill[c.skill]
	hud.skill.text = "V: %s (%d/%d)%s" % [sk.name, int(me.mom), sk.cost, "  — sẵn sàng" if me.mom >= sk.cost else ""]
	hud.foe_name.text = "%s (%s)" % [foe.name, Data.J.botCfg[sim.diff].name]
	hud.foe_hp.value = foe.hp; hud.foe_st.value = foe.st
	# tên đòn đối thủ đang lấy đà (phụ trợ cho hình và tiếng), màu như vệt lưỡi
	if foe.state == "windup" and foe.atk_type:
		hud.foe_atk.text = TYPE_NAME[foe.atk_type] + ("  (đổi đòn)" if foe.morphed else "")
		hud.foe_atk.modulate = FighterView.TYPE_COL[foe.atk_type]
	else: hud.foe_atk.text = ""
	msg_t -= dt; hud.msg.modulate.a = clampf(msg_t * 3, 0, 1)
	hurt = maxf(0, hurt - dt * 1.8); hud.vignette.modulate.a = maxf(.003, hurt * .9 + (1 - me.hp / 100.0) * .25 * (1 if me.state != "dead" else 0)) # luôn vẽ (không dịch shader lúc bị đánh lần đầu)
	marker_t += dt
	for m in hud.marker:
		m.visible = marker_t < .28
		m.color = Color(1, .25, .2) if marker_kill else Color(1, 1, 1)
		m.position = Vector2(7 + marker_t * 20, -1.5) # nở ra
	hud.dot.visible = marker_t >= .28
