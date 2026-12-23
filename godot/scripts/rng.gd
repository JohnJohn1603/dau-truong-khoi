# Số ngẫu nhiên có hạt giống (mulberry32), giống hệt shared/src/rng.ts: cùng hạt giống thì cùng dãy số.
class_name Rng
extends RefCounted

var s: int

func _init(seed: int = 1) -> void:
	s = _i32(seed)

static func _i32(v: int) -> int:
	v &= 0xFFFFFFFF
	return v - 0x100000000 if v >= 0x80000000 else v

static func _imul(a: int, b: int) -> int:
	return _i32((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF))

static func _ushr(v: int, n: int) -> int:
	return (v & 0xFFFFFFFF) >> n

func next() -> float:
	s = _i32(s + 0x6D2B79F5)
	var t := _imul(s ^ _ushr(s, 15), 1 | s)
	t = _i32(_i32(t + _imul(t ^ _ushr(t, 7), 61 | t)) ^ t)
	return float((t ^ _ushr(t, 14)) & 0xFFFFFFFF) / 4294967296.0

func rrange(a: float, b: float) -> float:
	return a + next() * (b - a)

func pair(r: Array) -> float:
	return r[0] + next() * (r[1] - r[0])

func chance(p: float) -> bool:
	return next() < p
