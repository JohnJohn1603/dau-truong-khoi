# Bản thử Godot (nhánh `godot-proto`)

Bản thu nhỏ để đánh giá việc chuyển Đấu Trường Khối sang Godot 4.8, làm bản tải về cho Linux và Windows.
Bản web (`client/`, `server/`, `shared/`) không bị đụng tới.

## Có gì

- **Lõi chiến đấu** (`scripts/sim.gd`): chuyển đủ từ `shared/src/sim.ts`:
  - chém, đâm, đập, đổi đòn, nhử;
  - đỡ, đỡ chuẩn, phản đòn khớp loại;
  - lách, nhảy qua chém ngang;
  - địa hình cao thấp, bị hất ngã khỏi bệ;
  - song đao, dao găm đâm lưng;
  - đủ 7 skill nhân vật, khí thế, nội tại, lối đánh.
- **Bot** (`scripts/brain.gd`): chuyển từ `shared/src/ai.ts`, gồm cả dùng skill, khắc chế skill đối thủ, giữ chỗ cao.
- **Bộ số ngẫu nhiên** (`scripts/rng.gd`): giống hệt bản web.
- **Map** (`scripts/world.gd`): dựng từ đúng dữ liệu map của bản web, cùng cách đổ tối góc khối.
  - Thêm bóng mềm, SSAO, SSIL, glow, sương có thể tích, lửa đuốc bằng hạt.
- **Nhân vật** (`scripts/fighter_view.gd`): model KayKit, hoạt ảnh theo trạng thái lõi như `client/src/rig/motion.js`.
- **Tư thế ra đòn dễ đọc** (`scripts/attack_pose.gd`): một lớp IK chồng lên clip.
  - Mỗi loại đòn có một dáng lấy đà riêng, nhìn từ phía đối thủ là biết:
    - chém ngang: vũ khí chìa ngang ra bên phải, vai xoay theo;
    - đâm: rút tay về, mũi chĩa thẳng tới, người ngả ra sau;
    - đập: vũ khí dựng thẳng đứng trên đầu.
  - Nhịp: lấy đà rõ, ra đòn nhanh, thu về chậm.
  - Thêm tia loé ở mũi vũ khí lúc bắt đầu lấy đà, vệt lưỡi hai lớp (mép ngoài sáng) khi ra đòn, cùng màu theo loại đòn (chém vàng, đâm xanh, đập đỏ). Đòn của chính mình cũng có vệt.
  - Thêm tiếng báo riêng từng loại đòn (như bản web).
  - Góc phải trên màn hình ghi tên đòn đối thủ đang lấy đà.
- **Trúng đòn** (`scripts/combat_fx.gd`, `fighter_view.gd`, `attack_pose.gd`):
  - người bị trúng nháy trắng rồi đỏ (chỉ thân, không tô vũ khí);
  - số sát thương bay lên trên đầu (đòn nặng màu cam, to hơn); chữ "Chặn / Đỡ chuẩn! / Phản đòn! / Vỡ thế / Lách" trên đầu đối thủ;
  - thân giật ngược hướng nhát đánh (đòn đập gập người), lảo đảo khi choáng; kẻ bị đỡ chuẩn / phản thì bật ngửa;
  - máu phun ra từ đúng chỗ lưỡi chạm, theo hướng lưỡi đi; tia lửa ở chỗ hai lưỡi chạm khi đỡ; vũng máu dưới đất;
  - khựng hình theo độ nặng đòn.
- **Phản hồi cho người chơi**:
  - đòn mình trúng: dấu chéo quanh tâm ngắm (đỏ khi hạ gục), camera giật nhẹ, tay rung;
  - bị trúng: viền đỏ màn hình, camera nghiêng về phía bị đánh, tay bị đẩy; máu thấp thì viền đỏ mờ thường trực;
  - đỡ: tay cầm khựng lại (đỡ chuẩn mạnh hơn), bị phản thì tay bật ra.
