# Hiệu ứng trận đấu: máu / tia lửa văng từ đúng điểm lưỡi chạm theo hướng nhát đánh, số sát thương bay lên,
# chữ đỡ / phản, vũng máu dưới đất, bụi. Tách khỏi main.gd cho gọn.
class_name CombatFx
extends Node3D

const BLOOD := Color(.55, .03, .02)
var nums: Array = []          # [Label3D, tuổi, vận tốc]
var pools: Array = []         # [Decal, kích thước đích, tuổi]
static var _pool_tex: ImageTexture
static var _pool_mat: StandardMaterial3D
static var _mats := {}
static var _keep := {}

func _cube_mat(col: Color, glow: bool) -> StandardMaterial3D:
	var key := "%s|%s" % [col.to_html(), glow]
	if _mats.has(key): return _mats[key]
	var m := StandardMaterial3D.new(); m.albedo_color = col; m.roughness = .35
	if glow: m.emission_enabled = true; m.emission = col; m.emission_energy_multiplier = 5; m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mats[key] = m; return m

## Mảnh khối văng ra: dir = hướng chính (null: toả lên), spread độ.
func burst(at: Vector3, col: Color, n: int, sp: float, dir = null, spread := 80.0, glow := false, size := .06, life := .7) -> void:
	var p := GPUParticles3D.new(); p.one_shot = true; p.amount = n; p.lifetime = life; p.explosiveness = 1
	var pm := ParticleProcessMaterial.new()
	pm.direction = (dir as Vector3).normalized() if dir != null else Vector3.UP; pm.spread = spread
	pm.initial_velocity_min = sp * .4; pm.initial_velocity_max = sp; pm.gravity = Vector3(0, -12 if not glow else -4, 0)
	pm.scale_min = .6; pm.scale_max = 1.4; pm.damping_min = .5; pm.damping_max = 2
	if not glow: pm.collision_mode = ParticleProcessMaterial.COLLISION_HIDE_ON_CONTACT
	p.process_material = pm
	# giữ một vật liệu mỗi loại: Godot giải phóng shader hạt khi không còn vật liệu nào dùng, lần sau phải dịch lại (~20 ms)
	if not _keep.has(glow): _keep[glow] = pm
	var bm := BoxMesh.new(); bm.size = Vector3.ONE * size; bm.material = _cube_mat(col, glow); p.draw_pass_1 = bm
	p.position = at; p.local_coords = false; add_child(p); p.emitting = true
	get_tree().create_timer(life + .6, true, false, true).timeout.connect(p.queue_free)

## Trúng đòn: máu phun theo hướng lưỡi đi, một ít văng ngược, chớp sáng nhỏ ở điểm chạm.
func blood_hit(at: Vector3, swing_dir: Vector3, dmg: float, back := true) -> void:
	var k := clampf(dmg / 25.0, .5, 2.0)
	burst(at, BLOOD, int(14 * k), 4.5, swing_dir + Vector3(0, .25, 0), 28, false, .045)
	# văng ngược về phía kẻ đánh: bỏ khi kẻ đánh là người chơi (mảnh bay sát ống kính trông như khối to che màn hình)
	if back: burst(at, BLOOD.darkened(.2), int(6 * k), 1.6, -swing_dir + Vector3(0, 1.2, 0), 40, false, .04)
	burst(at, Color(1, .92, .8), 4, 1.5, null, 180, true, .035, .12)

## Đỡ / đỡ chuẩn / phản: tia lửa toả ra từ chỗ hai lưỡi chạm.
func sparks(at: Vector3, normal: Vector3, strong: bool) -> void:
	burst(at, Color(1, .82, .4), 22 if strong else 10, 6.5 if strong else 4.5, normal, 70, true, .03, .35)
	if strong: burst(at, Color(1, 1, .9), 6, 1, null, 180, true, .06, .1)

func dust(at: Vector3, n := 8) -> void:
	burst(at + Vector3(0, .08, 0), Color(.66, .6, .51), n, 1.4, null, 70, false, .07, .5)

