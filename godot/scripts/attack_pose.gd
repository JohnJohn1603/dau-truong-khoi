# Lớp tư thế ra đòn chồng lên clip KayKit, để nhìn là biết đối thủ sắp chém, đâm hay đập.
# Clip gốc lấy đà rất ít và chém / đập lúc lấy đà gần như giống nhau (vũ khí ở vai phải). Lớp này đặt tay vũ khí
# bằng IK hai đoạn và xoay cổ tay cho lưỡi chĩa đúng hướng, theo các tư thế khoá phóng đại (nguyên tắc "anticipation":
# lấy đà rõ và chậm, ra đòn nhanh, thu về có kiểm soát):
#   chém ngang: vung hẳn ra sau bên phải, lưỡi nằm ngang, vai xoay theo → quét ngang sang trái
#   đâm       : rút tay về sát hông, mũi chĩa thẳng tới, người ngả sau → thúc thẳng tới, người đổ theo
#   đập       : giơ vũ khí cao qua đầu, lưỡi dựng ngược ra sau, ngả người → bổ thẳng xuống trước mặt
#   đỡ        : lưỡi nằm ngang chắn trước mặt
# Toạ độ trong không gian model (model nhìn về +Z, tay phải ở phía −X, đơn vị của model: cao 2,47).
class_name AttackPose
extends SkeletonModifier3D

const CENTER := Vector3(0, 1.1, 0)   # tâm ngực: tay đi theo cung quanh điểm này
const SHOULDER_R := Vector3(-.22, 1.22, 0)   # vai phải: tay chặt quay quanh điểm này
# tư thế giữa nhát chặt (lúc chạm): tay đưa thẳng ra trước ngang vai, lưỡi chĩa tới — để lưỡi đi lên → trước → xuống
# chứ không vòng qua bên hông (hướng đầu và cuối gần như ngược nhau)
const OVER_MID_3P := [Vector3(-.2, 1.3, .52), Vector3(-.08, .18, 1), 0.0, -12.0]
# loại đòn → [tư thế cuối lấy đà, tư thế cuối ra đòn]; mỗi tư thế: tay, hướng lưỡi, xoay thân (độ, quanh trục đứng), ngả thân (độ)
const KEYS_3P := {
	"slash": [[Vector3(-.62, 1.16, -.06), Vector3(-1, -.08, -.1), -40.0, -4.0], [Vector3(.48, 1.02, .4), Vector3(1, -.05, .45), 34.0, 6.0]],
	"stab": [[Vector3(-.4, 1.02, -.28), Vector3(.28, .04, 1), -24.0, -12.0], [Vector3(-.12, 1.08, .7), Vector3(0, -.02, 1), 16.0, 14.0]],
	# chặt: giơ cao lệch ra ngoài cái đầu to (bên phải), lưỡi ngả ra sau vai, người ngả sau và vặn nhẹ;
	# bổ xuống theo cung quanh vai phải, lưỡi trễ rồi quật theo (cổ tay), người gập vừa phải
	"over": [[Vector3(-.46, 1.44, -.06), Vector3(-.3, .88, -.36), -10.0, -10.0], [Vector3(-.2, .86, .5), Vector3(-.04, -.72, .7), 4.0, -14.0]],
}
const GUARD_3P := [Vector3(-.08, 1.42, .42), Vector3(1, .18, .1), -6.0, 0.0]
# góc nhìn thứ nhất: thế đỡ thấp, lưỡi chéo từ dưới phải lên trên trái, tay không giơ ngang mắt (không che màn hình)
const GUARD_FP := [Vector3(-.1, 1.26, .46), Vector3(1, .32, .25), -4.0, 0.0]
# góc nhìn thứ nhất: tay ngang tầm ngực, lưỡi luôn trong khung hình phía dưới bên phải; không giơ lên sát mặt
const KEYS_FP := {
	"slash": [[Vector3(-.5, 1.3, .22), Vector3(-.9, .45, .35), -28.0, -2.0], [Vector3(.36, 1.14, .4), Vector3(1, -.1, .55), 26.0, 4.0]],
	"stab": [[Vector3(-.32, 1.12, .12), Vector3(.12, .12, 1), -16.0, -6.0], [Vector3(-.12, 1.22, .5), Vector3(0, .02, 1), 10.0, 6.0]],
	"over": [[Vector3(-.36, 1.48, .22), Vector3(-.15, 1, .25), -4.0, -4.0], [Vector3(-.12, .98, .48), Vector3(0, -.75, .65), 4.0, 12.0]],
}

