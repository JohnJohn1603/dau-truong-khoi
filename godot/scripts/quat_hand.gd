# Bàn tay găng cho góc nhìn thứ nhất, lấy từ "LowPoly RPG Characters" (Quaternius, CC0 — models/quat_rpg): bốn ngón liền
# một khối + ngón cái riêng, low-poly mặt phẳng, kiểu hoạt hình. Ở tư thế gốc nhân vật Rogue nắm dao găm (gắn vào xương
# Weapon.R) — lấy các tam giác thuộc xương bàn tay (Fist*, Thumb*) đã skin trên CPU, thành mesh tĩnh, tô phẳng màu găng.
# Khung nắm giống PsxHand: gốc ở tâm lòng nắm (chỗ cán đi qua), X dọc cán về phía ngón trỏ, Y từ cổ tay ra, Z pháp tuyến.
class_name QuatHand

const SRC := "res://models/quat_rpg/rogue.fbx"
const POSE := ["rest", 0.0]          # nắm ôm cán (tư thế gốc)
const POSE_EMPTY := ["rest", 0.0]    # tay không: cũng dùng nắm (găng liền nên nắm rỗng không lộ)
const WRIST_KEEP := .2   # giữ phần cẳng tay lấn vào bàn tay (theo chiều dài bàn tay)
const THICK := Vector3(1, 1.1, 1.7)   # co giãn trong khung nắm: X dọc cán, Y cổ tay → cán, Z bề dày
static var SMOOTH := true
const WIDTH := .12   # bề rộng nắm dọc cán sau khi chuẩn hoá (cỡ bàn tay PSX ~.117)
static var _cache := {}

static func _gx(n: Node, root: Node) -> Transform3D:
	var t := Transform3D()
	while n != root and n != null:
		if n is Node3D: t = (n as Node3D).transform * t
		n = n.get_parent()
	return t

