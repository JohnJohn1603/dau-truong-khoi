# Đo chuyển động góc nhìn thứ nhất từng khung (120 Hz) cho một đòn: lấy đà → ra đòn → thu về → thủ thế.
# godot --headless --path godot res://tests/motion.tscn -- <nhân vật> <vũ khí> <slash|stab|over> [csv]
# In: tốc độ tay / mũi theo pha, khung có gia tốc nhảy vọt (vận tốc đổi đột ngột), góc gập cổ tay lớn nhất.
extends Node3D

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var ch: String = a[0] if a.size() > 0 else "kaykit-knight"
	var wpn: String = a[1] if a.size() > 1 else "sword"
	var ty: String = a[2] if a.size() > 2 else "slash"
	var csv: String = a[3] if a.size() > 3 else ""
	var w := World.new(); add_child(w); w.build_map(Data.maps["arena"])
	var sim := Sim.new(1, "arena"); sim.setup([{ name = "A", weapon = wpn, character = ch }, { name = "B", weapon = "sword", character = "kaykit-knight" }])
	sim.start_match(); sim.phase = "fight"
	var f = sim.fighters[0]; f.pos = Vector3.ZERO; f.yaw = 0
	var v := FighterView.new(); add_child(v); v.setup(f); v.make_first_person()
	var cam := Camera3D.new(); add_child(cam)
	var vm := ViewModel.new(); cam.add_child(vm); vm.setup(f)
	var atk: Dictionary = f.weapon[ty]
	var dt := 1.0 / 120
	var phases := [["idle", .6], ["windup", atk.wind], ["release", atk.rel], ["recovery", atk.rec], ["idle", 1.0]]
	var rows := []
	for ph in phases:
		f.state = ph[0]; f.dur = ph[1]; f.atk_type = null if ph[0] == "idle" else ty; f.atk = atk; f.hand = 0; f.t = 0.0
		var n := int(round(ph[1] / dt))
		for i in n:
			f.t = (i + 1) * dt
			vm.update(dt, 0, 0)
			var g: Node3D = vm.grip
			var tip: Vector3 = g.transform * Vector3(0, absf(vm.wp.len) * .78 + vm.base_slide, 0)
			rows.append([ph[0], f.t / ph[1], g.transform.origin, tip, g.transform.basis.y.normalized(), vm.dbg.get("r_dev", 0.0), vm.dbg.get("l_dev", 0.0), vm.cam_rot])
	# vận tốc, gia tốc
	var out := PackedStringArray(["phase,u,hand_v,tip_v,ang_v,hand_a,r_dev,l_dev,cam_yaw"])
	var stats := {}
	var prev_hv := Vector3.ZERO; var prev_tv := Vector3.ZERO
	var jumps := []
	for i in range(1, rows.size()):
		var r0: Array = rows[i - 1]; var r1: Array = rows[i]
		var hv: Vector3 = (r1[2] - r0[2]) / dt; var tv: Vector3 = (r1[3] - r0[3]) / dt
		var av := rad_to_deg((r0[4] as Vector3).angle_to(r1[4])) / dt
		var ha := (hv - prev_hv).length() / dt
		var ta := (tv - prev_tv).length() / dt
		prev_hv = hv; prev_tv = tv
		var k: String = r1[0]
		if not stats.has(k): stats[k] = { tip = 0.0, tip_at = 0.0, hand = 0.0, ang = 0.0, rdev = 0.0, ldev = 0.0, acc = 0.0 }
		var s: Dictionary = stats[k]
		if tv.length() > s.tip: s.tip = tv.length(); s.tip_at = r1[1]
		s.hand = maxf(s.hand, hv.length()); s.ang = maxf(s.ang, av)
		s.rdev = maxf(s.rdev, absf(r1[5])); s.ldev = maxf(s.ldev, absf(r1[6])); s.acc = maxf(s.acc, ta)
		if i > 2 and ta > 400: jumps.append("%s@%.2f tip_a=%.0f" % [k, r1[1], ta])
		out.append("%s,%.3f,%.3f,%.3f,%.1f,%.1f,%.1f,%.1f,%.4f" % [k, r1[1], hv.length(), tv.length(), av, ha, r1[5], r1[6], (r1[7] as Vector3).y])
	for k in stats:
		var s: Dictionary = stats[k]
		print("%-9s tip_max %.2f m/s @u=%.2f  hand_max %.2f  ang_max %.0f°/s  tip_acc_max %.0f  wrist_dev R %.0f° L %.0f°" % [k, s.tip, s.tip_at, s.hand, s.ang, s.acc, s.rdev, s.ldev])
	print("giật (gia tốc mũi > 400 m/s²): ", jumps.size(), " ", jumps.slice(0, 8))
	if csv != "": var fh := FileAccess.open(csv, FileAccess.WRITE); fh.store_string("\n".join(out)); fh.close()
	get_tree().quit()