var view                     # FighterView
var bones := {}
var blade_local := Vector3(0, 1, 0)   # hướng lưỡi trong không gian xương handslot.r
var two_hand := true
var grip_l := Vector3(0, -.18, 0)   # chỗ tay trái nắm (không gian vũ khí)
var wkind := ""
var wnode: Node3D
# vũ khí trượt dọc tay phải [lấy đà, kết thúc] (đơn vị vũ khí): giáo đẩy qua tay khi đâm; rìu / chuỳ tay trên trượt xuống khi bổ
const SLIDE := { "spear": { "stab": [-.06, .3], "over": [0.0, .14] }, "axe": { "over": [-.18, 0.0], "slash": [-.08, 0.0] }, "mace": { "over": [-.18, 0.0], "slash": [-.08, 0.0] } }
var w := 0.0                 # độ đậm của lớp
var fp := false              # người chơi trên máy này (góc nhìn thứ nhất)
var pitch := 0.0             # người chơi: cúi / ngẩng (rad) để tay theo tầm nhìn
var last := [Vector3.ZERO, Vector3.FORWARD, 0.0, 0.0]

func setup(v, skel: Skeleton3D, wp: Dictionary, two: bool) -> void:
	view = v; two_hand = two
	grip_l = wp.grip_l; wkind = wp.kind; wnode = wp.w
	for n in ["hips", "head", "spine", "chest", "upperarm.r", "lowerarm.r", "wrist.r", "hand.r", "handslot.r", "upperarm.l", "lowerarm.l", "hand.l", "handslot.l"]:
		bones[n] = skel.find_bone(n)
	# khung vũ khí gắn thẳng vào handslot.r: lưỡi theo +Y (dao găm cầm ngược: −Y)
	blade_local = Vector3(0, -1, 0) if wp.len < 0 else Vector3(0, 1, 0)

static func _ease_out(x: float) -> float: return 1 - (1 - x) * (1 - x)
static func _smooth(x: float) -> float: return x * x * (3 - 2 * x)

## Tư thế đích lúc này và độ đậm mong muốn, theo trạng thái lõi.
func _target(f) -> Array:
	var KEYS: Dictionary = KEYS_FP if fp else KEYS_3P
	var GUARD: Array = GUARD_FP if fp else GUARD_3P
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ty = f.atk_type
	match f.state:
		"windup":
			var k: Array = KEYS[ty]
			# lấy đà: tới tư thế khoá trong 70% đầu rồi giữ (nhìn rõ trước khi ra đòn)
			return [_lerp_pose(GUARD if f.morphed else k[0], k[0], 1.0), _ease_out(minf(1, p / .7))]
		"release":
			var k: Array = KEYS[ty]
			if ty == "over":
				# chặt: tăng tốc dần tới lúc chạm rồi dừng gắt; tay đi cung quanh vai, lưỡi trễ rồi quật theo
				var qo := _smooth(pow(p, .8))
				var qb := pow(qo, 1.5)
				var pa: Array = _lerp_pose(k[0], OVER_MID_3P, minf(qo * 2, 1), SHOULDER_R, minf(qb * 2, 1))
				if qo <= .5 and qb <= .5: return [pa, 1.0]
				var pb: Array = _lerp_pose(OVER_MID_3P, k[1], maxf(qo * 2 - 1, 0), SHOULDER_R, maxf(qb * 2 - 1, 0))
				return [[pb[0] if qo > .5 else pa[0], pb[1] if qb > .5 else pa[1], pb[2] if qo > .5 else pa[2], pb[3] if qo > .5 else pa[3]], 1.0]
			var q := 1 - pow(1 - p, 3) if ty != "slash" else _smooth(p) # đâm, đập: lao ngay; chém: quét đều
			return [_lerp_pose(k[0], k[1], q), 1.0]
		"recovery":
			if ty == null: return [last, 0.0]
			return [KEYS[ty][1], 1 - _smooth(p)]
		"parry", "wall", "stance": return [GUARD, 1.0]
		"lunge":
			var k: Array = KEYS["stab"]
			return [_lerp_pose(k[0], k[1], clampf((f.t - .45) / .3, 0, 1)), 1.0]
		"spin":
			var k: Array = KEYS["slash"]
			return [k[0] if f.t < .45 else k[1], 1.0]
	return [last, 0.0]

