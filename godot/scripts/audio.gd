# Âm thanh, giống SFX trong client/src/effects.js: tiếng thật (CC0, assets/sfx, chép từ bản web) cộng tiếng tự tạo.
# Tiếng tự tạo (sóng, nhiễu lọc) dựng sẵn thành AudioStreamWAV một lần rồi dùng lại.
# Quan trọng cho việc đọc đòn: mỗi loại đòn có tiếng báo riêng lúc bắt đầu lấy đà (tell): chém xì gió, đập trầm, đâm hai tiếng tách.
class_name Sfx
extends Node

const RATE := 22050
var samples := {}
var cache := {}
var pool: Array = []
var next_i := 0

func _ready() -> void:
	for f in DirAccess.get_files_at("res://assets/sfx"):
		var n := f.trim_suffix(".import")
		if n.ends_with(".mp3") and not samples.has(n.get_basename()): samples[n.get_basename()] = load("res://assets/sfx/" + n)
	for i in 24:
		var p := AudioStreamPlayer.new(); add_child(p); pool.append(p)
	prebuild()

## Dựng sẵn mọi tiếng tự tạo lúc mở game (tính lần đầu khi đang đánh thì giật 30–60 ms).
var muted := false
func prebuild() -> void:
	muted = true
	for h in [true, false]: whoosh(h, false); clang(h); dodge(h)
	block(); hit(); break_guard(); boom(); bell(); tick(); thud(); feint()
	for s in ["kick", "riposte", "lunge", "armor", "wall", "dash", "spin"]: skill(s, false)
	for t in ["slash", "stab", "over"]: tell(t, true)
	muted = false

func _play(stream: AudioStream, gain: float, pitch := 1.0) -> void:
	if muted: return
	var p: AudioStreamPlayer = pool[next_i]; next_i = (next_i + 1) % pool.size()
	p.stream = stream; p.volume_db = linear_to_db(maxf(gain, .0001)); p.pitch_scale = pitch; p.play()

func smp(names: Array, gain: float, rate := 1.0) -> bool:
	if muted: return true
	var ok := names.filter(func(n): return samples.has(n))
	if ok.is_empty(): return false
	_play(samples[ok[randi() % ok.size()]], gain, rate * randf_range(.93, 1.07)); return true

# ------------------------------------------------------------------ tiếng tự tạo
func _wav(data: PackedFloat32Array) -> AudioStreamWAV:
	var b := PackedByteArray(); b.resize(data.size() * 2)
	for i in data.size(): b.encode_s16(i * 2, int(clampf(data[i], -1, 1) * 32000))
	var w := AudioStreamWAV.new(); w.format = AudioStreamWAV.FORMAT_16_BITS; w.mix_rate = RATE; w.stereo = false; w.data = b
	return w

func tone(freq: float, dur: float, type: String, gain: float, f1 := 0.0) -> void:
	var key := "t%s|%s|%s|%s" % [freq, dur, type, f1]
	if not cache.has(key):
		var n := int((dur + .05) * RATE); var d := PackedFloat32Array(); d.resize(n); var ph := 0.0
		for i in n:
			var t := float(i) / RATE
			var f := freq * pow(f1 / freq, minf(t / dur, 1)) if f1 > 0 else freq
			ph = fmod(ph + f / RATE, 1.0)
			var v: float
			match type:
				"sine": v = sin(ph * TAU)
				"square": v = 1.0 if ph < .5 else -1.0
				"triangle": v = 4 * absf(ph - .5) - 1
				_: v = 2 * ph - 1
			var env := minf(t / .005, 1) * exp(-6.9 * t / dur)
			d[i] = v * env
		cache[key] = _wav(d)
	_play(cache[key], gain)

## Nhiễu trắng qua bộ lọc (thông dải / thông thấp / thông cao), tần số trượt từ f0 tới f1.
func nz(dur: float, type: String, f0: float, f1: float, q: float, gain: float) -> void:
	var key := "n%s|%s|%s|%s|%s" % [dur, type, f0, f1, q]
	if not cache.has(key):
		var n := int((dur + .05) * RATE); var d := PackedFloat32Array(); d.resize(n)
		var x1 := 0.0; var x2 := 0.0; var y1 := 0.0; var y2 := 0.0
		for i in n:
			var t := float(i) / RATE
			var f := clampf(f0 * pow(f1 / f0, minf(t / dur, 1)), 20, RATE * .45)
			var w0 := TAU * f / RATE; var al := sin(w0) / (2 * q); var cw := cos(w0)
			var b0: float; var b1: float; var b2: float
			match type:
				"lowpass": b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0
				"highpass": b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0
				_: b0 = al; b1 = 0; b2 = -al
			var a0 := 1 + al; var a1 := -2 * cw; var a2 := 1 - al
			var x := randf() * 2 - 1
			var y := (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
			x2 = x1; x1 = x; y2 = y1; y1 = y
			d[i] = y * minf(t / .012, 1) * exp(-6.9 * t / dur) * 1.6
		cache[key] = _wav(d)
	_play(cache[key], gain)

# ------------------------------------------------------------------ các tiếng của trận
func whoosh(heavy: bool, far: bool) -> void:
	if not smp(["swingH1", "swingH2"] if heavy else ["swing1", "swing2", "swing3"], .35 if far else .6, .88 if heavy else 1.0):
		nz(.3 if heavy else .2, "bandpass", 280 if heavy else 480, 1300 if heavy else 2300, 1.3, .22 if far else .32)
func clang(perfect: bool) -> void:
	if smp(["clash1", "clash2", "clash3", "clash4"], .95 if perfect else .75):
		if perfect: tone(1760, .5, "sine", .05)
func block() -> void:
	if smp(["block1", "block2", "block3"], .7, .85): smp(["thud1", "thud2"], .35, 1.3)
func hit() -> void:
	if smp(["hit1", "hit2"], .8): smp(["thud1", "thud2"], .45, .8)
func break_guard() -> void:
	smp(["break1"], .75, .9); tone(95, .3, "sawtooth", .08, 40)
func boom() -> void:
	nz(1.5, "lowpass", 700, 50, 1, .9); tone(58, 1.1, "sine", .55, 28)
func bell() -> void:
	tone(660, 1.3, "sine", .14); tone(990, .8, "sine", .05)
func tick() -> void: tone(520, .08, "square", .04)
func skill(s: String, far: bool) -> void:
	var v := .7 if far else 1.0; var b: float = { kick = 140, riposte = 330, lunge = 220, armor = 110, wall = 180, dash = 400, spin = 260 }.get(s, 200)
	tone(b, .22, "sawtooth", .09 * v, b * 1.5); tone(b * 2, .18, "triangle", .06 * v); nz(.12, "bandpass", 600, 1400, 2, .12 * v)
func thud() -> void: smp(["thud1", "thud2"], .9, .85)
func feint() -> void: nz(.08, "bandpass", 800, 400, 2, .15)
func dodge(far: bool) -> void: smp(["cloth1", "cloth2"], .7 * (.6 if far else 1.0))
func step(gain: float) -> void: smp(["step0", "step1", "step2", "step3", "step4"], gain)
## Tiếng báo loại đòn lúc bắt đầu lấy đà.
func tell(type: String, loud: bool) -> void:
	var v := 1.0 if loud else .45
	if type == "slash": nz(.16, "bandpass", 900, 2600, 3, .22 * v)
	elif type == "over": tone(170, .2, "triangle", .22 * v, 105); nz(.18, "lowpass", 500, 200, 1, .18 * v)
	else: tone(1250, .05, "square", .06 * v); tone(1650, .05, "square", .05 * v)
