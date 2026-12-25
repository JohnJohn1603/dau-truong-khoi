# Tay cầm của góc nhìn thứ nhất (gắn vào camera): vũ khí đúng loại đã chọn, cầm bằng chính hai cánh tay KayKit của nhân vật
# (bản sao model chỉ hiện mesh *_ArmLeft / *_ArmRight, IK đặt cổ tay vào chuôi). Tay chibi ngắn nên phần vai (ngoài màn hình)
# tự dời theo bàn tay. Không có mesh tay thì dùng tay khối như bản web (màu theo manifest "fpArm").
# Thân thật của người chơi chỉ còn đổ bóng.
# Tư thế đặt trong không gian camera (x phải, y lên, −z trước) nên ngẩng / cúi luôn đúng tầm nhìn.
# Mỗi tư thế: [vị trí tay, hướng lưỡi, pháp tuyến mặt lưỡi]. Nhịp ba pha như lõi: lấy đà (rõ, chậm), ra đòn (nhanh), hồi.
# Chi tiết nhỏ: trễ theo chuột, nhún theo nhịp chân, thở, nhún khi tiếp đất, dội khi đỡ trúng, bị hất khi trúng đòn / bị bật.
class_name ViewModel
extends Node3D

# Bộ tư thế theo kiểu vũ khí. Mỗi tư thế [vị trí tay phải, điểm mũi vũ khí nhắm tới, pháp tuyến] trong không gian camera
# (x phải, y lên, −z trước); hướng lưỡi = mũi − tay. Lúc chạm, mũi nhắm đúng tâm ngắm nên lưỡi hiện thành một đường
# từ góc dưới vào giữa màn hình. Pháp tuyến: kiếm / dao = mặt phẳng lưỡi (lưỡi sắc hai bên); rìu / chuỳ = ngược hướng
# lưỡi rìu (đầu rìu ở phía −pháp tuyến).
# Đòn: [lấy đà, chạm, kết thúc], đi theo đường cong qua ba điểm. "slide": vũ khí trượt dọc tay phải ở [lấy đà, kết thúc]
# (giáo đẩy qua tay khi đâm; rìu / chuỳ: tay trên nắm sát đầu lúc lấy đà rồi trượt xuống khi bổ).
const SETS := {
	"blade": {
		# thủ thế kiểu game kiếm thuật góc nhìn thứ nhất: hai tay thấp sát mép dưới phải (gần khuất), chỉ thấy chắn kiếm
		# và lưỡi dựng lên ở khoảng 70% bề ngang, mũi ngả ra ngoài vượt mép trên; giữa màn hình trống để nhìn đối thủ.
		# Đầu không nằm bên trái tay (nếu không hai tay đan chéo khi đứng yên và khi thu đòn về).
		# Mặt lưỡi quay chéo về phía mắt (giữa "phẳng" và "cạnh"): đưa lên lấy đà chặt / đâm không phải vặn lưỡi nhiều
		"idle": [Vector3(.28, -.42, -.55), Vector3(.47, .56, -.96), Vector3(.35, 0, 1)],
		"guard": [Vector3(-.2, -.14, -.5), Vector3(.62, .1, -.62), Vector3(0, 0, 1)],
		"stun": [Vector3(.46, -.5, -.4), Vector3(.75, -.05, -.9), Vector3(1, 0, 0)],
		# chém ngang kiểu game kiếm thuật góc nhìn thứ nhất: lấy đà kéo ra sau vai phải, lưỡi chếch lên (không lật nằm ngang: cổ tay
		# bị vặn ngửa trông như kiếm xoay khi gồng), gần khuất mép phải (chỉ thấy cẳng
		# tay vắt ngang góc dưới phải); ra đòn lưỡi nằm gần ngang quét qua phần ba dưới màn hình, tay to sát camera
		# chém ngang cầm hai tay: hai tay giữ chỗ trên cán, đi song song. Tay dẫn quét từ phải sang trái, đầu vũ khí trễ lại
		# phía phải rồi quật ra trước mặt — đầu không bao giờ vượt sang trái hai tay, nên tay trái (đuôi cán) luôn ở bên
		# trái tay phải: hai tay không đan chéo
		"slash": [[Vector3(.46, -.3, -.36), Vector3(1.05, .55, -.1), Vector3(.2, .25, 1)],
			[Vector3(.06, -.3, -.5), Vector3(.62, -.24, -1.3), Vector3(0, 1, 0)],
			[Vector3(-.36, -.32, -.48), Vector3(-.24, -.34, -1.55), Vector3(0, 1, 0)]],
		# đâm: lưỡi nằm ngang (chắn kiếm ngang), như đâm thật — không dựng chắn kiếm đứng lên lúc rút về.
		# Tay đi thấp bên phải, mũi chéo vào tâm ngắm: cán nằm chéo trên màn hình, không trùng hướng nhìn (nếu đâm thẳng từ
		# ngay dưới mắt thì hai nắm tay và chuôi chồng lên nhau thành một cục)
		# Lấy đà: rút sâu về hông phải (gần khuất mép dưới), mũi vẫn nhắm tâm; phát lực: hai tay duỗi mạnh đẩy mũi vào tâm.
		# Tay thấp sát mép dưới, kiếm chếch lên vào tâm đủ dốc để chuôi và tay trái nằm dưới mép khung (như game kiếm thuật
		# góc nhìn thứ nhất): chỉ thấy tay phải và lưỡi — hai cẳng tay không đè chéo lên nhau
		"stab": [[Vector3(.36, -.36, -.2), Vector3(.12, -.2, -1.05), Vector3(.25, 1, 0)],   # lấy đà: rút về cạnh sườn phải, vẫn trong mép dưới khung
			[Vector3(.3, -.43, -.52), Vector3(-.02, -.04, -1.7), Vector3(.15, 1, 0)],
			[Vector3(.24, -.46, -.7), Vector3(-.02, -.03, -1.95), Vector3(.1, 1, 0)]],
		"over": [[Vector3(.24, .04, -.42), Vector3(.18, .92, -.32), Vector3(1, 0, 0)],
			[Vector3(.16, -.04, -.6), Vector3(0, .45, -1.3), Vector3(1, 0, 0)],
			[Vector3(.1, -.13, -.62), Vector3(-.55, -.6, -.9), Vector3(1, 0, 0)]],
	},
	"dual": { # song đao: hai thanh nhẹ chĩa vào nhau; tay không đánh thu thấp ra mép ("tuck"); đỡ: bắt chéo thành chữ X
		"idle": [Vector3(.24, -.3, -.48), Vector3(.1, .08, -.95), Vector3(.9, .2, .3)],
		"tuck": [Vector3(.36, -.44, -.4), Vector3(.3, -.1, -.88), Vector3(.9, .2, .3)],
		"guard": [Vector3(.13, -.2, -.46), Vector3(-.34, .2, -.62), Vector3(0, .3, 1)],
		"stun": [Vector3(.44, -.5, -.4), Vector3(.62, -.1, -.85), Vector3(1, 0, 0)],
		"slash": [[Vector3(.48, -.22, -.38), Vector3(1.1, -.04, -.2), Vector3(0, 1, 0)],
			[Vector3(.1, -.27, -.5), Vector3(-.3, -.23, -1.1), Vector3(0, 1, 0)],
			[Vector3(-.36, -.3, -.46), Vector3(-.98, -.33, -.58), Vector3(0, 1, 0)]],
		"stab": [[Vector3(.3, -.27, -.3), Vector3(.1, -.08, -.85), Vector3(1, .2, 0)],
			[Vector3(.21, -.21, -.56), Vector3(.02, 0, -1.1), Vector3(1, .2, 0)],
			[Vector3(.18, -.2, -.68), Vector3(.02, 0, -1.25), Vector3(1, .2, 0)]],
		"over": [[Vector3(.24, .04, -.42), Vector3(.18, .7, -.4), Vector3(1, 0, 0)],
			[Vector3(.16, -.04, -.6), Vector3(0, .3, -1.1), Vector3(1, 0, 0)],
			[Vector3(.1, -.13, -.62), Vector3(-.3, -.45, -.85), Vector3(1, 0, 0)]],
	},
	"shield": { # kiếm một tay đi với khiên: tay phải lệch phải hơn, nhát chém dừng trước khiên; đỡ: kiếm thu về sẵn phản đòn
		"idle": [Vector3(.28, -.3, -.5), Vector3(.12, .28, -.95), Vector3(.9, .2, .3)],
		"guard": [Vector3(.34, -.36, -.44), Vector3(.42, .18, -.9), Vector3(.9, .2, .3)],
		"stun": [Vector3(.46, -.5, -.4), Vector3(.75, -.05, -.9), Vector3(1, 0, 0)],
		# chém một tay: lấy đà nâng kiếm ngang vai phải, khuỷu gập, lưỡi dựng chếch ra sau (không bẻ cổ tay cho lưỡi nằm
		# bẹt ra mép); chém chéo từ trên phải xuống dưới trái, kết thúc lưỡi chúc xuống trước khiên (không cắm vào khiên)
		"slash": [[Vector3(.44, -.16, -.34), Vector3(.82, .42, .02), Vector3(.35, .25, .9)],
			[Vector3(.14, -.28, -.54), Vector3(-.32, -.3, -1.4), Vector3(0, 1, .25)],
			[Vector3(-.06, -.38, -.5), Vector3(-.78, -.72, -.78), Vector3(0, 1, 0)]],
		# đâm một tay: lấy đà rút về sườn phải, xa mắt (lưỡi không chắn sát camera)
		"stab": [[Vector3(.38, -.38, -.2), Vector3(.14, -.12, -1.05), Vector3(1, .2, 0)],
			[Vector3(.27, -.24, -.6), Vector3(.02, 0, -1.35), Vector3(1, .2, 0)],
			[Vector3(.22, -.21, -.84), Vector3(.02, 0, -1.5), Vector3(1, .2, 0)]],
		"over": [[Vector3(.24, .04, -.42), Vector3(.18, .92, -.32), Vector3(1, 0, 0)],
			[Vector3(.16, -.04, -.6), Vector3(0, .45, -1.3), Vector3(1, 0, 0)],
			[Vector3(.1, -.13, -.62), Vector3(-.55, -.6, -.9), Vector3(1, 0, 0)]],
	},
	"heavy": {
		"idle": [Vector3(.42, -.5, -.58), Vector3(.98, .1, -.86), Vector3(.95, 0, .3)],   # rìu: tay sát góc dưới phải, cán ngả ra ngoài, đầu rìu thấp ở mép phải (giữa màn hình thoáng)
		"guard": [Vector3(-.12, -.16, -.46), Vector3(.62, .05, -.5), Vector3(0, -1, 0)],
		"stun": [Vector3(.44, -.52, -.38), Vector3(.65, .05, -.85), Vector3(1, 0, 0)],
		# chém ngang cầm hai tay: hai tay giữ chỗ trên cán, đi song song. Tay dẫn quét từ phải sang trái, đầu vũ khí trễ lại
		# phía phải rồi quật ra trước mặt — đầu không bao giờ vượt sang trái hai tay, nên tay trái (đuôi cán) luôn ở bên
		# trái tay phải: hai tay không đan chéo
		"slash": [[Vector3(.5, -.26, -.38), Vector3(.92, .55, -.34), Vector3(.55, .35, .75)],   # lấy đà: đầu vũ khí dựng chếch lên sau vai phải (không nằm bẹt)
			[Vector3(.06, -.31, -.5), Vector3(.58, -.25, -1.2), Vector3(1, 0, .3)],
			[Vector3(-.36, -.33, -.48), Vector3(-.26, -.36, -1.4), Vector3(1, 0, 0)]],
		# đâm rìu / chùy: tay ở giữa phía dưới, cán dựng dốc lên tâm — phần cán sau tay đi thẳng xuống dưới khung, tách khỏi
		# cẳng tay (cẳng tay chạy chéo ra góc dưới phải), không nằm dọc theo cẳng tay
		"stab": [[Vector3(.16, -.5, -.3), Vector3(.13, -.05, -.95), Vector3(1, .2, 0)],
			[Vector3(-.02, -.44, -.56), Vector3(.05, -.02, -1.25), Vector3(1, .2, 0)],
			[Vector3(-.04, -.42, -.7), Vector3(.04, -.01, -1.4), Vector3(1, .2, 0)]],
		"over": [[Vector3(.2, .08, -.34), Vector3(.16, .85, -.05), Vector3(0, -.4, .9)],
			[Vector3(.14, -.06, -.58), Vector3(0, .45, -1.15), Vector3(0, .8, .55)],
			[Vector3(.1, -.14, -.6), Vector3(-.5, -.6, -.95), Vector3(0, .78, -.62)]],
		# kỹ thuật trượt tay của rìu / chùy hai tay: giơ lên vẫn giữ hai tay cách nhau (tay trên gần đầu — kiểm soát vũ
		# khí nặng khi nâng); bổ xuống thì tay trên trượt dọc cán về sát tay dưới trong nửa đầu cú bổ (cung dài ra, đầu
		# vũ khí nhanh nhất lúc chạm), giữ ở đuôi cán tới hết nhát; thu về tay trên nắm lại lên cao
		"slide": { "over": [0.0, .25], "slash": [0.0, .22] },
	},
	"spear": {
		# giáo: tay phải (pose) nắm cán cách đuôi một gang, sát hông phải (khuất dưới khung); tay trái nắm phía trên cán (xem HANDS),
		# luôn trong khung — mũi giáo thấp, chĩa vào giữa màn hình
		"idle": [Vector3(.26, -.42, -.28), Vector3(-.02, -.1, -2.0), Vector3(1, 0, 0)],
		# đỡ: cán xéo ngang chắn trước mặt — tay phải thấp bên phải, tay trái cao bên trái, mũi chếch lên ra ngoài mép
		# trái (hai tay không bắt chéo: tay nào vẫn ở bên tay đó)
		"guard": [Vector3(.38, -.3, -.46), Vector3(-1.4, .52, -1.05), Vector3(0, 0, 1)],
		"stun": [Vector3(.42, -.5, -.4), Vector3(.75, .5, -1.4), Vector3(1, 0, 0)],
		# chém ngang: cán quét từ phải sang trái quanh tay trái, mũi luôn trong khung ở đầu đòn (không giấu ra sau)
		"slash": [[Vector3(.4, -.3, -.22), Vector3(1.15, .02, -1.35), Vector3(0, 1, 0)],
			[Vector3(.2, -.32, -.42), Vector3(.25, -.12, -2.0), Vector3(0, 1, 0)],
			[Vector3(-.04, -.34, -.42), Vector3(-1.3, -.28, -1.25), Vector3(0, 1, 0)]],
		# đâm một tay (như phóng lao): lấy đà tay trái buông cán giơ ra trước ngắm, tay phải kéo giáo ra sau mép phải
		# (cán chạy từ góc dưới phải vào tâm); ra đòn tay phải phóng cả cây tới; thu về tay trái nắm lại cán (xem update)
		"stab": [[Vector3(.36, -.34, .1), Vector3(.02, -.1, -1.9), Vector3(1, 0, 0)],
			[Vector3(.24, -.3, -.32), Vector3(0, -.06, -2.3), Vector3(1, 0, 0)],
			[Vector3(.12, -.24, -.84), Vector3(0, -.03, -2.8), Vector3(1, 0, 0)]],
		# đâm từ trên vai: lấy đà đưa tay lên cạnh tai phải, mũi vẫn chĩa tới; ra đòn đẩy chúc xuống tâm ngắm.
		# Tay ở sát mép phải để đuôi cán đi ra ngoài khung, không chắn trước mặt
		"over": [[Vector3(.48, .08, -.3), Vector3(.1, -.12, -1.9), Vector3(1, 0, 0)],
			[Vector3(.4, -.06, -.58), Vector3(0, -.2, -2.3), Vector3(1, 0, 0)],
			[Vector3(.36, -.12, -.66), Vector3(0, -.3, -2.45), Vector3(1, 0, 0)]],
	},
	"dagger": { # cầm xuôi kiểu dao găm bắn súng góc nhìn thứ nhất: tay thấp bên phải, lưỡi chếch lên sang trái
		# (cán vắt ngang lòng bàn tay, không thẳng hàng cẳng tay — thẳng hàng trông như đâm ra từ đầu nắm đấm, như cầm ngược); chém = vung ngang chéo phải → trái, đâm = rút về sườn rồi thọc thẳng tới
		"idle": [Vector3(.3, -.3, -.44), Vector3(-.5, .55, -.65), Vector3(1, .1, -.2)],
		"guard": [Vector3(.12, -.16, -.42), Vector3(-.15, .9, -.4), Vector3(1, 0, .1)],
		"stun": [Vector3(.42, -.46, -.4), Vector3(.3, .3, -.8), Vector3(1, 0, 0)],
		"slash": [[Vector3(.42, -.22, -.44), Vector3(.55, .35, -.8), Vector3(0, 1, .3)],
			[Vector3(.08, -.24, -.58), Vector3(-.35, .1, -1), Vector3(0, 1, 0)],
			[Vector3(-.26, -.34, -.46), Vector3(-.95, -.15, -.45), Vector3(0, 1, 0)]],
		"stab": [[Vector3(.34, -.3, -.26), Vector3(-.4, .45, -.8), Vector3(1, 0, 0)],
			[Vector3(.2, -.24, -.56), Vector3(-.25, .2, -1), Vector3(1, 0, 0)],
			[Vector3(.12, -.2, -.72), Vector3(-.15, .08, -1), Vector3(1, 0, 0)]],
		# đòn trên: giơ dao cạnh thái dương phải rồi bổ chéo xuống qua tâm ngắm
		"over": [[Vector3(.34, -.08, -.44), Vector3(.12, .85, -.5), Vector3(1, 0, .2)],
			[Vector3(.16, -.14, -.56), Vector3(-.1, .25, -1), Vector3(1, 0, 0)],
			[Vector3(0, -.38, -.5), Vector3(-.15, -.75, -.65), Vector3(1, 0, 0)]],
	},

}

