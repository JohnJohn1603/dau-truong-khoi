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
var cfg := { mode = "duel", char = "kaykit-knight", weapon = "sword", map = "fort", diff = "med" }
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
			"--shot": i += 1; shot_path = a[i]
			"--at": i += 1; shot_at = Array(a[i].split(",")).map(func(x): return float(x))
		i += 1
	process_mode = Node.PROCESS_MODE_ALWAYS # Esc vẫn nhận khi tạm dừng
	world = World.new(); add_child(world)
	sfx = Sfx.new(); add_child(sfx)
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
	views[0].set_head_visible(false)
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
		sim.step(1.0 / 60)
		for e in sim.drain(): _on_event(e)
	if auto: pitch = lerpf(pitch, -.1, .1)
	views[0].pose.pitch = pitch
	for v in views: v.update(dt)
	_footsteps()
	_camera(dt)
	_update_hud(dt)
	if shot_path != "" and shot_i < shot_at.size() and sim.now >= shot_at[shot_i]:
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
		eye += Vector3(-sin(me.yaw), 0, -cos(me.yaw)) * .18 + Vector3(0, .04, 0)
	if me.state == "dead":
		# bị hạ gục: mắt rơi xuống sát đất, nghiêng đầu
		eye = eye.lerp(me.pos + Vector3(0, .35, 0), clampf(me.dead_t / .8, 0, 1) * .25)
	cam.position = eye + jitter
	var roll := clampf(me.dead_t / .8, 0, 1) * .5 if me.state == "dead" else 0.0
	cam.rotation = Vector3(pitch, me.yaw, roll)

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

func _on_event(e: Dictionary) -> void:
	match e.k:
		"swing", "morph": sfx.tell(e.type, not _is_me(e.f))
		"release": sfx.whoosh(e.heavy, not _is_me(e.f))
		"feint":
			sfx.feint()
			if _is_me(e.f) and e.baited: _say("Nhử trúng")
		"dodge": sfx.dodge(not _is_me(e.f)); _dust(sim.by_id(e.f).pos)
		"land": _dust(sim.by_id(e.f).pos)
		"skill":
			sfx.skill(e.s, not _is_me(e.f))
			if _is_me(e.f): _say(Data.J.skill[e.s].name)
			else: _say("%s: %s" % [sim.by_id(e.f).name, Data.J.skill[e.s].name], .8)
		"skillFail": if _is_me(e.f): _say("Chưa đủ khí thế")
		"noStamina": if _is_me(e.f): _say("Hết thể lực")
		"hit":
			var d: Sim.Fighter = sim.by_id(e.def)
			sfx.hit()
			_burst(d.pos + Vector3(0, 1.2, 0), Color(.6, .04, .03), 16, 3.0)
			if _is_me(e.def): shake = .9
			if e.type == "over": hitstop = .07
		"backstab":
			sfx.break_guard(); hitstop = .1
			if _is_me(e.att): _say("Đâm lưng!")
		"kick":
			if e.broke: sfx.break_guard(); _burst(_between(e), Color(1, .8, .4), 10, 4.0)
			else: sfx.thud()
			if _is_me(e.def): _say("Bị đạp vỡ thế" if e.broke else "Bị đạp lùi")
			elif _is_me(e.att) and e.broke: _say("Đạp vỡ thế")
		"block": sfx.block(); _burst(_between(e), Color(1, .8, .4), 8, 4.0)
		"perfect":
			sfx.clang(true); _burst(_between(e), Color(1, .95, .7), 22, 6.0); hitstop = .06
			if _is_me(e.def): _say("Đỡ chuẩn!")
		"counter":
			sfx.clang(true); _burst(_between(e), Color(.7, .9, 1), 18, 5.0); hitstop = .06
			if _is_me(e.def): _say("Phản đòn!")
			elif _is_me(e.att): _say("Bị phản đòn")
		"stanceCounter":
			sfx.clang(true); _burst(_between(e), Color(.7, .9, 1), 18, 5.0)
			if _is_me(e.def): _say("Thế phản!")
		"guardBreak":
			sfx.break_guard()
			if _is_me(e.def): _say("Vỡ thế đỡ!")
		"dodgeOut": if _is_me(e.def): _say("Nhảy qua" if e.get("how") == "jump" else "Lướt qua" if e.get("how") == "dash" else "Lách được")
		"interrupt": if _is_me(e.att): _say("Ngắt đòn")
		"fall": if _is_me(e.f): _say("Ngã khỏi bệ")
		"countdown": _say(str(e.n), 1.0); sfx.tick()
		"fight": _say("Hiệp %d" % e.round, .8); sfx.bell()
		"roundStart": _score()
		"kill":
			sfx.boom()
			var a: Sim.Fighter = sim.by_id(e.att); var d: Sim.Fighter = sim.by_id(e.def)
			var dir := Vector3(d.pos.x - a.pos.x, 0, d.pos.z - a.pos.z).normalized()
			var side := Vector3(-dir.z, 0, dir.x) * (1.0 if e.type == "slash" else 0.0)
			views[sim.fighters.find(d)].dead_push = dir * (5.5 if e.type == "over" else 4.0) + side * 2.5 + Vector3(0, -1.5 if e.type == "over" else .1, 0)
			_burst(d.pos + Vector3(0, 1.1, 0), Color(.6, .04, .03), 40, 4.5)
			if _is_me(e.att): _say("Hạ gục %s!" % d.name, 1.6)
			elif _is_me(e.def): _say("Bị %s hạ gục" % a.name, 2.0)
			# chậm hình ở nhát kết thúc hiệp, hoặc khi chính mình hạ gục / bị hạ gục
			if _is_me(e.att) or _is_me(e.def) or sim.phase == "roundEnd": slowmo = .9
		"roundEnd": _score()
		"matchEnd":
			_say(("THẮNG TRẬN" if _is_me(e.winner) else "THUA TRẬN") + "\nEnter: đấu lại · Esc: menu", 99.0)