- **Cảnh hạ gục**:
  - dùng clip ngã của KayKit (hai kiểu, ngẫu nhiên) và trượt theo hướng nhát cuối. Ngã vật lý thuần (`scripts/ragdoll.gd`) làm nhân vật chibi mũ lớn chống đầu dựng ngược nên tắt; bật lại bằng `RAGDOLL=1`;
  - chậm hình ở nhát kết thúc;
  - máu văng; camera của người bị hạ gục rơi xuống và nghiêng.
- **Âm thanh** (`scripts/audio.gd`): 24 tiếng thật của bản web, cộng tiếng tự tạo (báo đòn, chuông, đếm ngược, skill).
- **Màn chơi** (`scripts/main.gd`):
  - menu chọn chế độ (tay đôi, đánh tự do 4 người, phòng tập), nhân vật, vũ khí, map, độ khó bot;
  - chỉ có góc nhìn thứ nhất. Tay cầm (`scripts/viewmodel.gd`) là hai cánh tay KayKit của chính nhân vật (IK theo chuôi), vũ khí voxel như bản web (`scripts/weapon_model.gd`); thân thật chỉ còn đổ bóng nên thế đỡ không che màn hình;
  - tay lắc theo chuột, nhún theo bước chân, thở, dồn xuống khi tiếp đất;
  - sáu bộ tư thế riêng: kiếm dài, kiếm khiên, song đao, rìu / chuỳ, giáo, dao găm cầm ngược. Mỗi tư thế đặt bằng vị trí tay và điểm mũi vũ khí nhắm tới; lúc chạm, mũi nằm đúng tâm ngắm;
  - chém và đâm đi theo đường cong qua ba điểm (lấy đà → chạm → kết thúc), có nhịp dồn lực cuối lấy đà và vung quá đà khi hồi;
  - chặt: cánh tay quay quanh vai phải trong một mặt phẳng hơi chéo đi qua tâm ngắm, nên vệt chém là một nét gần thẳng chéo xuống. Tốc độ tăng dần tới lúc chạm rồi dừng gắt; cổ tay giữ lưỡi ngả sau lúc đầu rồi quật theo. Kiếm dài, rìu, chùy: mặt phẳng chặt đi qua mắt, nên cẳng tay quét một nét thẳng từ trên phải xuống qua tâm ngắm rồi đi hẳn xuống dưới khung; cổ tay không quật lưỡi qua tay ở cuối nên đầu vũ khí không lật chúc xuống dưới tay; cuối nhát tay tụt thẳng theo đúng nét chặt ra khỏi mép dưới rồi mới đổi hướng (khuất khung), nên nét chặt không dừng giữa khung rồi bẻ gập (pha bổ xuống không bị kéo vào khung hay kéo lại gần camera). Thu về: tay vòng về bên phải dưới khung, rồi nâng vũ khí từ dưới lên vào thủ thế, chậm dần;
  - hai bàn tay luôn nằm trong khung hình và không sát camera (cả tư thế được dời vào nếu lệch ra ngoài); cầm hai tay thì cán không bao giờ trùng hướng nhìn (trừ đòn đâm) và hai tay cách nhau trên cán, nên không còn hai nắm tay đè lên nhau;
  - nhìn từ phía đối thủ, nhát chặt đi qua ba tư thế khoá: giơ cao lệch ra ngoài đầu, đưa thẳng ra trước ngang vai lúc chạm, rồi bổ xuống. Người không còn gập sâu theo clip gốc nên đầu / mũ to không che vũ khí;
  - song đao: tay không đánh thu thấp ra mép; đỡ bắt chéo hai lưỡi thành chữ X; nhát tay trái đối xứng tay phải;
  - kiếm khiên: khiên đặt chếch (thấy vành), lấy đà thì đưa lên che, ra đòn kéo xuống ra sau, đỡ thì đưa lên trước còn kiếm thu về bên phải;
  - mỗi cánh tay là một bản sao model riêng nên vai mỗi bên tự dời theo bàn tay của nó;
  - cầm hai tay: tay trái ôm cán đúng chỗ của từng vũ khí; rìu / chuỳ tay trên nắm sát đầu lúc lấy đà rồi trượt xuống khi bổ (cả khi nhìn đối thủ);
  - camera theo đòn: chém xoay người theo lưỡi, đập ngẩng lên rồi gập xuống, đâm ngả ra rồi lao tới; tay khựng khi nhử hoặc đổi đòn;
  - đạp: thấy chân mình đá ra từ mép dưới màn hình;
  - chém ngang kiểu game kiếm thuật góc nhìn thứ nhất: lấy đà kéo hẳn vũ khí ra sau bên phải (gần khuất khỏi màn hình), ra đòn lưỡi nằm gần ngang quét qua phần ba dưới màn hình, camera vặn và nghiêng mạnh theo;
  - vũ khí cầm hai tay: tay trên nắm khoảng giữa cán, tay dưới nắm đuôi cán (rìu, chuỳ, giáo), không chụm hai nắm tay vào nhau. Chém ngang thì hai tay giữ nguyên chỗ trên cán, đi song song: tay dẫn quét từ phải sang trái, đầu vũ khí trễ lại rồi quật ra trước mặt và không bao giờ vượt sang trái hai tay, nên hai tay không đan chéo. Thủ thế kiếm dài và rìu (theo video góc nhìn thứ nhất của game kiếm thuật): hai tay thấp sát mép dưới phải, khuất một phần, giữa màn hình trống; lưỡi chếch lên phải, mũi ngả ra ngoài về phía đối thủ, mặt lưỡi quay chéo về phía mắt; đâm giữ lưỡi nằm ngang: lấy đà rút sâu về hông phải (gần khuất mép dưới), phát lực hai tay duỗi mạnh đẩy mũi vào tâm, camera lao tới theo; tay sát mép dưới bên phải và kiếm chếch lên vào tâm đủ dốc để chuôi và tay trái nằm dưới mép khung (chỉ thấy tay phải và lưỡi, hai cẳng tay không đè chéo); đâm xong rút về chậm, về thủ thế từ từ chứ không giật lên; đâm rìu / chùy: tay ở giữa phía dưới, cán dựng dốc lên tâm, phần cán sau tay đi thẳng xuống dưới khung, tách khỏi cẳng tay; chặt giơ lên vẫn giữ mặt lưỡi như thủ thế rồi vặn dần về lưỡi cạnh trước lúc chạm, nên đưa kiếm lên không bị vặn gắt; quá đà lúc thu đòn chỉ đi theo tay, lưỡi giữ hướng cuối đòn, nên thu về cũng không chéo tay;
  - cầm gọn: bàn tay "găng hộp" KayKit (không có ngón) được thay bằng bàn tay có ngón lấy từ "PSX First Person Arms" (Drillimpact, CC0, `models/psx_arms`): khung xương đặt theo động tác cầm dao (nắm ôm cán), đỉnh được skin sẵn trên CPU và chỉ giữ phần bàn tay (`scripts/psx_hand.gd`), bỏ texture kiểu PS1, tô phẳng màu găng nhân vật và phồng nhẹ cho hợp đồ hoạ cartoon; cẳng tay khối nối vào đúng cổ tay của bàn tay (bàn tay theo trục cán, mu tay xoay về phía khuỷu, giải IK tới cổ tay — cẳng tay không đâm xuyên qua nắm tay), cổ tay và tay áo thon hơn cho cân với bàn tay; bốn ngón (trừ ngón cái) gom thành một cụm như găng Lego: mỗi ngón được nới rộng dọc cán quanh trục đốt ngón nên chồng lên nhau thành khối liền, chỉ còn rãnh mờ, vẫn giữ dáng cuộn ôm cán; tay trái là tay phải lật gương (động tác gốc chỉ cuộn tay phải); tay trái không cầm gì (buông cán khi đâm giáo, tay không khi cầm dao găm) dùng nắm đấm kín của động tác thủ thế (soi cận cảnh: `tests/psxhand.tscn`). `--fists block` quay về nắm tay riêng cho góc nhìn thứ nhất, dựng từ khối bo tròn (siêu-elip) cho mượt như găng KayKit, kiểu tay Lego chữ C ôm cán: lòng bàn tay từ cổ tay tới cán, một má là khối bốn ngón chụm lại (có rãnh chia ngón) cuộn qua đỉnh cán, má bên kia là ngón cái nhỏ sát đầu nắm tay phía mũi vũ khí, cạnh đó ló ra đầu ba ngón còn lại (mỏng, thấp hơn ngón cái; ngón trỏ khuất dưới ngón cái) để nhìn từ phía lòng bàn tay vẫn ra nắm tay, cán lộ ra ở hai đầu; má bốn ngón kéo dài xuống quá đáy cán cho mặt ngoài bàn tay phần lớn là ngón; nắm tay có ánh sáng bù nhẹ để mặt khuất nắng không thành khối tối sẫm; cổ tay KayKit lùi khỏi nắm tay một chút dọc cẳng tay (lòng bàn tay nối dài) và vũ khí một tay thì nắm tay to hơn ~15%, để mép cổ tay áo không trùm lên ngón; tay trái cầm khiên cũng nắm quai khiên kiểu này; tay trái buông cán (đâm giáo) thì lòng nắm được lấp thành nắm đấm kín; màu lấy từ găng của nhân vật (soi cận cảnh: `tests/fist.tscn`, hoặc `CROP=x0,y0,x1,y1` cho `tests/poses.tscn`); vai đặt lệch ra ngoài và thấp xuống nên cẳng tay đi chéo từ mép dưới vào nắm tay thay vì chĩa thẳng vào mắt;
  - camera nghiêng khi chém (~7°) và khi chặt; phím `T` đổi mức nghiêng 100% → 50% → tắt (cho người dễ chóng mặt), hoặc `--cam-tilt 0.5` khi chạy;
  - hình vũ khí: kiếm dài, rìu, kiếm khiên (kiếm và khiên), dao găm dùng model KayKit Adventurers (CC0, cùng bộ với nhân vật, `models/kaykit`, nguồn và giấy phép trong `LICENSE.txt` ở đó), khai báo trong `WeaponModel.KK`; chùy giữ `mace.glb`, giáo và song đao vẫn là voxel. Chỉ đổi hình: sát thương vẫn theo dữ liệu chung. `--voxel-weapons` dùng lại vũ khí voxel cũ;
  - số liệu riêng bản Godot nằm ở `Data.OVERRIDE` (`scripts/data.gd`), không sửa `data/game.json` vì file đó sinh lại từ bản web: rìu giảm tầm (chém / bổ 2,25 → 2,0, đâm 2,3 → 2,05) cho khớp cán ngắn hơn của model KayKit;
  - giáo: tay phải nắm cán cách đuôi một gang (như cầm giáo thật, đuôi cán thò ra sau tay), sát hông (khuất dưới khung), tay trái nắm phía trên cán và luôn trong khung (giữ trong khung bám theo tay trái); tay góc nhìn thứ nhất khi cầm giáo là tay khối riêng (hai đoạn bắp tay + cẳng tay nối ở khuỷu, gập theo IK từ vai cố định dưới sau camera, khuỷu chĩa xuống và ra ngoài nên tay đưa cao thì gập chứ không thành cây sào; theo lớp như tay KayKit: bao cổ tay ngắn rồi tay áo loe về khuỷu, khối khuỷu bo tròn; nắm tay bo tròn) dài đúng tỉ lệ người, màu lấy từ cẳng tay và găng KayKit của chính nhân vật — tay KayKit kiểu chibi quá ngắn cho giáo (vai bị kéo ra trước mặt hoặc hở cổ tay); như các game góc nhìn thứ nhất, tay người chơi tách khỏi model người khác thấy. Bàn tay mặc định (`--hands mitt`, `scripts/mitt_hand.gd`): găng hoạt hình dựng bằng code quanh cán — lòng bàn tay bo tròn, khối bốn ngón liền cuộn ôm cán, ngón cái vòng qua phía ngón trỏ, ít mặt, mặt phẳng low-poly hợp thế giới khối, tối dần về mép khối; cỡ nhỏ gọn (tay một tay còn nhỏ hơn: MITT_1H); luôn ôm khít cán. Lúc giơ tay cao (lấy đà bổ) vai nhô lên, khuỷu chĩa ra ngoài nên cánh tay đi sát mép trên, không vắt chéo giữa màn hình. `--hands quat`: găng hoạt hình bốn ngón liền + ngón cái riêng, lấy từ "LowPoly RPG Characters" của Quaternius (CC0, `models/quat_rpg`) — tư thế gốc nhân vật Rogue nắm dao găm: giữ các tam giác thuộc xương bàn tay (Fist*, Thumb*, phần cẳng tay lấn vào bàn tay), khung nắm theo trục dao gắn ở xương Weapon.R, chuẩn hoá cỡ, dày thêm theo bề dày cho mập, mặt phẳng low-poly, tô màu găng nhân vật; tay trái lật gương. `--hands psx`: bàn tay PSX. Mặc định (`--arms finger`): tay khối hai đoạn + bàn tay PSX kiểu găng hoạt hình low-poly — bốn ngón gom một cụm, mặt phẳng (mỗi tam giác một pháp tuyến), bàn tay to (1,35×), cổ tay áo loe ôm cổ bàn tay. `--arms cube`: tay khối vuông kiểu đồ chơi khối — mỗi tay một khối hộp thẳng từ mép dưới tới bàn tay (không khuỷu, không khớp cổ tay để gãy), vòng cổ tay áo, bàn tay là khối bo tròn màu găng / da ôm ngang cán; tay giơ cao thì khối tay dựng dần xuống mép dưới để không đi sát camera. `--arms finger`: kiểu cũ bên dưới (tay khối hai đoạn + bàn tay có ngón PSX). `--fp-arms all|two|spear|off` (mặc định all: tay khối cho mọi vũ khí, kể cả kiếm khiên, song đao, dao găm — găng giáp KayKit to bè che mất bàn tay có ngón; two: tay khối ở mọi thế cho vũ khí cầm hai tay — giáo, kiếm dài, rìu, chuỳ; lý do: tay KayKit giơ cao thì cẳng tay ngắn chĩa thẳng vào camera, găng giáp to bè thành hai khối tròn che nửa màn hình); `spear` chỉ cho giáo; `all` dùng tay khối cho mọi vũ khí. Đỡ: cán xéo ngang chắn trước mặt (tay phải thấp bên phải, tay trái cao bên trái, mũi chếch lên ra mép trái; hai tay không bắt chéo). Đâm từ vai: hai tay dồn gần nhau trên cán (cầm xa nhau thì hai cánh tay giạng chữ V) nhưng vẫn cách nhau, không chụm một chỗ. Thủ thế mũi thấp vào giữa màn hình; đâm một tay như phóng lao: lấy đà tay trái buông cán giơ ra trước ngắm, tay phải kéo giáo ra sau mép phải (cán chạy từ góc dưới phải vào tâm), ra đòn tay phải phóng cả cây tới còn tay trái kéo về ngực, thu về tay trái nắm lại cán; chém ngang, đập và đâm lao tới vẫn cầm hai tay; đỡ trúng thì gạt cán sang trái rồi về thế đỡ; chém ngang lấy đà mũi vẫn trong khung bên phải rồi quét sang trái; đòn trên là đâm từ vai xuống (tay phải lên cạnh tai sát mép phải, đâm chúc vào tâm);
  - cuối lấy đà và cuối đòn, tay và vũ khí được đi ra khỏi khung hình (chặt kết thúc đi hẳn xuống dưới khung), chỉ giữ trong khung lúc thủ thế và giữa đòn;
  - cảm giác cầm vũ khí:
    - cả thân vặn theo đòn: camera xoay và nghiêng theo pha lấy đà / ra đòn, góc nhìn nới nhẹ lúc chém;
    - tay chạy bằng lò xo: đổi trạng thái không giật, dừng gắt thì quá đà rồi lắng lại; vũ khí nặng (rìu, chuỳ, giáo) vặn nhiều, nảy nhiều, trễ nhiều hơn kiếm, song đao, dao găm;
    - vũ khí xoay trễ theo chuột, đang vung còn trễ mạnh hơn nên kéo chuột làm đường chém cong theo;
    - lúc ra đòn vũ khí đưa gần và sát tâm màn hình;
    - chạm: trúng thì lưỡi giật ngược và rung (cắn vào), quá đà ít; bị đỡ thì bật mạnh và camera giật; chém trượt thì quá đà nhiều;
    - thở khi đứng yên (mạnh hơn khi vừa vận động), nhún hình số 8 và lắc nghiêng theo bước chân;
  - chuyển động ở góc nhìn thứ nhất cho từng trạng thái:
    - né: camera nghiêng theo hướng lướt, tay trễ lại;
    - nhảy: tay trễ theo quán tính, tiếp đất thì khuỵu;
    - choáng: vũ khí rũ xuống, camera chao đảo; bị bật đòn: vũ khí hất ngược, người ngửa ra;
    - hạ gục: camera bám theo đầu đang ngã (một phần, không lật ngửa lên trời), hạ sát đất, màn hình tối dần;
    - skill: Xông tới (khuỵu rồi lao, mở rộng góc nhìn), Lướt chém (khuỵu rồi lướt nghiêng, vũ khí giương sẵn), Chém lốc (vặn người lấy đà rồi quét qua), Thế phản (mũi chĩa thẳng đối thủ), Tường khiên (gồng, khiên chắn giữa), Gồng sắt (tay rực cam);
  - tay cầm vẽ đè lên cảnh (shader ép độ sâu), nên đứng sát tường hay sát đối thủ không bị xuyên / che;
  - mức đồ hoạ Cao / Vừa / Thấp (mặc định Vừa: bỏ SSIL và sương thể tích, card đồ hoạ tích hợp chạy dư 60 khung/giây);
  - tạm dừng bằng Esc.