# Nhát chặt (góc nhìn thứ nhất): cánh tay quay quanh vai phải trong một mặt phẳng đi qua vai và điểm nhắm ngay tâm ngắm
# (hơi nghiêng: đỉnh lệch phải) — nên vệt chém lên màn hình gần như một nét thẳng chéo, mà chuyển động vẫn là cung tự nhiên.
# th: góc cánh tay trong mặt phẳng [lấy đà, kết thúc] (độ; 0 = chĩa vào điểm nhắm, dương = giơ lên); r: độ duỗi tay
# [lấy đà, chạm, kết thúc]; wrist: cổ tay [lấy đà (lưỡi ngả ra sau), kết thúc (quật quá)]; off: lưỡi lệch so với tay
# (dao găm cầm ngược: lưỡi chĩa xuống từ nắm tay); edge: rìu (lưỡi rìu theo chiều chặt).
const EYE_X := .16
# tâm quay nhát chặt sát vai (người chặt bằng xoay vai + gập khuỷu): tâm xa trước mặt thì tay ra xa ~1 m, hai cánh tay
# duỗi thẳng thành hai ống dài từ góc màn hình tới bàn tay nhỏ xíu ở giữa
const BLADE_TH0 := 90.0   # kiếm dài lấy đà: tay ló ở mép trên (không vọt hẳn ra khỏi khung)
const CHOP_S := Vector3(.26, -.24, -.3)
const CHOP_TILT := .5
const CHOP_TH0 := 106.0
const CHOPS := {
	# "eye": mặt phẳng chặt đi qua mắt (kiếm dài, rìu, chùy) — chuyển động phẳng qua mắt hiện thành một nét thẳng trên màn
	# hình (như game kiếm thuật góc nhìn thứ nhất: cẳng tay quét một đường chéo thẳng từ trên phải xuống qua tâm ngắm).
	# th: lấy đà ~110° (tay vòng ra sau vai phải, khuất trên khung) → kết thúc ~−65° (đi hẳn xuống dưới khung)
	"blade": { "eye": true, "eye_x": EYE_X, "twist": 22.0, "s": CHOP_S, "t": Vector3(-.06, -.03, -1.4), "tilt": CHOP_TILT, "th": [BLADE_TH0, -62.0], "r": [.5, .42, .44], "wrist": [12.0, 30.0], "off": 0.0 },
	# kiếm một tay bổ: lấy đà kiếm cạnh tai phải, khuỷu gập, lưỡi dựng ngược ra sau ("tag": thay cho thế giơ thẳng tay)
	# bổ một tay theo cùng mặt phẳng qua mắt như kiếm dài (cẳng tay quét một đường chéo thẳng, lưỡi nối dài cẳng tay —
	# không bẻ cổ tay gập lưỡi xuống ở cuối nhát), bán kính ngắn hẳn (một tay, khuỷu còn gập — không duỗi tay dài ra xa)
	"shield": { "eye": true, "eye_x": EYE_X, "twist": 22.0, "s": Vector3(.24, -.26, -.2), "t": Vector3(-.06, -.03, -1.4), "tilt": CHOP_TILT, "th": [BLADE_TH0, -62.0], "r": [.31, .27, .29], "wrist": [12.0, 30.0], "off": 0.0,
		"tag": [Vector3(.36, -.02, -.3), Vector3(.25, .75, .65)] },
	"dual": { "s": Vector3(.33, -.12, -.3), "t": Vector3(-.06, -.05, -1.2), "tilt": .55, "th": [58.0, -26.0], "r": [.50, .56, .52], "wrist": [30.0, -14.0], "off": 0.0 },
	"heavy": { "eye": true, "eye_x": EYE_X, "s": CHOP_S, "t": Vector3(-.06, -.04, -1.35), "tilt": CHOP_TILT, "th": [CHOP_TH0, -62.0], "r": [.58, .42, .44], "wrist": [16.0, 30.0], "off": 0.0, "edge": true },
	# giáo: đòn trên là đâm từ trên vai xuống (theo SETS.spear.over), không chặt — "path": dùng đường ba điểm thay cho cung chặt
	"spear": { "path": true, "s": Vector3(.3, -.14, -.3), "t": Vector3(-.08, -.05, -1.8), "tilt": .55, "th": [50.0, -18.0], "r": [.52, .58, .54], "wrist": [10.0, -4.0], "off": 0.0 },
	"dagger": { "path": true, "s": Vector3(.3, -.12, -.3), "t": Vector3(-.06, -.1, -1.0), "tilt": .55, "th": [58.0, -24.0], "r": [.12, .52, .48], "wrist": [6.0, -10.0], "off": -70.0 },
}
var chop: Dictionary
var blade_len := 1.0       # khoảng cách tay → mũi (không gian tay cầm)
var _cf: Vector3; var _cu: Vector3; var _cn: Vector3   # mặt phẳng chặt: hướng tới điểm nhắm, hướng lên, pháp tuyến

var _cc: Vector3   # tâm quay của tay (trên mặt phẳng chặt)
func _chop_setup() -> void:
	var eye: bool = chop.get("eye", false)
	# mặt phẳng chặt đi qua một điểm lệch phải so với mắt (eye_x): cánh tay quét một dải chéo bên phải màn hình, không
	# phủ kín chính giữa lúc giơ lên lấy đà
	var ep := Vector3(float(chop.get("eye_x", 0.0)), 0, 0)
	_cf = ((chop.t as Vector3) - (ep if eye else chop.s as Vector3)).normalized()
	var up := Vector3(sin(chop.tilt), cos(chop.tilt), 0)
	_cu = (up - _cf * up.dot(_cf)).normalized()
	_cn = _cf.cross(_cu).normalized()
	var s0: Vector3 = chop.s
	_cc = s0 - _cn * (s0 - ep).dot(_cn) if eye else s0   # chiếu tâm quay lên mặt phẳng qua mắt

func _arc(deg: float) -> Vector3:
	var a := deg_to_rad(deg)
	return _cf * cos(a) + _cu * sin(a)

## Tư thế nhát chặt ở u (0: thế lấy đà, 1: kết thúc, >1: chặt quá đà); sl: vũ khí trượt trong tay.
func _chop(u: float, sl: float) -> Array:
	var th: Array = chop.th; var rr: Array = chop.r; var wr: Array = chop.wrist
	var ang: float = lerpf(th[0], th[1], u)
	var rad: float = lerpf(rr[0], rr[1], clampf(u * 2, 0, 1)) if u < .5 else lerpf(rr[1], rr[2], clampf(u * 2 - 1, 0, 1))
	# cổ tay giữ lưỡi ngả sau ở nửa đầu rồi quật mạnh ở nửa sau (lưỡi trễ rồi vượt tay)
	var wrist: float = lerpf(wr[0], wr[1], smoothstep(.2, .9, u))
	var hand: Vector3 = _cc + _arc(ang) * rad
	# chặt qua mắt: cuối nhát tay tụt thẳng xuống trong mặt phẳng (trên màn hình vẫn cùng một nét) cho tới khi ra khỏi mép
	# dưới — nét chặt không dừng giữa khung rồi bẻ hướng khi thu về
	if chop.get("eye", false): hand -= _cu * float(chop.get("drop", .45)) * smoothstep(.55, 1.0, u)
	var d := _arc(ang + wrist + chop.off)
	var n := _arc(ang + wrist + chop.off + 90) if chop.get("edge", false) else _cn
	# lúc giơ lên lưỡi còn xoay chéo như thủ thế, vặn dần về lưỡi cạnh dẫn đầu trước lúc chạm (không vặn gắt khi đưa lên)
	if chop.has("twist"): n = n.rotated(d.normalized(), deg_to_rad(chop.twist) * (1 - smoothstep(0.0, .6, u)))
	if two_hand and not chop.get("eye", false):
		# cầm hai tay: cuối nhát mà vũ khí chĩa tới thì cán trùng hướng nhìn, tay trái (phía chuôi) che tay phải.
		# Kết thúc kiểu game kiếm thuật góc nhìn thứ nhất: lưỡi đổ chéo xuống sang trái theo vệt chém, tay ở giữa phía
		# dưới nhưng vẫn trong khung → cán nằm chéo màn hình, hai nắm tay đứng cạnh nhau
		var k := smoothstep(.45, 1.0, u)
		var fin_d: Vector3 = chop.get("fin_d", Vector3(-.9, -.32, -.28)).normalized()
		var fin_h: Vector3 = chop.get("fin_h", Vector3(.02, -.5, -.5))   # đi hẳn xuống dưới khung
		hand = hand.lerp(fin_h, k)
		d = d.slerp(fin_d, k * .9)
		n = (n - d * n.dot(d)).normalized()
	return [hand, d, n]

func _chop_w() -> Array: return _chop(0, 0)

## Đổi [tay, mũi, pháp tuyến] → [tay, hướng lưỡi, pháp tuyến].
static func _prep(src: Dictionary) -> Dictionary:
	var out := {}
	for k in src:
		var v = src[k]
		if k == "slide": out[k] = v; continue
		if v[0] is Array: out[k] = v.map(func(q): return [q[0], (q[1] - q[0]).normalized(), q[2]])
		else: out[k] = [v[0], (v[1] - v[0]).normalized(), v[2]]
	return out

const SHIELD_ATTACH := Vector3(0, -.03, .035)   # dời model khiên trong khung tay cầm: mặt sau sát cẳng tay
const STRAP_D := .2                    # quai cẳng tay cách tay cầm (về phía khuỷu)
const STRAP_Z := -.005
const STRAP_SIZE := Vector3(.15, .045, .13)
const ARC_C := Vector3(0, -.25, -.05)   # tâm cung quét (vai)
# Khiên (tay trái): [vị trí, (cúi, xoay, nghiêng)]. Đặt chếch nên thấy vành và mặt sau xiên, không phải đĩa tối nhìn thẳng.
const SHIELD := {
	"idle": [Vector3(-.36, -.38, -.5), Vector3(.06, .8, .12)],
	"guard": [Vector3(-.2, -.19, -.5), Vector3(.1, .42, .05)],      # nâng cao che ngực, mép trên vẫn dưới tâm ngắm
	"cover": [Vector3(-.3, -.3, -.52), Vector3(.08, .6, .1)],       # lấy đà: khiên đưa lên che thân
	"swing": [Vector3(-.46, -.52, -.4), Vector3(0, 1.05, .25)],     # ra đòn: kéo khiên xuống ra sau (giữ thăng bằng)
	"stun": [Vector3(-.5, -.58, -.38), Vector3(-.1, 1.15, .35)],
	"wall": [Vector3(-.13, -.21, -.47), Vector3(.1, .22, 0)],       # tường khiên: khiên chắn giữa, gồng
}
var P: Dictionary          # bộ tư thế đang dùng
var IDLE: Array

var f
var wp: Dictionary
var grip: Node3D           # khung tay phải (= gốc vũ khí)
var off_grip: Node3D       # khung tay trái (khiên / đao thứ hai)
var arm_r: Dictionary
var arm_l: Dictionary
var body: Node3D           # bản sao model nhân vật, chỉ hiện hai cánh tay
var sk: Skeleton3D
var B := {}                # chỉ số xương
var reach := 0.0           # chiều dài cánh tay (không gian xương)
const BODY_S := .52
const BODY_BASE := Vector3(0, -1.02, .04)
const SHOULDER_OUT := Vector3(.27, -.14, .02)
var two_hand := false
var cur: Array
var cur_off := [Vector3(-.24, -.3, -.52), Vector3(.22, .9, -.38), Vector3(-.9, .2, .3)]
var sway := Vector2.ZERO
var last_yaw := 0.0
var last_pitch := 0.0
var jolt := Vector3.ZERO     # dội (vị trí) đang tắt dần
var jolt_r := Vector3.ZERO   # dội (góc)
var land := 0.0
var shield_t := Transform3D(Basis.from_euler(SHIELD.idle[1]), SHIELD.idle[0])

## Khiên quai da (enarmes): cẳng tay trái luồn qua quai, áp dọc mặt sau khiên; bàn tay nắm thanh ngang vuông góc với
## cẳng tay. Cánh tay quyết định khiên (không phải ngược lại): khuỷu giải IK tự nhiên từ vai tới tay cầm H, khiên dựng
## theo cẳng tay — trục Y của khiên dọc cẳng tay (khuỷu → tay), mặt khiên chứa cẳng tay, hướng mặt lấy gần nhất với tư thế
## đích (sb0). Đỡ / đập khiên: tay và cẳng tay đi tới đâu khiên theo tới đó như một khối.
func _shield_on_arm(H: Vector3, sb0: Basis) -> Transform3D:
	var ik := _arm_ik("l", H)
	var F := ((ik[1] as Vector3) - H).normalized()          # tay → khuỷu
	var z0 := sb0.z.normalized()                              # phía người cầm (mặt sau khiên)
	var Zs := z0 - F * z0.dot(F)
	if Zs.length() < .05: Zs = sb0.x.cross(F)
	Zs = Zs.normalized()
	var Ys := -F
	return Transform3D(Basis(Ys.cross(Zs), Ys, Zs), H)

func _shield_target() -> Transform3D:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var a: Array = SHIELD.idle; var b: Array = SHIELD.idle; var u := 1.0
	match f.state:
		"parry", "stance": a = SHIELD.guard; b = a
		"wall": a = SHIELD.guard; b = SHIELD.wall; u = smoothstep(0, .18, p)
		"windup": b = SHIELD.cover; u = minf(1, p / .6)
		"release": a = SHIELD.cover; b = SHIELD.swing; u = smoothstep(0, 1, p)
		"recovery": a = SHIELD.swing; b = SHIELD.idle; u = smoothstep(.1, 1, p)
		"stun", "recoil": a = SHIELD.stun; b = a
		"kick", "lunge": b = SHIELD.cover
	var pos: Vector3 = (a[0] as Vector3).lerp(b[0], u); var rot: Vector3 = (a[1] as Vector3).lerp(b[1], u)
	# tường khiên vào thế bằng một cú húc: vai + khuỷu đẩy khiên tới rồi rút về giữ thế (khiên theo cẳng tay)
	if f.state == "wall": pos += SHIELD_BASH * _bash_k(p)
	return Transform3D(Basis.from_euler(rot), pos)

const SHIELD_BASH := Vector3(.03, .03, -.17)
static func _bash_k(p: float) -> float:
	var x := clampf(p / .28, 0, 1)
	return sin(pow(x, .7) * PI) * (1 - .35 * x)
var slide := 0.0
const LEFT_FLIP := Basis(Vector3.UP, PI)   # tay trái ôm chuôi từ phía đối diện           # vũ khí trượt dọc tay phải (đơn vị không gian tay cầm)
var was_air := false
var weight := 1.0             # nặng nhẹ của vũ khí: vặn người, độ trễ lò xo, quá đà
var spring_v := [Vector3.ZERO, Vector3.ZERO, Vector3.ZERO]   # vận tốc lò xo của [tay, hướng lưỡi, pháp tuyến]
var spring_p: Array = []      # tư thế lò xo đang hiện
var lag_r := Vector3.ZERO     # vũ khí xoay trễ theo chuột (rad)
var swing_hit := false        # nhát đang vung đã trúng ai chưa (trượt thì quá đà thêm)
var bite := 0.0               # lưỡi "cắn" vào lúc trúng (tắt dần)
var bite_dir := Vector3.ZERO

