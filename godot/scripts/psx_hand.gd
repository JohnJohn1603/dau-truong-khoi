# Bàn tay có ngón cho góc nhìn thứ nhất, lấy từ "PSX First Person Arms" (Drillimpact, CC0 — models/psx_arms):
# đặt khung xương theo một khung hình của động tác cầm dao (nắm tay ôm cán), tính đỉnh đã skin trên CPU, giữ lại các tam
# giác thuộc bàn tay (lòng bàn tay, ngón) — thành mesh tĩnh, bỏ texture (tô phẳng màu găng nhân vật cho hợp đồ hoạ cartoon).
# Trả về khung nắm: gốc ở tâm lòng nắm (chỗ cán đi qua), X dọc cán về phía ngón trỏ, Y từ cổ tay ra, Z pháp tuyến.
class_name PsxHand

const SRC := "res://models/psx_arms/arms_rig.glb"
const POSE := ["knife_idle", 0.0]       # nắm ôm cán
const POSE_EMPTY := ["guard_idle", 0.0]  # nắm đấm kín (tay không cầm gì)
const INFLATE := .0035
static var MITTEN := true          # bốn ngón gom một cụm (kiểu găng Lego, giữ ngón cái)
const FINGER_WIDE := 2.15         # nới bề ngang mỗi ngón (dọc cán) để bốn ngón chồng lên nhau thành một cụm
const FINGER_PUFF := 1.2          # phồng bề dày ngón
static var FLAT := true            # tô mặt phẳng low-poly
static var _cache := {}

static func _is_hand_bone(n: String, side: String) -> bool:
	if not n.ends_with("." + side): return false
	return n.begins_with("f_") or n.begins_with("thumb") or n.begins_with("palm") or n.begins_with("hand")

