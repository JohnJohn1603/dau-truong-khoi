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
		pb.friction = .9; pb.linear_damp = .3; pb.angular_damp = 2.5
		var cs := CollisionShape3D.new()
		if name == "head":
			var sp := SphereShape3D.new(); sp.radius = spec[1]; cs.shape = sp
		else:
			var cap := CapsuleShape3D.new(); cap.radius = spec[1]; cap.height = maxf(len + spec[1] * 2 * .6, spec[1] * 2.05); cs.shape = cap
		pb.add_child(cs)
		# thân vật lý nằm giữa xương và xương con, trục Y dọc theo xương
		var dir := (b - a).normalized()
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
		var k := 1.0 if n in ["chest", "head", "spine"] else .6
		pb.linear_velocity = push * k + Vector3(0, .5, 0) * k

func stop() -> void:
	sim3.physical_bones_stop_simulation(); sim3.active = false