func setup(fighter) -> void:
	f = fighter
	wp = WeaponModel.build(f.weapon.id)
	grip = Node3D.new(); add_child(grip)
	wp.w.scale = Vector3.ONE * .78; grip.add_child(wp.w)
	# dao găm góc nhìn thứ nhất cầm xuôi: model có lưỡi theo −Y (cầm ngược) → lật nửa vòng để lưỡi ra phía ngón cái
	if wp.kind == "dagger": wp.w.rotate_object_local(Vector3.BACK, PI)
	two_hand = not (wp.kind in ["shield", "dual", "dagger"])
	P = _prep(SETS[{ "axe": "heavy", "mace": "heavy", "spear": "spear", "dagger": "dagger", "dual": "dual", "shield": "shield" }.get(wp.kind, "blade")])
	IDLE = P.idle; cur = IDLE.duplicate()
	chop = CHOPS[{ "axe": "heavy", "mace": "heavy", "spear": "spear", "dagger": "dagger", "dual": "dual", "shield": "shield" }.get(wp.kind, "blade")]
	blade_len = absf(wp.len) * .78
	_chop_setup()
	var hh: Array = HANDS.get(wp.kind, HANDS.sword) if two_hand else [0.0, wp.grip_l.y]
	hand_r = hh[0]; hand_l = hh[1]; base_slide = -hand_r * .78; hand_l_eff = hand_l
	blade_len = (absf(wp.len) - hand_r) * .78
	weight = { "axe": 1.35, "mace": 1.35, "spear": 1.15, "dagger": .7, "dual": .8 }.get(wp.kind, 1.0)
	var c: Dictionary = Data.character(f.character)
	var arm: Dictionary = c.get("fpArm", {}) if c.get("fpArm") else { sleeve = "cloth:#5a5a6a", cuff = "leather:#6b4a2e", glove = "leather:#4a3020" }
	_kaykit_arms(c.id)
	if not body: arm_r = _arm(arm); arm_l = _arm(arm)
	off_grip = Node3D.new(); add_child(off_grip)
	if wp.off: wp.off.scale = Vector3.ONE * .72; off_grip.add_child(wp.off)
	for n in find_children("*", "GeometryInstance3D", true, false): n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_fp_materials(self)
	if wp.kind == "shield":
		# mặt khiên áp sát cẳng tay (không hở khoảng không giữa tay và khiên); quai da quanh cẳng tay gần khuỷu + thanh nắm
		wp.off.position = SHIELD_ATTACH
		var leather := _fp_mat(_mat("leather:#5a3a22"))
		var strap := MeshInstance3D.new(); var sbm := BoxMesh.new(); sbm.size = STRAP_SIZE; strap.mesh = sbm
		strap.position = Vector3(0, -STRAP_D, STRAP_Z); strap.material_override = leather; off_grip.add_child(strap)
		var pad := MeshInstance3D.new(); var pbm := BoxMesh.new(); pbm.size = Vector3(STRAP_SIZE.x * .8, STRAP_D + .04, .012); pad.mesh = pbm
		pad.position = Vector3(0, -STRAP_D * .5, SHIELD_ATTACH.z - .085); pad.material_override = leather; off_grip.add_child(pad)
		var bar := MeshInstance3D.new(); var bbm := BoxMesh.new(); bbm.size = Vector3(.13, .03, .03); bar.mesh = bbm
		bar.material_override = _fp_mat(_mat("wood:#6b4a2e")); off_grip.add_child(bar)
		for n in [strap, pad, bar]: (n as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if wp.kind == "shield": # mặt sau khiên quay lưng với nắng nên rất tối: làm sáng riêng bản góc nhìn thứ nhất
		for mi: MeshInstance3D in wp.off.find_children("*", "MeshInstance3D", true, false):
			if mi.material_override:
				var m: ShaderMaterial = mi.material_override.duplicate()
				var col: Color = m.get_shader_parameter("albedo"); m.set_shader_parameter("albedo", col.lightened(.2))
				mi.material_override = m
			else: # model KayKit: vật liệu theo từng mặt
				for i in mi.get_surface_override_material_count():
					var sm := mi.get_surface_override_material(i) as ShaderMaterial
					if sm == null: continue
					sm = sm.duplicate(); var c2: Color = sm.get_shader_parameter("albedo"); sm.set_shader_parameter("albedo", c2.lightened(.2))
					mi.set_surface_override_material(i, sm)

# Tay cầm vẽ đè lên cảnh: độ sâu ép sát camera nên không bao giờ xuyên tường / bị đối thủ đứng sát che.
const FP_SHADER := """
shader_type spatial;
uniform vec4 albedo : source_color = vec4(1.0);
uniform sampler2D tex : source_color, filter_linear_mipmap;
uniform bool use_tex = false;
uniform float rough = 0.8;
uniform float metal = 0.0;
instance uniform float glow = 0.0;   // Gồng sắt: tay rực cam
uniform float fill = 0.0;            // ánh sáng bù: mặt khuất nắng không tối sẫm (nắm tay: thấy rãnh ngón)
uniform float form = 0.0;            // tối dần về mép khối (mặt nghiêng so với mắt): bàn tay có khối tròn thay vì mảng phẳng một màu
void vertex() {
	POSITION = PROJECTION_MATRIX * (MODELVIEW_MATRIX * vec4(VERTEX, 1.0));
	POSITION.z = mix(POSITION.z, POSITION.w, 0.9);
}
void fragment() {
	vec3 c = albedo.rgb;
	if (use_tex) c *= texture(tex, UV).rgb;
	c *= mix(1.0 - form, 1.0, smoothstep(0.0, 0.8, abs(dot(NORMAL, VIEW))));
	ALBEDO = c; ROUGHNESS = rough; METALLIC = metal;
	EMISSION = vec3(1.0, 0.42, 0.08) * glow * (0.6 + 0.4 * (1.0 - abs(dot(NORMAL, VIEW)))) + c * fill;
}
"""
static var _fp_shader: Shader
static var _fp_cache := {}

static func _fp_mat(m: Material, cache := true) -> Material:
	if not m is BaseMaterial3D: return m
	if cache and _fp_cache.has(m): return _fp_cache[m]
	if _fp_shader == null: _fp_shader = Shader.new(); _fp_shader.code = FP_SHADER
	var b := m as BaseMaterial3D
	var sm := ShaderMaterial.new(); sm.shader = _fp_shader
	sm.set_shader_parameter("albedo", b.albedo_color)
	if b.albedo_texture: sm.set_shader_parameter("tex", b.albedo_texture); sm.set_shader_parameter("use_tex", true)
	sm.set_shader_parameter("rough", b.roughness); sm.set_shader_parameter("metal", b.metallic)
	if cache: _fp_cache[m] = sm
	return sm

static func _fp_materials(root: Node) -> void:
	for n in root.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if mi.material_override: mi.material_override = _fp_mat(mi.material_override); continue
		if mi.mesh == null: continue
		for i in mi.mesh.get_surface_count():
			var m := mi.get_active_material(i)
			if m: mi.set_surface_override_material(i, _fp_mat(m))

# Hai bản sao model, mỗi bản chỉ hiện một cánh tay: vai mỗi bên tự dời theo bàn tay của nó (tay chibi ngắn), không kéo
# vai bên kia theo (trước đây dùng chung một thân: giơ tay phải lên là tay trái bị kéo dài).
var bodies := {}
var fists := {}           # nắm tay khối riêng cho góc nhìn thứ nhất (thay bàn tay "găng hộp" KayKit khi cầm vũ khí)
var cubes := {}           # tay khối vuông kiểu voxel (xem _place_cube_arm)
static var arm_style := "finger"   # cube: mỗi tay một khối hộp thẳng, đầu khối là bàn tay; finger: tay khối hai đoạn + bàn tay có ngón PSX
var dbg := {}            # số đo cho test (tests/motion.gd)
var blocks := {}          # cẳng tay khối riêng cho góc nhìn thứ nhất (xem _place_block_arm)
## Tay khối góc nhìn thứ nhất thay tay KayKit: "spear" (chỉ khi cầm giáo), "all", "off". Tay KayKit kiểu chibi rất ngắn —
## vũ khí dài (giáo) bắt tay với xa thì vai bị kéo ra trước mặt hoặc hở cổ tay; tay khối dài đúng tỉ lệ người, màu lấy từ
## chính nhân vật (như các game góc nhìn thứ nhất: tay riêng cho người chơi, tách khỏi model người khác nhìn thấy).
static var block_arms := "all"   # all: tay khối cho mọi vũ khí (tay KayKit chibi quá ngắn: giơ cao thì cẳng tay chĩa vào camera thành khối tròn, găng giáp to bè che bàn tay); two: chỉ vũ khí cầm hai tay; spear | off
func _use_block(side: String) -> bool:
	if not blocks.has(side) or block_arms == "off": return false
	if block_arms == "all": return true
	if block_arms == "spear": return wp.kind == "spear"
	return two_hand   # "two": vũ khí cầm hai tay (giáo, kiếm dài, rìu, chuỳ) — two_hand cố định theo vũ khí nên mọi thế đều tay khối

## Màu cẳng tay KayKit: [tay áo (phần gần khuỷu), cổ tay áo / bao cổ tay (phần gần cổ tay)] — màu chiếm nhiều nhất của các
## đỉnh thuộc xương cẳng tay, chia theo khoảng cách tới cổ tay.
func _forearm_colors(m: Node3D, s3: Skeleton3D, side: String) -> Array:
	var lb := s3.find_bone("lowerarm." + side); var hb := s3.find_bone("hand." + side)
	var w := s3.get_bone_global_rest(hb).origin; var e := s3.get_bone_global_rest(lb).origin
	var fl := maxf(e.distance_to(w), .001)
	var near := {}; var far := {}
	for n in m.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if not mi.visible or mi.mesh == null or mi.skin == null: continue
		var mat := mi.get_active_material(0) as BaseMaterial3D
		if mat == null: continue
		var img: Image = mat.albedo_texture.get_image() if mat.albedo_texture else null
		if img and img.is_compressed(): img.decompress()
		var binds := {}
		for i in mi.skin.get_bind_count():
			var bn := mi.skin.get_bind_name(i)
			binds[i] = s3.find_bone(bn) if bn != "" else mi.skin.get_bind_bone(i)
		var arr := mi.mesh.surface_get_arrays(0)
		var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]; var wts: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
		var uvs: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]; var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var per := bones.size() / maxi(1, uvs.size())
		for v in uvs.size():
			var best := 0; var bw := -1.0
			for j in per:
				if wts[v * per + j] > bw: bw = wts[v * per + j]; best = bones[v * per + j]
			if binds.get(best, -1) != lb: continue
			var c := mat.albedo_color
			if img: c *= img.get_pixel(clampi(int(uvs[v].x * img.get_width()), 0, img.get_width() - 1), clampi(int(uvs[v].y * img.get_height()), 0, img.get_height() - 1))
			var key := Color(snappedf(c.r, .1), snappedf(c.g, .1), snappedf(c.b, .1))
			var bucket: Dictionary = near if vs[v].distance_to(w) < fl * .45 else far
			var acc: Array = bucket.get(key, [Color(0, 0, 0, 0), 0]); acc[0] += c; acc[1] += 1; bucket[key] = acc
	var out := []
	for bucket in [far, near]:
		var top := [Color(.45, .45, .5), 0]
		for k in bucket: if bucket[k][1] > top[1]: top = bucket[k]
		out.append(top[0] / maxf(top[1], 1) if top[1] > 0 else top[0])
	(out[0] as Color).a = 1; (out[1] as Color).a = 1
	return [Color(out[0].r, out[0].g, out[0].b), Color(out[1].r, out[1].g, out[1].b)]

# tay khối hai đoạn như tay KayKit: cẳng tay (bao cổ tay ngắn màu phần gần cổ tay + tay áo loe về khuỷu), khối khuỷu
# bo tròn, bắp tay — nối ở khuỷu, gập theo IK nên tay đưa cao thì thấy khuỷu gập ở mép dưới, không thành cây sào
const ARM_BRACER := [.056, .064, .2]   # [bán kính cổ tay, bán kính cuối, dài]
const ARM_SLEEVE := [.068, .088]       # tay áo cẳng tay: [bán kính đầu, bán kính phía khuỷu]; dài theo IK
const ARM_UPPER := [.082, .095]          # bắp tay: [bán kính khuỷu, bán kính vai]
const ARM_ELBOW := .15                 # khối khuỷu
func _make_block_arm(sleeve: Color, cuff: Color) -> Node3D:
	var root := Node3D.new(); add_child(root); root.visible = false
	for spec in [["sleeve", sleeve, ARM_SLEEVE[0], ARM_SLEEVE[1], 1.0], ["upper", sleeve, ARM_UPPER[0], ARM_UPPER[1], 1.0],
			["bracer", cuff] + (PSX_CUFF if fist_style == "psx" and PSX_CUFF_FLARE else [ARM_BRACER[0], ARM_BRACER[1], 1.0]), ["elbow", sleeve, 0, 0, 0]]:
		var mt := StandardMaterial3D.new(); mt.albedo_color = spec[1]; mt.roughness = .85
		var mi := MeshInstance3D.new(); mi.name = spec[0]; mi.material_override = _fp_mat(mt, false)
		if spec[0] == "elbow":
			mi.mesh = _round_box(.7)
		else:
			var cm := CylinderMesh.new(); cm.radial_segments = 14; cm.rings = 1
			cm.top_radius = spec[2]; cm.bottom_radius = spec[3]; cm.height = spec[4]
			mi.mesh = cm
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	return root

## Vai (ngoài khung): dưới, ra ngoài, lùi sau camera. Hai đoạn dài như tay người ở tỉ lệ viewmodel; tay với xa quá
## thì vai trượt theo hướng bàn tay (vẫn ngoài khung) để khuỷu luôn gập nhẹ, không duỗi thẳng thành sào.
const BLOCK_SHOULDER := { "r": Vector3(.4, -.6, .25), "l": Vector3(-.38, -.6, .25) }
const BLOCK_POLE := { "r": Vector3(.8, -1, .15), "l": Vector3(-.8, -1, .15) }   # khuỷu chĩa xuống, ra ngoài
const TWO_HAND_L_SH := Vector3(.12, .02, -.16)
const TORSO_Z := .08   # vai tiến / lùi theo thân vặn (m)
const ELBOW_SOLVE := true
const ELBOW_HYST := .5   # khuỷu không nhảy giữa hai nghiệm xa nhau
const ELBOW_EASE := .06   # khuỷu dời dần về vị trí tốt nhất (mỗi lần giải)
const ELBOW_NAT := .25   # giá khuỷu lệch khỏi hướng tự nhiên (so với độ lệch cổ tay)
var _elbow_phi := {}
const SH_LIFT_Y := [-.05, .4]
const SH_LIFT := Vector3(.04, .48, .06)
const ARM_UP_LEN := .56
const ARM_FORE_LEN := .44   # từ tâm nắm tay tới khuỷu
func _seg(mi: Node3D, from: Vector3, to: Vector3, up_hint: Vector3, w := 1.0) -> void:
	# trụ có trục Y: đỉnh (+Y) ở `from`, đáy ở `to`, dài = |to - from| (co giãn bằng scale.y)
	var d := to - from; var L := d.length()
	if L < .001: mi.visible = false; return
	var y := -d / L
	var up := up_hint
	if absf(up.dot(y)) > .9: up = Vector3.UP if absf(y.y) < .9 else Vector3.FORWARD
	var x := up.cross(y).normalized()
	var b := Basis(x, y, x.cross(y)).orthonormalized()
	mi.visible = true
	mi.transform = Transform3D(b.scaled_local(Vector3(w, L, w)), (from + to) / 2)

var _wl_q := Quaternion()
const WRIST_MAX := 35.0   # độ lệch cổ tay tối đa (độ)
## Trả hướng cán đã kẹp sao cho cẳng tay (IK tới o) lệch khỏi mặt phẳng vuông góc cán không quá WRIST_MAX.
func _wrist_limit(side: String, o: Vector3, h: Vector3, _n: Vector3) -> Vector3:
	var hn := h.normalized()
	# khuỷu tự nhiên (không qua bộ chọn khuỷu có trạng thái): phép kẹp là hàm liên tục của vị trí tay + hướng cán
	var ik := _arm_ik(side, o)
	var fd := (o - (ik[1] as Vector3)).normalized()
	var c := fd.dot(hn)
	var lim := sin(deg_to_rad(WRIST_MAX))
	if absf(c) <= lim: return h
	var ax := fd.cross(hn)
	var al := ax.length()
	if al < 1e-4: return h
	ax /= al
	var rot := acos(signf(c) * lim) - acos(clampf(c, -1, 1))
	# cán gần song song cẳng tay: trục quay không ổn định → hiệu chỉnh nhỏ dần về 0 (không lật lưỡi)
	rot *= smoothstep(.1, .35, al)
	return hn.rotated(ax, rot) * h.length()

## IK hai đoạn từ vai cố định tới điểm o: trả [vai, khuỷu].
func _arm_ik(side: String, o: Vector3, shaft := Vector3.ZERO) -> Array:
	var sh: Vector3 = BLOCK_SHOULDER[side]
	# vai theo thân vặn: lấy đà vai phải lùi ra sau + hạ, vai trái nhô tới; ra đòn ngược lại (song đao tay trái đánh thì
	# đảo chiều); đòn bổ: hai vai nhô lên lúc lấy đà
	var tsg := -1.0 if (wp and wp.kind == "dual" and f and f.hand == 1) else 1.0
	# cầm hai tay: vai trái xoay tới trước, vào trong (thân hơi nghiêng về vũ khí) — cánh tay trái còn gập khuỷu, không
	# duỗi thẳng tới đuôi cán (duỗi thẳng thì cổ tay trái phải bẻ gập theo cán)
	# (giơ cao thì thôi: vai trái kéo tới sát mắt làm bắp tay vắt ngang ngay trước mặt)
	if side == "l" and two_hand and wp and wp.kind != "spear": sh += TWO_HAND_L_SH * (1 - smoothstep(SH_LIFT_Y[0] - .2, SH_LIFT_Y[0] + .1, o.y))
	sh += Vector3(-.03 * torso * tsg, -.02 * absf(torso), TORSO_Z * torso * tsg * signf(sh.x)) + Vector3(0, .05, 0) * torso_lift
	# tay giơ cao (lấy đà bổ): vai nhô lên + dạt ra ngoài như người thật giơ tay — cánh tay đi sát mép khung, không
	# chạy chéo một dải lớn từ góc dưới lên giữa màn hình
	var lift := smoothstep(SH_LIFT_Y[0], SH_LIFT_Y[1], o.y)
	sh += Vector3(SH_LIFT.x * signf(sh.x), SH_LIFT.y, SH_LIFT.z) * lift
	var a := ARM_UP_LEN; var b := ARM_FORE_LEN
	var reach := (a + b) * .96
	if sh.distance_to(o) > reach: sh = o + (sh - o).normalized() * reach
	var to_h := o - sh; var d := clampf(to_h.length(), absf(a - b) + .01, a + b - .001)
	var dn := to_h.normalized()
	var pole: Vector3 = BLOCK_POLE[side]
	# tay giơ cao: khuỷu chĩa ngang ra ngoài, hơi lên và ra sau (khuỷu thõng xuống sẽ kéo bắp tay vắt ngang màn hình)
	pole = pole.lerp(Vector3(signf(pole.x) * 1.0, .25, .5), lift)
	var pp := (pole - dn * pole.dot(dn)).normalized()
	var ca := clampf((a * a + d * d - b * b) / (2 * a * d), -1, 1)
	var sa := sqrt(1 - ca * ca)
	if shaft != Vector3.ZERO and ELBOW_SOLVE:
		# khuỷu chọn trên vòng tròn khả dĩ (quanh trục vai → tay) sao cho cẳng tay gần vuông góc với cán: cổ tay gần
		# thẳng (người thật chỉ lệch cổ tay quay / trụ ~20–35°), không bẻ gập để bàn tay "dán" vào cán. Ưu tiên khuỷu gần
		# hướng tự nhiên (thõng xuống, ra ngoài) và không nhảy góc giữa các khung.
		var hn := shaft.normalized()
		var best := 1e9; var bphi := 0.0
		var prev: float = _elbow_phi.get(side, 0.0)
		for i in 21:
			var phi := deg_to_rad(-100.0 + 10.0 * i)
			var q := pp.rotated(dn, phi)
			var el := sh + dn * a * ca + q * a * sa
			var fd := (o - el).normalized()
			var dev := absf(fd.dot(hn))
			# khuỷu không vểnh cao hơn bàn tay / chĩa vào giữa người
			# trọng lực: khuỷu thấp hơn trung điểm vai – tay (không xoè ngang thành "cánh gà")
			# (tay giơ quá đầu thì khuỷu phải vểnh ra ngoài, lên — bỏ ràng buộc trọng lực, kẻo khuỷu kéo bắp tay vắt ngang
			# ngay trước mắt)
			var bad := maxf(0.0, el.y - lerpf(sh.y, o.y, .5)) * 3.0 * (1 - lift) + maxf(0.0, -(el.x - sh.x) * signf(sh.x) - .12) * 1.5
			var sc := dev * (1 - .7 * lift) + (ELBOW_NAT + lift) * (1 - cos(phi)) + bad + ELBOW_HYST * absf(phi - prev)
			if sc < best: best = sc; bphi = phi
		# khung sau bám theo dần (không lật khuỷu tức thì)
		var phi_s: float = lerpf(prev, bphi, ELBOW_EASE)
		_elbow_phi[side] = phi_s
		pp = pp.rotated(dn, phi_s)
	return [sh, sh + dn * a * ca + pp * a * sa]

