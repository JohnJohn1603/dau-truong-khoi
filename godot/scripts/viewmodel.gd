# Tay cầm của góc nhìn thứ nhất (gắn vào camera): vũ khí đúng loại đã chọn, cầm bằng chính hai cánh tay KayKit của nhân vật
# (bản sao model chỉ hiện mesh *_ArmLeft / *_ArmRight, IK đặt cổ tay vào chuôi). Tay chibi ngắn nên phần vai (ngoài màn hình)
# tự dời theo bàn tay. Không có mesh tay thì dùng tay khối như bản web (màu theo manifest "fpArm").
# Thân thật của người chơi chỉ còn đổ bóng.
# Tư thế đặt trong không gian camera (x phải, y lên, −z trước) nên ngẩng / cúi luôn đúng tầm nhìn.
# Mỗi tư thế: [vị trí tay, hướng lưỡi, pháp tuyến mặt lưỡi]. Nhịp ba pha như lõi: lấy đà (rõ, chậm), ra đòn (nhanh), hồi.
# Chi tiết nhỏ: trễ theo chuột, nhún theo nhịp chân, thở, nhún khi tiếp đất, dội khi đỡ trúng, bị hất khi trúng đòn / bị bật.
class_name ViewModel
extends Node3D

const IDLE := [Vector3(.24, -.3, -.52), Vector3(-.22, .9, -.38), Vector3(.9, .2, .3)]
const KEYS := {
	"slash": [[Vector3(.5, -.1, -.42), Vector3(.6, .55, -.55), Vector3(0, 1, 0)], [Vector3(-.42, -.28, -.5), Vector3(-.9, .05, -.45), Vector3(0, 1, 0)]],
	"stab": [[Vector3(.26, -.3, -.32), Vector3(-.32, .32, -1), Vector3(1, .2, 0)], [Vector3(.08, -.24, -.78), Vector3(-.2, .22, -1), Vector3(1, .2, 0)]],
	"over": [[Vector3(.26, .04, -.36), Vector3(-.2, .92, .3), Vector3(1, 0, 0)], [Vector3(.06, -.34, -.62), Vector3(-.05, -.32, -1), Vector3(1, 0, 0)]],
}
const GUARD := [Vector3(.14, -.17, -.5), Vector3(-1, .26, -.06), Vector3(0, 0, 1)]
const STUN := [Vector3(.46, -.5, -.4), Vector3(.4, .55, -.7), Vector3(1, 0, 0)]
const ARC_C := Vector3(0, -.25, -.05)   # tâm cung quét (vai)
const SHIELD_IDLE := Vector3(-.34, -.36, -.5)
const SHIELD_GUARD := Vector3(-.06, -.14, -.42)

var f
var wp: Dictionary
var grip: Node3D           # khung tay phải (= gốc vũ khí)
var off_grip: Node3D       # khung tay trái (khiên / đao thứ hai)
var arm_r: Dictionary
var arm_l: Dictionary
var body: Node3D           # bản sao model nhân vật, chỉ hiện hai cánh tay
var sk: Skeleton3D
var B := {}                # chỉ số xương
var reach := 0.0           # chiều dài cánh tay (không gian xương)
const BODY_S := .6
const BODY_BASE := Vector3(0, -1.02, .04)
var two_hand := false
var cur := IDLE.duplicate()
var cur_off := [Vector3(-.24, -.3, -.52), Vector3(.22, .9, -.38), Vector3(-.9, .2, .3)]
var sway := Vector2.ZERO
var last_yaw := 0.0
var last_pitch := 0.0
var jolt := Vector3.ZERO     # dội (vị trí) đang tắt dần
var jolt_r := Vector3.ZERO   # dội (góc)
var land := 0.0
var was_air := false

