# Bàn tay găng hoạt hình dựng bằng code cho góc nhìn thứ nhất: lòng bàn tay + khối bốn ngón liền cuộn ôm cán + ngón cái
# vòng qua phía ngón trỏ, bo tròn, pháp tuyến mượt. Dựng thẳng quanh cán nên luôn ôm khít, không cần model ngoài.
# Khung nắm như PsxHand: gốc ở tâm cán, X dọc cán về phía ngón trỏ, Y từ cổ tay về cán, Z = X × Y (tay phải: mu ở −Z).
class_name MittHand

const R_IN := .0155          # bán kính lỗ nắm (cán thử .014)
const T := .027              # bề dày khối ngón
const X0 := -.056            # mép ngón út
const X1 := .05              # mép ngón trỏ
const WRIST_Y := -.074
const WRAP := [-.6, 4.35]    # góc cuộn khối ngón (rad): từ phía mu, qua đỉnh, vòng về lòng bàn tay
const NU := 10; const NV := 6; const NA := 12; const NP := 10   # ít mặt: low-poly mặt phẳng như găng Normalgon
static var FACETED := true
static var _cache := {}

static func _spow(v: float, e: float) -> float: return signf(v) * pow(absf(v), e)

# siêu elip khối: tâm c, nửa cạnh h, độ vuông e (nhỏ = vuông hơn), xoay bởi basis b
static func _blob(st: SurfaceTool, c: Vector3, h: Vector3, e: float, b := Basis(), nu := NU, nv := NV) -> void:
	var base := _n
	for j in nv + 1:
		var v := -PI / 2 + PI * j / nv
		for i in nu + 1:
			var u := -PI + TAU * i / nu
			var p := Vector3(_spow(cos(v), e) * _spow(cos(u), e), _spow(sin(v), e), _spow(cos(v), e) * _spow(sin(u), e)) * h
			st.add_vertex(c + b * p); _n += 1
	for j in nv:
		for i in nu:
			var a := base + j * (nu + 1) + i; var d := a + nu + 1
			st.add_index(a); st.add_index(d); st.add_index(a + 1)
			st.add_index(a + 1); st.add_index(d); st.add_index(d + 1)

# ống quét theo cung tròn quanh trục X: tiết diện siêu elip (nửa rộng hx dọc X, nửa dày ht theo bán kính), hai đầu thu tròn
static func _sweep(st: SurfaceTool, xc: float, hx: float, rc: float, ht: float, a0: float, a1: float, e: float, cap0: bool, cap1: bool, na := NA, np := NP, xs := 0.0) -> void:
	var base := _n
	for k in na + 1:
		var f := float(k) / na
		var a := lerpf(a0, a1, f)
		var s := 1.0
		var cn := 3
		if cap1 and k > na - cn: s = sqrt(maxf(0.0, 1.0 - pow(float(k - (na - cn)) / cn, 2.0)))
		if cap0 and k < cn: s = sqrt(maxf(0.0, 1.0 - pow(float(cn - k) / cn, 2.0)))
		s = maxf(s, .02)
		var x := xc + xs * f
		for i in np + 1:
			var u := TAU * i / np
			var px := _spow(cos(u), e) * hx * s; var pr := _spow(sin(u), e) * ht * sqrt(s)
			var r := rc + pr
			st.add_vertex(Vector3(x + px, r * sin(a), -r * cos(a))); _n += 1
	for k in na:
		for i in np:
			var p := base + k * (np + 1) + i; var q := p + np + 1
			st.add_index(p); st.add_index(p + 1); st.add_index(q)
			st.add_index(p + 1); st.add_index(q + 1); st.add_index(q)

static var _n := 0
static var _V: PackedVector3Array; static var _N: PackedVector3Array; static var _I: PackedInt32Array
static func _begin() -> SurfaceTool:
	_n = 0; var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES); return st
static func _flush(st: SurfaceTool) -> void:
	var a := st.commit_to_arrays()
	# đảo chiều tam giác (hai hàm dựng quấn ngược) rồi tính pháp tuyến cho đúng mặt ngoài
	var ix0: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	for k in range(0, ix0.size(), 3): var t := ix0[k + 1]; ix0[k + 1] = ix0[k + 2]; ix0[k + 2] = t
	var st2 := SurfaceTool.new(); st2.create_from_arrays(a)
	st2.generate_normals(); a = st2.commit_to_arrays()
	var off := _V.size()
	_V.append_array(a[Mesh.ARRAY_VERTEX]); _N.append_array(a[Mesh.ARRAY_NORMAL])
	for q in (a[Mesh.ARRAY_INDEX] as PackedInt32Array): _I.append(q + off)

static func bake(side: String, _anim: String = "", _t: float = 0.0) -> Dictionary:
	if _cache.has(side): return _cache[side]
	if side == "L":
		var r := bake("R")
		var ra: Array = (r.mesh as ArrayMesh).surface_get_arrays(0)
		var mv: PackedVector3Array = ra[Mesh.ARRAY_VERTEX]; var mn: PackedVector3Array = ra[Mesh.ARRAY_NORMAL]
		for i in mv.size(): mv[i].z = -mv[i].z; mn[i].z = -mn[i].z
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
	var am := ArrayMesh.new()
	var xm := (X0 + X1) / 2; var hx := (X1 - X0) / 2
	_V = PackedVector3Array(); _N = PackedVector3Array(); _I = PackedInt32Array()
	# lòng + mu bàn tay: khối bo tròn từ cổ tay tới sát cán, dày về phía mu
	var st := _begin(); _blob(st, Vector3(xm - .002, (WRIST_Y - .004) / 2 - .002, -R_IN * .55), Vector3(hx * .97, -WRIST_Y / 2 + .006, R_IN + T * .5), .55); _flush(st)
	# khối bốn ngón liền cuộn quanh cán
	st = _begin(); _sweep(st, xm, hx * .98, R_IN + T / 2, T / 2, WRAP[0], WRAP[1], .45, false, true); _flush(st)
	# gò ngón cái ở phía lòng bàn tay, gần ngón trỏ
	st = _begin(); _blob(st, Vector3(X1 - .024, -.046, R_IN * .55), Vector3(.022, .03, .019), .7, Basis(Vector3(0, 0, 1), -.35)); _flush(st)
	# ngón cái: cung vòng quanh cán bên ngoài khối ngón, phía ngón trỏ
	st = _begin(); _sweep(st, X1 - .017, .0135, R_IN + T + .003, .0115, 4.45, 2.6, .7, true, true, 18, 12, .004); _flush(st)
	var arr := []; arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = _V; arr[Mesh.ARRAY_NORMAL] = _N; arr[Mesh.ARRAY_INDEX] = _I
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	if FACETED:
		var fs := SurfaceTool.new(); fs.create_from(am, 0); fs.deindex(); fs.generate_normals()
		am = fs.commit()
	var out := { mesh = am, wrist = Vector3(xm - .004, WRIST_Y, -R_IN * .4), width = X1 - X0 }
	_cache[side] = out
	return out