Số liệu không nhân đôi. `npm run godot:export` (`tools/godot/export.mts`) đọc `content/` và `shared/src`, rồi:
- ghi số liệu ra `data/game.json`;
- chép model và tiếng sang `assets/`.

Muốn sửa số liệu thì sửa như bản web, rồi chạy lại lệnh này.

## Chạy

Cần Godot 4.8 (bản thường, không phải bản .NET) trong PATH với tên `godot`.

```bash
npm run godot:export
```

```bash
godot --path godot
```

Hoặc mở thư mục `godot/` bằng trình chỉnh sửa Godot rồi bấm F5.

| Thao tác | Phím |
|---|---|
| Chém ngang | Chuột trái |
| Đâm | E, hoặc lăn chuột xuống |
| Đập | R, hoặc lăn chuột lên |
| Đỡ | Chuột phải hoặc F |
| Nhử | Q |
| Nhảy | Space |
| Lách | Bấm đúp A hoặc D |
| Skill | V (giữ A hoặc D để chọn hướng) |
| Chạy nhanh | Shift |
| Tạm dừng / menu | Esc |
| Đấu lại khi hết trận | Enter |

## Kiểm tra

Bot đấu bot không cần màn hình: in tỉ lệ thắng, độ dài trận, số sự kiện, và dãy số ngẫu nhiên để so với bản web.