func _between(e: Dictionary) -> Vector3:
	var a: Sim.Fighter = sim.by_id(e.att); var b: Sim.Fighter = sim.by_id(e.def)
	return (a.pos + b.pos) / 2 + Vector3(0, 1.3, 0)

## Mảnh khối văng ra (máu / tia lửa).
func _burst(at: Vector3, col: Color, n: int, sp: float) -> void:
	var p := GPUParticles3D.new(); p.one_shot = true; p.amount = n; p.lifetime = .7; p.explosiveness = 1
	var pm := ParticleProcessMaterial.new(); pm.direction = Vector3.UP; pm.spread = 80
	pm.initial_velocity_min = sp * .4; pm.initial_velocity_max = sp; pm.gravity = Vector3(0, -12, 0)
	pm.scale_min = .6; pm.scale_max = 1.3
	p.process_material = pm
	var m := StandardMaterial3D.new(); m.albedo_color = col; m.roughness = .4
	if col.r > .9: m.emission_enabled = true; m.emission = col; m.emission_energy_multiplier = 4
	var bm := BoxMesh.new(); bm.size = Vector3(.06, .06, .06); bm.material = m; p.draw_pass_1 = bm
	p.position = at; add_child(p); p.emitting = true
	get_tree().create_timer(1.4, true, false, true).timeout.connect(p.queue_free)

func _dust(at: Vector3) -> void:
	var p := GPUParticles3D.new(); p.one_shot = true; p.amount = 8; p.lifetime = .5; p.explosiveness = .9
	var pm := ParticleProcessMaterial.new(); pm.direction = Vector3.UP; pm.spread = 70; pm.initial_velocity_min = .5; pm.initial_velocity_max = 1.5
	pm.gravity = Vector3(0, -1, 0); pm.scale_min = 1.2; pm.scale_max = 2.2; p.process_material = pm
	var m := StandardMaterial3D.new(); m.albedo_color = Color(.66, .6, .51)
	var bm := BoxMesh.new(); bm.size = Vector3(.07, .07, .07); bm.material = m; p.draw_pass_1 = bm
	p.position = at + Vector3(0, .08, 0); add_child(p); p.emitting = true
	get_tree().create_timer(1.0, true, false, true).timeout.connect(p.queue_free)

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
	var dot := ColorRect.new(); dot.mouse_filter = Control.MOUSE_FILTER_IGNORE; dot.color = Color(1, 1, 1, .8); dot.size = Vector2(4, 4); dot.position = Vector2(-2, -2); mid.add_child(dot)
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