## { mesh, wrist: cổ tay trong khung nắm, width: bề rộng nắm dọc cán } — đơn vị: mét của model (đã nhân tỉ lệ cảnh)
static func bake(side: String, _anim: String = "rest", _t: float = 0.0) -> Dictionary:
	if _cache.has(side): return _cache[side]
	if side == "L":
		# tay trái = tay phải lật gương qua mặt X-Y của khung nắm, đảo thứ tự đỉnh mỗi tam giác
		var r := bake("R")
		var ra: Array = (r.mesh as ArrayMesh).surface_get_arrays(0)
		var mv: PackedVector3Array = ra[Mesh.ARRAY_VERTEX]; var mn: PackedVector3Array = ra[Mesh.ARRAY_NORMAL]
		for i in mv.size(): mv[i].z = -mv[i].z; mn[i].z = -mn[i].z
		ra[Mesh.ARRAY_VERTEX] = mv; ra[Mesh.ARRAY_NORMAL] = mn
		if ra[Mesh.ARRAY_INDEX] != null:
			var ix: PackedInt32Array = ra[Mesh.ARRAY_INDEX]
			for k in range(0, ix.size(), 3): var ti := ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = ti
			ra[Mesh.ARRAY_INDEX] = ix
		else:
			for k in range(0, mv.size(), 3):
				var tv := mv[k + 1]; mv[k + 1] = mv[k + 2]; mv[k + 2] = tv
				var tn := mn[k + 1]; mn[k + 1] = mn[k + 2]; mn[k + 2] = tn
			ra[Mesh.ARRAY_VERTEX] = mv; ra[Mesh.ARRAY_NORMAL] = mn
		var lm := ArrayMesh.new(); lm.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ra)
		var w: Vector3 = r.wrist; w.z = -w.z
		_cache[side] = { mesh = lm, wrist = w, width = r.width }
		return _cache[side]
	var m: Node3D = load(SRC).instantiate()
	var sk: Skeleton3D = m.find_children("*", "Skeleton3D", true, false)[0]
	var body: MeshInstance3D; var dagger: MeshInstance3D
	for n in m.find_children("*", "MeshInstance3D", true, false):
		if n.name == "Rogue": body = n
		elif n.name == "Rogue_Dagger": dagger = n
	var skx := _gx(sk, m)
	var skin := body.skin
	var bind_bone := []
	for i in skin.get_bind_count():
		var bn := skin.get_bind_name(i)
		bind_bone.append(sk.find_bone(bn) if bn != "" else skin.get_bind_bone(i))
	var mats := []
	for i in skin.get_bind_count(): mats.append(sk.get_bone_global_pose(bind_bone[i]) * skin.get_bind_pose(i))
	var arr := body.mesh.surface_get_arrays(0)
	var V: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]; var Bn: PackedInt32Array = arr[Mesh.ARRAY_BONES]; var W: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
	var I: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	var per := Bn.size() / V.size()
	var P := PackedVector3Array(); P.resize(V.size())
	var keep := PackedByteArray(); keep.resize(V.size())
	var c0 := Vector3.ZERO; var nk := 0
	# mu / lòng bàn tay phần gần cổ tay gắn vào xương cẳng tay: giữ các đỉnh của LowerArm.R nằm quá cổ tay một chút
	var fist_p := skx * sk.get_bone_global_pose(sk.find_bone("Fist.R")).origin
	var arm_p := skx * sk.get_bone_global_pose(sk.find_bone("LowerArm.R")).origin
	var end_p := skx * sk.get_bone_global_pose(sk.find_bone("Fist2.R_end")).origin
	var adir := (fist_p - arm_p).normalized(); var hl := fist_p.distance_to(end_p)
	for v in V.size():
		var p := Vector3.ZERO; var best := 0; var bw := -1.0
		for j in per:
			var w := W[v * per + j]
			if w <= 0: continue
			p += (mats[Bn[v * per + j]] as Transform3D) * V[v] * w
			if w > bw: bw = w; best = Bn[v * per + j]
		P[v] = skx * p
		var bname := String(sk.get_bone_name(bind_bone[best]))
		var k := (bname.begins_with("Fist") or bname.begins_with("Thumb")) and bname.ends_with(".R")
		if bname == "LowerArm.R" and (P[v] - fist_p).dot(adir) > -WRIST_KEEP * hl: k = true
		keep[v] = 1 if k else 0
		if k: c0 += P[v]; nk += 1
	c0 /= maxi(nk, 1)
	# trục cán = trục dài (Y) của dao găm gắn ở xương Weapon.R; Rogue cầm ngược (lưỡi ra phía ngón út) nên ngón trỏ
	# hướng về phía chuôi: X = −trục lưỡi
	# BoneAttachment3D chỉ cập nhật khi ở trong cây cảnh: tự ghép tư thế xương Weapon.R với vị trí dao trong attachment
	var att: Node = dagger.get_parent()
	while att != null and not (att is BoneAttachment3D): att = att.get_parent()
	var dx := skx * sk.get_bone_global_pose(sk.find_bone("Weapon.R")) * _gx(dagger, att)
	var axis := dx.basis.y.normalized()
	var c := dx.origin + axis * axis.dot(c0 - dx.origin)
	var wrist := skx * sk.get_bone_global_pose(sk.find_bone("Fist.R")).origin
	var x := -axis
	var y := c - wrist; y = (y - x * y.dot(x)).normalized()
	var fr := Transform3D(Basis(x, y, x.cross(y)).orthonormalized(), c)
	var inv := fr.affine_inverse()
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var lo := INF; var hi := -INF
	for t in range(0, I.size(), 3):
		if not (keep[I[t]] and keep[I[t + 1]] and keep[I[t + 2]]): continue
		for q in 3:
			var pp := (inv * P[I[t + q]]) * THICK   # bàn tay model mỏng như tấm: dày ra cho mập kiểu găng hoạt hình
			lo = minf(lo, pp.x); hi = maxf(hi, pp.x)
			st.add_vertex(pp)
	if SMOOTH: st.index()   # gộp đỉnh trùng → pháp tuyến mượt (khối tròn trịa, dễ đọc hình hơn mặt phẳng tô một màu)
	st.generate_normals()
	# đưa về cỡ chuẩn: bề rộng nắm dọc cán = WIDTH (model gốc đơn vị lớn, nhân vật cao ~2,9)
	var k := WIDTH / maxf(hi - lo, 1e-6)
	var sa := st.commit_to_arrays()
	var sv: PackedVector3Array = sa[Mesh.ARRAY_VERTEX]
	for i in sv.size(): sv[i] *= k
	sa[Mesh.ARRAY_VERTEX] = sv
	var am := ArrayMesh.new(); am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, sa)
	var out := { mesh = am, wrist = (inv * wrist) * THICK * k, width = WIDTH }
	m.free()
	_cache[side] = out
	return out