func setup(fighter) -> void:
	f = fighter
	wp = WeaponModel.build(f.weapon.id)
	grip = Node3D.new(); add_child(grip)
	wp.w.scale = Vector3.ONE * .78; grip.add_child(wp.w)
	two_hand = not (wp.kind in ["shield", "dual", "dagger"])
	var c: Dictionary = Data.character(f.character)
	var arm: Dictionary = c.get("fpArm", {}) if c.get("fpArm") else { sleeve = "cloth:#5a5a6a", cuff = "leather:#6b4a2e", glove = "leather:#4a3020" }
	_kaykit_arms(c.id)
	if not body: arm_r = _arm(arm); arm_l = _arm(arm)
	off_grip = Node3D.new(); add_child(off_grip)
	if wp.off: wp.off.scale = Vector3.ONE * .72; off_grip.add_child(wp.off)
	for n in find_children("*", "GeometryInstance3D", true, false): n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _kaykit_arms(id: String) -> void:
	var m: Node3D = load("res://assets/characters/%s.glb" % id).instantiate()
	var found := false
	for n in m.find_children("*", "MeshInstance3D", true, false):
		var arm := n.name.ends_with("_ArmLeft") or n.name.ends_with("_ArmRight")
		n.visible = arm and not n.get_parent() is BoneAttachment3D; found = found or n.visible
	if not found: m.free(); return
	for ap in m.find_children("*", "AnimationPlayer", true, false): ap.active = false
	body = m; body.scale = Vector3.ONE * BODY_S; body.rotation.y = PI; body.position = BODY_BASE; add_child(body)
	sk = body.find_children("*", "Skeleton3D", true, false)[0]
	for n in ["upperarm.r", "lowerarm.r", "hand.r", "handslot.r", "upperarm.l", "lowerarm.l", "hand.l", "handslot.l"]: B[n] = sk.find_bone(n)
	reach = sk.get_bone_global_rest(B["upperarm.r"]).origin.distance_to(sk.get_bone_global_rest(B["lowerarm.r"]).origin) + sk.get_bone_global_rest(B["lowerarm.r"]).origin.distance_to(sk.get_bone_global_rest(B["hand.r"]).origin)

## Đặt tay KayKit: handslot của tay `side` trùng khung `slot_vm` (không gian ViewModel); rot = false: chỉ đặt vị trí cổ tay.
func _hand_to(side: String, slot_vm: Transform3D, rot: bool) -> void:
	var to_sk := (body.transform * _sk_rel()).affine_inverse()
	var ts := to_sk * slot_vm
	ts.basis = ts.basis.orthonormalized()
	var hand_g := ts * sk.get_bone_rest(B["handslot." + side]).affine_inverse()
	var pole := Vector3(-.5, -1, -.4) if side == "r" else Vector3(.5, -1, -.4)
	AttackPose.ik_bones(sk, B["upperarm." + side], B["lowerarm." + side], B["hand." + side], hand_g.origin, pole)
	if rot:
		var cur := sk.get_bone_global_pose(B["hand." + side])
		sk.set_bone_global_pose(B["hand." + side], Transform3D(hand_g.basis, cur.origin))

var _skrel: Transform3D
var _skrel_ok := false
func _sk_rel() -> Transform3D:
	if not _skrel_ok:
		_skrel = Transform3D(); var n: Node = sk
		while n != body: _skrel = (n as Node3D).transform * _skrel; n = n.get_parent()
		_skrel_ok = true
	return _skrel

## Vai (không gian ViewModel) khi thân ở vị trí base.
func _shoulder_vm(side: String, base: Vector3) -> Vector3:
	var t := Transform3D(Basis(Vector3.UP, PI).scaled(Vector3.ONE * BODY_S), base) * _sk_rel()
	return t * sk.get_bone_global_rest(B["upperarm." + side]).origin

