# Số liệu dùng chung với bản web: godot/data/game.json, sinh bởi tools/godot/export.mts từ content/ và shared/src.
class_name Data
extends RefCounted

static var J: Dictionary
static var weapons := {}
static var characters := {}
static var maps := {}
# Chỉnh riêng bản Godot (game.json sinh lại từ bản web sẽ ghi đè nếu sửa thẳng vào đó).
const OVERRIDE := {
	"axe": { "slash": { "range": 2.0 }, "stab": { "range": 2.05 }, "over": { "range": 2.0 } },
}

static func _static_init() -> void:
	var f := FileAccess.open("res://data/game.json", FileAccess.READ)
	J = JSON.parse_string(f.get_as_text())
	for w in J.weapons:
		for k in OVERRIDE.get(w.id, {}):
			for f2 in OVERRIDE[w.id][k]: w[k][f2] = OVERRIDE[w.id][k][f2]
		weapons[w.id] = w
	for c in J.characters: characters[c.id] = c
	for m in J.maps: maps[m.id] = m

static func weapon(id: String) -> Dictionary:
	return weapons.get(id, weapons["sword"])

static func character(id: String) -> Dictionary:
	return characters.get(id, characters["kaykit-knight"])