func _lerp_pose(a: Array, b: Array, t: float, pivot := CENTER, tb := -1.0) -> Array:
	# tay theo cung quanh tâm (ngực, hoặc vai với nhát chặt) để không cắt xuyên người; tb: tiến độ riêng của lưỡi (trễ rồi quật)
	if tb < 0: tb = t
	var va: Vector3 = a[0] - pivot; var vb: Vector3 = b[0] - pivot
	var dir := va.normalized().slerp(vb.normalized(), t) if va.normalized().dot(vb.normalized()) > -.98 else va.normalized().lerp(vb.normalized(), t).normalized()
	var hand := pivot + dir * lerpf(va.length(), vb.length(), t)
	return [hand, (a[1] as Vector3).normalized().slerp((b[1] as Vector3).normalized(), tb), lerpf(a[2], b[2], t), lerpf(a[3], b[3], t)]

func _process_modification_with_delta(delta: float) -> void:
	var sk := get_skeleton()
	if sk == null or view == null or view.f == null: return
	var f = view.f
	_react(sk, delta)
	var tg := _target(f)
	var want: float = tg[1]
	if f.state == "dead": want = 0.0
	w += (want - w) * (1 - exp(-(30.0 if want > w else 10.0) * delta))
	if want > 0: last = tg[0]
	if w < .01: return
	var pose: Array = tg[0] if want > 0 else last
	# chặt: clip gốc có bước dồn tới ~nửa mét, cả thân (và cái đầu / mũ to) lao về phía đối thủ che mất vũ khí — giữ hông lại
	if f.atk_type == "over" and f.state in ["windup", "release", "recovery"] and bones["hips"] >= 0:
		var hp := sk.get_bone_pose_position(bones["hips"]); var hr := sk.get_bone_rest(bones["hips"]).origin
		sk.set_bone_pose_position(bones["hips"], Vector3(lerpf(hp.x, hr.x, .7 * w), hp.y, lerpf(hp.z, hr.z, .7 * w)))
	var hand: Vector3 = pose[0]; var blade: Vector3 = (pose[1] as Vector3).normalized()
	# người chơi: cả tư thế xoay theo góc cúi / ngẩng quanh vai
	if pitch != 0.0:
		var rp := Basis(Vector3.RIGHT, -pitch * .8)
		hand = CENTER + rp * (hand - CENTER); blade = rp * blade
	# thân: xoay quanh trục đứng và ngả tới / lui
	_rot_bone(sk, bones["spine"], Quaternion(Vector3.UP, deg_to_rad(pose[2]) * .5 * w) * Quaternion(Vector3.RIGHT, deg_to_rad(pose[3]) * .5 * w))
	_rot_bone(sk, bones["chest"], Quaternion(Vector3.UP, deg_to_rad(pose[2]) * .5 * w) * Quaternion(Vector3.RIGHT, deg_to_rad(pose[3]) * .5 * w))
	# tay phải tới đích (đích tính trong khung thân đã xoay, rồi trộn theo w với vị trí tay của clip)
	var cur_hand := sk.get_bone_global_pose(bones["hand.r"]).origin
	var chest_rot := Quaternion(Vector3.UP, deg_to_rad(pose[2]) * w) * Quaternion(Vector3.RIGHT, deg_to_rad(pose[3]) * w)
	var target := cur_hand.lerp(CENTER + chest_rot * (hand - CENTER), w)
	_ik(sk, bones["upperarm.r"], bones["lowerarm.r"], bones["hand.r"], target, Vector3(-.4, -1, -.6))
	# cổ tay: lưỡi chĩa đúng hướng
	var hs := sk.get_bone_global_pose(bones["handslot.r"])
	var now_dir := (hs.basis * blade_local).normalized()
	var want_dir := now_dir.slerp(chest_rot * blade, w)
	if now_dir.dot(want_dir) < .9999: _rot_bone(sk, bones["hand.r"], arc(now_dir, want_dir))
	if OS.has_environment("POSE_DEBUG"): print(f.state, " ", f.atk_type, " w=", snappedf(w, .01), " tgt=", target.snappedf(.01), " hand=", sk.get_bone_global_pose(bones["hand.r"]).origin.snappedf(.01), " want=", want_dir.snappedf(.01), " got=", (sk.get_bone_global_pose(bones["handslot.r"]).basis * blade_local).normalized().snappedf(.01), " bl=", blade_local.snappedf(.01))
	# vũ khí hai tay: tay trái nắm đúng chỗ trên cán (theo từng vũ khí), bàn tay ôm cán từ phía đối diện
	var sl := _slide(f)
	if wnode: wnode.position = Vector3(0, sl * WSCALE, 0)
	if two_hand and bones["hand.l"] >= 0:
		var hs2 := sk.get_bone_global_pose(bones["handslot.r"])
		var want_slot := Transform3D(hs2.basis.orthonormalized() * Basis(Vector3.UP, PI), hs2 * ((grip_l + Vector3(0, sl, 0)) * WSCALE))
		var want_hand := want_slot * sk.get_bone_rest(bones["handslot.l"]).affine_inverse()
		var cur_l := sk.get_bone_global_pose(bones["hand.l"])
		_ik(sk, bones["upperarm.l"], bones["lowerarm.l"], bones["hand.l"], cur_l.origin.lerp(want_hand.origin, w), Vector3(.4, -1, -.6))
		var now_l := sk.get_bone_global_pose(bones["hand.l"])
		var q := now_l.basis.get_rotation_quaternion().slerp(want_hand.basis.get_rotation_quaternion(), w)
		sk.set_bone_global_pose(bones["hand.l"], Transform3D(Basis(q).scaled(now_l.basis.get_scale()), now_l.origin))

