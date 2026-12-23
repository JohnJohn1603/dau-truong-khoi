# Màn chơi của bản thử: tay đôi với bot trên một map, góc nhìn thứ nhất bằng chính thân nhân vật (đầu ẩn đi),
# phím T đổi sang góc nhìn sau lưng. Phím giống bản web:
#   chuột trái chém ngang, E / lăn xuống đâm, R / lăn lên đập, chuột phải / F đỡ, Q nhử, Space nhảy,
#   bấm đúp A / D lách, Shift chạy nhanh, 1 / 2 / 3 độ khó bot, Enter đấu lại, Esc nhả chuột.
# Chạy tự động để kiểm tra: godot --path godot -- --auto [--map fort] [--shot file.png --at 12.5] [--tp]
extends Node3D

const DBL_TAP_MS := 260

var sim: Sim
var world: World
var views: Array = []
var cam: Camera3D
var me                     # Sim.Fighter của người chơi
var foe
var pitch := 0.0
var third := false
var auto := false
var shot_path := ""
var shot_at: Array = []
var shot_i := 0
var acc := 0.0
var shake := 0.0
var map_id := "fort"
var weapon_id := "sword"
var last_tap := { code = 0, t = 0 }
var rmb := false
var fkey := false
var hud := {}
var msg_t := 0.0
var hitstop := 0.0

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var i := 0
	while i < a.size():
		match a[i]:
			"--auto": auto = true
			"--tp": third = true
			"--map": i += 1; map_id = a[i]
			"--weapon": i += 1; weapon_id = a[i]
			"--shot": i += 1; shot_path = a[i]
			"--at": i += 1; shot_at = Array(a[i].split(",")).map(func(x): return float(x))
		i += 1
	world = World.new(); add_child(world)
	cam = Camera3D.new(); cam.fov = 85; cam.near = .03; add_child(cam)
	_build_hud()
	_new_match(int(Time.get_unix_time_from_system()) if not auto else 7)
	if not auto: Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _new_match(seed: int) -> void:
	for v in views: v.queue_free()
	views.clear()
	var diff := sim.diff if sim else "med"
	sim = Sim.new(seed, map_id); sim.diff = diff
	sim.setup([
		{ name = "Bạn", weapon = weapon_id, character = "kaykit-knight", human = not auto },
		{ name = "Bot", weapon = "sword", character = "kaykit-barbarian" },
	])
	me = sim.fighters[0]; foe = sim.fighters[1]
	world.build_map(Data.maps[map_id])
	for f in sim.fighters:
		var v := FighterView.new(); add_child(v); v.setup(f); views.append(v)
	sim.start_match()
	pitch = 0

# ------------------------------------------------------------------ điều khiển
func _unhandled_input(e: InputEvent) -> void:
	if auto: return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		me.yaw -= e.relative.x * .0022
		pitch = clampf(pitch - e.relative.y * .0022, -1.3, 1.3)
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
				KEY_T: third = not third
				KEY_1: sim.diff = "easy"; _say("Bot: Dễ")
				KEY_2: sim.diff = "med"; _say("Bot: Vừa")
				KEY_3: sim.diff = "hard"; _say("Bot: Khó")
				KEY_ENTER: _new_match(int(Time.get_unix_time_from_system()))
				KEY_ESCAPE: Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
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
	if Input.is_physical_key_pressed(KEY_W): fwd += 1
	if Input.is_physical_key_pressed(KEY_S): fwd -= 1
	if Input.is_physical_key_pressed(KEY_D): side += 1
	if Input.is_physical_key_pressed(KEY_A): side -= 1
	me.input = { fwd = fwd, side = side, sprint = Input.is_physical_key_pressed(KEY_SHIFT) }

# ------------------------------------------------------------------ vòng lặp
func _process(dt: float) -> void:
	dt = minf(dt, .1)
	if shot_path != "": dt = 1.0 / 60 # chụp ảnh: chạy đúng nhịp lõi, không phụ thuộc tốc độ máy
	_read_move()
	if hitstop > 0: hitstop -= dt; dt *= .15 # khựng một nhịp khi trúng đòn nặng
	acc += dt
	while acc >= 1.0 / 60:
		acc -= 1.0 / 60
		sim.step(1.0 / 60)
		for e in sim.drain(): _on_event(e)
	for v in views: v.update(dt)
	_camera(dt)
	_update_hud(dt)
	if shot_path != "" and shot_i < shot_at.size() and sim.now >= shot_at[shot_i]:
		var path := shot_path.replace(".png", "_%d.png" % shot_i) if shot_at.size() > 1 else shot_path
		shot_i += 1
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(path)
		print("đã chụp ", path, " lúc ", snappedf(sim.now, .01), " s, ", me.state, "/", me.atk_type, " — ", foe.state, "/", foe.atk_type, " · ", Engine.get_frames_per_second(), " khung/giây")
		if shot_i >= shot_at.size(): get_tree().quit()