func _place_kaykit(right_vm: Transform3D, left_vm: Transform3D, left_rot: bool) -> void:
	# dời thân (vai) theo bàn tay xa nhất để tay ngắn vẫn với tới
	var base := BODY_BASE
	for i in 3:
		var shift := Vector3.ZERO
		for pr in [["r", right_vm.origin], ["l", left_vm.origin]]:
			var sh := _shoulder_vm(pr[0], base); var d: Vector3 = pr[1] - sh
			var L := reach * BODY_S * .92
			if d.length() > L: shift += d.normalized() * (d.length() - L)
		base += shift * .6
	body.position = body.position.lerp(base, .5)
	sk.reset_bone_poses()
	_hand_to("r", right_vm, true)
	_hand_to("l", left_vm, left_rot)

func _mat(spec: String) -> StandardMaterial3D:
	var p := spec.split(":"); var m := StandardMaterial3D.new()
	m.albedo_color = Color(p[1]) if p.size() > 1 else Color(.5, .5, .5)
	m.roughness = .5 if p[0] == "plate" else .9; m.metallic = .2 if p[0] == "plate" else 0.0
	return m

func _arm(spec: Dictionary) -> Dictionary:
	var parts := {}
	for k in [["sleeve", Vector3(.085, .085, 1)], ["cuff", Vector3(.092, .092, .05)], ["glove", Vector3(.07, .08, .085)]]:
		var mi := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = k[1]; mi.mesh = b
		mi.material_override = _mat(spec.get(k[0], "cloth:#666666")); add_child(mi); parts[k[0]] = mi
	return parts

## Đặt một cánh tay: găng ở hand, cổ tay áo ngay sau, tay áo kéo tới khuỷu (ngoài màn hình).
func _place_arm(a: Dictionary, hand: Vector3, elbow: Vector3, along: Vector3) -> void:
	var dir := (elbow - hand).normalized()
	var b := Basis.looking_at(dir, along if absf(along.dot(dir)) < .95 else Vector3.UP)
	a.glove.transform = Transform3D(b, hand + dir * .02)
	a.cuff.transform = Transform3D(b, hand + dir * .075)
	var L := minf(hand.distance_to(elbow), .5)
	a.sleeve.transform = Transform3D(b.scaled(Vector3(1, 1, L)), hand + dir * (.1 + L / 2))

static func _basis(D: Vector3, N: Vector3) -> Basis:
	var y := D.normalized(); var z := (N - y * N.dot(y)).normalized()
	if z.length() < .1: z = y.cross(Vector3.RIGHT).normalized()
	return Basis(y.cross(z), y, z)

func _lerp_pose(a: Array, b: Array, t: float, arc := true) -> Array:
	var p: Vector3
	if arc:
		var va: Vector3 = a[0] - ARC_C; var vb: Vector3 = b[0] - ARC_C
		p = ARC_C + va.normalized().slerp(vb.normalized(), t) * lerpf(va.length(), vb.length(), t)
	else: p = (a[0] as Vector3).lerp(b[0], t)
	return [p, (a[1] as Vector3).normalized().slerp((b[1] as Vector3).normalized(), t), (a[2] as Vector3).lerp(b[2], t)]

static func _mirror(p: Array) -> Array:
	return [Vector3(-p[0].x, p[0].y, p[0].z), Vector3(-p[1].x, p[1].y, p[1].z), Vector3(-p[2].x, p[2].y, p[2].z)]

