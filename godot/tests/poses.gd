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
	var vm: ViewModel = null
	if fpv: v.make_first_person(); vm = ViewModel.new(); cam.add_child(vm); vm.setup(f)
	if fpv and OS.has_environment("WALL"): # tường sát mặt: tay cầm không được bị che
		var box := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(4, 4, .2); box.mesh = bm; add_child(box)
		box.global_position = v.eye_pos() + Vector3(0, 0, -.45)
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