const WSCALE := 1.2 / .7825   # FighterView.WPN / SCALE: vũ khí trong không gian xương

func _slide(f) -> float:
	var t: Dictionary = SLIDE.get(wkind, {})
	if f.atk_type == null or not t.has(f.atk_type): return 0.0
	var v: Array = t[f.atk_type]
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	match f.state:
		"windup": return v[0] * _ease_out(minf(1, p / .7))
		"release": return lerpf(v[0], v[1], _smooth(p))
		"recovery": return lerpf(v[1], 0, _smooth(p))
	return 0.0

# ------------------------------------------------------------------ phản ứng: trúng đòn, đỡ trúng, bị bật đòn
var react_kind := ""
var react_t := 9.0
var react_dir := Vector3.FORWARD   # hướng nhát đánh trong không gian xương (từ kẻ đánh tới người bị đánh)
var react_amt := 1.0
const REACT_T := { "hit": .36, "heavy": .5, "block": .26, "bounce": .42 }

## Gọi từ FighterView khi có sự kiện. dir_model: hướng đẩy (không gian xương), amt: độ mạnh (1 = đòn thường).
func react(kind: String, dir_model: Vector3, amt := 1.0) -> void:
	react_kind = kind; react_t = 0; react_dir = Vector3(dir_model.x, 0, dir_model.z).normalized(); react_amt = clampf(amt, .4, 1.8)

