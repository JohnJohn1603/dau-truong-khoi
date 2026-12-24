# Hình vũ khí, chuyển từ client/src/rig/weapon.js: voxel dựng sẵn (kiếm, rìu, giáo, kiếm khiên, song đao, dao găm)
# hoặc model GLB (chùy). Khung chung: mét, tay phải ở gốc, chuôi → mũi theo +Y (dao găm cầm ngược: lưỡi theo −Y).
# build(weapon_id) → { w: Node3D, off: Node3D | null (khiên / đao thứ hai), len: độ dài tới mũi (âm: lưỡi theo −Y), kind }
class_name WeaponModel
extends RefCounted

static var _mats := {}
static var voxel := false   # --voxel-weapons: dùng lại vũ khí voxel cũ

# Riêng bản Godot: thay voxel bằng model KayKit Adventurers (CC0, cùng bộ với nhân vật) — models/kaykit (thư mục được lưu trong git; assets/ là đồ sinh ra).
# m: tên model; s: thu phóng (số, hoặc [x, y, z]: rìu KayKit đầu quá to so với cán nên thu hẹp riêng bề ngang); rot: xoay (độ, quanh x, y, z) để khớp khung chung; at: dời gốc (sau thu phóng).
# len: độ dài hình mới tới mũi (nếu khác dữ liệu chung). Tầm đánh / sát thương vẫn lấy từ dữ liệu chung, đây chỉ là hình.
const KK := {
	"sword": { "m": "sword_2handed", "s": [.46, .59, .5], "rot": [0, 0, 0], "at": [0, 0, 0] },
	"axe": { "m": "axe_2handed", "s": [.34, .64, .4], "len": .82, "rot": [0, 90, 0], "at": [0, 0, 0] },
	"sword-shield": { "m": "sword_1handed", "s": .6, "rot": [0, 0, 0], "at": [0, 0, 0],
		"off": { "m": "shield_round", "s": .66, "rot": [0, 180, 0], "at": [0, 0, -.13] } },
	"dagger": { "m": "dagger", "s": .46, "rot": [180, 0, 0], "at": [0, 0, 0] },
}
static func _kk(spec: Dictionary) -> Node3D:
	var n: Node3D = load("res://models/kaykit/%s.gltf" % spec.m).instantiate()
	var r: Array = spec.rot; var a: Array = spec.at
	n.transform = Transform3D(Basis.from_euler(Vector3(deg_to_rad(r[0]), deg_to_rad(r[1]), deg_to_rad(r[2]))).scaled(Vector3(spec.s[0], spec.s[1], spec.s[2]) if spec.s is Array else Vector3.ONE * float(spec.s)), Vector3(a[0], a[1], a[2]))
	return n

static func _m(c: int, metal := false) -> StandardMaterial3D:
	if _mats.has(c): return _mats[c]
	var m := StandardMaterial3D.new(); m.albedo_color = World.hexc(c)
	m.roughness = .5 if metal else .85; m.metallic = .3 if metal else 0.0
	_mats[c] = m; return m

static func _box(parent: Node3D, s: Vector3, m: Material, p: Vector3) -> void:
	var mi := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = s; mi.mesh = b; mi.material_override = m; mi.position = p
	parent.add_child(mi)

static func _sabre(n: Node3D, steel, wood, gold) -> void:
	_box(n, Vector3(.04, .16, .04), wood, Vector3(0, -.02, 0)); _box(n, Vector3(.05, .04, .05), gold, Vector3(0, -.11, 0)); _box(n, Vector3(.16, .04, .05), gold, Vector3(0, .08, 0))
	_box(n, Vector3(.06, .4, .02), steel, Vector3(0, .3, 0)); _box(n, Vector3(.055, .2, .02), steel, Vector3(.015, .58, 0)); _box(n, Vector3(.04, .08, .018), steel, Vector3(.03, .71, 0))