func _place_block_arm(side: String, slot_vm: Transform3D) -> void:
	var o := slot_vm.origin
	var ik := _arm_ik(side, o, slot_vm.basis.y)
	var sh: Vector3 = ik[0]; var elbow: Vector3 = ik[1]
	var dir := (elbow - o).normalized()
	var wrist: Vector3 = o + dir * .075
	var up := slot_vm.basis.y.normalized()
	var root: Node3D = blocks[side]; root.visible = true
	var fist_w := wrist
	if fist_style == "psx":
		# bàn tay có ngón: bàn tay theo trục cán, cẳng tay nối vào đúng cổ tay của bàn tay (không đâm xuyên qua nắm
		# tay tới cán). Mu bàn tay xoay theo hướng khuỷu → cổ tay ở phía khuỷu; giải IK lại tới cổ tay đó.
		var h := up
		var av := o - elbow; av = av - h * av.dot(h)
		av = av.normalized() if av.length() > .001 else slot_vm.basis.x.normalized()
		var z := h.cross(av).normalized()
		var empty := side == "l" and left_empty
		var bk := _hand_bake(side, empty)
		var wl: Vector3 = bk.wrist * _hand_scale() * (_fist_1h() if not two_hand else 1.0)
		wrist = o + h * wl.x + av * wl.y + z * wl.z
		ik = _arm_ik(side, wrist, h); sh = ik[0]; elbow = ik[1]
		dir = (elbow - wrist).normalized()
		fist_w = o - av * .05
		# đo (test): cổ tay lệch quay / trụ — góc giữa cẳng tay và mặt phẳng vuông góc cán (0 = cổ tay thẳng)
		dbg[side + "_dev"] = rad_to_deg(asin(clampf(-dir.dot(h), -1, 1))); dbg[side + "_elbow"] = elbow; dbg[side + "_sh"] = sh
		if PSX_CUFF_FLARE:   # cổ tay áo loe (miệng loe ôm cổ bàn tay), kiểu găng / tay áo nhân vật hoạt hình
			_seg(root.get_node("bracer"), wrist - dir * PSX_WRIST_IN * 2, wrist + dir * PSX_CUFF_LEN, up)
		else:
			_seg(root.get_node("bracer"), wrist - dir * PSX_WRIST_IN, wrist - dir * PSX_WRIST_IN + dir * ARM_BRACER[2], up, PSX_ARM_W[0])
	else:
		_seg(root.get_node("bracer"), wrist - dir * .015, wrist - dir * .015 + dir * ARM_BRACER[2], up)
	var sl0 := PSX_CUFF_LEN - .01 if fist_style == "psx" and PSX_CUFF_FLARE else ARM_BRACER[2] - .04
	_seg(root.get_node("sleeve"), wrist + dir * sl0, elbow, up, PSX_ARM_W[1] if fist_style == "psx" else 1.0)
	_seg(root.get_node("upper"), elbow, sh + (sh - elbow).normalized() * .15, up, PSX_ARM_W[1] if fist_style == "psx" else 1.0)
	var el: MeshInstance3D = root.get_node("elbow")
	el.transform = Transform3D(Basis(), elbow); el.scale = Vector3.ONE * ARM_ELBOW * (PSX_ARM_W[1] if fist_style == "psx" else 1.0)
	_place_fist(side, slot_vm, fist_w)

## Tay khối vuông kiểu voxel: một khối hộp thẳng (không khuỷu) từ ngoài khung tới bàn tay; đầu khối màu găng / da là
## bàn tay, cán vũ khí xuyên ngang qua bàn tay. Dễ đọc, hợp đồ hoạ khối, không có khớp cổ tay / khuỷu để gãy.
const CUBE_W := .1          # cạnh tiết diện vuông của cánh tay
const CUBE_HAND := .11      # dài bàn tay (đầu khối)
const CUBE_HAND_W := 1.12   # bàn tay to hơn cổ tay chút, bo tròn
const CUBE_HAND_ROUND := .55
const CUBE_FRONT := .04     # bàn tay nhô quá tâm cán về phía trước
const CUBE_CUFF := .035     # vòng cổ tay áo (màu cổ tay)
const CUBE_HIGH := [-.3, .05]   # tay cao từ đây (y) thì khối tay dựng dần xuống mép dưới
const CUBE_DOWN := Vector3(.3, -1, .3)
const CUBE_SHOULDER := { "r": Vector3(.42, -.75, .3), "l": Vector3(-.42, -.75, .3) }
func _make_cube_arm(sleeve: Color, cuff: Color, glove: Color) -> Node3D:
	var root := Node3D.new(); add_child(root); root.visible = false
	for spec in [["arm", sleeve], ["cuff", cuff], ["hand", glove]]:
		var mt := StandardMaterial3D.new(); mt.albedo_color = spec[1]; mt.roughness = .9
		var mi := MeshInstance3D.new(); mi.name = spec[0]; mi.material_override = _fp_mat(mt, false)
		# bàn tay: khối bo tròn ôm cán (kiểu tay đồ chơi khối) — cánh tay vẫn là hộp vuông
		mi.mesh = _round_box(CUBE_HAND_ROUND) if spec[0] == "hand" else BoxMesh.new()   # cạnh 1, co giãn bằng scale
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	return root

## Hộp trục Y từ a tới b, tiết diện w × w, mặt bên quay theo x_hint.
func _box(mi: Node3D, a: Vector3, b: Vector3, x_hint: Vector3, w: float) -> void:
	var d := b - a; var L := d.length()
	if L < .001: mi.visible = false; return
	var y := d / L
	var x := x_hint - y * x_hint.dot(y)
	if x.length() < .01: x = Vector3.UP - y * y.y
	x = x.normalized()
	mi.visible = true
	mi.transform = Transform3D(Basis(x, y, x.cross(y)).scaled_local(Vector3(w, L, w)), (a + b) / 2)

func _place_cube_arm(side: String, slot_vm: Transform3D) -> void:
	var o := slot_vm.origin
	var sh: Vector3 = CUBE_SHOULDER[side]
	var back := (sh - o).normalized()          # từ bàn tay về vai
	# tay giơ cao (bổ từ trên xuống): khối tay hướng thẳng xuống mép dưới thay vì chĩa về vai sau camera — chĩa về vai
	# thì khối đi sát camera thành mảng lớn che nửa màn hình
	var hi := smoothstep(CUBE_HIGH[0], CUBE_HIGH[1], o.y)
	if hi > 0:
		var down := Vector3(CUBE_DOWN.x * (1 if side == "r" else -1), CUBE_DOWN.y, CUBE_DOWN.z).normalized()
		back = back.lerp(down, hi * .9).normalized()
		sh = o + back * 1.2
	var h := slot_vm.basis.y.normalized()      # trục cán: một mặt bên của khối song song với cán
	var root: Node3D = cubes[side]; root.visible = true
	var tip := o - back * CUBE_FRONT
	var wrist := tip + back * CUBE_HAND
	var cuff_end := wrist + back * CUBE_CUFF
	_box(root.get_node("hand"), tip, wrist + back * .01, h, CUBE_W * CUBE_HAND_W)
	_box(root.get_node("cuff"), wrist - back * .002, cuff_end, h, CUBE_W * 1.06)
	_box(root.get_node("arm"), cuff_end - back * .002, sh + back * .4, h, CUBE_W * 1.04)

## Màu găng: trung bình màu texture tại các đỉnh gắn xương bàn tay của mesh cánh tay.
func _glove_color(m: Node3D, s3: Skeleton3D, side: String) -> Color:
	var hb := s3.find_bone("hand." + side)
	for n in m.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if not mi.visible or mi.mesh == null or mi.skin == null: continue
		var mat := mi.get_active_material(0) as BaseMaterial3D
		if mat == null: continue
		var img: Image = mat.albedo_texture.get_image() if mat.albedo_texture else null
		if img and img.is_compressed(): img.decompress()
		var binds := {}
		for i in mi.skin.get_bind_count():
			var bn := mi.skin.get_bind_name(i)
			binds[i] = s3.find_bone(bn) if bn != "" else mi.skin.get_bind_bone(i)
		var arr := mi.mesh.surface_get_arrays(0)
		var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]; var wts: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
		var uvs: PackedVector2Array = arr[Mesh.ARRAY_TEX_UV]
		var per := bones.size() / maxi(1, uvs.size())
		var acc := Color(0, 0, 0, 0); var cnt := 0
		for v in uvs.size():
			var best := 0; var bw := -1.0
			for j in per:
				if wts[v * per + j] > bw: bw = wts[v * per + j]; best = bones[v * per + j]
			if binds.get(best, -1) != hb: continue
			var c := mat.albedo_color
			if img: c *= img.get_pixel(clampi(int(uvs[v].x * img.get_width()), 0, img.get_width() - 1), clampi(int(uvs[v].y * img.get_height()), 0, img.get_height() - 1))
			acc += c; cnt += 1
		if cnt > 0: return Color(acc.r / cnt, acc.g / cnt, acc.b / cnt)
	return Color(.5, .4, .3)

## Nắm tay khối: thân bàn tay từ cổ tay tới cán, ngón cuộn ôm qua cán (gờ đốt tay), ngón cái đè lên cán.
## Khung: X dọc cán, Y từ cổ tay ra (qua cán), Z pháp tuyến; gốc ở tâm cán. Kích thước đặt lại mỗi khung theo độ dài cổ tay → cán.
## Khối bo tròn kiểu KayKit (siêu-elip: hộp có góc cạnh bo mượt), cạnh 1, tâm ở gốc — co giãn bằng scale của node.
static var _rbox := {}
static func _round_box(e := .45) -> ArrayMesh:
	if _rbox.has(e): return _rbox[e]
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var LAT := 12; var LON := 20   # e nhỏ: vuông hơn; 1: cầu
	var pts := []
	for i in LAT + 1:
		var th := PI * i / LAT
		for j in LON + 1:
			var ph := TAU * j / LON
			var d := Vector3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph))
			pts.append(Vector3(signf(d.x) * pow(absf(d.x), e), signf(d.y) * pow(absf(d.y), e), signf(d.z) * pow(absf(d.z), e)) * .5)
	for i in LAT:
		for j in LON:
			var a := i * (LON + 1) + j; var b := a + LON + 1
			for q in [a, b, a + 1, a + 1, b, b + 1]: st.add_vertex(pts[q])
	st.index(); st.generate_normals()
	_rbox[e] = st.commit()
	return _rbox[e]

## Nắm tay kiểu tay Lego (chữ C ôm cán): một má là khối bốn ngón chụm lại (rộng bằng cả nắm tay, cuộn qua đỉnh cán),
## má bên kia chỉ là ngón cái nhỏ (sát đầu nắm tay phía mũi vũ khí); lòng bàn tay nối cổ tay với hai má, cán đi xuyên giữa
## và lộ ra ở khe giữa đầu ngón với ngón cái.
const FIST_PARTS := ["palm", "fingers", "curl", "thumb", "thumb_tip", "cuff", "core", "tips", "g1", "g2", "g3", "h1", "h2", "h3", "t1", "t2"]
func _make_fist(col: Color) -> Node3D:
	var root := Node3D.new(); add_child(root); root.visible = false
	var base := StandardMaterial3D.new(); base.albedo_color = col; base.roughness = .8
	var dark := StandardMaterial3D.new(); dark.albedo_color = col.darkened(.22); dark.roughness = .8
	var line := StandardMaterial3D.new(); line.albedo_color = col.darkened(.6); line.roughness = .8
	if fist_style == "psx":
		var pm := MeshInstance3D.new(); pm.name = "psx"
		pm.material_override = _fp_mat(base, false)
		(pm.material_override as ShaderMaterial).set_shader_parameter("fill", PSX_FILL)
		(pm.material_override as ShaderMaterial).set_shader_parameter("form", HAND_FORM)   # tay có ngón tự đổ bóng giữa các ngón: bù sáng rất ít — đủ để mặt khuất nắng không thành khối tối, vẫn giữ màu găng
		pm.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(pm)
		return root
	for n in FIST_PARTS:
		var mi := MeshInstance3D.new(); mi.name = n
		var e := .45
		if n in ["curl", "thumb", "thumb_tip", "tips"]: e = .62
		elif n.length() == 2: e = .3
		mi.mesh = _round_box(e)
		mi.material_override = _fp_mat(line if n.length() == 2 else dark if n == "cuff" else base, false)   # không đệm: tay cầm tạo lại mỗi hiệp
		(mi.material_override as ShaderMaterial).set_shader_parameter("fill", 0.0 if n.length() == 2 else FIST_FILL)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(mi)
	return root

const FIST_W := .1       # bề rộng khối bốn ngón dọc cán — to, tròn như găng KayKit
const FIST_R := .026     # lòng nắm (bán kính chỗ cán đi qua)
const FIST_J := .03      # bề dày má ngón
const THUMB_W := .036
const FINGER_EXT := .028  # má bốn ngón kéo xuống quá đáy cán
const FIST_FILL := .3    # ánh sáng bù cho nắm tay
const FIST_1H := 1.15   # PSX / Quaternius; găng mitt dùng MITT_1H
const MITT_1H := .9
const PSX_ARM_W := [.8, .84]   # bàn tay PSX: cổ tay, tay áo thon hơn (cổ tay to hơn bàn tay trông như ống)
const PSX_WRIST_IN := .012   # bao cổ tay lấn vào cổ bàn tay PSX (che khe nối)
const PSX_CUFF_FLARE := true
const PSX_CUFF := [.056, .047, 1.0]   # cổ tay áo loe: [bán kính miệng (phía bàn tay), bán kính phía khuỷu, cao]
const PSX_CUFF_LEN := .07
static var hand_model := "mitt"   # mitt: găng hoạt hình dựng bằng code (mitt_hand.gd); quat: găng Quaternius (CC0); psx: tay có ngón (PSX, CC0)
const QUAT_SCALE := 1.05
const MITT_SCALE := 1.05
static func _fist_1h() -> float: return MITT_1H if hand_model == "mitt" else FIST_1H
static func _hand_scale() -> float: return QUAT_SCALE if hand_model == "quat" else MITT_SCALE if hand_model == "mitt" else PSX_SCALE
static func _hand_bake(side: String, empty: bool) -> Dictionary:
	if hand_model == "quat": return QuatHand.bake(side.to_upper())
	if hand_model == "mitt": return MittHand.bake(side.to_upper())
	return PsxHand.bake(side.to_upper(), PsxHand.POSE_EMPTY[0] if empty else PsxHand.POSE[0], PsxHand.POSE_EMPTY[1] if empty else PsxHand.POSE[1])
