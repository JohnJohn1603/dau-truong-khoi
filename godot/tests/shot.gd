# Chụp ảnh map: godot --path godot res://tests/shot.tscn -- <map> <file.png> [x y z nhìn_x nhìn_y nhìn_z]
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var map_id: String = a[0] if a.size() > 0 else "fort"
	var out: String = a[1] if a.size() > 1 else "/tmp/shot.png"
	var w := World.new(); add_child(w); w.build_map(Data.maps[map_id])
	var cam := Camera3D.new(); cam.fov = 70; add_child(cam)
	var p := Vector3(14, 9, 14); var at := Vector3.ZERO
	if a.size() >= 8: p = Vector3(float(a[2]), float(a[3]), float(a[4])); at = Vector3(float(a[5]), float(a[6]), float(a[7]))
	cam.look_at_from_position(p, at)
	for i in 40: await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png(out)
	print("đã chụp ", out)
	get_tree().quit()
