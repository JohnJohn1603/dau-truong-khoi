# Dựng map từ dữ liệu bản web (godot/data/game.json): khối voxel có đổ tối góc (AO theo đỉnh như world.js),
# texture 16×16 vẽ bằng code, trời, nắng, đuốc, cờ. Phần Godot làm thêm so với web: bóng mềm, SSAO, SSIL, glow,
# sương có thể tích, tông màu ACES, lửa đuốc bằng hạt.
class_name World
extends Node3D

const SKIES := {
	dusk = { top = 0x1c2846, mid = 0xc97f5c, bot = 0x2b2420, fog = [28, 120], hemi = [0xa9b8d8, 0x5a4430, .62], sun = [0xffc49a, .95, -30, 22, 25], torch = 1.1 },
	day = { top = 0x2f6fc4, mid = 0xb9d3ea, bot = 0x5a5040, fog = [45, 170], hemi = [0xcfe0ff, 0x6a5a40, .62], sun = [0xfff1d6, 1.05, -18, 40, 14], torch = .45 },
	mist = { top = 0x5d7480, mid = 0xa3b3ad, bot = 0x39403b, fog = [7, 46], hemi = [0xc4d2d6, 0x4a5040, .8], sun = [0xe6ecdf, .55, -20, 30, 10], torch = 1.5 },
}
const AO_LV := [.52, .68, .84, 1.0]
const BOX_FACES := [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0), Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
const AXES := [[1, 2], [1, 2], [0, 2], [0, 2], [0, 1], [0, 1]]
const FACE_QUADS := [
	[[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
	[[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
	[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]
const FACE_UV := [[0, 0], [1, 0], [1, 1], [0, 1]]

var quality := "med"
var sun: DirectionalLight3D
var env: WorldEnvironment
var torches: Array = []
var _seed := 7
var _mats := {}

func _srand() -> float:
	_seed = (_seed * 1103515245 + 12345) & 0x7fffffff
	return float(_seed) / 0x7fffffff

static func hexc(h: int) -> Color: return Color8((h >> 16) & 255, (h >> 8) & 255, h & 255)

# ------------------------------------------------------------------ texture voxel (giống T trong world.js)
func _tex(fn: Callable) -> ImageTexture:
	var img := Image.create(16, 16, false, Image.FORMAT_RGB8)
	for y in 16:
		for x in 16:
			var r: Array = fn.call(x, y)
			var k: float = 1.0 + (_srand() * 2 - 1) * r[1]
			img.set_pixel(x, y, hexc(r[0]) * k)
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

func _make_mats() -> void:
	var T := {
		grassTop = _tex(func(_x, _y): return [0x5b8a3a, .13]),
		grassSide = _tex(func(x, y): return [0x5b8a3a if y < 3 + (1 if (x * 7 + 3) % 3 == 0 else 0) else 0x7a5535, .13]),
		dirt = _tex(func(_x, _y): return [0x7a5535, .14]),
		sand = _tex(func(_x, _y): return [0xa38a5a if _srand() < .08 else 0xcbb27c, .06]),
		cobble = _tex(func(x, y): return [0x55585c if (y % 5 == 0 or (x + (y / 5 % 2) * 3) % 6 == 0) else 0x8b8e92, .1]),
		brick = _tex(func(x, y): return [0x5f5d58 if (y % 4 == 3 or (x + (y / 4 % 2) * 4) % 8 == 7) else 0x9a968c, .07]),
		stone = _tex(func(_x, _y): return [0x85878a, .09]),
		log = _tex(func(x, _y): return [0x4a3520 if x % 4 == 0 else 0x654a2c, .1]),
		leaves = _tex(func(_x, _y): return [0x2b4a1c if _srand() < .18 else 0x3f6b2a, .15]),
	}
	for k in T: _mats[k] = _mat(T[k], .9 if k != "stone" else .8)
	_mats["leaves"].albedo_color = Color(.87, .87, .87)
	_mats["grass"] = [_mats["grassSide"], _mats["grassSide"], _mats["grassTop"], _mats["dirt"], _mats["grassSide"], _mats["grassSide"]]
	T.erase("grassTop"); T.erase("grassSide")

func _mat(tex: Texture2D, rough: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = tex
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST_WITH_MIPMAPS_ANISOTROPIC
	m.vertex_color_use_as_albedo = true
	m.roughness = rough
	return m

# ------------------------------------------------------------------ khối map
func build_map(map: Dictionary) -> void:
	for c in get_children(): c.queue_free()
	torches.clear()
	if _mats.is_empty(): _make_mats()
	var v: Dictionary = map.visual; var s: float = v.voxel
	var groups: Dictionary = v.groups
	var occ := {}
	for key in groups:
		if key.ends_with("~h"): continue
		var c: Array = groups[key]
		for i in range(0, c.size(), 3): occ[Vector3i(c[i], c[i + 1], c[i + 2])] = true
	for gk in groups:
		var half: bool = gk.ends_with("~h"); var key: String = gk.substr(0, gk.length() - 2) if half else gk; var hy := .5 if half else 1.0
		var mat = _mats.get(key)
		var col := Color.WHITE
		if mat == null:
			col = Color(key).srgb_to_linear()
			mat = StandardMaterial3D.new(); mat.vertex_color_use_as_albedo = true; mat.roughness = .9
		var multi := mat is Array
		var c: Array = groups[gk]
		var by_face := [[], [], [], [], [], []]
		for i in range(0, c.size(), 3):
			var p := Vector3i(c[i], c[i + 1], c[i + 2])
			for f in 6:
				if not occ.has(p + BOX_FACES[f]) or (half and f == 2): by_face[f].append(p)
		var mesh := ArrayMesh.new()
		var single := SurfaceTool.new(); var single_n := 0
		if not multi: single.begin(Mesh.PRIMITIVE_TRIANGLES)
		for f in 6:
			var L: Array = by_face[f]
			if L.is_empty(): continue
			var st := single
			if multi: st = SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
			var n: Vector3i = BOX_FACES[f]; var ua: int = AXES[f][0]; var va: int = AXES[f][1]
			for p in L:
				var vs := []; var ao := []
				for k in 4:
					var q: Array = FACE_QUADS[f][k]
					var b: Vector3i = p + n; var du := Vector3i.ZERO; var dv := Vector3i.ZERO
					du[ua] = 1 if q[ua] else -1; dv[va] = 1 if q[va] else -1
					var s1 := occ.has(b + du); var s2 := occ.has(b + dv); var cn := occ.has(b + du + dv)
					var lv := 0 if s1 and s2 else 3 - (int(s1) + int(s2) + int(cn))
					ao.append(lv)
					var uvy: float = FACE_UV[k][1] if f == 2 or f == 3 else FACE_UV[k][1] * hy
					vs.append([Vector3((p.x + q[0]) * s, (p.y + q[1] * hy) * s, (p.z + q[2]) * s), Vector2(FACE_UV[k][0], 1 - uvy), col * AO_LV[lv]])
				var order := [1, 2, 3, 1, 3, 0] if ao[0] + ao[2] < ao[1] + ao[3] else [0, 1, 2, 0, 2, 3]
				order.reverse() # Godot: mặt trước theo chiều kim đồng hồ
				for k in order:
					st.set_normal(Vector3(n)); st.set_uv(vs[k][1]); st.set_color(vs[k][2]); st.add_vertex(vs[k][0])
				single_n += 1
			if multi:
				st.set_material(mat[f]); st.commit(mesh)
		if not multi:
			if single_n == 0: continue
			single.set_material(mat); single.commit(mesh)
		var mi := MeshInstance3D.new(); mi.mesh = mesh
		mi.create_trimesh_collision() # sàn / tường cho thân người ngã (ragdoll)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if key == "sand" or key == "grass" else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		add_child(mi)
	if v.plane == "meadow":
		var g := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(480, 480); g.mesh = pm
		var gm := _mat(_tex(func(_x, _y): return [0x587f38, .12]), .95); gm.vertex_color_use_as_albedo = false
		gm.uv1_scale = Vector3(240, 240, 1); g.material_override = gm; g.position.y = -.02
		add_child(g)
	var floor_b := StaticBody3D.new(); var fcs := CollisionShape3D.new(); fcs.shape = WorldBoundaryShape3D.new(); floor_b.add_child(fcs); add_child(floor_b)
	_build_torches(v)
	_build_banners(v)
	_apply_sky(v.get("sky", "dusk"), v.bounds)

func _build_torches(v: Dictionary) -> void:
	var wood := StandardMaterial3D.new(); wood.albedo_color = hexc(0x5a3d22); wood.roughness = .9
	var flame_m := StandardMaterial3D.new(); flame_m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	flame_m.albedo_color = hexc(0xffb050); flame_m.emission_enabled = true; flame_m.emission = hexc(0xff8a30); flame_m.emission_energy_multiplier = 3
	flame_m.vertex_color_use_as_albedo = true; flame_m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	flame_m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	for t in v.torches:
		var stick := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(.14, .5, .14); stick.mesh = bm; stick.material_override = wood
		stick.position = Vector3(t[0], t[1] + .25, t[2]); add_child(stick)
		var head := MeshInstance3D.new(); var hm := BoxMesh.new(); hm.size = Vector3(.2, .22, .2); head.mesh = hm
		var hmat := flame_m.duplicate(); hmat.billboard_mode = BaseMaterial3D.BILLBOARD_DISABLED; head.material_override = hmat
		head.position = Vector3(t[0], t[1] + .6, t[2]); add_child(head)
		# lửa: hạt khối nhỏ bay lên, nhạt dần
		var p := GPUParticles3D.new(); p.amount = 20; p.lifetime = .5; p.position = head.position + Vector3(0, .1, 0)
		var pm := ParticleProcessMaterial.new(); pm.direction = Vector3.UP; pm.spread = 12; pm.initial_velocity_min = .6; pm.initial_velocity_max = 1.2
		pm.gravity = Vector3(0, .8, 0); pm.scale_min = .5; pm.scale_max = 1; pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX; pm.emission_box_extents = Vector3(.06, .02, .06)
		var grad := Gradient.new(); grad.set_color(0, Color(1, .85, .4, 1)); grad.set_color(1, Color(.9, .25, .05, 0))
		var gt := GradientTexture1D.new(); gt.gradient = grad; pm.color_ramp = gt
		var sc := Curve.new(); sc.add_point(Vector2(0, 1)); sc.add_point(Vector2(1, .2)); var sct := CurveTexture.new(); sct.curve = sc; pm.scale_curve = sct
		p.process_material = pm
		var qm := BoxMesh.new(); qm.size = Vector3(.06, .06, .06); qm.material = flame_m; p.draw_pass_1 = qm
		add_child(p)
		var l := OmniLight3D.new(); l.light_color = hexc(0xff9a48); l.omni_range = 9; l.omni_attenuation = 1.6
		l.position = Vector3(t[0], t[1] + .9, t[2]); l.shadow_enabled = false; add_child(l)
		torches.append({ l = l, ph = _srand() * 10 })

func _banner_tex(c1: int, c2: int) -> ImageTexture:
	var w := 12; var h := 30; var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var gold := hexc(0xd9b54a)
	for y in h:
		for x in w:
			var c := hexc(c1)
			if y > h - 4 and (x + y) % 3 != 0: c = Color(0, 0, 0, 0) # đuôi cờ xẻ răng cưa
			elif x < 1 or x >= w - 1 or y < 1: c = hexc(c2)
			elif y > 8 and y < 11 or y > 13 and y < 16: c = hexc(c2)
			elif absi(x * 2 + 1 - w) / 2 + 18 - y in [0, 1] and y > 12: c = gold
			else: c = c * (1 + (_srand() * 2 - 1) * .06)
			img.set_pixel(x, y, c)
	return ImageTexture.create_from_image(img)

func _build_banners(v: Dictionary) -> void:
	var texs := [_banner_tex(0x7d1f1a, 0x3b0d0b), _banner_tex(0x27355a, 0x10182c)]
	for b in v.banners:
		var m := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(1.2, 3); m.mesh = q
		var mt := StandardMaterial3D.new(); mt.albedo_texture = texs[b.get("style", 0)]; mt.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		mt.cull_mode = BaseMaterial3D.CULL_DISABLED; mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR; mt.roughness = 1
		m.material_override = mt
		m.position = Vector3(b.at[0], b.at[1], b.at[2]); m.rotation.y = deg_to_rad(b.get("rot", 0))
		add_child(m)

# ------------------------------------------------------------------ trời, nắng, hậu kỳ
func _apply_sky(name: String, bounds: Array) -> void:
	var s: Dictionary = SKIES.get(name, SKIES.dusk)
	var sky_m := ProceduralSkyMaterial.new()
	sky_m.sky_top_color = hexc(s.top); sky_m.sky_horizon_color = hexc(s.mid)
	sky_m.ground_horizon_color = hexc(s.mid); sky_m.ground_bottom_color = hexc(s.bot)
	sky_m.sun_angle_max = 20; sky_m.sky_energy_multiplier = 1.0
	var sky := Sky.new(); sky.sky_material = sky_m
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY; e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; e.ambient_light_sky_contribution = .55
	e.ambient_light_color = hexc(s.hemi[0]); e.ambient_light_energy = s.hemi[2] * 1.2
	e.tonemap_mode = Environment.TONE_MAPPER_ACES; e.tonemap_exposure = .82; e.tonemap_white = 5
	e.ssao_enabled = true; e.ssao_radius = 1.2; e.ssao_intensity = 2.2; e.ssao_power = 1.6
	e.ssil_enabled = true; e.ssil_radius = 4; e.ssil_intensity = .8
	e.glow_enabled = true; e.glow_intensity = .6; e.glow_bloom = .05; e.glow_hdr_threshold = 1.1
	e.fog_enabled = true; e.fog_light_color = hexc(s.mid); e.fog_density = 2.0 / float(s.fog[1]) * .35
	e.fog_aerial_perspective = .4; e.fog_sky_affect = .2
	e.volumetric_fog_enabled = true; e.volumetric_fog_density = .006 if name != "mist" else .03; e.volumetric_fog_albedo = hexc(s.mid)
	e.volumetric_fog_length = 48; e.volumetric_fog_anisotropy = .5
	e.adjustment_enabled = true; e.adjustment_saturation = 1.08; e.adjustment_contrast = 1.04
	var off := OS.get_environment("GFX_OFF").split(",")
	# mức đồ hoạ (menu): cao: mọi hiệu ứng; vừa: bỏ SSIL, sương thể tích; thấp: bỏ thêm SSAO, glow, MSAA, bóng nhỏ
	if quality != "high": off.append_array(["ssil", "vol"])
	if quality == "low": off.append_array(["ssao", "glow", "msaa", "shadow"])
	get_viewport().msaa_3d = Viewport.MSAA_2X
	RenderingServer.directional_shadow_atlas_set_size(4096, true)
	if "ssil" in off: e.ssil_enabled = false
	if "ssao" in off: e.ssao_enabled = false
	if "vol" in off: e.volumetric_fog_enabled = false
	if "glow" in off: e.glow_enabled = false
	if "msaa" in off: get_viewport().msaa_3d = Viewport.MSAA_DISABLED
	if "shadow" in off: RenderingServer.directional_shadow_atlas_set_size(2048, true)
	if env == null: env = WorldEnvironment.new(); get_parent().add_child.call_deferred(env)
	env.environment = e
	if sun == null: sun = DirectionalLight3D.new(); get_parent().add_child.call_deferred(sun)
	sun.light_color = hexc(s.sun[0]); sun.light_energy = s.sun[1] * 1.35
	sun.shadow_enabled = true; sun.shadow_blur = 1.5
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS; sun.directional_shadow_max_distance = 60
	sun.light_angular_distance = .8
	var dir := Vector3(s.sun[2], s.sun[3], s.sun[4]).normalized()
	sun.transform = Transform3D(Basis.looking_at(-dir, Vector3.UP), Vector3.ZERO)
	for t in torches: t.l.light_energy = s.torch * 2.2

## Lửa đuốc lập loè.
func _process(_dt: float) -> void:
	var t := Time.get_ticks_msec() / 1000.0
	for o in torches:
		var base: float = o.get("base", o.l.light_energy); o.base = base
		o.l.light_energy = base * (.85 + .15 * sin(t * 9 + o.ph) * sin(t * 13.7 + o.ph * 2))