const HAND_FORM := .45
const PSX_FILL := .13
const PSX_SCALE := 1.35  # bàn tay PSX so với kích thước gốc
static var fist_style := "psx"   # psx: bàn tay có ngón (PSX First Person Arms, CC0); block: nắm tay khối kiểu Lego    # phóng nắm tay khi cầm vũ khí một tay    # bề rộng ngón cái dọc cán
var left_empty := false          # tay trái không cầm gì (lấp lòng nắm)
const FIST_THUMB_Z := 1.0   # phía ngón cái (+Z / −Z của khung nắm tay), tay trái lấy dấu ngược
func _place_fist(side: String, slot_vm: Transform3D, wrist_vm: Vector3) -> void:
	var fr: Node3D = fists.get(side)
	if fr == null: return
	var o := slot_vm.origin; var h := slot_vm.basis.y.normalized()
	var a := o - wrist_vm
	# bàn tay PSX ôm cán có lòng nắm thật: trục nắm phải trùng trục cán, không xoay theo cẳng tay (xoay thì cán đâm xiên
	# ra khỏi nắm tay)
	if fist_style != "psx" and ((side == "l" and wp.kind == "spear") or _use_block(side)) and a.length() > .001:
		# giáo, tay trái: nắm tay xoay theo cẳng tay (cổ tay không gập) — trục nắm tay nghiêng khỏi cán, cán đi hơi chéo
		# qua nắm tay; dựng nắm tay vuông góc cán thì cẳng tay chạy dọc cán sẽ gãy ở cổ tay
		var an := a.normalized()
		var hn := h - an * h.dot(an)
		if hn.length() > .1: h = hn.normalized() * signf(hn.dot(h))
	a = (a - h * a.dot(h))
	var L := clampf(a.length(), .02, .16); a = a.normalized() if a.length() > .001 else slot_vm.basis.x.normalized()
	var z := h.cross(a).normalized()
	# vũ khí một tay: nắm tay to hơn chút cho khối bốn ngón trồi khỏi cổ tay áo
	var k := _fist_1h() if not two_hand else 1.0
	fr.transform = Transform3D(Basis(h, a, z).scaled_local(Vector3.ONE * k), o)
	L /= k
	fr.visible = true
	if fist_style == "psx":
		# bàn tay có ngón (model PSX nướng sẵn ở tư thế nắm, khung nắm trùng khung này); tay không cầm gì: nắm đấm kín
		var pm: MeshInstance3D = fr.get_node("psx")
		var empty := side == "l" and left_empty
		var bk := _hand_bake(side, empty)
		pm.mesh = bk.mesh
		pm.scale = Vector3.ONE * _hand_scale()
		return
	# khung: X dọc cán (về phía mũi), Y từ cổ tay qua cán, Z pháp tuyến; gốc ở tâm cán
	var R := FIST_R; var J := FIST_J; var W := FIST_W
	var tz := FIST_THUMB_Z * (1.0 if side == "r" else -1.0)   # má ngón cái
	var fz := -tz                                             # má bốn ngón
	var depth := 2 * (R + J)
	var palm_top := -R + .004
	_part(fr, "palm", Vector3(W, palm_top + L + .01, depth * .98), Vector3(0, (palm_top - L - .01) / 2, 0))
	# bốn ngón: má phẳng một bên cán, từ lòng bàn tay lên ngang đỉnh cán
	# (kéo xuống quá đáy cán FINGER_EXT: đốt ngón dài như tay thật, mặt ngoài bàn tay phần lớn là ngón chứ không phải khối lòng)
	var fy0 := -R - FINGER_EXT; var fy1 := R + .006
	_part(fr, "fingers", Vector3(W * .98, fy1 - fy0, J * 1.08), Vector3(0, (fy0 + fy1) / 2, fz * (R + J / 2 + .002)))
	# đốt ngón cuộn qua đỉnh cán, dừng quá tâm một chút (khe hở giữa đầu ngón và ngón cái để thấy cán)
	var cz0 := fz * (R + J); var cz1 := -fz * R * .35
	_part(fr, "curl", Vector3(W * .98, J * 1.05, absf(cz1 - cz0)), Vector3(0, R + J / 2 - .002, (cz0 + cz1) / 2))
	# rãnh giữa bốn ngón: ba đường mảnh trên mặt ngoài má ngón và giữa đỉnh đốt cuộn (ngắn, không ra tới mép bo kẻo nhìn nghiêng thành gai)
	for i in 3:
		var gx := (i - 1) * W / 4
		_part(fr, "g%d" % (i + 1), Vector3(.0045, J * .4, absf(cz1 - cz0) * .55), Vector3(gx, R + J * .85, (cz0 + cz1) / 2))
		_part(fr, "h%d" % (i + 1), Vector3(.0045, fy1 - fy0 - .008, J * .5), Vector3(gx, (fy0 + fy1) / 2, fz * (R + J * .88)))
	# ngón cái: má nhỏ bên kia cán, sát đầu nắm tay phía mũi, đầu ngón hơi cong vào đỉnh cán
	var tx := W / 2 - THUMB_W / 2 - .004
	_part(fr, "thumb", Vector3(THUMB_W, 2 * R + .004, J * .9), Vector3(tx, -.006, tz * (R + J * .45)))
	_part(fr, "thumb_tip", Vector3(THUMB_W * .95, J * .85, J * 1.25), Vector3(tx, R + J * .2, tz * (R + J * .1)))
	# đầu ba ngón (giữa, áp út, út) ló ra phía ngón cái, cạnh ngón cái — ngón trỏ khuất dưới ngón cái; mỏng hơn
	# và thấp hơn ngón cái để ngón cái vẫn là khối chính bên này
	var tx0 := -W * .49; var tx1 := tx - THUMB_W / 2 - .003
	var ty0 := -R * .25; var ty1 := R + J * .55
	_part(fr, "tips", Vector3(tx1 - tx0, ty1 - ty0, J * .75), Vector3((tx0 + tx1) / 2, (ty0 + ty1) / 2, tz * (R + J * .3)))
	for i in 2:
		var lx := tx0 + (tx1 - tx0) * (i + 1) / 3.0
		_part(fr, "t%d" % (i + 1), Vector3(.0045, ty1 - ty0 - .01, J * .4), Vector3(lx, (ty0 + ty1) / 2, tz * (R + J * .55)))
	_part(fr, "cuff", Vector3(W * 1.18, .034, depth * 1.08), Vector3(0, -L - .004, 0))
	# tay không cầm gì (tay trái buông cán khi đâm giáo): lấp lòng nắm thành nắm đấm kín
	var core: Node3D = fr.get_node("core"); core.visible = side == "l" and left_empty
	if core.visible: _part(fr, "core", Vector3(W * .96, 2 * R + .01, 2 * R + .01), Vector3(0, 0, 0))

func _part(fr: Node3D, n: String, sc: Vector3, pos: Vector3) -> void:
	var mi: Node3D = fr.get_node(n); mi.scale = sc; mi.position = pos
var sks := {}
func _kaykit_arms(id: String) -> void:
	for side in ["r", "l"]:
		var m: Node3D = load("res://assets/characters/%s.glb" % id).instantiate()
		var found := false
		for n in m.find_children("*", "MeshInstance3D", true, false):
			n.visible = n.name.ends_with("_ArmRight" if side == "r" else "_ArmLeft") and not n.get_parent() is BoneAttachment3D
			found = found or n.visible
		if not found: m.free(); return
		for ap in m.find_children("*", "AnimationPlayer", true, false): ap.active = false
		m.scale = Vector3.ONE * BODY_S; m.rotation.y = PI; m.position = BODY_BASE; add_child(m)
		bodies[side] = m; sks[side] = m.find_children("*", "Skeleton3D", true, false)[0]
		var gc := _glove_color(m, sks[side] as Skeleton3D, side)
		fists[side] = _make_fist(gc)
		if fist_style == "psx": # nướng sẵn lúc vào trận (không giật khung lần đầu nắm / buông cán)
			_hand_bake(side, false); _hand_bake(side, true)
		var fc := _forearm_colors(m, sks[side] as Skeleton3D, side)
		# bàn tay có ngón: cổ tay áo xám nhạt (gần như không màu) cạnh bàn tay trông như khe hở trắng giữa tay và áo —
		# dùng màu găng / da cho cổ tay, bàn tay liền một khối tới tay áo. Bao cổ tay có màu rõ (da thuộc) thì giữ.
		var cuff: Color = fc[1]
		if fist_style == "psx" and cuff.s < .25 and not PSX_CUFF_FLARE: cuff = gc
		blocks[side] = _make_block_arm(fc[0], cuff)
		cubes[side] = _make_cube_arm(fc[0], fc[1], gc)
	body = bodies.r; sk = sks.r
	for n in ["upperarm.r", "lowerarm.r", "hand.r", "handslot.r", "upperarm.l", "lowerarm.l", "hand.l", "handslot.l"]: B[n] = sk.find_bone(n)
	reach = sk.get_bone_global_rest(B["upperarm.r"]).origin.distance_to(sk.get_bone_global_rest(B["lowerarm.r"]).origin) + sk.get_bone_global_rest(B["lowerarm.r"]).origin.distance_to(sk.get_bone_global_rest(B["hand.r"]).origin)

## Đặt tay KayKit: handslot của tay `side` trùng khung `slot_vm` (không gian ViewModel); rot = false: chỉ đặt vị trí cổ tay.
const WRIST_PULL := .035   # cổ tay KayKit lùi khỏi nắm tay bao xa (không gian ViewModel)
func _hand_to(side: String, slot_vm: Transform3D, rot: bool) -> void:
	var s3: Skeleton3D = sks[side]
	var to_sk: Transform3D = ((bodies[side] as Node3D).transform * _sk_rel()).affine_inverse()
	var ts := to_sk * slot_vm
	ts.basis = ts.basis.orthonormalized()
	var hand_g := ts * s3.get_bone_rest(B["handslot." + side]).affine_inverse()
	# khuỷu chĩa ra ngoài và xuống (không ngoặt về phía camera): cẳng tay đi chéo từ mép dưới lên nắm tay, thấy rõ
	# chiều dài cẳng tay thay vì một khối tròn chĩa thẳng vào mắt (không gian skeleton: thân xoay 180°, nên x, z đảo dấu)
	var pole := Vector3(-.9, -1, .25) if side == "r" else Vector3(.9, -1, .25)
	AttackPose.ik_bones(s3, B["upperarm." + side], B["lowerarm." + side], B["hand." + side], hand_g.origin, pole)
	if rot and fists.has(side) and WRIST_PULL > 0:
		# lùi cổ tay KayKit dọc cẳng tay (về phía khuỷu): mép cổ tay áo / giáp không trùm lên khối bốn ngón của nắm tay;
		# lòng bàn tay dài ra nối tới cổ tay, vũ khí vẫn nguyên chỗ
		var tv: Transform3D = (bodies[side] as Node3D).transform * _sk_rel()
		var el_vm: Vector3 = tv * s3.get_bone_global_pose(B["lowerarm." + side]).origin
		var hd_vm: Vector3 = tv * hand_g.origin
		var back := (el_vm - hd_vm).normalized() * WRIST_PULL
		AttackPose.ik_bones(s3, B["upperarm." + side], B["lowerarm." + side], B["hand." + side], tv.affine_inverse() * (hd_vm + back), pole)
	if rot:
		var cur := s3.get_bone_global_pose(B["hand." + side])
		s3.set_bone_global_pose(B["hand." + side], Transform3D(hand_g.basis, cur.origin))
		if fists.has(side):
			# bàn tay "găng hộp" KayKit thu nhỏ vào cổ tay, thay bằng nắm tay khối ôm cán
			s3.set_bone_pose_scale(B["hand." + side], Vector3.ONE * .02)
			var wrist_vm: Vector3 = ((bodies[side] as Node3D).transform * _sk_rel()) * cur.origin
			_place_fist(side, slot_vm, wrist_vm)
	elif fists.has(side): (fists[side] as Node3D).visible = false

var _skrel: Transform3D
var _skrel_ok := false
func _sk_rel() -> Transform3D:
	if not _skrel_ok:
		_skrel = Transform3D(); var n: Node = sk
		while n != body: _skrel = (n as Node3D).transform * _skrel; n = n.get_parent()
		_skrel_ok = true
	return _skrel

## Vai (không gian ViewModel) khi thân ở vị trí base.
func _shoulder_vm(side: String, base: Vector3) -> Vector3:
	var t := Transform3D(Basis(Vector3.UP, PI).scaled(Vector3.ONE * BODY_S), base) * _sk_rel()
	return t * sk.get_bone_global_rest(B["upperarm." + side]).origin

func _place_kaykit(right_vm: Transform3D, left_vm: Transform3D, left_rot: bool) -> void:
	for pr in [["r", right_vm, true], ["l", left_vm, left_rot]]:
		var side: String = pr[0]; var tv: Transform3D = pr[1]
		if arm_style == "cube" and cubes.has(side):
			(bodies[side] as Node3D).visible = false
			if blocks.has(side): (blocks[side] as Node3D).visible = false
			if fists.has(side): (fists[side] as Node3D).visible = false
			_place_cube_arm(side, tv)
			continue
		if cubes.has(side): (cubes[side] as Node3D).visible = false
		if pr[2] and _use_block(side):
			(bodies[side] as Node3D).visible = false
			_place_block_arm(side, tv)
			continue
		(bodies[side] as Node3D).visible = true
		if blocks.has(side): (blocks[side] as Node3D).visible = false
		# dời vai theo bàn tay để tay ngắn vẫn với tới
		# vai dời ra ngoài và thấp xuống: cẳng tay đi chéo từ mép dưới vào nắm tay (thấy chiều dài cẳng tay), không chĩa
		# thẳng vào mắt thành một khối tròn
		var base := BODY_BASE + (SHOULDER_OUT if side == "r" else Vector3(-SHOULDER_OUT.x, SHOULDER_OUT.y, SHOULDER_OUT.z))
		for i in 4:
			var sh := _shoulder_vm(side, base); var d: Vector3 = tv.origin - sh
			var L := reach * BODY_S * .92
			if d.length() > L: base += d.normalized() * (d.length() - L) * (1.0 if i == 3 else .8)   # lần cuối với tới hẳn: nắm tay không hở khỏi cán
		if side == "l" and wp.kind == "spear":
			# giáo: tay trái nắm xa phía trước mà tay KayKit ngắn — kéo vai theo hướng tới tay thì vai, bắp tay ra trước mặt
			# thành khối tròn. Đặt vai luôn ở dưới-trái-sau nắm tay một sải tay: cẳng tay đi chéo lên từ mép dưới khung
			# tay KayKit ngắn: cánh tay trái kéo dài theo chiều dọc (bề dày giữ nguyên) — chỉ vừa đủ để vai ra khỏi khung
			# (dài hơn thì thành một thanh mảnh trông dị), gần duỗi thẳng, đi chéo lên từ góc dưới trái
			var r0 := sk.get_bone_global_rest(B["upperarm.l"]).origin; var r1 := sk.get_bone_global_rest(B["lowerarm.l"]).origin
			var r2 := sk.get_bone_global_rest(B["hand.l"]).origin
			var R0 := (r0.distance_to(r1) + r1.distance_to(r2)) * BODY_S * .97
			var dirS := Vector3(-.55, -1, .3).normalized()
			var L2 := R0
			while L2 < R0 * 2.6:
				var q: Vector3 = tv.origin + dirS * L2
				if q.z > -.05 or q.y < -1.05 * absf(q.z) - .1: break
				L2 += .02
			# kéo dài có giới hạn (tay dài quá trông dị); không với tới thì chấp nhận hở một khe nhỏ giữa cổ tay và nắm tay
			# trên cán, nhưng không quá SPEAR_GAP: vai được kéo lại gần dù lộ chút trong khung
			spear_k = minf(L2 / R0, SPEAR_FOREARM)
			L2 = minf(L2, R0 * spear_k + SPEAR_GAP)
			base += tv.origin + dirS * L2 - _shoulder_vm(side, base)
		var bd: Node3D = bodies[side]
		bd.position = bd.position.lerp(base, .5)
		(sks[side] as Skeleton3D).reset_bone_poses()
		if side == "l" and wp.kind == "spear": (sks[side] as Skeleton3D).set_bone_pose_scale(B["upperarm.l"], Vector3(1, spear_k, 1))
		_hand_to(side, tv, pr[2])

func _mat(spec: String) -> StandardMaterial3D:
	var p := spec.split(":"); var m := StandardMaterial3D.new()
	m.albedo_color = Color(p[1]) if p.size() > 1 else Color(.5, .5, .5)
	m.roughness = .5 if p[0] == "plate" else .9; m.metallic = .2 if p[0] == "plate" else 0.0
	return m

func _arm(spec: Dictionary) -> Dictionary:
	var parts := {}
	for k in [["sleeve", Vector3(.085, .085, 1)], ["cuff", Vector3(.092, .092, .05)], ["glove", Vector3(.07, .08, .085)]]:
		var mi := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = k[1]; mi.mesh = b
		mi.material_override = _mat(spec.get(k[0], "cloth:#666666")); add_child(mi); parts[k[0]] = mi
	return parts

## Đặt một cánh tay: găng ở hand, cổ tay áo ngay sau, tay áo kéo tới khuỷu (ngoài màn hình).
func _place_arm(a: Dictionary, hand: Vector3, elbow: Vector3, along: Vector3) -> void:
	var dir := (elbow - hand).normalized()
	var b := Basis.looking_at(dir, along if absf(along.dot(dir)) < .95 else Vector3.UP)
	a.glove.transform = Transform3D(b, hand + dir * .02)
	a.cuff.transform = Transform3D(b, hand + dir * .075)
	var L := minf(hand.distance_to(elbow), .5)
	a.sleeve.transform = Transform3D(b.scaled(Vector3(1, 1, L)), hand + dir * (.1 + L / 2))

static func _basis(D: Vector3, N: Vector3) -> Basis:
	var y := D.normalized(); var z := (N - y * N.dot(y)).normalized()
	if z.length() < .1: z = y.cross(Vector3.RIGHT).normalized()
	return Basis(y.cross(z), y, z)

func _lerp_pose(a: Array, b: Array, t: float, arc := true) -> Array:
	var p: Vector3
	if arc:
		var va: Vector3 = a[0] - ARC_C; var vb: Vector3 = b[0] - ARC_C
		p = ARC_C + va.normalized().slerp(vb.normalized(), t) * lerpf(va.length(), vb.length(), t)
	else: p = (a[0] as Vector3).lerp(b[0], t)
	return [p, (a[1] as Vector3).normalized().slerp((b[1] as Vector3).normalized(), t), (a[2] as Vector3).lerp(b[2], t)]

static func _mirror(p: Array) -> Array:
	return [Vector3(-p[0].x, p[0].y, p[0].z), Vector3(-p[1].x, p[1].y, p[1].z), Vector3(-p[2].x, p[2].y, p[2].z)]

## Đường cong qua ba tư thế a → m → b (m ở giữa), u ∈ [0, 1]; quá 1: vung quá đà theo đà cuối.
static func _path(k: Array, u: float) -> Array:
	var A: Array = k[0]; var M: Array = k[1]; var B: Array = k[2]
	var C: Vector3 = M[0] * 2 - (A[0] + B[0]) / 2  # điểm điều khiển để đường cong đi qua M ở u = .5
	var uu := minf(u, 1.0)
	var p: Vector3 = A[0] * (1 - uu) * (1 - uu) + C * 2 * (1 - uu) * uu + B[0] * uu * uu
	var d: Vector3; var n: Vector3
	if uu < .5: d = (A[1] as Vector3).normalized().slerp((M[1] as Vector3).normalized(), uu * 2); n = (A[2] as Vector3).lerp(M[2], uu * 2)
	else: d = (M[1] as Vector3).normalized().slerp((B[1] as Vector3).normalized(), uu * 2 - 1); n = (M[2] as Vector3).lerp(B[2], uu * 2 - 1)
	if u > 1: # quá đà: tiếp tục theo hướng M → B
		var e := u - 1
		p += (B[0] - M[0]) * e; d = d.slerp((B[1] - M[1] * .5).normalized(), clampf(e, 0, 1))
	return [p, d, n]

# Đòn chặt (kiếm dài, rìu, chùy) lấy đà kiểu vác vai phải ("vom Tag"): hai tay cạnh vai phải, ngang cằm, lưỡi dựng
# ngược ra sau – lên qua vai. Giơ tay ngay trước trán thì cánh tay trái vươn chéo qua mặt thành một dải lớn che màn hình.
const TAG_HAND := Vector3(.4, -.22, -.42)
const TAG_DIR := Vector3(.3, .8, .6)
const TAG_BLEND := .45   # phần đầu pha ra đòn: tay rời vai nhập vào cung chặt
func _over_wind(c: float) -> Array:
	if chop.has("tag"):
		var tg: Array = chop.tag
		return [(tg[0] as Vector3) + Vector3(.015, .01, .04) * c, (tg[1] as Vector3).normalized(), _cn]
	if not chop.get("eye", false): return _chop(-.05 * c, 0.0)
	var n: Vector3 = _cn if not chop.get("edge", false) else Vector3(-1, .2, 0)
	return [TAG_HAND + Vector3(.02, .015, .05) * c, TAG_DIR.normalized(), n]