func _react(sk: Skeleton3D, delta: float) -> void:
	var f = view.f
	if f.state == "dead": react_t = 9; return
	react_t += delta
	# choáng: người lảo đảo nhẹ suốt thời gian choáng
	if f.state == "stun":
		var wob := sin(f.t * 11) * deg_to_rad(5) * (1 - clampf(f.t / maxf(f.dur, .01), 0, 1))
		_rot_bone(sk, bones["spine"], Quaternion(Vector3.FORWARD, wob) * Quaternion(Vector3.RIGHT, deg_to_rad(8)))
	if not REACT_T.has(react_kind) or react_t >= REACT_T[react_kind]: return
	var u: float = react_t / REACT_T[react_kind]
	# giật nhanh (đỉnh ở ~20% thời gian) rồi về chậm
	var k := sin(minf(u / .2, 1) * PI / 2) * (1 - smoothstep(.2, 1, u)) if u > .0 else 0.0
	var ax := Vector3.UP.cross(react_dir).normalized()
	if ax.length() < .1: return
	var deg := 0.0; var head := 0.0; var down := 0.0
	match react_kind:
		"hit": deg = 20; head = 16
		"heavy": deg = 30; head = 22; down = 14   # đòn đập: gập người xuống
		"block": deg = 7; head = 4
		"bounce": deg = 16; head = 12              # đòn bị đỡ / phản: bật ngửa ra sau
	deg *= react_amt * k; head *= react_amt * k; down *= react_amt * k
	var q := Quaternion(ax, deg_to_rad(deg))
	_rot_bone(sk, bones["spine"], Quaternion(ax, deg_to_rad(deg) * .4) * Quaternion(Vector3.RIGHT, deg_to_rad(down)))
	_rot_bone(sk, bones["chest"], Quaternion(ax, deg_to_rad(deg) * .6))
	if bones["head"] >= 0: _rot_bone(sk, bones["head"], Quaternion(ax, deg_to_rad(head)) * Quaternion(Vector3.FORWARD, deg_to_rad(head) * .3 * signf(ax.z + .001)))

## Phép xoay ngắn nhất đưa hướng a tới hướng b; a gần ngược b thì xoay nửa vòng quanh một trục vuông góc.
static func arc(a: Vector3, b: Vector3) -> Quaternion:
	var d := a.dot(b)
	if d > .99999: return Quaternion.IDENTITY
	if d < -.9999:
		var ax := a.cross(Vector3.UP)
		if ax.length() < .1: ax = a.cross(Vector3.RIGHT)
		return Quaternion(ax.normalized(), PI)
	var ax := a.cross(b).normalized()
	return Quaternion(ax, acos(clampf(d, -1, 1)))

## IK hai đoạn dùng chung (tay cầm góc nhìn thứ nhất).
static func ik_bones(sk: Skeleton3D, a: int, b: int, c: int, target: Vector3, pole: Vector3) -> void:
	var tmp := AttackPose.new(); tmp._ik(sk, a, b, c, target, pole); tmp.free()

## Xoay xương i quanh gốc của nó bằng q (trong không gian model); con cháu đi theo.
func _rot_bone(sk: Skeleton3D, i: int, q: Quaternion) -> void:
	if i < 0: return
	var g := sk.get_bone_global_pose(i)
	g.basis = Basis(q) * g.basis
	sk.set_bone_global_pose(i, g)

## IK hai đoạn: đặt khớp vai-khuỷu-cổ tay sao cho cổ tay tới target; pole: hướng khuỷu tay chĩa ra.
func _ik(sk: Skeleton3D, a: int, b: int, c: int, target: Vector3, pole: Vector3) -> void:
	var pa := sk.get_bone_global_pose(a).origin; var pb := sk.get_bone_global_pose(b).origin; var pc := sk.get_bone_global_pose(c).origin
	var la := pa.distance_to(pb); var lb := pb.distance_to(pc)
	var to := target - pa; var d := clampf(to.length(), .05, (la + lb) * .999)
	var dir := to.normalized()
	# khuỷu: trên mặt phẳng chứa dir và pole
	var cos_a := clampf((la * la + d * d - lb * lb) / (2 * la * d), -1, 1)
	var side := (pole - dir * pole.dot(dir)).normalized()
	var elbow := pa + dir * (la * cos_a) + side * (la * sqrt(1 - cos_a * cos_a))
	var q1 := arc((pb - pa).normalized(), (elbow - pa).normalized())
	_rot_bone(sk, a, q1)
	pb = sk.get_bone_global_pose(b).origin; pc = sk.get_bone_global_pose(c).origin
	var hand_goal := pa + dir * d
	var q2 := arc((pc - pb).normalized(), (hand_goal - pb).normalized())
	_rot_bone(sk, b, q2)
