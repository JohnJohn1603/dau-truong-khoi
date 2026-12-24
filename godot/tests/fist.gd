# Soi nắm tay góc nhìn thứ nhất từ nhiều phía: godot --path godot res://tests/fist.tscn -- <file.png> [r|l]
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var out: String = a[0] if a.size() > 0 else "/tmp/fist.png"
	var side: String = a[1] if a.size() > 1 else "r"
	var sun := DirectionalLight3D.new(); sun.rotation_degrees = Vector3(-50, 30, 0); add_child(sun)
	var env := WorldEnvironment.new(); env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR; env.environment.background_color = Color(.75, .8, .85)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; env.environment.ambient_light_color = Color(.6, .6, .65)
	add_child(env)
	var vm := ViewModel.new(); add_child(vm)
	vm.wp = { kind = "sword" }
	vm.fists[side] = vm._make_fist(Color(.35, .45, .7))
	# cán dọc trục X (mũi về +X), cổ tay ở dưới (−Y)
	var cm := CylinderMesh.new(); cm.top_radius = .018; cm.bottom_radius = .018; cm.height = .5
	var mt := StandardMaterial3D.new(); mt.albedo_color = Color(.45, .28, .15)
	var shaft := MeshInstance3D.new(); shaft.mesh = cm; shaft.material_override = ViewModel._fp_mat(mt, false); add_child(shaft)
	shaft.rotation_degrees = Vector3(0, 0, 90)
	var slot := Transform3D(Basis(Vector3(0, -1, 0), Vector3(1, 0, 0), Vector3(0, 0, 1)), Vector3.ZERO)
	vm._place_fist(side, slot, Vector3(0, -.09, 0))
	var cam := Camera3D.new(); cam.fov = 40; add_child(cam)
	var views := [Vector3(0, .05, .4), Vector3(0, .05, -.4), Vector3(.4, .05, 0), Vector3(-.4, .05, 0), Vector3(.15, .35, .2), Vector3(.2, -.25, .3)]
	var tiles := []
	for v in views:
		cam.look_at_from_position(v, Vector3(0, -.02, 0))
		for i in 3: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image(); img.resize(480, 270); tiles.append(img)
	var M := Image.create(480 * 3, 270 * 2, false, tiles[0].get_format())
	for i in tiles.size(): M.blit_rect(tiles[i], Rect2i(0, 0, 480, 270), Vector2i(i % 3 * 480, i / 3 * 270))
	M.save_png(out); print("đã chụp ", out); get_tree().quit()