func _camera(dt: float) -> void:
	var v: FighterView = views[0]
	shake = maxf(0, shake - dt * 3)
	var jitter := Vector3(randf() - .5, randf() - .5, 0) * shake * .08
	if auto and not third:
		# tự đấu: nhìn theo hướng nhân vật, hơi cúi về phía đối thủ
		pitch = lerpf(pitch, -.12, .1)
	if third:
		v.set_head_visible(true)
		var back := Vector3(sin(me.yaw), 0, cos(me.yaw))
		var right := Vector3(cos(me.yaw), 0, -sin(me.yaw))
		cam.position = me.pos + Vector3(0, 2.7, 0) + back * 4.3 + right * .8 + jitter
		cam.rotation = Vector3(pitch - .3, me.yaw, 0)
	else:
		v.set_head_visible(false)
		var eye: Vector3 = v.eye_pos()
		if me.state == "dead": eye = eye.lerp(me.pos + Vector3(0, .4, 0), clampf(me.dead_t / .8, 0, 1))
		cam.position = eye + Vector3(-sin(me.yaw), 0, -cos(me.yaw)) * .18 + Vector3(0, .04, 0) + jitter
		cam.rotation = Vector3(pitch, me.yaw, 0)

# ------------------------------------------------------------------ sự kiện: hiệu ứng và chữ
func _on_event(e: Dictionary) -> void:
	match e.k:
		"hit":
			var d: Sim.Fighter = sim.by_id(e.def)
			_burst(d.pos + Vector3(0, 1.2, 0), Color(.75, .05, .04), 14, 3.0)
			if e.def == me.id: shake = .9
			if e.type == "over": hitstop = .07
		"block": _burst(_between(e), Color(1, .8, .4), 10, 4.0); _say("Đỡ" if e.def == me.id else "")
		"perfect": _burst(_between(e), Color(1, .95, .7), 22, 6.0); _say("Đỡ chuẩn!" if e.def == me.id else "Bị đỡ chuẩn"); hitstop = .06
		"counter": _burst(_between(e), Color(.7, .9, 1), 18, 5.0); _say("Phản đòn!" if e.def == me.id else "Bị phản đòn")
		"guardBreak": _say("Vỡ thế đỡ!")
		"dodgeOut": if e.def == me.id: _say("Lách được" if not e.has("how") else "Nhảy qua")
		"interrupt": if e.att == me.id: _say("Ngắt đòn")
		"countdown": _say(str(e.n), 1.0)
		"fight": _say("Đánh!", .8)
		"kill": _say("Hạ gục!" if e.att == me.id else "Bị hạ gục", 2.0)
		"roundEnd": hud.round.text = "Hiệp %d — %d : %d" % [sim.round_n, me.wins, foe.wins]
		"matchEnd": _say(("THẮNG TRẬN" if e.winner == me.id else "THUA TRẬN") + "\nEnter: đấu lại", 99.0)

func _between(e: Dictionary) -> Vector3:
	var a: Sim.Fighter = sim.by_id(e.att); var b: Sim.Fighter = sim.by_id(e.def)
	return (a.pos + b.pos) / 2 + Vector3(0, 1.3, 0)

## Mảnh khối văng ra (máu / tia lửa).
func _burst(at: Vector3, col: Color, n: int, sp: float) -> void:
	var p := GPUParticles3D.new(); p.one_shot = true; p.amount = n; p.lifetime = .6; p.explosiveness = 1
	var pm := ParticleProcessMaterial.new(); pm.direction = Vector3.UP; pm.spread = 80
	pm.initial_velocity_min = sp * .4; pm.initial_velocity_max = sp; pm.gravity = Vector3(0, -12, 0)
	pm.scale_min = .6; pm.scale_max = 1.2
	p.process_material = pm
	var m := StandardMaterial3D.new(); m.albedo_color = col
	if col.r > .9: m.emission_enabled = true; m.emission = col; m.emission_energy_multiplier = 4
	var bm := BoxMesh.new(); bm.size = Vector3(.06, .06, .06); bm.material = m; p.draw_pass_1 = bm
	p.position = at; add_child(p); p.emitting = true
	get_tree().create_timer(1.2).timeout.connect(p.queue_free)