const REL_VEND := .976    # đường cong ra đòn: du/dp tại p = 1 (cho theo đà nối liền vận tốc)
const FOLLOW_T := { "slash": .32, "stab": .2 }        # theo đà tới dừng trong phần đầu pha thu về
const FOLLOW_MAX := { "slash": .5, "stab": .3 }       # theo đà tối đa (đơn vị đường đòn)
const FOLLOW_HOLD := { "slash": .36, "stab": .45 }     # dừng ở điểm cuối tới đây rồi mới thu
const RECOVER_PART := { "slash": .6, "stab": .22 }    # hết pha thu về đi được bấy nhiêu đường; còn lại lắng chậm
const RECOVER_DIR := { "slash": .75, "stab": .3 }   # lưỡi dựng lại được bấy nhiêu khi hết pha thu về
const SETTLE_STAB := 3.0   # sau đâm: lắng về thủ thế chậm hơn (rút kiếm có kiểm soát)
const SLIDE_DONE := .5   # tay trên trượt xong khi cú bổ / chém đi được nửa đường
const WIND_COIL := .05    # cuối lấy đà nén thêm (m) — gồng lấy lực trước khi tung
const STRIKE_A := 2.4     # chém / đâm: tốc độ ∝ e^(A·p) — tăng tới cuối pha
static func _strike_curve(p: float) -> float: return (exp(STRIKE_A * p) - 1) / (exp(STRIKE_A) - 1)
const WIND_REACH := .82   # lấy đà: tới thế lúc này (phần còn lại nén thêm)
const WIND_LAG := .12     # lưỡi bắt đầu xoay trễ sau tay
const WHIP := .07         # biên độ cổ tay trễ / quật (đơn vị tiến trình đòn)
const REL_K := .75        # đường cong ra đòn: vận tốc ∝ sin(π·REL_K·p) — cực đại gần lúc chạm, cuối pha còn ~70% đà
static func _rel_curve(p: float) -> float: return (1 - cos(PI * REL_K * p)) / (1 - cos(PI * REL_K))

## Tham số u trên đường _path ứng với tỉ lệ chiều dài cung s ∈ [0, 1].
## Đo theo đường đi của MŨI (tay + hướng lưỡi × chiều dài): lưỡi xoay dồn giữa đường thì mũi cũng chạy đều theo đường
## cong lực, không vọt giữa nhát rồi chậm dần lúc chạm.
func _arc_u(k: Array, sfrac: float) -> float:
	var n := 24
	var p0: Array = _path(k, 0.0)
	var L := PackedFloat32Array([0.0]); var prev: Vector3 = (p0[0] as Vector3) + (p0[1] as Vector3).normalized() * blade_len
	for i in range(1, n + 1):
		var pi_: Array = _path(k, float(i) / n)
		var pt: Vector3 = (pi_[0] as Vector3) + (pi_[1] as Vector3).normalized() * blade_len
		L.append(L[i - 1] + pt.distance_to(prev)); prev = pt
	var want := clampf(sfrac, 0, 1) * L[n]
	for i in range(1, n + 1):
		if L[i] >= want:
			var f0 := (want - L[i - 1]) / maxf(L[i] - L[i - 1], 1e-6)
			return (i - 1 + f0) / n
	return 1.0

## Tư thế đích; snap: theo ngay, không làm mượt (ra đòn phải gắt). Trả [tư thế, snap, trượt cán].
func _target() -> Array:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ty = f.atk_type
	var sl: Dictionary = P.get("slide", {})
	var slide: Array = sl.get(ty, [0.0, 0.0]) if ty else [0.0, 0.0]
	match f.state:
		"windup":
			# lấy đà (anticipation): vũ khí có quán tính — khởi động chậm, nhanh dần rồi chậm lại khi tới thế (không giật
			# tới thế ngay); tay dẫn, lưỡi theo sau (cổ tay trễ pha); cuối pha nén thêm chút như lò xo, không rung.
			var x := minf(1.0, p / WIND_REACH)
			var r := x * x * (3 - 2 * x)
			# tay trượt dọc cán xong sớm (nửa đầu lấy đà) rồi mới vung lên hết
			var rs := smoothstep(0.0, .55, p)
			var xd := clampf((p - WIND_LAG) / (WIND_REACH - WIND_LAG), 0, 1)
			var rd := xd * xd * (3 - 2 * xd)
			var c := smoothstep(WIND_REACH * .8, 1.0, p)
			if ty == "over" and not chop.get("path", false):
				var cw: Array = _over_wind(c)
				var pw := _lerp_pose(IDLE, cw, r, false)
				pw[1] = (IDLE[1] as Vector3).normalized().slerp((cw[1] as Vector3).normalized(), rd)
				return [pw, false, slide[0] * rs]
			var k: Array = P[ty]
			var pose := _lerp_pose(IDLE, k[0], r)
			pose[1] = (IDLE[1] as Vector3).normalized().slerp((k[0][1] as Vector3).normalized(), rd)
			pose[0] += (k[0][0] - k[1][0]).normalized() * WIND_COIL * c
			return [pose, false, slide[0] * rs]
		"release":
			var k: Array = P[ty]
			# ra đòn: tăng tốc từ đứng yên tới cực đại ngay quanh lúc chạm (giữa đường), cuối pha vẫn còn đà (không dừng ở
			# cuối pha rồi lại tăng tốc khi quá đà — quán tính chảy liền sang pha thu về)
			var q := _rel_curve(p)
			if ty == "over" and not chop.get("path", false):
				var sq := lerpf(slide[0], slide[1], smoothstep(0, SLIDE_DONE, q))
				var co: Array = _chop(q, sq)
				if chop.get("eye", false) or chop.has("tag"):
					# từ thế vác vai phải vào cung chặt: tay rời vai đi lên – ra trước rồi bổ xuống theo cung (liền mạch, không
					# nhảy: q = 0 đúng bằng thế lấy đà)
					var kb := smoothstep(0, TAG_BLEND, q)
					var tg: Array = _over_wind(1.0)
					co = [(tg[0] as Vector3).lerp(co[0], kb), (tg[1] as Vector3).normalized().slerp((co[1] as Vector3).normalized(), kb), (tg[2] as Vector3).lerp(co[2], kb)]
				return [co, true, sq]
			# chém / đâm: lực dồn tới cuối như nhát chặt — tốc độ tăng liên tục tới cuối pha (không đạt đỉnh giữa đường rồi
			# chùng xuống), đà chảy thẳng sang quá đà; bắt đầu từ đúng thế nén cuối lấy đà (không nhảy)
			# cùng đường cong lực với nhát chặt (vận tốc ∝ sin(0,75·π·p)): tăng tốc mượt từ đứng yên, đỉnh muộn, chạm vẫn
			# còn ~70% đà — không vọt gấp 11 lần ở cuối như hàm mũ (trông giật, nhẹ)
			# chém: đi theo chiều dài cung (giữ nguyên quỹ đạo ba điểm, chỉ đổi nhịp) — tham số đường cong không đều làm tốc
			# độ đạt đỉnh giữa đường rồi tụt dù đường cong lực vẫn đang tăng
			if ty == "slash": q = _arc_u(k, q)
			var pr := _path(k, q)
			# đâm: mũi đi thẳng một đường (thẳng tay đẩy tới), tốc độ đều theo đường cong lực — đường cong ba điểm làm tốc
			# độ vọt ở đầu rồi chùng giữa đường
			if ty == "stab": pr[0] = (k[0][0] as Vector3).lerp(k[2][0], q)
			pr[0] = (pr[0] as Vector3) + (k[0][0] - k[1][0]).normalized() * WIND_COIL * (1 - smoothstep(0, .3, q))
			# cổ tay trễ pha (chuỗi truyền lực vai → khuỷu → cổ tay → lưỡi): nửa đầu lưỡi trễ sau tay, tới lúc chạm bắt kịp,
			# nửa sau quật vượt qua tay
			if ty != "stab": pr[1] = (_path(k, clampf(q - WHIP * sin(TAU * q), 0, 1)) as Array)[1]
			return [pr, true, lerpf(slide[0], slide[1], smoothstep(0, SLIDE_DONE, q))]
		"recovery":
			if ty == null or not P.has(ty): return [IDLE, false, 0.0]
			# vung quá đà 25% đầu, rồi thu về
			var o := .18 * sin(minf(p / .25, 1) * PI / 2) * (0.55 if swing_hit else 1.5) * weight
			var back := smoothstep(.2, 1, p)
			if ty == "stab" or (ty == "over" and chop.get("path", false)):
				# đâm xong: không giật lên — mũi trôi tới chút rồi rút về chậm, hết pha thu hồi mới đi được ~nửa đường; phần còn
				# lại về thủ thế từ từ sau khi đã đứng yên (xem settle trong update)
				o = .06 * sin(minf(p / .3, 1) * PI / 2)
				back = smoothstep(.1, 1, p) * .5
			if ty == "over" and chop.get("eye", false):
				# thu về sau nhát chặt: tay vòng về bên phải dưới khung (lưỡi vẫn chúc xuống), rồi nâng vũ khí từ dưới lên, mũi
				# dựng dần vào thủ thế — không lật ngược vũ khí qua trước mặt; hết pha mới đi ~2/3 đường, phần còn lại về từ từ
				var e0: Array = _chop(1 + .04 * sin(minf(p / .25, 1) * PI / 2), slide[1])
				var low: Array = [Vector3(IDLE[0].x + .02, -.78, IDLE[0].z + .04), Vector3(.15, -.75, -.6).normalized(), IDLE[2]]
				var a1 := smoothstep(.0, .45, p)
				var a2 := smoothstep(.35, 1, p) * .7
				var pr0: Array = _lerp_pose(e0, low, a1, false)
				return [_lerp_pose(pr0, IDLE, a2, false), true, lerpf(slide[1], 0, a1)]
			if ty == "over" and not chop.get("path", false): return [_lerp_pose(_chop(1 + o * .6 * (1 - back), slide[1] * (1 - back)), IDLE, back, false), true, lerpf(slide[1], 0, back)]
			if ty == "slash" or ty == "stab":
				# theo đà như nhát chặt: vũ khí đi tiếp với đúng vận tốc cuối đòn rồi giảm dần tới dừng (không đứng khựng ở cuối
				# pha ra đòn), dừng một nhịp ở điểm cuối, rồi mới thu về — hết pha chỉ đi một phần đường, phần còn lại lắng chậm
				# vào thủ thế (settle), không giật về
				var kk: Array = P[ty]
				var A0: Vector3 = kk[0][0]; var M0: Vector3 = kk[1][0]; var B0: Vector3 = kk[2][0]
				var ft: float = FOLLOW_T[ty]
				var rel_t: float = f.atk.rel; var rec_t: float = f.atk.rec
				var vend := REL_VEND / rel_t                      # du/dt cuối pha ra đòn
				var dir_ext: Vector3 = (B0 - A0) if ty == "stab" else (B0 - M0)
				var tan_len := (B0 - A0).length() if ty == "stab" else (A0 + 3 * B0 - 4 * M0).length()
				var E := clampf(vend * tan_len / maxf(dir_ext.length(), .01) * ft * rec_t / 2, 0, FOLLOW_MAX[ty])
				if swing_hit: E *= .5   # trúng thì lưỡi cắn lại, theo đà ngắn
				var xf := minf(p / ft, 1)
				var e := E * (1 - (1 - xf) * (1 - xf))
				var hold: float = FOLLOW_HOLD[ty]
				var bk: float = smoothstep(hold, 1, p) * float(RECOVER_PART[ty])
				var endp: Array = _path(kk, 1.0)
				if ty == "stab": endp[0] = B0
				endp[0] = (endp[0] as Vector3) + dir_ext * e
				if two_hand and ty == "slash": endp[1] = (kk[2] as Array)[1]
				var rq := _lerp_pose(endp, IDLE, bk)
				var d0s: Vector3 = (endp[1] as Vector3).normalized(); var d1s: Vector3 = (IDLE[1] as Vector3).normalized()
				var ms := smoothstep(0.0, -.6, d0s.dot(d1s))
				# lưỡi dựng dần về thủ thế nhiều hơn phần đường tay đã về (để pha lắng không còn phải xoay lưỡi nhiều)
				var bkd: float = smoothstep(hold, 1, p) * float(RECOVER_DIR[ty])
				rq[1] = (d0s.slerp(d1s, bkd) + Vector3(0, 0, -1.2) * ms * sin(PI * bkd)).normalized()
				return [rq, true, lerpf(slide[1], 0, bk)]
			var pr: Array = _path(P[ty], 1 + o * (1 - back))
			# cầm hai tay: quá đà chỉ đi theo tay, lưỡi giữ hướng cuối đòn (không quặt sang trái hai tay → không đan chéo);
			# thu về thì chậm dần vào thủ thế
			if two_hand and ty == "slash": pr[1] = (P[ty][2] as Array)[1]
			var rp := _lerp_pose(pr, IDLE, back)
			# lưỡi dựng lại về thủ thế trải đều cả pha (không dồn xoay cuối pha thành cú lật quanh nắm tay); xoay qua hướng
			# chĩa tới trước (không quét lưỡi qua mặt / ra sau lưng khi hai hướng gần ngược nhau)
			var bd := smoothstep(.05, .95, p)
			var d0: Vector3 = (pr[1] as Vector3).normalized(); var d1: Vector3 = (IDLE[1] as Vector3).normalized()
			var m := smoothstep(0.0, -.6, d0.dot(d1))
			rp[1] = (d0.slerp(d1, bd) + Vector3(0, 0, -1.2) * m * sin(PI * bd)).normalized()
			return [rp, true, lerpf(slide[1], 0, back)]
		"parry": return [P.guard, false, 0.0]
		"wall": # tường khiên: thế đỡ dồn sát người, gồng (rung nhẹ)
			var g: Array = P.guard.duplicate()
			g[0] += Vector3(0, .03, .06) + Vector3(sin(f.t * 41), cos(f.t * 37), 0) * .003
			return [g, false, 0.0]
		"stance": # thế phản: mũi hạ thấp chĩa thẳng vào đối thủ, rút tay về sẵn phản, căng như lò xo
			var sb: Array = P.stab[1]
			var st: Array = [sb[0] + Vector3(.02, -.05, .2), sb[1], sb[2]]
			st[0] += Vector3(sin(f.t * 29), cos(f.t * 23), 0) * .004
			return [st, false, 0.0]
		"stun": # choáng: vũ khí rũ xuống, chao đảo
			var sn: Array = P.stun.duplicate()
			var k0 := 1 - p
			sn[0] += Vector3(sin(f.t * 8) * .035, sin(f.t * 5.3) * .02 - .03, 0) * k0
			return [sn, false, 0.0]
		"recoil": # bị bật đòn: vũ khí hất ngược lên, mũi ngả về phía mình
			var rc: Array = IDLE.duplicate()
			var kk := 1 - smoothstep(.3, 1, p)
			rc[0] += Vector3(.1, .12, .12) * kk
			rc[1] = Basis(Vector3.RIGHT, .75 * kk) * (rc[1] as Vector3)
			return [rc, false, 0.0]
		"feint": return [_lerp_pose(P.guard, IDLE, .6), false, 0.0]
		"lunge":
			var k: Array = P["stab"]
			var lw := 0.45
			if f.t < lw: # lấy đà: rút sâu hơn đâm thường, hạ thấp người
				var w0: Array = _lerp_pose(IDLE, k[0], 1 - pow(1 - f.t / lw, 2), false)
				w0[0] += Vector3(.02, -.04, .07) * (f.t / lw)
				return [w0, false, 0.0]
			var u: float = clampf((f.t - lw) / .3, 0, 1)
			return [_path(k, 1 - pow(1 - u, 2)), true, (P.get("slide", {}).get("stab", [0.0, 0.0]) as Array)[1] * u]
		"spin":
			var k: Array = P["slash"]
			if f.t < .45: # lấy đà: vũ khí kéo ra sau, thấp, xa hơn chém thường
				var sw: Array = _lerp_pose(IDLE, k[0], minf(1, f.t / .3), false)
				sw[0] += Vector3(.06, -.06, .05) * minf(1, f.t / .45)
				return [sw, false, 0.0]
			var su: float = (f.t - .45) / .35
			if su <= 1.25: return [_path(k, su * 1.25), true, 0.0]
			return [_lerp_pose(_path(k, 1.56), IDLE, smoothstep(0, 1, (f.t - .8) / .5), false), true, 0.0]
		"kick": return [_lerp_pose(IDLE, P.guard, .35, false), false, 0.0]
		"dodge": # né: tay trễ lại về phía ngược hướng lướt, hạ thấp
			var dg: Array = IDLE.duplicate()
			dg[0] += Vector3(-f.dodge_side * .09, -.05, .03) * sin(p * PI)
			return [dg, false, 0.0]
		"dash": # lướt chém: khuỵu xuống lấy đà, rồi lướt với vũ khí giương sẵn (đòn sau nhanh hơn)
			var dw := 0.25
			if f.t < dw:
				var c1: Array = _lerp_pose(IDLE, P.guard, .3, false); c1[0] += Vector3(0, -.06, .05) * (f.t / dw)
				return [c1, false, 0.0]
			var c2: Array = _lerp_pose(IDLE, P.slash[0], .5, false)
			c2[0] += Vector3(-f.sk_side * .08, -.03, .04)
			return [c2, false, 0.0]
		"dead": return [[Vector3(.3, -.9, -.4), Vector3(.5, .3, -.6), Vector3(1, 0, 0)], false, 0.0]
	return [IDLE, false, 0.0]

## Đỡ trúng / bị đánh / đòn bị bật: dội tay cầm.
func kick(kind: String) -> void:
	if wp and wp.kind == "spear" and kind in ["block", "perfect"]:
		# giáo đỡ trúng: gạt cán sang trái (đẩy vũ khí đối phương ra khỏi đường), rồi về thế đỡ
		var bk := 1.0 if kind == "block" else 1.4
		jolt += Vector3(-.1, .02, .02) * bk; jolt_r += Vector3(0, .12, .35) * bk
		return
	match kind:
		"block": jolt += Vector3(-.02, .05, .09); jolt_r += Vector3(.25, 0, .15); cam_kick_once += .015
		"perfect": jolt += Vector3(-.03, .07, .11); jolt_r += Vector3(.35, 0, .2)
		"hit": jolt += Vector3(.08, -.1, .06); jolt_r += Vector3(-.3, .25, -.3)
		"bounced": jolt += Vector3(.16, .05, .13); jolt_r += Vector3(.35, .55, -.5); cam_kick_once += .04 # bị đỡ: bật mạnh
		"connect": # lưỡi cắn vào: giật ngược theo lưỡi, rung, khựng (main.gd dừng mô phỏng)
			swing_hit = true; bite = 1.0
			bite_dir = -(grip.transform.basis.y if grip else Vector3.UP)
			jolt += Vector3(-.01, .015, .045) * weight; jolt_r += Vector3(.14, .05, 0) * weight

