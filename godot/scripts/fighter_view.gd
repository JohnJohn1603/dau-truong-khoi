# Hình một người đấu: model KayKit (godot/assets/characters), hoạt ảnh theo trạng thái lõi như client/src/rig/motion.js:
#  - đòn: thời gian clip ánh xạ theo ba đoạn (vào đòn → [0, vung], ra đòn → [vung, vung xong], hồi → phần còn lại),
#    nên lưỡi trong clip quét đúng lúc lõi xét trúng;
#  - đứng / đi / chạy / lùi / chạy ngang theo vận tốc, đỡ lặp, bị đánh / lách / ngã theo f.t.
# Trộn clip bằng AnimationTree hai khe (khe A là clip đang muốn, khe B là clip cũ đang mờ dần), thời gian do mình đặt.
class_name FighterView
extends Node3D

const FADE := 14.0
const SCALE := .7825             # model KayKit cao 2,47 đơn vị → mắt ở 1,45 m như bản web
const WEAPON_PROPS := {          # đồ cầm sẵn trong model KayKit, theo vũ khí
	"sword": ["2H_Sword"], "sword-shield": ["1H_Sword", "Round_Shield"], "dual-blades": ["1H_Sword", "1H_Sword_Offhand"],
	"dagger": ["1H_Sword"], "axe": ["2H_Axe", "2H_Sword"], "mace": ["2H_Sword"], "spear": ["2H_Sword"],
}

var f                            # Sim.Fighter
var model: Node3D
var skel: Skeleton3D
var ap: AnimationPlayer
var tree: AnimationTree
var bt: AnimationNodeBlendTree
var clips := {}                  # ô → { name, dur, swing, end }
var hold := "two"
var cur := ""                    # clip ở khe A
var cur_t := 0.0
var old := ""
var old_t := 0.0
var blend := 0.0                 # 0: chỉ khe A, 1: chỉ khe B
var phase := 0.0                 # nhịp chân chung của các clip di chuyển
var land_t := 9.0
var was_air := false
var death2 := false
var dead_seen := 9.0
var head_meshes: Array = []
var flash_mats: Array = []

func setup(fighter) -> void:
	f = fighter
	var c: Dictionary = Data.character(f.character)
	model = load("res://assets/characters/%s.glb" % c.id).instantiate()
	model.scale = Vector3.ONE * SCALE
	add_child(model)
	skel = model.find_children("*", "Skeleton3D", true, false)[0]
	ap = model.find_children("*", "AnimationPlayer", true, false)[0]
	if c.get("motion"): # mượn hoạt ảnh của nhân vật khác cùng khung xương
		var src: Node = load("res://assets/characters/%s.glb" % c.motion).instantiate()
		var sap: AnimationPlayer = src.find_children("*", "AnimationPlayer", true, false)[0]
		var lib: AnimationLibrary = sap.get_animation_library("")
		if ap.has_animation_library(""): ap.remove_animation_library("")
		ap.add_animation_library("", lib)
		src.free()
	# đồ cầm: chỉ hiện đúng món của vũ khí đang dùng
	var want: Array = WEAPON_PROPS.get(f.weapon.id, ["2H_Sword"])
	var shown := false
	for n in model.find_children("*", "MeshInstance3D", true, false):
		if n.name in c.hide: n.visible = n.name in want; shown = shown or n.visible
		if n.name.contains("Head") or n.name.contains("Helmet") or n.name.contains("Hat") or n.name.contains("Hood"): head_meshes.append(n)
		n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	if not shown: # nhân vật không có món đúng vũ khí: cầm món hai tay của chính nó
		for key in ["2H", "1H_Sword", "1H_Axe"]:
			var hit := false
			for n in model.find_children("*", "MeshInstance3D", true, false):
				if n.name in c.hide and n.name.begins_with(key) and not n.name.contains("Offhand"): n.visible = true; hit = true; break
			if hit: break
	hold = { "sword-shield": "one", "dual-blades": "dual", "dagger": "one" }.get(f.weapon.id, "two")
	# ô clip từ manifest: "Tên" hoặc [tên, lúc bắt đầu vung, lúc vung xong]
	for slot in c.clips:
		var v = c.clips[slot]
		if slot == "hand": continue
		var nm: String = v if v is String else v[0]
		if not ap.has_animation(nm): continue
		var d := ap.get_animation(nm).length
		clips[slot] = { name = nm, dur = d, swing = (v[1] if v is Array else 0.0), end = (v[2] if v is Array else d) }
	_build_tree()

func _build_tree() -> void:
	tree = AnimationTree.new()
	bt = AnimationNodeBlendTree.new()
	for s in ["a", "b"]:
		var an := AnimationNodeAnimation.new(); an.animation = clips.idle.name
		bt.add_node("anim_" + s, an); bt.add_node("seek_" + s, AnimationNodeTimeSeek.new()); bt.add_node("scale_" + s, AnimationNodeTimeScale.new())
		bt.connect_node("seek_" + s, 0, "anim_" + s); bt.connect_node("scale_" + s, 0, "seek_" + s)
	bt.add_node("blend", AnimationNodeBlend2.new())
	bt.connect_node("blend", 0, "scale_a"); bt.connect_node("blend", 1, "scale_b")
	bt.connect_node("output", 0, "blend")
	tree.tree_root = bt
	model.add_child(tree)
	tree.anim_player = tree.get_path_to(ap)
	tree.set("parameters/scale_a/scale", 0.0); tree.set("parameters/scale_b/scale", 0.0)
	tree.active = true
	cur = "idle"

