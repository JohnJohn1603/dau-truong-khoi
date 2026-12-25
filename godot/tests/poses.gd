# Chụp tư thế đòn của một nhân vật nhìn từ phía đối thủ: godot --path godot res://tests/poses.tscn -- <file.png> [nhân vật] [vũ khí]
# Hàng: chém / đâm / đập; cột: giữa lấy đà, cuối lấy đà, giữa ra đòn, cuối ra đòn.
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var out: String = a[0] if a.size() > 0 else "/tmp/poses.png"
	var ch: String = a[1] if a.size() > 1 else "kaykit-barbarian"
	var wp: String = a[2] if a.size() > 2 else "sword"
	var w := World.new(); add_child(w); w.build_map(Data.maps["arena"])
	var sim := Sim.new(1, "arena"); sim.setup([{ name = "A", weapon = wp, character = ch }, { name = "B", weapon = "sword", character = "kaykit-knight" }])
	sim.start_match(); sim.phase = "fight"
	var f = sim.fighters[0]; f.pos = Vector3.ZERO; f.yaw = 0
	var v := FighterView.new(); add_child(v); v.setup(f)
	var cam := Camera3D.new(); cam.fov = 70; add_child(cam); var cp := Vector3(.3, 1.5, -2.6)
	if a.size() > 3: cp = Vector3(float(a[3]), 1.6, float(a[4]))
	cam.look_at_from_position(cp, Vector3(0, 1.0, 0))
	var fpv := a.size() > 5 and a[5] == "fp"
	if OS.has_environment("FPARMS"): ViewModel.block_arms = OS.get_environment("FPARMS")
	if OS.has_environment("ARMS"): ViewModel.arm_style = OS.get_environment("ARMS")
	if OS.has_environment("HANDS"): ViewModel.hand_model = OS.get_environment("HANDS")
	if OS.has_environment("FISTS"): ViewModel.fist_style = OS.get_environment("FISTS")
	var vm: ViewModel = null
	if fpv: v.make_first_person(); vm = ViewModel.new(); cam.add_child(vm); vm.setup(f)
	if fpv and OS.has_environment("WALL"): # tường sát mặt: tay cầm không được bị che
		var box := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(4, 4, .2); box.mesh = bm; add_child(box)
		box.global_position = v.eye_pos() + Vector3(0, 0, -.45)
	if OS.has_environment("SEQ"): # chuỗi khung một loại đòn: lấy đà, ra đòn, thu về (cả góc đối thủ lẫn mắt mình)
		var ty: String = OS.get_environment("SEQ")
		if ty in ["idle", "parry"]: # thủ thế / đỡ: đứng yên 1 s rồi chụp một khung lớn
			f.state = ty; f.atk_type = null; f.t = 0.0; f.dur = 9.0
			for i in 120:
				v.update(1.0 / 120)
				if fpv: vm.update(1.0 / 120, 0, 0); cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = vm.cam_rot; cam.position += cam.basis * vm.cam_pos; cam.fov = 85 + vm.fov_add
				await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var im0 := get_viewport().get_texture().get_image()
			if OS.has_environment("CROP"): im0 = _crop(im0)
			im0.resize(960, int(960.0 * im0.get_height() / im0.get_width())); im0.save_png(out); print("đã chụp ", out); get_tree().quit(); return
		var atk0: Dictionary = f.weapon[ty]
		var marks := [["windup", .35], ["windup", .7], ["windup", 1.0], ["release", .25], ["release", .5], ["release", .75], ["release", 1.0], ["recovery", .2], ["recovery", .5], ["recovery", .9]]
		if OS.has_environment("MARKS"): # vd MARKS=windup:1,release:.1,release:.2 — chụp dày một đoạn
			marks = Array(OS.get_environment("MARKS").split(",")).map(func(q): return [q.split(":")[0], float(q.split(":")[1])])
		var tl := []; var ph := ""; var t := 0.0
		f.atk_type = ty; f.atk = atk0; f.hand = 0
		for m in marks:
			var dur: float = atk0.wind if m[0] == "windup" else atk0.rel if m[0] == "release" else atk0.rec
			if m[0] != ph: ph = m[0]; t = 0.0; f.state = ph; f.dur = dur
			var goal: float = dur * m[1]
			while t < goal - 1e-4:
				t = minf(goal, t + 1.0 / 120); f.t = t
				v.update(1.0 / 120)
				if fpv: vm.update(1.0 / 120, 0, 0); cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = vm.cam_rot; cam.position += cam.basis * vm.cam_pos; cam.fov = 85 + vm.fov_add
				if fpv and OS.has_environment("TRACE"): # vết tay / mũi trên màn hình (toạ độ chuẩn hoá) để soi đường đi
					var g: Node3D = vm.grip; var gp: Vector3 = vm.to_global(g.position); var tp: Vector3 = vm.to_global(g.position + g.transform.basis.y.normalized() * (absf(vm.wp.len) * .78 + vm.base_slide))
					var vp := get_viewport().get_visible_rect().size
					var a1 := cam.unproject_position(gp) / vp; var a2 := cam.unproject_position(tp) / vp
					print("TR %s %.3f %.3f %.3f %.3f %d %d" % [ph, a1.x, a1.y, a2.x, a2.y, int(cam.is_position_behind(gp)), int(cam.is_position_behind(tp))])
				await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image()
			if OS.has_environment("CROP"): img = _crop(img)
			img.resize(480, 270); tl.append(img)
		var MM := Image.create(480 * 5, 270 * ((tl.size() + 4) / 5), false, tl[0].get_format())
		for i in tl.size(): MM.blit_rect(tl[i], Rect2i(0, 0, 480, 270), Vector2i(i % 5 * 480, i / 5 * 270))
		MM.save_png(out); print("đã chụp ", out); get_tree().quit(); return
	if fpv and OS.has_environment("WALLSEQ"): # húc khiên / tường khiên: chuỗi khung theo thời gian (giây)
		var tl := []
		f.state = "wall"; f.dur = 1.35; f.atk_type = null; f.t = 0.0
		for tm in [0.0, .08, .16, .24, .32, .45, .7, 1.0, 1.3]:
			while f.t < tm - 1e-4:
				f.t = minf(tm, f.t + 1.0 / 120); v.update(1.0 / 120); vm.update(1.0 / 120, 0, 0)
				cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = vm.cam_rot; cam.position += cam.basis * vm.cam_pos; cam.fov = 85 + vm.fov_add
				await get_tree().process_frame
			if tm == 0.0:
				for i in 60: vm.update(1.0 / 120, 0, 0); await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image(); img.resize(480, 270); tl.append(img)
		f.state = "idle"
		for i in 60:
			v.update(1.0 / 60); vm.update(1.0 / 60, 0, 0); cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = vm.cam_rot
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var im2 := get_viewport().get_texture().get_image(); im2.resize(480, 270); tl.append(im2)
		var MM := Image.create(480 * 5, 270 * 2, false, tl[0].get_format())
		for i in tl.size(): MM.blit_rect(tl[i], Rect2i(0, 0, 480, 270), Vector2i(i % 5 * 480, i / 5 * 270))
		MM.save_png(out); print("đã chụp ", out); get_tree().quit(); return
	if fpv and OS.has_environment("STATES"): # lưới trạng thái: [trạng thái, t, dur, nhãn]
		var T := [["dodge", .1, .2], ["dash", .15, .5], ["dash", .38, .5], ["lunge", .35, .75], ["lunge", .6, .75],
			["spin", .35, 1.3], ["spin", .62, 1.3], ["stance", .3, .55], ["wall", .5, 1.35], ["stun", .25, .8],
			["recoil", .08, .45], ["jump", 0.0, 1.0], ["armor", .3, 1.0], ["dead", .6, 9.0], ["dead", 1.4, 9.0]]
		var tl := []
		for st in T:
			f.state = st[0]; f.dur = st[2]; f.atk_type = "stab" if st[0] == "lunge" else "slash"; f.atk = f.weapon[f.atk_type]
			f.dodge_side = 1; f.sk_side = 1; f.vel = Vector3.ZERO; f.armor = 0.0; f.dead_t = 0.0
			if st[0] == "jump": f.state = "idle"; f.vel = Vector3(0, 4, 0)
			if st[0] == "armor": f.state = "idle"; f.armor = 1.0
			for i in 10:
				f.t = st[1] * (i + 1) / 10.0
				if f.state == "dead": f.dead_t = f.t
				v.update(1.0 / 60); vm.update(1.0 / 60, 0, 0)
				cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = vm.cam_rot; cam.position += cam.basis * vm.cam_pos; cam.fov = 85 + vm.fov_add
				await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image()
			if OS.has_environment("CROP"): img = _crop(img)
			img.resize(480, 270); tl.append(img)
		var MM := Image.create(480 * 5, 270 * 3, false, tl[0].get_format())
		for i in tl.size(): MM.blit_rect(tl[i], Rect2i(0, 0, 480, 270), Vector2i(i % 5 * 480, i / 5 * 270))
		MM.save_png(out); print("đã chụp ", out); get_tree().quit(); return
	var cols := [["windup", .5], ["windup", .95], ["release", .4], ["release", .9]]
	if fpv: cols = [["windup", .95], ["release", .45], ["release", 1.0], ["recovery", .2], ["parry", .5]]
	var tiles := []
	for type in ["slash", "stab", "over"]:
		for c in cols:
			var atk: Dictionary = f.weapon[type]
			f.atk_type = type; f.atk = atk; f.hand = int(OS.get_environment("HAND")) if OS.has_environment("HAND") else 0; f.state = c[0]; f.dur = atk.wind if c[0] == "windup" else atk.rel if c[0] == "release" else atk.rec if c[0] == "recovery" else 1.0
			v.update(.5) # đổi clip
			for i in 8:
				f.t = f.dur * c[1] * (i + 1) / 8.0
				if c[0] == "recovery" and i < 7: f.state = "release"; f.dur = atk.rel; f.t = atk.rel * (i + 1) / 7.0
				elif c[0] == "recovery": f.state = "recovery"; f.dur = atk.rec; f.t = atk.rec * c[1]
				v.update(1.0 / 60)
				if fpv: cam.fov = 85; cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); cam.rotation = Vector3(0, 0, 0); vm.update(1.0 / 60, 0, 0)
				await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image(); img.resize(480, 270)
			tiles.append(img)
	if fpv and OS.has_environment("KICK"): # thêm hàng đạp
		for k in [.2, .4, .52, .62, .85]:
			f.state = "kick"; f.dur = .87; f.atk_type = null
			for i in 4: f.t = .87 * k * (i + 1) / 4.0; v.update(1.0 / 60); cam.global_position = v.eye_pos() + Vector3(0, .02, -.06); vm.update(1.0 / 60, 0, 0); await get_tree().process_frame
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image(); img.resize(480, 270); tiles.append(img)
	var nc := cols.size()
	var M := Image.create(480 * nc, 270 * ceili(tiles.size() / float(nc)), false, tiles[0].get_format())
	for i in tiles.size(): M.blit_rect(tiles[i], Rect2i(0, 0, 480, 270), Vector2i(i % nc * 480, i / nc * 270))
	M.save_png(out); print("đã chụp ", out); get_tree().quit()

## CROP=x0,y0,x1,y1 (toạ độ chuẩn hoá): soi gần một vùng, vd nắm tay
func _crop(im: Image) -> Image:
	var c := Array(OS.get_environment("CROP").split(",")).map(func(q): return float(q))
	var sz := im.get_size()
	return im.get_region(Rect2i(int(c[0] * sz.x), int(c[1] * sz.y), int((c[2] - c[0]) * sz.x), int((c[3] - c[1]) * sz.y)))