# ------------------------------------------------------------------ HUD
func _bar(parent: Control, col: Color, pos: Vector2, w: float) -> ProgressBar:
	var b := ProgressBar.new(); b.show_percentage = false; b.position = pos; b.size = Vector2(w, 14); b.max_value = 100
	var bg := StyleBoxFlat.new(); bg.bg_color = Color(0, 0, 0, .45); bg.set_corner_radius_all(3)
	var fg := StyleBoxFlat.new(); fg.bg_color = col; fg.set_corner_radius_all(3)
	b.add_theme_stylebox_override("background", bg); b.add_theme_stylebox_override("fill", fg)
	parent.add_child(b); return b

func _label(parent: Control, size: int, pos: Vector2, w: float, align := HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l := Label.new(); l.position = pos; l.size = Vector2(w, size * 1.6); l.horizontal_alignment = align
	l.add_theme_font_size_override("font_size", size); l.add_theme_color_override("font_outline_color", Color(0, 0, 0, .8)); l.add_theme_constant_override("outline_size", 6)
	parent.add_child(l); return l

func _build_hud() -> void:
	var cl := CanvasLayer.new(); add_child(cl)
	var root := Control.new(); root.set_anchors_preset(Control.PRESET_FULL_RECT); root.mouse_filter = Control.MOUSE_FILTER_IGNORE; cl.add_child(root)
	hud.me_name = _label(root, 18, Vector2(24, 16), 300); hud.me_name.text = "Bạn"
	hud.me_hp = _bar(root, Color(.78, .18, .16), Vector2(24, 46), 300)
	hud.me_st = _bar(root, Color(.85, .72, .25), Vector2(24, 64), 300)
	var right := Control.new(); right.set_anchors_preset(Control.PRESET_TOP_RIGHT); right.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(right)
	hud.foe_name = _label(right, 18, Vector2(-324, 16), 300, HORIZONTAL_ALIGNMENT_RIGHT); hud.foe_name.text = "Bot"
	hud.foe_hp = _bar(right, Color(.78, .18, .16), Vector2(-324, 46), 300)
	hud.foe_st = _bar(right, Color(.85, .72, .25), Vector2(-324, 64), 300)
	var top := Control.new(); top.set_anchors_preset(Control.PRESET_CENTER_TOP); top.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(top)
	hud.round = _label(top, 20, Vector2(-200, 14), 400, HORIZONTAL_ALIGNMENT_CENTER); hud.round.text = "Hiệp 1 — 0 : 0"
	var mid := Control.new(); mid.set_anchors_preset(Control.PRESET_CENTER); mid.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(mid)
	hud.msg = _label(mid, 34, Vector2(-400, 60), 800, HORIZONTAL_ALIGNMENT_CENTER)
	var bottom := Control.new(); bottom.set_anchors_preset(Control.PRESET_BOTTOM_LEFT); bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(bottom)
	hud.help = _label(bottom, 14, Vector2(24, -40), 1240)
	hud.help.text = "Chuột trái chém · E đâm · R đập · chuột phải / F đỡ · Q nhử · Space nhảy · bấm đúp A/D lách · T đổi góc nhìn · 1/2/3 độ khó · Enter đấu lại"
	hud.help.modulate = Color(1, 1, 1, .7)
	var dot := ColorRect.new(); dot.color = Color(1, 1, 1, .8); dot.size = Vector2(4, 4); dot.position = Vector2(-2, -2); mid.add_child(dot); hud.dot = dot

func _say(t: String, dur := 1.1) -> void:
	if t == "": return
	hud.msg.text = t; msg_t = dur

func _update_hud(dt: float) -> void:
	hud.me_hp.value = me.hp; hud.me_st.value = me.st; hud.foe_hp.value = foe.hp; hud.foe_st.value = foe.st
	hud.foe_name.text = "Bot (%s)" % Data.J.botCfg[sim.diff].name
	msg_t -= dt; hud.msg.modulate.a = clampf(msg_t * 3, 0, 1)
	hud.dot.visible = not third