```bash
npm run godot:test -- 20 fort hard
```

Tự đấu rồi chụp ảnh ở các mốc thời gian (giây). Lệnh này mở một cửa sổ trong vài giây.

```bash
godot --path godot -- --auto --shot /tmp/a.png --at 10.5,13,18
```

- Đổi trận bằng `--map arena`, `--mode ffa`, `--char kaykit-rogue`, `--weapon dagger`.
- Chụp menu: chỉ cần `--shot`, bỏ `--auto`.
- Lưới tay cầm góc nhìn thứ nhất: thêm `fp` sau toạ độ camera, ví dụ `godot --path godot res://tests/poses.tscn -- /tmp/fp.png kaykit-knight spear 0 0 fp`. Cột: cuối lấy đà, giữa ra đòn, chạm xong, vung quá đà, đỡ. Biến môi trường `KICK=1` thêm hàng đạp, `WALL=1` đặt tường sát mặt, `HAND=1` chụp nhát tay trái của song đao, `SEQ=over` (hoặc `slash`, `stab`) chụp 10 khung một loại đòn từ lấy đà tới thu về, `SEQ=idle` chụp thủ thế, `MARKS=windup:1,release:.5,...` (đi với `SEQ`) chọn các khung muốn chụp, `TRACE=1` in toạ độ trên màn hình của tay và mũi vũ khí từng khung hình (dòng `TR`) để soi đường đi, `STATES=1` chụp lưới trạng thái (né, lướt, xông tới, chém lốc, thế phản, tường khiên, choáng, bị bật, nhảy, gồng sắt, chết).
- `--skill-at T`: người chơi dùng skill lúc T (nạp đầy khí thế); `--die-at T`: người chơi bị hạ gục lúc T. Dùng cùng `--shot` để chụp.
- `--when parry` (hoặc trạng thái khác): chụp lúc người chơi ở trạng thái đó. `--gfx low|med|high`: mức đồ hoạ.
- Đo thời gian khung: `godot --path godot -- --auto --bench 40` in thời gian khung trung bình / tệ nhất, thời gian card đồ hoạ, và từng khung chậm kèm sự kiện vừa xảy ra.