## Tư thế đích cho tay đang ra đòn; snap: theo ngay không làm mượt (ra đòn phải gắt).
func _target() -> Array:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ty = f.atk_type
	match f.state:
		"windup":
			var k: Array = KEYS[ty]
			return [_lerp_pose(IDLE, k[0], 1 - pow(1 - minf(1, p / .7), 2)), false]
		"release":
			var k: Array = KEYS[ty]
			var q := p * p * (3 - 2 * p) if ty == "slash" else 1 - pow(1 - p, 3)
			return [_lerp_pose(k[0], k[1], q), true]
		"recovery":
			if ty == null or not KEYS.has(ty): return [IDLE, false]
			return [_lerp_pose(KEYS[ty][1], IDLE, p * p * (3 - 2 * p)), true]
		"parry", "wall", "stance": return [GUARD, false]
		"stun", "recoil": return [STUN, false]
		"lunge":
			var k: Array = KEYS["stab"]
			return [_lerp_pose(k[0], k[1], clampf((f.t - .45) / .3, 0, 1)), true]
		"spin":
			var k: Array = KEYS["slash"]
			return [k[0] if f.t < .45 else _lerp_pose(k[0], k[1], clampf((f.t - .45) / .35, 0, 1)), f.t >= .45]
		"kick", "dash", "dodge": return [_lerp_pose(IDLE, STUN, .35, false), false]
		"dead": return [[Vector3(.3, -.9, -.4), Vector3(.5, .3, -.6), Vector3(1, 0, 0)], false]
	return [IDLE, false]

## Đỡ trúng / bị đánh / đòn bị bật: dội tay cầm.
func kick(kind: String) -> void:
	match kind:
		"block": jolt += Vector3(-.02, .05, .09); jolt_r += Vector3(.25, 0, .15)
		"perfect": jolt += Vector3(-.03, .07, .11); jolt_r += Vector3(.35, 0, .2)
		"hit": jolt += Vector3(.08, -.1, .06); jolt_r += Vector3(-.3, .25, -.3)
		"bounced": jolt += Vector3(.12, .02, .1); jolt_r += Vector3(.2, .4, -.4)
		"connect": jolt += Vector3(-.01, .015, .03); jolt_r += Vector3(.08, 0, 0)

func update(dt: float, yaw: float, pitch: float) -> void:
	# đòn của tay nào: song đao nhát hai (hand = 1) chém bằng tay trái
	var left: bool = wp.kind == "dual" and f.hand == 1 and f.state in ["windup", "release", "recovery"]
	var tg := _target()
	var pose: Array = tg[0]
	var main_t: Array = IDLE if left else pose
	var off_t: Array = _mirror(pose) if left else _mirror(IDLE)
	var k := 1.0 if tg[1] else 1 - exp(-22 * dt)
	_trail.call_deferred(dt, left)
	cur = _lerp_pose(cur, main_t, k, false) if not left else _lerp_pose(cur, IDLE, 1 - exp(-16 * dt), false)
	cur_off = _lerp_pose(cur_off, off_t, k if left else 1 - exp(-16 * dt), false)
	# trễ theo chuột, nhún theo nhịp chân, thở, tiếp đất
	var dyaw := angle_difference(last_yaw, yaw); var dp := pitch - last_pitch; last_yaw = yaw; last_pitch = pitch
	sway = sway.lerp(Vector2(clampf(dyaw * 2.2, -.06, .06), clampf(-dp * 2.2, -.05, .05)), 1 - exp(-10 * dt))
	var sp := Vector2(f.vel.x, f.vel.z).length()
	var ph: float = f.walk * PI / 1.1
	var bob := Vector3(sin(ph) * .012, -absf(cos(ph)) * .016, 0) * clampf(sp / 4, 0, 1.4)
	var breath := Vector3(0, sin(Time.get_ticks_msec() / 1000.0 * 1.9) * .004, 0)
	var air: bool = f.vel.y != 0
	if was_air and not air: land = 1.0
	was_air = air; land = maxf(0, land - dt * 4)
	var extra := Vector3(sway.x, sway.y, 0) + bob + breath + Vector3(0, -sin(land * PI) * .04, 0) + jolt
	jolt = jolt.lerp(Vector3.ZERO, 1 - exp(-9 * dt)); jolt_r = jolt_r.lerp(Vector3.ZERO, 1 - exp(-9 * dt))
	var bl: Vector3 = cur[1] if wp.len >= 0 else -cur[1] # dao găm cầm ngược: lưỡi theo −Y
	grip.transform = Transform3D(Basis.from_euler(jolt_r) * _basis(bl, cur[2]), cur[0] + extra)
	off_grip.transform = Transform3D(Basis.from_euler(Vector3(jolt_r.x, -jolt_r.y, -jolt_r.z)) * _basis(cur_off[1], cur_off[2]), cur_off[0] + Vector3(-extra.x, extra.y, extra.z))
	if wp.kind == "shield":
		var guard: bool = f.state in ["parry", "wall", "stance"]
		var at := SHIELD_GUARD if guard else SHIELD_IDLE
		var sh_b := Basis.from_euler(Vector3(.05, .35 if not guard else .1, 0)) # mặt khiên (−Z của khiên) quay ra trước
		off_grip.transform = off_grip.transform.interpolate_with(Transform3D(sh_b, at + Vector3(-extra.x, extra.y, extra.z)), 1 - exp(-18 * dt))
	if body:
		var lt: Transform3D
		if two_hand: lt = Transform3D(grip.transform.basis, grip.transform * (wp.grip_l * .78))
		elif wp.kind == "shield": lt = Transform3D(off_grip.transform.basis, off_grip.transform * Vector3(0, 0, .02))
		else: lt = off_grip.transform
		_place_kaykit(grip.transform, lt, wp.kind == "dual")
		visible = f.state != "dead" or f.dead_t < .5
		return
	# cánh tay khối: khuỷu ở góc dưới màn hình
	var hr: Vector3 = grip.position
	_place_arm(arm_r, hr, Vector3(.42, -.5, .02), grip.transform.basis.y) # khuỷu ở góc dưới phải
	if two_hand:
		var hl: Vector3 = grip.transform * (wp.grip_l * .78)
		_place_arm(arm_l, hl, Vector3(-.3, -.52, .02), grip.transform.basis.y)
	else:
		var hl2: Vector3 = off_grip.position
		_place_arm(arm_l, hl2, Vector3(-.42, -.5, .02), off_grip.transform.basis.y)
	visible = f.state != "dead" or f.dead_t < .5


