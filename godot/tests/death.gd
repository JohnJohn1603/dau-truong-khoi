# Chụp cú ngã khi bị hạ gục, nhìn ngang: godot --path godot res://tests/death.tscn -- <file.png> [nhân vật] [đòn cuối]
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var out: String = a[0] if a.size() > 0 else "/tmp/death.png"
	var ch: String = a[1] if a.size() > 1 else "kaykit-barbarian"
	var ty: String = a[2] if a.size() > 2 else "slash"
	var w := World.new(); add_child(w); w.build_map(Data.maps["arena"])
	var sim := Sim.new(1, "arena"); sim.setup([{ name = "A", weapon = "sword", character = ch }, { name = "B", weapon = "sword", character = "kaykit-knight" }])
	sim.start_match()
	var f = sim.fighters[0]; f.pos = Vector3.ZERO; f.yaw = 0
	var v := FighterView.new(); add_child(v); v.setup(f)
	var cam := Camera3D.new(); cam.fov = 60; add_child(cam); cam.look_at_from_position(Vector3(4.2, 1.6, .8), Vector3(0, .6, .8))
	for i in 20: v.update(1.0 / 60); await get_tree().process_frame
	f.state = "dead"; f.dead_t = 0
	v.dead_push = Vector3(0, -1.5 if ty == "over" else .5, 1) * (5.5 if ty == "over" else 4.0) + (Vector3(2.5, 0, 0) if ty == "slash" else Vector3.ZERO)
	var marks := [.05, .25, .45, .7, 1.0, 1.6]; var tiles := []; var t := 0.0
	while tiles.size() < marks.size():
		await get_tree().physics_frame
		t += 1.0 / 60; f.dead_t = t; v.update(1.0 / 60)
		if t >= marks[tiles.size()]:
			await RenderingServer.frame_post_draw
			var img := get_viewport().get_texture().get_image(); img.resize(480, 270); tiles.append(img)
	var M := Image.create(480 * 3, 270 * 2, false, tiles[0].get_format())
	for i in tiles.size(): M.blit_rect(tiles[i], Rect2i(0, 0, 480, 270), Vector2i(i % 3 * 480, i / 3 * 270))
	M.save_png(out); print("đã chụp ", out); get_tree().quit()