Chụp tư thế ra đòn của một nhân vật, nhìn từ phía đối thủ. Lưới ảnh: hàng là chém / đâm / đập; cột là giữa lấy đà, cuối lấy đà, giữa ra đòn, cuối ra đòn.

```bash
godot --path godot res://tests/poses.tscn -- /tmp/poses.png kaykit-knight sword .4 -2.4
```

Chụp cú ngã khi bị hạ gục:

```bash
godot --path godot res://tests/death.tscn -- /tmp/death.png kaykit-barbarian over
```

Chụp riêng map:

```bash
godot --path godot res://tests/shot.tscn -- fort /tmp/map.png
```

## Kết quả đo (20 trận bot Khó, Hiệp Sĩ cầm kiếm dài, so với bản web, đo trước khi có skill)

| | Godot | Web |
|---|---|---|
| Độ dài trận, Pháo đài | 97,5 s | 100,1 s |
| Độ dài trận, Đấu trường | 87,9 s | 95,9 s |
| Trúng / đỡ chuẩn / phản đòn mỗi trận (Pháo đài) | 18,9 / 10,9 / 9,2 | 20,9 / 8,6 / 9,2 |

Khung hình: 60 khung/giây (giới hạn bởi đồng bộ màn hình) trên Intel UHD (Raptor Lake), với mọi hiệu ứng ở trên.