## Số / chữ bay lên trên đầu.
func number(at: Vector3, text: String, col: Color, size := 1.0) -> void:
	var l := Label3D.new(); l.text = text; l.billboard = BaseMaterial3D.BILLBOARD_ENABLED; l.no_depth_test = true
	l.font_size = int(64 * size); l.pixel_size = .0042; l.outline_size = 14; l.modulate = col; l.outline_modulate = Color(0, 0, 0, .85)
	l.fixed_size = false; l.render_priority = 10; l.outline_render_priority = 9
	l.position = at + Vector3(randf_range(-.25, .25), 0, randf_range(-.25, .25))
	add_child(l)
	nums.append([l, 0.0, Vector3(randf_range(-.3, .3), 1.6, randf_range(-.3, .3)), size])

## Vũng máu dưới chân (decal), lớn dần.
func pool(at: Vector3, size: float) -> void:
	if _pool_tex == null:
		var n := 64; var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
		var blobs := []
		for i in 7: blobs.append([Vector2(randf_range(.3, .7), randf_range(.3, .7)) * n, randf_range(.12, .26) * n])
		for y in n:
			for x in n:
				var v := 0.0
				for b in blobs: v = maxf(v, 1 - Vector2(x, y).distance_to(b[0]) / b[1])
				var a := clampf(v * 3, 0, 1)
				img.set_pixel(x, y, Color(.32, .02, .01, a * .92))
		_pool_tex = ImageTexture.create_from_image(img)
	# tấm phẳng sát mặt đất (Decal làm khung hình chậm hơn hẳn khi nhiều vũng)
	if _pool_mat == null:
		_pool_mat = StandardMaterial3D.new(); _pool_mat.albedo_texture = _pool_tex; _pool_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
		_pool_mat.roughness = .15; _pool_mat.metallic_specular = .8
	var d := MeshInstance3D.new(); var q := PlaneMesh.new(); q.size = Vector2.ONE; d.mesh = q; d.material_override = _pool_mat
	d.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	d.position = at + Vector3(0, .012 + pools.size() * .0008, 0); d.rotation.y = randf() * TAU; d.scale = Vector3(.05, 1, .05)
	add_child(d); pools.append([d, size, 0.0])
	while pools.size() > 24: pools[0][0].queue_free(); pools.remove_at(0)

## Dịch sẵn shader của mọi hiệu ứng (lần đầu hiện mới dịch thì giật): phát mỗi loại một lần ở chỗ khuất dưới mặt đất,
## vẫn trong tầm nhìn của camera để được vẽ thật.
func warm(cam: Camera3D) -> void:
	# rải ra nhiều khung (mỗi thứ dịch shader / dựng glyph mất vài ms)
	var at := cam.global_position - cam.global_basis.z * 4 + Vector3(0, -1.2, 0)
	var steps := [
		func(): burst(at, BLOOD, 4, 1, null, 80, false, .045),
		func(): burst(at, Color(1, .92, .8), 4, 1, null, 180, true, .035, .12),
		func(): blood_hit(at, Vector3.FORWARD, 30); sparks(at, Vector3.UP, true); sparks(at, Vector3.UP, false); dust(at),
		func(): pool(at, .3),
	]
	for sz in [1.0, 1.25, .65, .7, .8, 1.1]:
		steps.append(func(): number(at, "0123456789 Chặn Đỡ chuẩn! Phản đòn! Thế phản! HẠ GỤC VỠ THẾ ĐỠ ĐÂM LƯNG Lách Nhảy qua Lướt", Color.WHITE, sz))
	for st in steps:
		st.call()
		await get_tree().process_frame
	get_tree().create_timer(.4, true, false, true).timeout.connect(func():
		for p in pools: p[0].queue_free()
		pools.clear())

func clear() -> void:
	for p in pools: p[0].queue_free()
	pools.clear()

func _process(dt: float) -> void:
	for n in nums:
		n[1] += dt; var l: Label3D = n[0]
		n[2].y -= 2.6 * dt
		l.position += n[2] * dt
		var u: float = n[1] / .9
		l.scale = Vector3.ONE * (1.0 + .5 * maxf(0, 1 - n[1] / .12)) # nảy to lúc hiện
		l.modulate.a = clampf((1 - u) * 2.5, 0, 1); l.outline_modulate.a = l.modulate.a * .85
	for n in nums.filter(func(x): return x[1] >= .9): n[0].queue_free()
	nums = nums.filter(func(x): return x[1] < .9)
	for p in pools:
		p[2] += dt; var s: float = p[1] * (1 - exp(-p[2] * 1.8))
		p[0].scale = Vector3(s, 1, s)