## { mesh: ArrayMesh (không gian khung nắm, đơn vị mét của model), wrist: Vector3 (cổ tay trong khung nắm), width: bề rộng nắm dọc cán }
static func bake(side: String, anim: String = POSE[0], t: float = POSE[1]) -> Dictionary:
	var key := "%s/%s/%f" % [side, anim, t]
	if _cache.has(key): return _cache[key]
	if side == "L":
		# các động tác nắm của model chỉ cuộn tay phải: tay trái = tay phải lật gương qua mặt X-Y của khung nắm
		# (ngón trỏ vẫn về phía mũi, cổ tay vẫn ở −Y), đảo chiều tam giác cho mặt ngoài đúng
		var r := bake("R", anim, t)
		var ra: Array = (r.mesh as ArrayMesh).surface_get_arrays(0)
		var mv: PackedVector3Array = ra[Mesh.ARRAY_VERTEX]; var mn: PackedVector3Array = ra[Mesh.ARRAY_NORMAL]
		for i in mv.size(): mv[i].z = -mv[i].z; mn[i].z = -mn[i].z
		ra[Mesh.ARRAY_VERTEX] = mv; ra[Mesh.ARRAY_NORMAL] = mn
		if ra[Mesh.ARRAY_INDEX] != null:
			var ix: PackedInt32Array = ra[Mesh.ARRAY_INDEX]
			for k in range(0, ix.size(), 3): var tmp := ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = tmp
			ra[Mesh.ARRAY_INDEX] = ix
		else:   # mesh mặt phẳng (không chỉ số): đảo thứ tự đỉnh trong từng tam giác
			for k in range(0, mv.size(), 3):
				var tv := mv[k + 1]; mv[k + 1] = mv[k + 2]; mv[k + 2] = tv
				var tn := mn[k + 1]; mn[k + 1] = mn[k + 2]; mn[k + 2] = tn
			ra[Mesh.ARRAY_VERTEX] = mv; ra[Mesh.ARRAY_NORMAL] = mn
		var lm := ArrayMesh.new(); lm.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ra)
		var w: Vector3 = r.wrist; w.z = -w.z
		_cache[key] = { mesh = lm, wrist = w, width = r.width }
		return _cache[key]
	var m: Node3D = load(SRC).instantiate()
	var ap: AnimationPlayer = m.find_children("*", "AnimationPlayer", true, false)[0]
	var sk: Skeleton3D = m.find_children("*", "Skeleton3D", true, false)[0]
	var mi: MeshInstance3D = m.find_children("*", "MeshInstance3D", true, false)[0]
	var a := ap.get_animation(anim.replace(".", "_"))
	# áp khung hình trực tiếp lên xương (không cần cây cảnh)
	for tr in a.get_track_count():
		var path := String(a.track_get_path(tr)); var bn := path.get_slice(":", 1)
		var bi := sk.find_bone(bn)
		if bi < 0: continue
		match a.track_get_type(tr):
			Animation.TYPE_POSITION_3D: sk.set_bone_pose_position(bi, a.position_track_interpolate(tr, t))
			Animation.TYPE_ROTATION_3D: sk.set_bone_pose_rotation(bi, a.rotation_track_interpolate(tr, t))
			Animation.TYPE_SCALE_3D: sk.set_bone_pose_scale(bi, a.scale_track_interpolate(tr, t))
	sk.force_update_all_bone_transforms()
	var skin := mi.skin
	var bind_bone := []
	for i in skin.get_bind_count():
		var bn := skin.get_bind_name(i)
		bind_bone.append(sk.find_bone(bn) if bn != "" else skin.get_bind_bone(i))
	var mats := []
	for i in skin.get_bind_count(): mats.append(sk.get_bone_global_pose(bind_bone[i]) * skin.get_bind_pose(i))
	var arr := mi.mesh.surface_get_arrays(0)
	var V: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]; var Bn: PackedInt32Array = arr[Mesh.ARRAY_BONES]; var W: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
	var I: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	var per := Bn.size() / V.size()
	var P := PackedVector3Array(); P.resize(V.size())
	var keep := PackedByteArray(); keep.resize(V.size())
	for v in V.size():
		var p := Vector3.ZERO; var best := 0; var bw := -1.0
		for j in per:
			var w := W[v * per + j]
			if w <= 0: continue
			p += (mats[Bn[v * per + j]] as Transform3D) * V[v] * w
			if w > bw: bw = w; best = Bn[v * per + j]
		P[v] = p
		var bname := sk.get_bone_name(bind_bone[best])
		keep[v] = 1 if _is_hand_bone(bname, side) else 0
		if MITTEN and bname.begins_with("f_"): P[v] = _widen(P[v], sk, bind_bone[best])
	# khung nắm từ xương: trục cán qua đốt giữa các ngón (út → trỏ), tâm giữa đốt giữa các ngón và gốc ngón
	var g := func(n: String) -> Vector3: return sk.get_bone_global_pose(sk.find_bone(n + "." + side)).origin
	var mid2: Vector3 = (g.call("f_index.02") + g.call("f_middle.02") + g.call("f_ring.02") + g.call("f_pinky.02")) / 4
	var base1: Vector3 = (g.call("f_index.01") + g.call("f_middle.01") + g.call("f_ring.01") + g.call("f_pinky.01")) / 4
	var wrist: Vector3 = g.call("hand")
	var x: Vector3 = (g.call("f_index.02") - g.call("f_pinky.02")).normalized()
	var mid3: Vector3 = (g.call("f_index.03") + g.call("f_middle.03") + g.call("f_ring.03") + g.call("f_pinky.03")) / 4
	# lòng nắm: giữa gốc ngón (đốt 1) và đầu ngón đã cuộn vào (đốt 3)
	var c: Vector3 = base1.lerp(mid3, .5)
	var y := c - wrist; y = (y - x * y.dot(x)).normalized()
	var fr := Transform3D(Basis(x, y, x.cross(y)).orthonormalized(), c)
	var inv := fr.affine_inverse()
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var lo := INF; var hi := -INF
	for k in range(0, I.size(), 3):
		if not (keep[I[k]] and keep[I[k + 1]] and keep[I[k + 2]]): continue
		for q in 3:
			var pp := inv * P[I[k + q]]
			lo = minf(lo, pp.x); hi = maxf(hi, pp.x)
			st.add_vertex(pp)
	st.index(); st.generate_normals()
	# phồng nhẹ theo pháp tuyến: tròn, mập hơn — hợp đồ hoạ cartoon hơn tay người thật
	var sa := st.commit_to_arrays()
	var sv: PackedVector3Array = sa[Mesh.ARRAY_VERTEX]; var sn: PackedVector3Array = sa[Mesh.ARRAY_NORMAL]
	for i in sv.size(): sv[i] += sn[i] * INFLATE
	sa[Mesh.ARRAY_VERTEX] = sv
	var am := ArrayMesh.new(); am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, sa)
	if FLAT:
		# mặt phẳng low-poly (mỗi tam giác một pháp tuyến): khối găng góc cạnh kiểu nhân vật hoạt hình low-poly
		var fs := SurfaceTool.new(); fs.create_from(am, 0); fs.deindex(); fs.generate_normals()
		am = fs.commit()
	var out := { mesh = am, wrist = inv * wrist, width = hi - lo }
	m.free()
	_cache[key] = out
	return out


## Một đỉnh của ngón (đã skin): nới khoảng cách tới trục đốt ngón — theo hướng dọc cán (ngang bàn tay) nhiều, các hướng
## khác ít — nên bốn ngón chồng lên nhau thành một cụm liền như găng Lego mà vẫn giữ dáng cuộn của tay thật.
static func _widen(p: Vector3, sk: Skeleton3D, b: int) -> Vector3:
	var a := sk.get_bone_global_pose(b).origin
	var kids := sk.get_bone_children(b)
	var e: Vector3 = sk.get_bone_global_pose(kids[0]).origin if kids.size() > 0 else a + (a - sk.get_bone_global_pose(sk.get_bone_parent(b)).origin) * .8
	var ax := e - a; var L2 := ax.length_squared()
	var t := clampf((p - a).dot(ax) / maxf(L2, 1e-9), 0, 1)
	var c := a + ax * t
	# hướng ngang bàn tay: từ ngón út sang ngón trỏ, cùng phía ở mọi ngón
	var side := sk.get_bone_name(b).get_slice(".", 2)
	var lat := sk.get_bone_global_pose(sk.find_bone("f_index.01." + side)).origin - sk.get_bone_global_pose(sk.find_bone("f_pinky.01." + side)).origin
	lat = (lat - ax * lat.dot(ax) / maxf(L2, 1e-9)).normalized()
	var d := p - c
	var dl := lat * d.dot(lat)
	return c + dl * FINGER_WIDE + (d - dl) * FINGER_PUFF