## Chưa làm

- Bài học trong phòng tập. Hiện phòng tập chỉ là đánh với bot mà không ai mất máu.
- Phát lại cảnh hạ gục (bản web có).
- Bảng kết quả sau trận.
- Chơi mạng: cần máy chủ Godot không màn hình, hoặc nối với máy chủ Node hiện có.
- Trộn nửa người khi vừa đi vừa ra đòn.
- Đóng gói bản cài: cần tải bộ xuất bản khoảng 1,3 GB.

### Chuyển động đòn góc nhìn thứ nhất (cơ sinh học)
- `tests/motion.tscn` đo từng khung 120 Hz: tốc độ tay / mũi, vận tốc góc lưỡi, gia tốc nhảy vọt, góc lệch cổ tay
  (`godot --headless --path godot res://tests/motion.tscn -- <nhân vật> <vũ khí> <slash|stab|over> [csv]`).
- Khuỷu chọn trên vòng tròn khả dĩ để cẳng tay gần vuông góc cán (cổ tay gần thẳng), thiên về khuỷu thõng xuống, có trễ
  chống nhảy nghiệm; giới hạn khớp cổ tay ~35° (nghiêng cán vừa đủ, mềm dần ở vùng cán gần song song cẳng tay).
- Nhịp đòn: lấy đà khởi động chậm (quán tính), lưỡi trễ sau tay, nén cuối pha không rung; ra đòn tăng tốc tới cực đại
  quanh lúc chạm, cuối pha còn đà chảy sang quá đà; cổ tay trễ rồi quật vượt (chuỗi vai → khuỷu → cổ tay → lưỡi);
  thu về dựng lưỡi trải đều cả pha.