# ------------------------------------------------------------------ camera theo đòn, khựng khi nhử / đổi đòn
var cam_rot := Vector3.ZERO     # (cúi / ngẩng, xoay, nghiêng) cộng vào camera
var cam_pos := Vector3.ZERO     # dời camera (không gian camera)
var fov_add := 0.0              # cộng vào góc nhìn camera (độ)
var last_state := ""
var last_type = null

## Đích camera: [xoay (cúi, xoay, nghiêng), dời (không gian camera), cộng góc nhìn (độ)].
## Đòn: chém xoay người theo lưỡi, đập ngẩng rồi gập xuống, đâm ngả ra rồi lao tới. Né nghiêng theo hướng lướt; lấy đà
## skill thì khuỵu xuống; lao tới mở rộng góc nhìn; choáng chao đảo; bị bật thì ngửa ra.
func _cam_target() -> Array:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ty = f.atk_type
	var r := Vector3.ZERO; var t := Vector3.ZERO; var fov := 0.0
	var side := -1.0 if wp.kind == "dual" and f.hand == 1 else 1.0 # song đao tay trái: chém ngược chiều
	match f.state:
		"windup", "release", "recovery":
			var w := 0.0
			match f.state:
				"windup": w = 1 - pow(1 - minf(1, p / .7), 2)
				"release": w = 1 - 2 * smoothstep(0, 1, p)   # 1 → −1: đi từ thế lấy đà qua phía bên kia
				"recovery": w = -1 + (smoothstep(float(FOLLOW_HOLD[ty]), 1, p) if ty in ["slash", "stab"] else smoothstep(0, 1, p))
			# cả thân vặn theo đòn: nặng thì vặn nhiều hơn; lúc ra đòn góc nhìn nới nhẹ (cảm giác lao vào)
			var wt := weight
			var punch := sin(p * PI) * (1.0 if f.state == "release" else 0.0)
			match ty:
				"slash":
					# vặn người mạnh: lấy đà xoay sang phải, nghiêng; ra đòn quét sang trái, nghiêng ngược
					r = Vector3(.018 * absf(w), -.08 * side * w, .09 * side * w * tilt) * wt
					t = Vector3(.04 * side * w, -.02 * absf(w), 0) * wt
				"over":
					r = Vector3(.07 * w if w > 0 else .13 * w, -.03 * w, (-.035 * absf(w) - .05 * maxf(0, -w)) * tilt) * wt
					t = Vector3(0, .02 * w if w > 0 else .03 * w, .02 * w if w > 0 else .04 * w) * wt
				"stab": # lấy đà: ngả ra sau, vặn vai phải; phát lực: cả người lao tới theo mũi kiếm, cúi nhẹ
					r = Vector3(.02 * w if w > 0 else -.025 * w, -.04 * w, .02 * w * tilt) * wt
					t = Vector3(.015 * w, .01 * w, .06 * w if w > 0 else .16 * w) * wt
			fov = 3.5 * punch * wt
		"dodge":
			var k := sin(p * PI)
			r = Vector3(0, 0, -f.dodge_side * .075 * k); t = Vector3(0, -.05 * k, 0)
		"dash":
			if f.t < .25: t = Vector3(0, -.06, .02) * (f.t / .25)
			else:
				var k2 := sin(clampf((f.t - .25) / .25, 0, 1) * PI)
				r = Vector3(0, 0, -f.sk_side * .09 * k2); t = Vector3(0, -.04, 0); fov = 8 * k2
		"lunge":
			if f.t < .45: t = Vector3(0, -.07, .05) * (f.t / .45); r = Vector3(-.03, 0, 0) * (f.t / .45)
			else:
				var k3 := sin(clampf((f.t - .45) / .3, 0, 1) * PI * .5)
				t = Vector3(0, -.05, -.09 * k3); r = Vector3(-.02, 0, 0); fov = 12 * k3
		"spin":
			if f.t < .45: r = Vector3(0, -.16 * f.t / .45, .02)
			elif f.t < .8:
				var k4 := smoothstep(0, 1, (f.t - .45) / .35)
				r = Vector3(0, lerpf(-.16, .38, k4), .02 - .05 * k4); fov = 5 * sin(k4 * PI)
			else: r = Vector3(0, .38, -.03).lerp(Vector3.ZERO, smoothstep(0, 1, (f.t - .8) / .5))
		"kick":
			var ext := smoothstep(.15, .45, p) * (1 - smoothstep(.65, .95, p))
			r = Vector3(-.07 * ext, 0, 0); t = Vector3(0, 0, -.03 * ext)
		"stance": t = Vector3(0, -.035, 0); fov = -3
		"wall": t = Vector3(0, -.05, .02); r = Vector3(-.02, 0, 0); fov = -2
		"stun":
			var k5 := 1 - p
			r = Vector3(-.05 * k5 + sin(f.t * 4.3) * .015 * k5, sin(f.t * 3.1) * .03 * k5, sin(f.t * 7) * .05 * k5)
			t = Vector3(0, -.03 * k5, 0)
		"recoil":
			var k6 := 1 - smoothstep(0, 1, p)
			r = Vector3(.06 * k6, 0, .02 * k6); t = Vector3(0, 0, .05 * k6)
	# nhảy / tiếp đất: lên thì ngẩng nhẹ, tiếp đất thì khuỵu
	r.x += clampf(f.vel.y * .004, -.02, .02) - .035 * land
	t.y -= .06 * sin(land * PI)
	return [r, t, fov]

var settle_kind = null
var settle := 0.0   # vừa đâm xong: về thủ thế chậm (không giật lên)
func _events() -> void:
	if f.state != last_state:
		if last_state == "recovery" and (last_type == "stab" or last_type == "slash" or (last_type == "over" and (chop.get("eye", false) or chop.get("path", false)))) and f.state == "idle": settle = .9; settle_kind = last_type
		if f.state == "feint": jolt += Vector3(.02, -.035, .08); jolt_r += Vector3(-.25, .1, .15)
		if f.state == "kick": jolt += Vector3(0, -.05, .06)
		last_state = f.state
	if f.state == "windup": swing_hit = false
	if f.state == "windup" and last_type != null and f.atk_type != last_type: jolt += Vector3(-.02, .02, .05); jolt_r += Vector3(.1, -.2, 0) # đổi đòn
	last_type = f.atk_type

var near := 0.0
## Mức nghiêng camera khi chém (1 = nghiêng ~7°; 0,5; 0 = tắt cho người dễ chóng mặt).
static var tilt := 1.0
# cầm hai tay: [chỗ tay phải, chỗ tay trái] dọc cán (đơn vị vũ khí, 0 = gốc vũ khí). Như cầm rìu / giáo thật: tay trên nắm
# khoảng giữa cán, tay dưới nắm đuôi cán, cách nhau gần nửa cán (không chụm hai nắm tay vào nhau)
const HANDS := { "axe": [.34, -.13], "mace": [.3, -.13], "spear": [-.1, .44], "sword": [.02, -.2] }
var hand_r := 0.0     # tay phải nắm ở đâu trên cán (vũ khí dời xuống tương ứng)
var hand_l := -.18    # tay trái
var base_slide := 0.0
var hand_l_eff := -.18
var hand_l_now := -.18
const SPEAR_FOREARM := 1.0   # cánh tay trái dài thêm tối đa khi cầm giáo (xem _place_kaykit)
const SPEAR_GAP := .12       # khe hở tối đa giữa cổ tay trái và cán
const SPEAR_PULL := Vector3(-.04, 0, .14)
var spear_k := 1.0
var spear_close := 0.0
var spear_free := 0.0               # tay trái buông cán (đâm một tay): 0 nắm cán, 1 tự do
var spear_lpos := Vector3(-.14, -.2, -.6)
const SPEAR_AIM := Vector3(-.14, -.2, -.6)     # tay trái giơ ra trước ngắm khi lấy đà đâm
const SPEAR_TUCK := Vector3(-.3, -.52, -.28)   # ra đòn: tay trái kéo về ngực, thấp xuống mép dưới
const SPEAR_CLOSE := .44     # tay trái trước tay phải bao xa lúc đâm từ vai (đơn vị HANDS; thủ thế: HANDS.spear)

## Giữ hai bàn tay luôn trong khung hình và không sát camera: dời cả tư thế (không đổi hướng vũ khí).
func _keep_in_frame(pts: Array) -> Vector3:
	var dz := 0.0
	for q in pts: dz = minf(dz, -.4 - (q as Vector3).z)   # gần quá: đẩy ra xa
	var dx := 0.0; var dy := 0.0
	for q in pts:
		var v: Vector3 = q + Vector3(0, 0, dz); var zz := -v.z
		dy = maxf(dy, -.82 * zz - v.y)                        # sát mép dưới (được khuất một phần, như game kiếm thuật góc nhìn thứ nhất)
		if v.x > 1.2 * zz: dx = minf(dx, 1.2 * zz - v.x)
		if v.x < -1.2 * zz: dx = maxf(dx, -1.2 * zz - v.x)
	return Vector3(dx, dy, dz)
var breath_amp := 1.0
var frame_fix := Vector3.ZERO
var goal_pose: Array = []
## Lò xo hơi thiếu cản cho [tay, hướng lưỡi, pháp tuyến]: đổi trạng thái không còn giật, dừng gắt thì quá đà rồi lắng lại.
## Lúc ra đòn lò xo cứng (bám sát đường chém), lúc khác mềm hơn; vũ khí nặng mềm và nảy nhiều hơn.
func _spring(goal: Array, dt: float) -> Array:
	if spring_p.is_empty(): spring_p = goal.duplicate(); return goal
	var fast: bool = f.state in ["release", "spin", "lunge", "dash", "recoil"]
	var w: float = (60.0 if fast else 26.0) / sqrt(weight)
	var z: float = .62 if fast else .78
	# chém / đâm: lò xo gần tới hạn (không nảy kiểu hoạt hình ở cuối nhát), quán tính đã nằm trong đường đòn
	if f.atk_type in ["slash", "stab"] and f.state in ["release", "recovery"]: z = .9
	var sub := maxi(1, ceili(dt / .004))
	var h := dt / sub
	for _i in sub:
		for j in 3:
			var x: Vector3 = spring_p[j]; var g: Vector3 = goal[j]; var v: Vector3 = spring_v[j]
			v += ((g - x) * w * w - v * 2 * z * w) * h
			spring_v[j] = v; spring_p[j] = x + v * h
	return [spring_p[0], (spring_p[1] as Vector3).normalized(), (spring_p[2] as Vector3).normalized()]

var torso := 0.0       # thân vặn theo đòn: + lấy đà (vai phải ra sau), − ra đòn (vai phải đẩy tới)
var torso_lift := 0.0  # vai nhô lên (đòn bổ lấy đà)
## Thân dẫn trước cánh tay (hông → vai → khuỷu → cổ tay): pha ra đòn thân xoay xong sớm hơn tay (~70% pha), nên vai
## đã kéo cánh tay đi trước khi cổ tay quật lưỡi.
func _torso_target() -> Vector2:
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ty = f.atk_type
	if f.state == "wall" and wp.kind == "shield": return Vector2(_bash_k(p) * .9, 0)   # húc khiên: vai trái dồn tới (vai phải lùi)
	if not f.state in ["windup", "release", "recovery"] or ty == null: return Vector2.ZERO
	var w := 0.0
	match f.state:
		"windup": w = smoothstep(0, .85, p)
		"release": w = 1 - 2 * smoothstep(0, .7, p)
		"recovery": w = -1 + smoothstep(.1, 1, p)
	var lift := 0.0
	if ty == "over": lift = maxf(0, w)
	return Vector2(w, lift)

