# Va chạm với map, giống shared/src/arena.ts: người đấu là hình tròn, map là lưới ô vuông (ô đặc = tường) cộng độ cao mặt đất từng ô.
class_name Arena
extends RefCounted

var m: Dictionary
var cell: float
var x0: int
var z0: int
var w: int
var h: int
var solid: PackedByteArray
var lv: PackedByteArray
var level: float
var step: float

func _init(map: Dictionary) -> void:
	m = map
	cell = map.cell; x0 = int(map.x0); z0 = int(map.z0); w = int(map.w); h = int(map.h)
	solid = Marshalls.base64_to_raw(map.solid)
	lv = Marshalls.base64_to_raw(map.height) if map.has("height") else PackedByteArray()
	level = Data.J.terrain.level; step = Data.J.terrain.step

func blocked_cell(i: int, j: int) -> bool:
	var x := i - x0; var z := j - z0
	if x < 0 or z < 0 or x >= w or z >= h: return true
	var k := z * w + x
	return (solid[k >> 3] >> (k & 7)) & 1 == 1

func blocked_at(x: float, z: float) -> bool:
	return blocked_cell(floori(x / cell), floori(z / cell))

func floor_cell(i: int, j: int) -> float:
	if lv.is_empty(): return 0.0
	var x := i - x0; var z := j - z0
	if x < 0 or z < 0 or x >= w or z >= h: return 0.0
	return lv[z * w + x] * level

func floor_at(x: float, z: float) -> float:
	return floor_cell(floori(x / cell), floori(z / cell))

func passable_at(x: float, z: float, y: float) -> bool:
	return not blocked_at(x, z) and floor_at(x, z) <= y + step

## Đẩy hình tròn (p.x, p.z, bán kính r, chân ở độ cao y) ra khỏi ô đặc và ô cao hơn chân quá một bậc. Trả về vị trí mới.
func collide(p: Vector3, r: float, y: float) -> Vector3:
	var top := y + step
	var s := cell
	for _pass in 2:
		var i0 := floori((p.x - r) / s); var i1 := floori((p.x + r) / s)
		var j0 := floori((p.z - r) / s); var j1 := floori((p.z + r) / s)
		var moved := false
		for j in range(j0, j1 + 1):
			for i in range(i0, i1 + 1):
				if not blocked_cell(i, j) and floor_cell(i, j) <= top: continue
				var ax := i * s; var az := j * s; var bx := ax + s; var bz := az + s
				var nx := clampf(p.x, ax, bx); var nz := clampf(p.z, az, bz)
				var dx := p.x - nx; var dz := p.z - nz; var d := sqrt(dx * dx + dz * dz)
				if d >= r: continue
				moved = true
				if d > 1e-6:
					p.x = nx + dx / d * r; p.z = nz + dz / d * r; continue
				var pen := [p.x - ax, bx - p.x, p.z - az, bz - p.z]
				var k := pen.find(pen.min())
				if k == 0: p.x = ax - r
				elif k == 1: p.x = bx + r
				elif k == 2: p.z = az - r
				else: p.z = bz + r
		if not moved: break
	return p

## Tâm các ô cao hơn 0 (bệ, bậc) kèm độ cao.
var _raised: Array = []
func raised_cells() -> Array:
	if not _raised.is_empty() or lv.is_empty(): return _raised
	for j in h:
		for i in w:
			var y := floor_cell(i + x0, j + z0)
			if y > 0 and not blocked_cell(i + x0, j + z0):
				_raised.append(Vector3((i + x0 + .5) * cell, y, (j + z0 + .5) * cell))
	return _raised

## Chỗ xuất phát (tay đôi: hai chỗ "duel"), cùng nhìn vào giữa.
func spawn_points(n: int) -> Array:
	var pts: Array = m.duel if n == 2 else m.spawns.slice(0, n)
	var cx := 0.0; var cz := 0.0
	for p in pts: cx += p[0]; cz += p[1]
	cx /= pts.size(); cz /= pts.size()
	var out := []
	for p in pts: out.append({ x = float(p[0]), z = float(p[1]), yaw = atan2(-(cx - p[0]), -(cz - p[1])) })
	return out