- Thân dẫn: vai tiến / lùi theo thân vặn (xong sớm hơn tay), đòn chặt (kiếm dài, rìu, chùy) lấy đà kiểu vác vai phải (hai tay cạnh vai phải, lưỡi dựng ngược qua vai — không giơ tay trước trán làm cánh tay trái quét ngang mặt), tâm quay nhát chặt sát vai nên tay gập khuỷu, không duỗi thẳng thành hai ống dài; khuỷu vểnh ra ngoài khi tay giơ cao; cầm hai tay vai
  trái xoay tới; tay không đánh phản động tác (không đối xứng gương); camera nghiêng ít hơn.
- Chém / đâm dùng chung nguyên tắc lực với nhát chặt (không đổi tư thế khoá / quỹ đạo): lấy đà nén cuối pha (gồng); ra
  đòn cùng đường cong lực (vận tốc ∝ sin(0,75·π·p): tăng tốc mượt, chạm vẫn còn đà; chém đi theo chiều dài cung, đâm đi
  thẳng một đường); theo đà nối đúng vận tốc cuối đòn rồi giảm dần tới dừng, dừng một nhịp ở điểm cuối, thu về chỉ một
  phần đường, phần còn lại lắng chậm (đâm lắng chậm hơn); lò xo gần tới hạn (không nảy); camera giữ thế theo đà.