func _set_clip(slot_anim: String, node: String) -> void:
	var an: AnimationNodeAnimation = bt.get_node(node)
	if an.animation != slot_anim: an.animation = slot_anim

func _attack(slot, ph: int, q: float) -> Variant:
	if not clips.has(slot): return null
	var c: Dictionary = clips[slot]
	if ph == 1 and f.state == "release" and f.atk_type == "stab": q = 1 - (1 - q) * (1 - q) # mũi đâm duỗi tới đích đúng lúc trúng
	var t: float = q * c.swing if ph == 0 else c.swing + q * (c.end - c.swing) if ph == 1 else c.end + q * (c.dur - c.end)
	return [slot, t]

## Ô clip và thời điểm (null = clip tự chạy lặp) cho trạng thái hiện tại.
func _pick(_dt: float) -> Variant:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var sty: String = Data.character(f.character).get("style", "default")
	var atk = null
	if f.atk_type:
		atk = "%s_%s" % [sty, f.atk_type]
		if not clips.has(atk): atk = "%s_%s" % [hold, f.atk_type]
	match f.state:
		"windup": return _attack(atk, 0, p)
		"release": return _attack(atk, 1, p)
		"recovery": if atk and clips.has(atk): return _attack(atk, 2, p)
		"parry": if clips.has("block"): return ["block", null]
		"stun", "recoil": if clips.has("hit"): return ["hit", p * clips.hit.dur]
		"dead":
			if f.dead_t < dead_seen: death2 = clips.has("death2") and randf() < .5
			dead_seen = f.dead_t
			var c := "death2" if death2 else "death"
			if clips.has(c): return [c, minf(f.dead_t, clips[c].dur - .001)]
		"dodge":
			var c := "dodgeL" if f.dodge_side < 0 else "dodgeR"
			if clips.has(c): return [c, p * clips[c].dur]
	if f.vel.y != 0 and clips.has("jump") and f.state == "idle": return ["jump", null]
	if land_t < .28 and clips.has("land") and f.state == "idle" and Vector2(f.vel.x, f.vel.z).length() < 1.2: return ["land", land_t / .28 * clips.land.dur * .7]
	return null

func update(dt: float) -> void:
	position = f.pos; rotation.y = f.yaw + PI
	var air: bool = f.vel.y != 0
	if was_air and not air: land_t = 0
	was_air = air; land_t += dt
	var want: Variant = _pick(dt)
	var slot: String; var t = null
	if want == null:
		# đứng / di chuyển theo vận tốc trong khung người đấu
		var sp := Vector2(f.vel.x, f.vel.z).length(); var s := sin(f.yaw); var co := cos(f.yaw)
		var fwd: float = -(f.vel.x * s + f.vel.z * co); var side: float = f.vel.x * co - f.vel.z * s
		if sp < .35: slot = "%s_idle" % hold if clips.has("%s_idle" % hold) else "idle"
		else:
			var rate: float
			if absf(side) > absf(fwd) * 1.2: slot = "strafeR" if side > 0 else "strafeL"; rate = sp / 4.2
			elif fwd < 0: slot = "back"; rate = sp / 1.6
			elif sp < 1.3: slot = "walk"; rate = sp / 1.1
			else: slot = "run"; rate = sp / 4.6
			if not clips.has(slot): slot = "run"
			phase = fmod(phase + dt * rate / clips[slot].dur, 1.0)
			t = phase * clips[slot].dur
	else:
		slot = want[0]; t = want[1]
	if not clips.has(slot): slot = "idle"
	# đổi clip: clip cũ sang khe B và mờ dần
	if slot != cur:
		old = cur; old_t = cur_t; blend = 1.0
		cur = slot; cur_t = 0.0 if t == null else t
		_set_clip(clips[old].name, "anim_b"); _set_clip(clips[cur].name, "anim_a")
	if t == null: cur_t = fmod(cur_t + dt, clips[cur].dur)
	else: cur_t = t
	blend = maxf(0, blend - blend * (1 - exp(-FADE * dt)) - dt * .5)
	tree.set("parameters/seek_a/seek_request", cur_t)
	tree.set("parameters/seek_b/seek_request", old_t)
	tree.set("parameters/blend/blend_amount", blend)

func set_head_visible(v: bool) -> void:
	for n in head_meshes: n.visible = v

## Vị trí mắt (đỉnh đầu hạ xuống chút) trong toạ độ thế giới.
func eye_pos() -> Vector3:
	var i := skel.find_bone("head")
	var tr := skel.global_transform * skel.get_bone_global_pose(i)
	return tr.origin + Vector3(0, .18, 0)
