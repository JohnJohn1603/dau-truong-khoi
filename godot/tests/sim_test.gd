# Chạy không màn hình: godot --headless --path godot --script res://tests/sim_test.gd -- [số trận] [map] [độ khó]
# Bot đấu bot nhiều trận, in tỉ lệ thắng, độ dài trận và đếm sự kiện; kiểm tra số ngẫu nhiên khớp bản web.
extends SceneTree

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var n := int(args[0]) if args.size() > 0 else 10
	var map_id: String = args[1] if args.size() > 1 else "fort"
	var diff: String = args[2] if args.size() > 2 else "hard"
	var ca: String = args[3] if args.size() > 3 else "kaykit-knight"
	var cb: String = args[4] if args.size() > 4 else "kaykit-knight"
	var r := Rng.new(42); var seq := []
	for i in 3: seq.append("%.6f" % r.next())
	print("rng(42): ", ", ".join(seq))
	var wins := [0, 0]; var total_t := 0.0; var counts := {}; var t0 := Time.get_ticks_msec()
	for m in n:
		var sim := Sim.new(1000 + m, map_id)
		sim.diff = diff
		sim.setup([{ name = "A", weapon = "sword", character = ca }, { name = "B", weapon = "sword", character = cb }])
		sim.start_match()
		var t := 0.0
		while sim.phase != "matchEnd" and t < 600:
			sim.step(1.0 / 60); t += 1.0 / 60
			for e in sim.drain(): counts[e.k] = counts.get(e.k, 0) + 1
		total_t += t
		if sim.phase == "matchEnd": wins[0 if sim.fighters[0].wins > sim.fighters[1].wins else 1] += 1
		else: print("trận ", m, " không kết thúc")
	print("map=%s khó=%s: A %d – B %d, trung bình %.1f s/trận, chạy %d ms" % [map_id, diff, wins[0], wins[1], total_t / n, Time.get_ticks_msec() - t0])
	var keys := counts.keys(); keys.sort()
	print(", ".join(keys.map(func(k): return "%s %d" % [k, counts[k]])))
	quit()