- Rìu, chùy (kỹ thuật trượt tay): giơ lên hai tay vẫn cách nhau; bổ / chém xuống tay trên trượt về sát tay dưới trong nửa
  đầu cú đánh, giữ ở đuôi cán tới hết nhát; thu về tay trên nắm lại lên cao.
- Khiên quai da (enarmes): cẳng tay trái luồn qua quai, bàn tay nắm thanh ngang sau khiên; cánh tay giải IK từ vai tới
  tay cầm rồi khiên dựng theo cẳng tay (trục khiên dọc cẳng tay), nên đỡ / húc khiên / thu về khiên và cẳng tay đi như
  một khối. Tường khiên vào thế bằng một cú húc: vai + khuỷu đẩy khiên tới rồi rút về giữ thế.
- Kiếm ngắn (đi với khiên): chém lấy đà nâng kiếm ngang vai phải, kết thúc trước khiên; bổ lấy đà kiếm cạnh tai phải
  rồi chặt theo mặt phẳng qua mắt như kiếm dài (lưỡi nối dài cẳng tay, không gập cổ tay cuối nhát); đâm lấy đà rút về
  sườn, thọc xa hơn. Chém đi theo quãng đường của mũi kiếm nên mũi tăng tốc tới lúc chạm (không vọt giữa nhát).
- Dao găm góc nhìn thứ nhất cầm xuôi kiểu game bắn súng: tay thấp bên phải, lưỡi chếch lên sang trái (cán vắt ngang
  lòng bàn tay, không thẳng hàng cẳng tay); chém vung ngang phải → trái,
  đâm thọc thẳng, bổ chéo từ thái dương xuống.
- Kiếm khiên: thế đỡ nâng khiên cao hơn (che ngực, mép trên vẫn dưới tâm ngắm); nhát bổ một tay tâm quay sát vai, bán
  kính ngắn (khuỷu gập, tay không duỗi dài ra xa); chém / bổ ra đòn 0,17 s thay 0,2 s, phần bớt cộng vào thu về (tổng
  nhịp đòn không đổi).
