# Ngã vật lý khi bị hạ gục: dựng thân vật lý (PhysicalBone3D, hình viên nang) cho các xương chính của model KayKit,
# bật lúc chết và đẩy theo hướng nhát cuối. Sàn va chạm là lưới tam giác của map (World.build_map).
class_name Ragdoll
extends RefCounted

# xương → [xương con để đo chiều dài, bán kính viên nang (đơn vị model), kiểu khớp]
const BONES := {
	"hips": ["spine", .22, PhysicalBone3D.JOINT_TYPE_NONE],
	"spine": ["chest", .22, PhysicalBone3D.JOINT_TYPE_CONE],
	"chest": ["head", .26, PhysicalBone3D.JOINT_TYPE_CONE],
	"head": ["", .5, PhysicalBone3D.JOINT_TYPE_CONE],
	"upperarm.l": ["lowerarm.l", .09, PhysicalBone3D.JOINT_TYPE_CONE], "lowerarm.l": ["hand.l", .08, PhysicalBone3D.JOINT_TYPE_HINGE],
	"upperarm.r": ["lowerarm.r", .09, PhysicalBone3D.JOINT_TYPE_CONE], "lowerarm.r": ["hand.r", .08, PhysicalBone3D.JOINT_TYPE_HINGE],
	"upperleg.l": ["lowerleg.l", .1, PhysicalBone3D.JOINT_TYPE_CONE], "lowerleg.l": ["foot.l", .09, PhysicalBone3D.JOINT_TYPE_HINGE],
	"upperleg.r": ["lowerleg.r", .1, PhysicalBone3D.JOINT_TYPE_CONE], "lowerleg.r": ["foot.r", .09, PhysicalBone3D.JOINT_TYPE_HINGE],
}

# giới hạn khớp (độ): nón [lắc, xoắn], bản lề [dưới, trên]
const LIMITS := {
	"spine": [35, 15], "chest": [35, 20], "head": [40, 25],
	"upperarm.l": [90, 40], "upperarm.r": [90, 40], "upperleg.l": [70, 20], "upperleg.r": [70, 20],
}

var sim3: PhysicalBoneSimulator3D
var bodies := {}

func _init(skel: Skeleton3D) -> void:
	sim3 = PhysicalBoneSimulator3D.new(); skel.add_child(sim3)
	for name in BONES:
		var i := skel.find_bone(name); if i < 0: continue
		var spec: Array = BONES[name]
		var rest := skel.get_bone_global_rest(i)
		var a := rest.origin
		var b: Vector3 = skel.get_bone_global_rest(skel.find_bone(spec[0])).origin if spec[0] != "" else a + Vector3(0, .9, 0)
		var len := maxf(a.distance_to(b), .05)
		var pb := PhysicalBone3D.new(); pb.name = "pb_" + name; pb.set("bone_name", name)
		pb.joint_type = spec[2]; pb.mass = 3.0 if name in ["hips", "spine", "chest"] else 1.0
		pb.friction = .9; pb.linear_damp = .3; pb.angular_damp = 2.0; pb.bounce = 0
		if LIMITS.has(name):
			var lm: Array = LIMITS[name]
			if spec[2] == PhysicalBone3D.JOINT_TYPE_CONE:
				pb.set("joint_constraints/swing_span", float(lm[0])); pb.set("joint_constraints/twist_span", float(lm[1]))
				pb.set("joint_constraints/softness", .8); pb.set("joint_constraints/relaxation", .9)
			else:
				pb.set("joint_constraints/angular_limit_enabled", true)
				pb.set("joint_constraints/angular_limit_lower", float(lm[0])); pb.set("joint_constraints/angular_limit_upper", float(lm[1]))
		var cs := CollisionShape3D.new()
		var head_box := _head_box(skel) if name == "head" else AABB()
		if name == "head" and head_box.size != Vector3.ZERO:
			# hộp theo đúng đầu + mũ (mũ phù thuỷ, mũ trùm, đầu lâu): không còn cầu to chống thân dựng ngược
			var bx := BoxShape3D.new(); bx.size = head_box.size * Vector3(.8, .85, .8); cs.shape = bx
			b = a + Vector3(0, head_box.get_center().y - a.y, 0) * 2
			b.x = head_box.get_center().x * 2 - a.x; b.z = head_box.get_center().z * 2 - a.z
		elif name == "head":
			var sp := SphereShape3D.new(); sp.radius = spec[1]; cs.shape = sp
		else:
			var cap := CapsuleShape3D.new(); cap.radius = spec[1]; cap.height = maxf(len + spec[1] * 2 * .6, spec[1] * 2.05); cs.shape = cap
		pb.add_child(cs)
		# thân vật lý nằm giữa xương và xương con, trục Y dọc theo xương
		var dir := (b - a).normalized() if name != "head" else Vector3.UP
		var basis_m := Basis(AttackPose.arc(Vector3.UP, dir))
		var body_model := Transform3D(basis_m, (a + b) / 2)
		var body_in_bone := rest.affine_inverse() * body_model
		pb.body_offset = body_in_bone.affine_inverse()
		sim3.add_child(pb)
		bodies[name] = pb
	sim3.active = false

## Bắt đầu ngã; push: vận tốc đẩy (thế giới) cho thân trên.
func start(push: Vector3) -> void:
	sim3.active = true
	sim3.physical_bones_start_simulation()
	for n in bodies:
		var pb: PhysicalBone3D = bodies[n]
		# thân trên bị đẩy mạnh, chân trượt ngược lại: người đổ hẳn ra (không sụp thẳng xuống rồi quỳ / chống trên mũ)
		var flat := Vector3(push.x, 0, push.z)
		var up: bool = n in ["chest", "head", "spine"]
		var leg: bool = String(n).contains("leg")
		var k := 1.15 if up else (-.25 if leg else .55)
		pb.linear_velocity = flat * k + Vector3(0, minf(push.y, 0) * (1.0 if up else .3) + (.6 if up else 0.0), 0)
		if flat.length() > .1 and not leg: pb.angular_velocity = Vector3.UP.cross(flat.normalized()) * 6.0

func stop() -> void:
	sim3.physical_bones_stop_simulation(); sim3.active = false


## Hộp bao các mesh đầu (Head, Skull, Hat, Hood) trong không gian skeleton; rỗng nếu không thấy.
static func _head_box(skel: Skeleton3D) -> AABB:
	var box := AABB(); var any := false
	var root := skel.get_parent()
	for n in root.find_children("*", "MeshInstance3D", true, false):
		var nm := String(n.name).to_lower()
		if not (nm.contains("head") or nm.contains("skull") or nm.contains("hat") or nm.contains("hood")): continue
		if n.get_parent() is BoneAttachment3D: continue
		var t := Transform3D(); var p: Node = n
		while p != null and p != skel.get_parent(): t = (p as Node3D).transform * t; p = p.get_parent()
		t = skel.transform.affine_inverse() * t
		var bb: AABB = t * (n as MeshInstance3D).get_aabb()
		box = bb if not any else box.merge(bb); any = true
	return box if any else AABB()