func update(dt: float, yaw: float, pitch: float) -> void:
	_events()
	var tt0 := _torso_target()
	torso = lerpf(torso, tt0.x, 1 - exp(-14 * dt)); torso_lift = lerpf(torso_lift, tt0.y, 1 - exp(-10 * dt))
	var ct := _cam_target()
	var snap: float = 1 - exp(-(26.0 if f.state in ["release", "spin", "lunge", "dash", "dodge"] else 12.0) * dt)
	cam_rot = cam_rot.lerp(ct[0], snap); cam_pos = cam_pos.lerp(ct[1], snap); fov_add = lerpf(fov_add, ct[2], snap)
	_armor_glow(dt)
	_kick_leg(dt)
	# đòn của tay nào: song đao nhát hai (hand = 1) chém bằng tay trái
	var left: bool = wp.kind == "dual" and f.hand == 1 and f.state in ["windup", "release", "recovery"]
	var tg := _target()
	var pose: Array = tg[0]
	var main_t: Array = IDLE if left else pose
	var off_t: Array = _mirror(pose) if left else _mirror(IDLE)
	if wp.kind == "dual":
		var attacking: bool = f.state in ["windup", "release", "recovery", "lunge", "spin"]
		var guarding: bool = f.state in ["parry", "wall", "stance"]
		if left: main_t = P.tuck
		elif attacking: off_t = _mirror(P.tuck)
		elif guarding: off_t = _mirror(P.guard)
	if wp.kind == "dagger": off_t = [Vector3(-.32, -.46, -.5), Vector3(.2, .9, -.3), Vector3(-.9, .2, .3)] # tay không: hạ thấp
	# tay không đánh phản động tác (giữ thăng bằng, không đối xứng gương): lấy đà tay kia đưa tới trước một chút, ra đòn
	# kéo về sát người và hạ xuống — ngược chiều với tay đánh
	if not two_hand and wp.kind != "shield" and f.state in ["windup", "release", "recovery"]:
		off_t = off_t.duplicate()
		var cs := Vector3(.02 * (-1.0 if left else 1.0), .015, -.05) * maxf(0.0, torso) + Vector3(-.03 * (-1.0 if left else 1.0), -.04, .08) * maxf(0.0, -torso)
		off_t[0] = (off_t[0] as Vector3) + cs
	settle = maxf(0, settle - dt)
	var k := 1.0 if tg[1] else 1 - exp(-((SETTLE_STAB if settle_kind == "stab" else 4.5) if settle > 0 and f.state == "idle" else 22.0) * dt)
	slide = lerpf(slide, tg[2], 1.0 if tg[1] else 1 - exp(-22 * dt))
	hand_l_eff = hand_l
	if wp.kind == "spear":
		# giáo đâm từ vai: hai tay dồn gần nhau trên cán (cầm xa nhau thì hai cánh tay giạng ra hình chữ V)
		var ap2 := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
		var wc := 0.0
		if f.atk_type == "over":
			match f.state:
				"windup": wc = smoothstep(0, .6, ap2)
				"release": wc = 1.0
				"recovery": wc = 1 - smoothstep(.3, 1, ap2)
		spear_close = lerpf(spear_close, wc, 1 - exp(-14 * dt))
		hand_l_eff = lerpf(hand_l, hand_r + SPEAR_CLOSE, spear_close)
		# đâm một tay: tay trái buông cán — lấy đà giơ ra trước ngắm, ra đòn kéo về ngực (thấp xuống mép dưới),
		# thu về nắm lại cán
		var fw2 := 0.0; var lp := SPEAR_AIM
		# chỉ riêng đòn đâm (chém, đập, đâm lao tới vẫn hai tay)
		if f.atk_type == "stab":
			match f.state:
				"windup": fw2 = smoothstep(0, .45, ap2)
				"release": fw2 = 1.0; lp = SPEAR_AIM.lerp(SPEAR_TUCK, smoothstep(0, .7, ap2))
				"recovery": fw2 = 1 - smoothstep(.35, .9, ap2); lp = SPEAR_TUCK
		spear_free = lerpf(spear_free, fw2, 1 - exp(-16 * dt))
		spear_lpos = spear_lpos.lerp(lp, 1 - exp(-12 * dt))

	_trail.call_deferred(dt, left)
	# đích làm mượt riêng (không lấy từ vị trí lò xo, nếu không hai lớp làm mượt chồng nhau và tay không bao giờ tới đích)
	if goal_pose.is_empty(): goal_pose = cur.duplicate()
	goal_pose = _lerp_pose(goal_pose, main_t, k, false) if not left else _lerp_pose(goal_pose, main_t, 1 - exp(-16 * dt), false)
	var want_p: Array = goal_pose.duplicate()
	# vũ khí trong lúc đánh đưa gần camera hơn và sát tâm màn hình (lưỡi quét qua giữa, chiếm khung hình)
	var eye_chop: bool = f.atk_type == "over" and chop.get("eye", false)
	# chặt qua mắt: không kéo lại gần camera (sẽ đẩy tay lệch khỏi mặt phẳng, vệt chém bị bẻ cong)
	var atk_w := 1.0 if (f.state in ["release", "recovery", "spin", "lunge"] or (f.state == "windup" and f.atk_type == "stab")) and not left and not eye_chop else 0.0   # lấy đà thì giữ xa: tay không che màn hình
	# đang lắng sau đòn: thả lực kéo về giữa chậm theo nhịp lắng (tắt ngay thì tay giật sang bên khi vừa hết thu về)
	near = lerpf(near, atk_w, 1 - exp(-(2.5 if settle > 0 else 10.0) * dt))
	want_p[0] = (want_p[0] as Vector3) * Vector3(1 - .1 * near, 1, 1 - .08 * near)
	# giáo: cả cây kéo lại gần người (về phía vai trái) — tay KayKit ngắn, để xa thì nắm tay trái hở khỏi cổ tay
	if wp.kind == "spear" and not _use_block("l"): want_p[0] = (want_p[0] as Vector3) + SPEAR_PULL
	cur = _spring(want_p, dt)
	cur_off = _lerp_pose(cur_off, off_t, k if left else 1 - exp(-16 * dt), false)
	# trễ theo chuột, nhún theo nhịp chân, thở, tiếp đất
	var dyaw := angle_difference(last_yaw, yaw); var dp := pitch - last_pitch; last_yaw = yaw; last_pitch = pitch
	sway = sway.lerp(Vector2(clampf(dyaw * 2.2, -.06, .06), clampf(-dp * 2.2, -.05, .05)), 1 - exp(-10 * dt))
	# vũ khí xoay trễ theo chuột (nặng trễ nhiều hơn); đang vung thì trễ mạnh hơn nên kéo chuột làm đường chém cong theo
	var rate := Vector2(dyaw, dp) / maxf(dt, .001)
	var lk := .022 * weight * (1.8 if f.state == "release" else 1.0)
	var lag_want := Vector3(clampf(rate.y * lk * .8, -.14, .14), clampf(-rate.x * lk, -.18, .18), clampf(-rate.x * lk * .5, -.1, .1))
	lag_r = lag_r.lerp(lag_want, 1 - exp(-(9.0 / weight) * dt))
	var sp := Vector2(f.vel.x, f.vel.z).length()
	var ph: float = f.walk * PI / 1.1
	var mv := clampf(sp / 4, 0, 1.4)
	# nhún theo bước: hình số 8 (ngang theo nhịp hai bước, dọc theo từng bước), vũ khí lắc nghiêng theo bước
	var bob := Vector3(sin(ph) * .014, -absf(cos(ph)) * .02, 0) * mv
	var bob_r := Vector3(-absf(cos(ph)) * .025, 0, sin(ph) * .035) * mv * weight
	# thở: nhẹ khi đứng, mạnh dần theo lúc vừa vận động; vũ khí nhấp nhô và ngả theo nhịp thở
	var tt := Time.get_ticks_msec() / 1000.0
	var still := 1 - clampf(mv, 0, 1)
	breath_amp = lerpf(breath_amp, 1.0 + clampf(sp / 4, 0, 1) * 1.5, 1 - exp(-(2.0 if sp > 1 else .4) * dt))
	var breath := Vector3(sin(tt * .9) * .002, sin(tt * 1.9) * .006, 0) * breath_amp * (.4 + .6 * still)
	var breath_r := Vector3(sin(tt * 1.9 - .6) * .02, 0, sin(tt * .9) * .012) * breath_amp * (.4 + .6 * still)
	var air: bool = f.vel.y != 0
	if was_air and not air: land = 1.0
	was_air = air; land = maxf(0, land - dt * 4)
	var jump := Vector3(0, clampf(-f.vel.y * .008, -.045, .045), 0) if air else Vector3.ZERO # tay trễ theo quán tính khi bật lên / rơi
	bite = maxf(0, bite - dt * 9)
	var bite_v := bite_dir * .035 * bite * weight + Vector3(sin(tt * 90), cos(tt * 83), 0) * .004 * bite
	var extra := Vector3(sway.x, sway.y, 0) + bob + breath + jump + Vector3(0, -sin(land * PI) * .05, 0) + jolt + bite_v
	jolt = jolt.lerp(Vector3.ZERO, 1 - exp(-9 * dt)); jolt_r = jolt_r.lerp(Vector3.ZERO, 1 - exp(-9 * dt))
	var bl: Vector3 = cur[1] if wp.len >= 0 else -cur[1] # dao găm cầm ngược: lưỡi theo −Y
	# cầm hai tay: không để cán trùng hướng nhìn (tay trái phía chuôi che mất tay phải) — nghiêng cán ra mặt phẳng màn hình
	# cho tới khi hai nắm tay tách nhau. Trừ đòn đâm (mũi chĩa tới là chủ ý).
	if two_hand and wp.kind != "spear" and f.atk_type != "stab" and f.state in ["release", "recovery", "spin"]:
		var vr: Vector3 = (cur[0] as Vector3).normalized()
		var al := bl.dot(vr)
		if absf(al) > .35: bl = (bl - vr * (al - signf(al) * .35)).normalized()
	# giới hạn khớp cổ tay: cán không được gần song song cẳng tay (cổ tay người lệch quay / trụ được ~30°) — nghiêng cán về
	# phía vuông góc cẳng tay vừa đủ; đường đi của tay giữ nguyên, chỉ góc lưỡi đổi chút
	var wl_want := Quaternion()
	if _use_block("r") and wp.kind != "spear" and not f.state in ["parry", "wall", "stance"]:
		var bl0 := bl.normalized()
		var o_r: Vector3 = (cur[0] as Vector3) + extra
		bl = _wrist_limit("r", o_r, bl, cur[2])
		# cầm hai tay: cổ tay trái cũng trong giới hạn (tay trái nắm dưới tay phải trên cùng cán) — kẹp xen kẽ hai tay
		# tay trái khi cầm hai tay: không kẹp (hai ràng buộc xung đột làm lưỡi giật); khuỷu tự chọn + vai trái xoay tới
		wl_want = Quaternion(bl0, bl.normalized())
		bl = bl0
	# phần chỉnh cổ tay được làm mượt (hai tay xung đột thì phép kẹp có thể đổi gắt giữa hai khung)
	_wl_q = _wl_q.slerp(wl_want, 1 - exp(-(6.0 if settle > 0 else 28.0) * dt))
	bl = _wl_q * bl
	var rot_extra := jolt_r + lag_r + bob_r * (1 - near * .7) + breath_r
	grip.transform = Transform3D(Basis.from_euler(rot_extra) * _basis(bl, cur[2]), cur[0] + extra)
	if f.state != "dead" and f.state != "kick":
		var pts: Array = [grip.transform.origin]
		# giáo: tay phải ở đuôi cán, sát hông (khuất được); giữ tay trước (tay trái) trong khung
		if wp.kind == "spear" and spear_free < .5: pts = [grip.transform * Vector3(0, hand_l_eff * .78 + slide + base_slide, 0)]
		# tay trái (đuôi cán) được khuất dưới mép khung (như game kiếm thuật góc nhìn thứ nhất), chỉ giữ trong khung lúc đỡ
		if two_hand and f.state in ["parry", "wall", "stance"]: pts.append(grip.transform * (Vector3(0, hand_l_eff * .78 + slide + base_slide, 0)))
		# cuối đòn và cuối lấy đà: cho tay và vũ khí đi ra khỏi khung (như game kiếm thuật góc nhìn thứ nhất: vũ khí giấu ra
		# sau vai khi lấy đà, đi hẳn xuống dưới khung khi kết thúc), chỉ giữ trong khung lúc thủ thế và giữa đòn
		var fw := 1.0
		var ap := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
		# đâm: thế lấy đà đã nằm trong khung — không kéo vào khung suốt lấy đà → ra đòn (lực kéo phụ ghìm tay giữa nhát
		# rồi buông ở cuối thành một cú giật), thu về mới bật lại
		if f.atk_type == "stab":
			match f.state:
				"windup": fw = 1 - smoothstep(.0, .5, ap)
				"release": fw = 0.0
				"recovery": fw = smoothstep(.2, .8, ap)
		if f.atk_type == "over" and chop.get("eye", false):
			# chặt qua mắt: không dời tay suốt pha bổ xuống (giữ trọn trong mặt phẳng → vệt chém thẳng, không gập ở cuối)
			match f.state:
				"windup": fw = 1 - smoothstep(.3, .8, ap)
				"release": fw = 0.0
				"recovery": fw = smoothstep(.6, 1, ap)
		elif f.atk_type in ["slash", "over"]:
			match f.state:
				"windup": fw = 1 - smoothstep(.4, .9, ap)
				"release": fw = smoothstep(.0, .25, ap) * (1 - smoothstep(.5, .85, ap))
				"recovery": fw = smoothstep(.35, .9, ap)
		frame_fix = frame_fix.lerp(_keep_in_frame(pts) * fw, 1 - exp(-30 * dt))
	else: frame_fix = frame_fix.lerp(Vector3.ZERO, 1 - exp(-10 * dt))
	grip.transform.origin += frame_fix
	wp.w.position = Vector3(0, slide + base_slide, 0)
	hand_l_now = hand_l_eff
	var rot_off := Vector3(rot_extra.x, -jolt_r.y + lag_r.y, -jolt_r.z + lag_r.z - bob_r.z)
	var off_d: Vector3 = cur_off[1]
	if wp.kind == "dual" and _use_block("l") and not f.state in ["parry", "wall", "stance"]: off_d = _wrist_limit("l", (cur_off[0] as Vector3) + Vector3(-extra.x, extra.y, extra.z), off_d, cur_off[2])
	off_grip.transform = Transform3D(Basis.from_euler(rot_off) * _basis(off_d, cur_off[2]), cur_off[0] + Vector3(-extra.x, extra.y, extra.z))
	if wp.kind == "shield":
		var st := _shield_target()
		shield_t = shield_t.interpolate_with(st, 1 - exp(-(26.0 if f.state == "release" else 15.0) * dt))
		var sb0: Basis = Basis.from_euler(rot_off * .6) * shield_t.basis
		var H: Vector3 = shield_t.origin + Vector3(-extra.x, extra.y, extra.z)
		off_grip.transform = _shield_on_arm(H, sb0)
	if body:
		var lt: Transform3D
		if two_hand: lt = Transform3D(grip.transform.basis * LEFT_FLIP, grip.transform * (Vector3(0, hand_l_eff * .78 + slide + base_slide, 0)))
		elif wp.kind == "shield":
			# quai khiên chạy theo trục X của khiên: dựng khung tay cầm có Y dọc theo quai để nắm tay ôm quai
			var sb := off_grip.transform.basis
			lt = Transform3D(Basis(-sb.y, sb.x, sb.z), off_grip.transform * Vector3(0, 0, .02))
		else: lt = off_grip.transform
		if wp.kind == "spear" and spear_free > .001:
			# nắm tay tự do: nắm đứng (ngón cái lên), mu tay hướng ra trước
			var free := Transform3D(Basis(Vector3(0, 0, -1), Vector3(.25, 1, 0).normalized(), Vector3(1, 0, 0)).orthonormalized(), spear_lpos + Vector3(-extra.x, extra.y, extra.z))
			lt = lt.interpolate_with(free, spear_free)
		# tay trái không cầm gì: buông cán khi đâm giáo, tay không khi cầm dao găm — nắm đấm kín thay găng hộp KayKit
		left_empty = (wp.kind == "spear" and spear_free > .5) or wp.kind == "dagger"
		_place_kaykit(grip.transform, lt, wp.kind in ["dual", "shield", "dagger"] or two_hand)
		visible = f.state != "dead" or f.dead_t < .5
		return
	# cánh tay khối: khuỷu ở góc dưới màn hình
	var hr: Vector3 = grip.position
	_place_arm(arm_r, hr, Vector3(.42, -.5, .02), grip.transform.basis.y) # khuỷu ở góc dưới phải
	if two_hand:
		var hl: Vector3 = grip.transform * Vector3(0, hand_l * .78 + base_slide, 0)
		_place_arm(arm_l, hl, Vector3(-.3, -.52, .02), grip.transform.basis.y)
	else:
		var hl2: Vector3 = off_grip.position
		_place_arm(arm_l, hl2, Vector3(-.42, -.5, .02), off_grip.transform.basis.y)
	visible = f.state != "dead" or f.dead_t < .5


# ------------------------------------------------------------------ vệt chém của chính mình (không gian ViewModel)
var vtrail: MeshInstance3D
var vtrail_pts: Array = []
func _trail(dt: float, left: bool) -> void:
	if vtrail == null:
		vtrail = MeshInstance3D.new(); vtrail.mesh = ImmediateMesh.new()
		var tm := StandardMaterial3D.new(); tm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; tm.vertex_color_use_as_albedo = true
		tm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; tm.cull_mode = BaseMaterial3D.CULL_DISABLED; tm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		tm.no_depth_test = true
		vtrail.material_override = tm; vtrail.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(vtrail)
	for p in vtrail_pts: p[2] += dt
	vtrail_pts = vtrail_pts.filter(func(p): return p[2] < .2)
	if f.state == "release" or (f.state in ["spin", "lunge"] and f.t > .4):
		var g: Node3D = off_grip if left else grip
		var L: float = absf(wp.len) * .78 + (base_slide if g == grip else 0.0)
		var d := g.transform.basis.y.normalized() * (1.0 if wp.len >= 0 else -1.0)
		var col: Color = FighterView.TYPE_COL.get(f.atk_type, Color.WHITE) if f.atk_type else Color.WHITE
		vtrail_pts.append([g.position + d * L * .35, g.position + d * L, 0.0, col])
	var im: ImmediateMesh = vtrail.mesh; im.clear_surfaces()
	if vtrail_pts.size() < 2: return
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for p in vtrail_pts:
		var a := pow(1 - p[2] / .2, 1.5) * .55; var c: Color = p[3]
		im.surface_set_color(Color(c.r, c.g, c.b, 0)); im.surface_add_vertex(p[0])
		im.surface_set_color(Color(c.lerp(Color.WHITE, .5), a)); im.surface_add_vertex(p[1])
	im.surface_end()


# ------------------------------------------------------------------ chân đạp (skill Đạp): một bản sao chỉ hiện chân phải
var leg: Node3D
var leg_sk: Skeleton3D
var leg_b := {}
var leg_reach := 0.0
const LEG_S := 1.05    # chân chibi rất ngắn: phóng to để ủng với được vào khung hình
const HIP := Vector3(.18, -.58, .02)

func _kick_leg(_dt: float) -> void:
	var on: bool = f.state == "kick"
	if leg == null:
		if not on or body == null: return
		var m: Node3D = load("res://assets/characters/%s.glb" % f.character).instantiate()
		var found := false
		for n in m.find_children("*", "MeshInstance3D", true, false):
			n.visible = n.name.ends_with("_LegRight") and not n.get_parent() is BoneAttachment3D; found = found or n.visible
			n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for ap in m.find_children("*", "AnimationPlayer", true, false): ap.active = false
		if not found: m.free(); return
		_fp_materials(m)
		# ủng nhìn từ trên xuống bị khuất nắng: nâng sáng riêng bản góc nhìn thứ nhất
		for mi in m.find_children("*", "MeshInstance3D", true, false):
			if not mi.visible: continue
			for i in (mi as MeshInstance3D).mesh.get_surface_count():
				var sm := (mi as MeshInstance3D).get_surface_override_material(i)
				if sm is ShaderMaterial:
					sm = sm.duplicate(); sm.set_shader_parameter("albedo", Color(1.45, 1.45, 1.45)); (mi as MeshInstance3D).set_surface_override_material(i, sm)
		leg = m; leg.scale = Vector3.ONE * LEG_S; leg.rotation.y = PI; add_child(leg)
		leg_sk = leg.find_children("*", "Skeleton3D", true, false)[0]
		for n in ["upperleg.r", "lowerleg.r", "foot.r"]: leg_b[n] = leg_sk.find_bone(n)
		var a := leg_sk.get_bone_global_rest(leg_b["upperleg.r"]).origin; var b := leg_sk.get_bone_global_rest(leg_b["lowerleg.r"]).origin
		var c := leg_sk.get_bone_global_rest(leg_b["foot.r"]).origin
		leg_reach = (a.distance_to(b) + b.distance_to(c)) * LEG_S
	leg.visible = on
	if not on: return
	# đá: co gối (30%), duỗi thẳng ra trước tới ngang tầm hông đối thủ (30–60%), thu về
	var p := clampf(f.t / f.dur, 0, 1) if f.dur > 0 else 0.0
	var ext := smoothstep(.15, .45, p) * (1 - smoothstep(.65, .95, p))
	var lift := smoothstep(0, .3, p) * (1 - smoothstep(.7, 1, p))
	var foot := HIP + Vector3(-.04, -leg_reach * .9 + lift * leg_reach * .5, -.1 - lift * .15).lerp(Vector3(.0, leg_reach * .68, -leg_reach * .72), ext)
	# đặt hông (gốc model) sao cho xương đùi ở HIP
	var hip_m := leg_sk.get_bone_global_rest(leg_b["upperleg.r"]).origin
	var rel := Transform3D(); var nn: Node = leg_sk
	while nn != leg: rel = (nn as Node3D).transform * rel; nn = nn.get_parent()
	leg.position = HIP - (Basis(Vector3.UP, PI).scaled(Vector3.ONE * LEG_S) * (rel * hip_m))
	leg_sk.reset_bone_poses()
	var to_sk := (leg.transform * rel).affine_inverse()
	AttackPose.ik_bones(leg_sk, leg_b["upperleg.r"], leg_b["lowerleg.r"], leg_b["foot.r"], to_sk * foot, Vector3(0, .3, 1))
	# bàn chân: mũi hướng ra trước, hếch lên khi duỗi (đạp bằng đế) — không để đế giày quay vào camera
	var fr := leg_sk.get_bone_global_rest(leg_b["foot.r"]).basis
	var cur := leg_sk.get_bone_global_pose(leg_b["foot.r"])
	leg_sk.set_bone_global_pose(leg_b["foot.r"], Transform3D(Basis(Vector3.RIGHT, deg_to_rad(-35) * ext) * fr, cur.origin))


# ------------------------------------------------------------------ Gồng sắt: tay rực cam, siết chặt lúc kích hoạt
var _glow := 0.0
var _last_armor := 0.0
var _glow_meshes: Array = []
func _armor_glow(dt: float) -> void:
	if f.armor > 0 and _last_armor <= 0: jolt += Vector3(0, -.05, .07); jolt_r += Vector3(-.15, 0, 0); cam_kick_once = .04
	_last_armor = f.armor
	var want := (0.3 + 0.12 * sin(f.t * 18)) if f.armor > 0 else 0.0
	_glow = lerpf(_glow, want, 1 - exp(-12 * dt))
	if _glow < .002 and want == 0.0:
		if _glow != 0.0: _glow = 0.0; _set_glow(0.0)
		return
	_set_glow(_glow)

var cam_kick_once := 0.0   # main.gd đọc rồi đặt về 0
func _set_glow(v: float) -> void:
	if _glow_meshes.is_empty(): _glow_meshes = find_children("*", "GeometryInstance3D", true, false)
	for n in _glow_meshes:
		if is_instance_valid(n) and n is MeshInstance3D: (n as GeometryInstance3D).set_instance_shader_parameter("glow", v)
