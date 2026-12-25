# Soi bàn tay PSX đã nướng (khung nắm + cán thử): godot --path godot res://tests/psxhand.tscn -- <file.png> [r|l] [anim:t]
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var out: String = a[0] if a.size() > 0 else "/tmp/psxhand.png"
	var side: String = a[1] if a.size() > 1 else "R"
	var sp: String = a[2] if a.size() > 2 else "knife_idle:0"
	var sun := DirectionalLight3D.new(); sun.rotation_degrees = Vector3(-50, 30, 0); add_child(sun)
	var env := WorldEnvironment.new(); env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR; env.environment.background_color = Color(.75, .8, .85)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; env.environment.ambient_light_color = Color(.6, .6, .65)
	add_child(env)
	var h: Dictionary = (MittHand.bake(side) if OS.has_environment("MITT") else QuatHand.bake(side) if OS.has_environment("QUAT") else PsxHand.bake(side, sp.split(":")[0], float(sp.split(":")[1])))
	print("wrist ", h.wrist, " width ", h.width)
	var mi := MeshInstance3D.new(); mi.mesh = h.mesh; add_child(mi)
	var mt := StandardMaterial3D.new(); mt.albedo_color = Color(.35, .45, .7); mt.cull_mode = BaseMaterial3D.CULL_DISABLED if OS.has_environment("NOCULL") else BaseMaterial3D.CULL_BACK; mi.material_override = mt
	var cm := CylinderMesh.new(); cm.top_radius = .014; cm.bottom_radius = .014; cm.height = .4
	var sm := StandardMaterial3D.new(); sm.albedo_color = Color(.45, .28, .15)
	var shaft := MeshInstance3D.new(); shaft.mesh = cm; shaft.material_override = sm; add_child(shaft); shaft.rotation_degrees = Vector3(0, 0, 90)
	var tip := MeshInstance3D.new(); var tm := SphereMesh.new(); tm.radius = .025; tm.height = .05; tip.mesh = tm   # đầu đỏ = phía +X (về ngón trỏ / lưỡi)
	var tmm := StandardMaterial3D.new(); tmm.albedo_color = Color(.9, .1, .1); tip.material_override = tmm; tip.position = Vector3(.2, 0, 0); add_child(tip)
	var cam := Camera3D.new(); cam.fov = 40; add_child(cam)
	var views := [Vector3(0, .02, .3), Vector3(0, .02, -.3), Vector3(.3, .02, 0), Vector3(-.3, .02, 0), Vector3(.1, .28, .12), Vector3(.12, -.2, .22)]
	var tiles := []
	for v in views:
		cam.look_at_from_position(v, Vector3(0, -.02, 0))
		for i in 3: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image(); img.resize(480, 270); tiles.append(img)
	var M := Image.create(480 * 3, 270 * 2, false, tiles[0].get_format())
	for i in tiles.size(): M.blit_rect(tiles[i], Rect2i(0, 0, 480, 270), Vector2i(i % 3 * 480, i / 3 * 270))
	M.save_png(out); print("đã chụp ", out); get_tree().quit()