static func build(weapon_id: String) -> Dictionary:
	var vis: Dictionary = Data.J.weaponVisuals.get(weapon_id, { builtin = "sword", length = 1.16 })
	var w := Node3D.new(); w.name = "weapon"
	var steel := _m(0xcdd4dc, true); var wood := _m(0x5b3f25); var gold := _m(0xb8913a, true); var dark := _m(0x8e979f, true)
	var kind: String = vis.get("builtin", "")
	var off: Node3D = null
	var len: float = vis.get("length", 1.0)
	if not voxel and KK.has(weapon_id):
		var spec: Dictionary = KK[weapon_id]
		w.add_child(_kk(spec))
		if spec.has("off"):
			off = Node3D.new(); off.add_child(_kk(spec.off))
		if kind == "": kind = "axe"
		len = spec.get("len", len)
	elif vis.has("glb"):
		var s: Node3D = load(vis.glb).instantiate()
		var M: Array = vis.matrix
		s.transform = Transform3D(Basis(Vector3(M[0], M[1], M[2]), Vector3(M[4], M[5], M[6]), Vector3(M[8], M[9], M[10])), Vector3(M[12], M[13], M[14]))
		w.add_child(s); kind = "mace"
	else:
		match kind:
			"sword":
				_box(w, Vector3(.05, .4, .05), wood, Vector3(0, -.06, 0)); _box(w, Vector3(.085, .07, .085), gold, Vector3(0, -.29, 0))
				_box(w, Vector3(.32, .05, .07), gold, Vector3(0, .16, 0)); _box(w, Vector3(.075, .9, .025), steel, Vector3(0, .64, 0))
				_box(w, Vector3(.012, .86, .03), dark, Vector3(0, .62, 0)); _box(w, Vector3(.045, .08, .022), steel, Vector3(0, 1.12, 0))
			"spear":
				_box(w, Vector3(.045, 2.0, .045), wood, Vector3(0, .55, 0)); _box(w, Vector3(.06, .06, .06), dark, Vector3(0, -.46, 0)); _box(w, Vector3(.07, .1, .07), dark, Vector3(0, 1.56, 0))
				_box(w, Vector3(.09, .22, .025), steel, Vector3(0, 1.72, 0)); _box(w, Vector3(.05, .1, .02), steel, Vector3(0, 1.86, 0)); _box(w, Vector3(.012, .28, .03), dark, Vector3(0, 1.72, 0))
			"shield":
				_box(w, Vector3(.045, .17, .045), wood, Vector3(0, -.01, 0)); _box(w, Vector3(.07, .05, .07), gold, Vector3(0, -.11, 0))
				_box(w, Vector3(.24, .045, .06), gold, Vector3(0, .1, 0)); _box(w, Vector3(.065, .66, .022), steel, Vector3(0, .45, 0))
				_box(w, Vector3(.012, .62, .026), dark, Vector3(0, .44, 0)); _box(w, Vector3(.04, .07, .02), steel, Vector3(0, .81, 0))
			"dual": _sabre(w, steel, wood, gold)
			"dagger":
				_box(w, Vector3(.038, .14, .038), wood, Vector3.ZERO); _box(w, Vector3(.055, .045, .055), gold, Vector3(0, .09, 0))
				_box(w, Vector3(.14, .03, .05), gold, Vector3(0, -.08, 0)); _box(w, Vector3(.05, .3, .018), steel, Vector3(0, -.25, 0))
				_box(w, Vector3(.01, .27, .022), dark, Vector3(0, -.24, 0)); _box(w, Vector3(.03, .07, .016), steel, Vector3(0, -.43, 0))
				len = -.45
			_: # rìu
				_box(w, Vector3(.055, 1.08, .055), wood, Vector3(0, .36, 0)); _box(w, Vector3(.05, .2, .09), dark, Vector3(0, .8, -.06))
				_box(w, Vector3(.04, .34, .16), steel, Vector3(0, .8, -.18)); _box(w, Vector3(.03, .42, .05), steel, Vector3(0, .8, -.28))
				_box(w, Vector3(.04, .08, .12), dark, Vector3(0, .82, .08)); _box(w, Vector3(.07, .06, .07), dark, Vector3(0, -.17, 0))
				kind = "axe"
	if off != null: pass
	elif kind == "dual":
		off = Node3D.new(); _sabre(off, steel, wood, gold)
	elif kind == "shield":
		off = Node3D.new()
		var face := _m(0x6b4a2a); var rim := _m(0x9aa2aa); var R := .29
		for layer in [[R, face, -.035], [R + .025, rim, -.055], [R, face, -.075]]:
			var r: float = layer[0]; var y := -r + .025
			while y < r:
				var wd := 2 * sqrt(maxf(0, r * r - (y + .025) * (y + .025)))
				_box(off, Vector3(maxf(wd, .06), .05, .02), layer[1], Vector3(0, y + .025, layer[2])); y += .05
		_box(off, Vector3(.035, 2 * R - .02, .02), rim, Vector3(0, 0, -.09)); _box(off, Vector3(2 * R - .02, .035, .02), rim, Vector3(0, 0, -.09))
		_box(off, Vector3(.11, .11, .04), dark, Vector3(0, 0, -.1)); _box(off, Vector3(.06, .06, .03), gold, Vector3(0, 0, -.125)); _box(off, Vector3(.14, .035, .03), wood, Vector3(0, 0, -.012))
	var g: Array = vis.get("gripL", [0, -.18, 0])
	return { w = w, off = off, len = len, kind = kind, grip_l = Vector3(g[0], g[1], g[2]) }

## Mọi MeshInstance3D trong cây: đổ bóng, lớp vẽ.
static func set_shadow(n: Node, mode: int) -> void:
	for c in n.find_children("*", "GeometryInstance3D", true, false): c.cast_shadow = mode