# ------------------------------------------------------------------ vệt chém của chính mình (không gian ViewModel)
var vtrail: MeshInstance3D
var vtrail_pts: Array = []
func _trail(dt: float, left: bool) -> void:
	if vtrail == null:
		vtrail = MeshInstance3D.new(); vtrail.mesh = ImmediateMesh.new()
		var tm := StandardMaterial3D.new(); tm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; tm.vertex_color_use_as_albedo = true
		tm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; tm.cull_mode = BaseMaterial3D.CULL_DISABLED; tm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		tm.no_depth_test = true
		vtrail.material_override = tm; vtrail.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(vtrail)
	for p in vtrail_pts: p[2] += dt
	vtrail_pts = vtrail_pts.filter(func(p): return p[2] < .2)
	if f.state == "release" or (f.state in ["spin", "lunge"] and f.t > .4):
		var g: Node3D = off_grip if left else grip
		var L: float = absf(wp.len) * .78
		var d := g.transform.basis.y.normalized() * (1.0 if wp.len >= 0 else -1.0)
		var col: Color = FighterView.TYPE_COL.get(f.atk_type, Color.WHITE) if f.atk_type else Color.WHITE
		vtrail_pts.append([g.position + d * L * .35, g.position + d * L, 0.0, col])
	var im: ImmediateMesh = vtrail.mesh; im.clear_surfaces()
	if vtrail_pts.size() < 2: return
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for p in vtrail_pts:
		var a := pow(1 - p[2] / .2, 1.5) * .55; var c: Color = p[3]
		im.surface_set_color(Color(c.r, c.g, c.b, 0)); im.surface_add_vertex(p[0])
		im.surface_set_color(Color(c.lerp(Color.WHITE, .5), a)); im.surface_add_vertex(p[1])
	im.surface_end()
