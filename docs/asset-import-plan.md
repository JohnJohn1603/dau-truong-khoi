# Cổng import tài sản: thiết kế và kế hoạch hiện thực

Trạng thái: **đề xuất, chờ chốt**. Tài liệu này thay cho phần thiết kế trong `import-pipeline.md` (bản nháp cũ), viết lại cho khớp với code hiện tại: lõi chiến đấu ở `shared/`, máy chủ quyết định đòn trúng, client chỉ vẽ.

---

## 1. Năm quyết định nền (đề xuất)

| # | Quyết định | Lý do |
|---|---|---|
| 1 | **Giữ cách xét trúng hiện tại** (tầm + góc quét + thời điểm chạm, trong `shared/src/sim.ts`). Không dùng va chạm lưỡi vũ khí. | Rẻ, tất định, máy chủ chạy được, `npm run sim` đang kiểm tra. Va chạm theo lưới hình thì phụ thuộc animation, khó đồng bộ qua mạng. |
| 2 | **Hình và gameplay tách hẳn.** Hình (GLB, texture, clip) ở client. Số liệu gameplay (thời gian, sát thương, tầm, góc, thể lực) ở `shared/`. | Máy chủ chỉ tin `shared/`. Đổi model không bao giờ đổi được cân bằng game. |
| 3 | **Đơn vị thời gian là giây**, như `WEAPONS` hiện tại. Lõi chạy bước cố định 60 Hz (`TICK`). | Không phải đổi lõi. Clip được kéo giãn theo giây của lõi (mục 5.3). |
| 4 | **Clip chỉ là hình.** Clip đòn đánh được kéo giãn cho khớp pha của lõi (vào đòn → ra đòn → hồi). Clip không quyết định lúc trúng. | Giữ máy chủ là nguồn sự thật. Đổi tốc độ đòn (`atkSpeed`, phản đòn nhanh, đổi đòn) thì clip tự khớp. |
| 5 | **Giữ phong cách voxel**: texture nhỏ, lọc nearest, ít đa giác. Model tải về phải qua bộ kiểm tra phong cách. | Model "thật" từ mạng sẽ lệch hẳn với đấu trường voxel, và nặng khi phòng có 5 người. |

---

## 2. Kiến trúc tổng thể

```
content/                          ← NGUỒN (bạn hoặc artist đặt file vào đây, commit vào git)
  characters/<id>/manifest.json + model.glb
  weapons/<id>/manifest.json + model.glb (+ weapon.stats.json: số liệu gameplay)
  motions/<id>/manifest.json + clips.glb
  skills/<id>.json
          │
          ▼  npm run assets   (tools/assets/*.mjs, chạy bằng Node, dùng thư viện glTF-Transform)
          │   1. đọc manifest + GLB        2. kiểm tra (mục 6)      3. đo kích thước, xương, ngân sách
          │   4. tối ưu GLB (gộp, lượng tử hoá, bỏ dữ liệu thừa)    5. sinh 3 đầu ra:
          ▼
shared/src/content.gen.ts         ← số liệu gameplay đã kiểm tra (vũ khí, skill). Máy chủ + client cùng import.
client/public/assets/<hash>.glb   ← hình đã tối ưu, tên có hash để cache
client/src/content.gen.js         ← danh mục hình: id → file, kích thước đo được, socket, vùng va chạm thân, ghi công
```

- File `*.gen.*` do công cụ sinh, **không sửa tay**, và được commit để CI/máy chủ build không cần chạy lại bước nặng (CI vẫn chạy `npm run assets -- --check` để chắc chúng khớp với `content/`).
- `WEAPONS` trong `shared/src/data.ts` trở thành dữ liệu sinh ra từ `content/weapons/*/weapon.stats.json`. Kiếm và rìu hiện tại là hai mục đầu tiên.

### 2.1 Ở client lúc chạy

```
CharacterRig (giao diện chung)
 ├─ BuiltinKnightRig   ← hiệp sĩ voxel hiện tại (buildKnight), bọc lại theo giao diện mới
 └─ GltfRig            ← model nhập: khớp xương theo bảng ánh xạ, hoặc khối cứng gắn theo xương

updateKnight(rig, fighter, pose, dt)   ← giữ nguyên toàn bộ phần tự tính: IK hai tay, né mũ/thân,
                                          vặn eo, thở, giật khi trúng, 3 kiểu ngã, bước gập gối
MotionLayer (tuỳ chọn)                 ← clip đòn đánh, kéo giãn theo pha của lõi, trộn với phần tự tính
WeaponRig                              ← GLB vũ khí + socket tay phải / tay trái / mũi
```

Giao diện `CharacterRig` chính là những gì `updateKnight` đang dùng: `g`, `legL/legR` (+ `shin`), `torso`, `head`, `armR/armL` (vai, khuỷu, cổ tay), `pivot`, `eyes`, `mats`, `colBoxes`, và **số đo** (thay cho `K_DIM` cố định): chiều cao hông, độ dài đùi/ống chân, vị trí vai, độ dài bắp tay/cẳng tay, tầm mắt.

Bước quan trọng nhất của cả dự án là **bỏ `K_DIM` cố định**: mọi chỗ đang đọc `K_DIM`, `EYE_H`, `HEAD_BOX`, `TORSO_BOX` phải đọc từ số đo của rig. Làm xong bước này thì hiệp sĩ hiện tại và model nhập dùng chung một đường code.

---

## 3. Bốn loại tài sản

### 3.1 Nhân vật (chỉ là hình)

Hai kiểu được nhận:

| Kiểu | Khi nào dùng | Cách chạy |
|---|---|---|
| **Khối cứng theo xương** (rigid) | Model voxel / blocky: mỗi bộ phận là một khối gắn vào một xương | Gắn từng mesh vào nhóm xương tương ứng. Rẻ nhất, hợp phong cách nhất. |
| **Da bọc xương** (skinned) | Model low-poly có skin (KayKit, Quaternius) | `SkinnedMesh` của Three.js, phần tự tính ghi thẳng vào xương. |

```json
{
  "id": "kaykit-knight",
  "kind": "character",
  "version": 1,
  "name": "Hiệp sĩ KayKit",
  "source": { "url": "https://kaylousberg.itch.io/kaykit-adventurers", "author": "Kay Lousberg", "license": "CC0-1.0", "attribution": "", "retrieved": "2026-11-22" },
  "file": "model.glb",
  "rig": "skinned",
  "bones": {
    "hips": "hips", "spine": "spine", "chest": "chest", "head": "head",
    "upperarm_R": "upperarm.r", "lowerarm_R": "lowerarm.r", "hand_R": "hand.r",
    "upperarm_L": "upperarm.l", "lowerarm_L": "lowerarm.l", "hand_L": "hand.l",
    "upperleg_R": "upperleg.r", "lowerleg_R": "lowerleg.r", "foot_R": "foot.r",
    "upperleg_L": "upperleg.l", "lowerleg_L": "lowerleg.l", "foot_L": "foot.l"
  },
  "eye": { "bone": "head", "offset": [0, 0.08, -0.12] },
  "scaleTo": "standard",
  "tint": { "material": "Tabard", "byTeam": true },
  "hide": ["Hat_*"]
}
```

- **Tên xương thật** do bạn điền theo file (bộ kiểm tra liệt kê tên xương có trong GLB để chép). Có sẵn bảng ánh xạ mẫu cho rig KayKit, Quaternius UAL, Mixamo.
- **Số đo tự tính** từ tư thế gốc (bind pose): độ dài tay/chân, vị trí vai, chiều cao hông, tầm mắt. Không bắt bạn khai báo tay.
- **`scaleTo: "standard"`**: model được co giãn về chiều cao chuẩn **1,93 m** (bằng hiệp sĩ hiện tại). Mọi nhân vật cao bằng nhau, nên không ai "trông như đánh xa hơn". Vùng trúng đòn (bán kính 0,42 m) và tầm đánh nằm trong lõi, không phụ thuộc model.
- **Vùng va chạm thân** (cho né tay) tự tính từ xương đầu/ngực và khung bao của lưới, có thể ghi đè trong manifest.
- **Màu phe**: tô lại một vật liệu theo phe (thay cho mã màu `SKIN`/`TABARD`).

### 3.2 Vũ khí (hình + gameplay)

`manifest.json` (hình):
```json
{
  "id": "quaternius-longsword", "kind": "weapon", "version": 1,
  "source": { "...": "như trên" },
  "file": "model.glb",
  "class": "sword",
  "sockets": { "grip_R": [0, 0, 0], "grip_L": [0, -0.17, 0], "tip": [0, 1.12, 0] },
  "forward": "+Y"
}
```

`weapon.stats.json` (gameplay, được chép vào `shared/` và máy chủ dùng):
```json
{
  "id": "longsword", "name": "Kiếm", "blockCost": 1.0, "drainMul": 1.0,
  "attacks": {
    "slash": { "wind": 0.49, "rel": 0.22, "rec": 0.32, "dmg": 28, "range": 2.35, "arc": 110, "cost": 12 },
    "stab":  { "wind": 0.50, "rel": 0.14, "rec": 0.38, "dmg": 33, "range": 2.75, "arc": 14,  "cost": 10 },
    "over":  { "wind": 0.63, "rel": 0.20, "rec": 0.45, "dmg": 40, "range": 2.30, "arc": 30,  "cost": 16, "stun": 0.45 }
  }
}
```

- `grip_R` / `grip_L` thay cho `(0, -0.18 × K_WPN, 0)` đang viết cứng. Tay trái IK vào đúng `grip_L`.
- Bộ kiểm tra **so hình với số**: tầm với hình (vai → mũi vũ khí khi duỗi) phải gần `range` trong khoảng cho phép. Nếu không, game sẽ có "đòn trúng mà lưỡi chưa tới".
- Một hình có thể dùng cho nhiều bộ số và ngược lại (ví dụ 3 mẫu kiếm khác nhau cùng dùng số `longsword`).

### 3.3 Chuyển động (chỉ là hình)

Theo quyết định 4, clip **phải khai báo mốc pha**, công cụ dùng mốc để kéo giãn clip theo thời gian của lõi:

```json
{
  "id": "ual-sword-set", "kind": "motion", "version": 1, "source": { "...": "..." },
  "file": "clips.glb", "rigFrom": "quaternius-ual",
  "clips": {
    "slash": { "clip": "Sword_Slash", "marks": { "windEnd": 0.42, "relEnd": 0.6, "end": 1.0 } },
    "stab":  { "clip": "Sword_Stab",  "marks": { "windEnd": 0.38, "relEnd": 0.52, "end": 0.9 } },
    "over":  { "clip": "Sword_Over",  "marks": { "windEnd": 0.5,  "relEnd": 0.68, "end": 1.1 } },
    "idle":  { "clip": "Idle", "loop": true },
    "walk":  { "clip": "Walk", "loop": true, "strideM": 1.3 },
    "die_over":  { "clip": "Death01" }
  },
  "events": [ { "clip": "slash", "t": 0.45, "type": "sound", "id": "whoosh" } ]
}
```

- `marks` tính bằng giây **trong clip gốc**. Lúc chạy: đoạn `0 → windEnd` được kéo cho bằng `wind` của lõi, `windEnd → relEnd` bằng `rel`, `relEnd → end` bằng `rec`. Đổi đòn hay phản đòn nhanh thì clip tự co theo.
- `events` chỉ dành cho **âm thanh, hiệu ứng, vệt chém**. Không có `hitbox_on/off`: lõi đã quyết định lúc trúng.
- Mọi clip đều **tuỳ chọn**. Thiếu clip nào thì phần tự tính hiện có chạy thay, nên lúc nào game cũng chạy được.
- Sau khi phát clip, phần tự tính vẫn chạy chồng lên: IK tay trái vào `grip_L`, né mũ/thân, thở, giật khi trúng.
- **Góc nhìn thứ nhất**: giai đoạn đầu vẫn dùng tư thế tự tính hiện có. Clip riêng cho góc nhìn thứ nhất để sau.

### 3.4 Skill (chỉ gameplay)

Trong game hiện tại "skill" chính là **ba loại đòn** (chém, đâm, đập) cùng các luật đổi đòn, nhử đòn, phản đòn khớp loại, lách. Kế hoạch chia hai bậc:

- **Bậc 1 (làm trong kế hoạch này): biến thể của 3 loại đòn.** Mỗi vũ khí có đúng 3 ô `slash/stab/over`. Skill là một bộ số khác cho một ô, vẫn đỡ và phản theo loại gốc. Không đổi lõi, không đổi điều khiển, AI vẫn hiểu.
  ```json
  { "id": "heavy-overhead", "kind": "skill", "slot": "over", "parryAs": "over",
    "wind": 0.8, "rel": 0.22, "rec": 0.6, "dmg": 55, "range": 2.3, "arc": 26, "cost": 22, "stun": 0.7,
    "morphable": true, "feintable": true, "motion": "ual-sword-set/over" }
  ```
- **Bậc 2 (làm sau, cần sửa lõi): loại đòn mới.** Ví dụ đòn quét thấp hay combo nhấn đúp. Cần thêm loại vào `AtkType`, luật đỡ/phản, điều khiển, AI và giao thức. Đây là một dự án riêng.

---

## 4. Ngân sách hiệu năng (khởi điểm, đo lại khi có model thật)

Con số dựa trên hiện trạng đã đo: mỗi hiệp sĩ khoảng 1.000 tam giác, 41 mesh, tạo dáng khoảng 0,4 ms, cả khung hình khoảng 2–3 ms.

| Mục | Mỗi nhân vật | Cả phòng 5 người |
|---|---|---|
| Tam giác | ≤ 6.000 (lỗi), ≤ 3.000 (khuyên) | ≤ 25.000 |
| Lượt vẽ (draw call) | ≤ 12 | ≤ 60 |
| Xương | ≤ 40 | |
| Vật liệu | ≤ 4 | |
| Texture | ≤ 256 px, lọc nearest (lớn hơn: cảnh báo, > 1024: lỗi) | |
| Dung lượng GLB sau tối ưu | ≤ 600 KB | |
| Clip mỗi bộ | ≤ 40, ≤ 1,5 MB | |
| Thời gian tạo dáng | ≤ 0,6 ms / nhân vật | ≤ 3 ms |

Vũ khí: ≤ 800 tam giác, 1–2 vật liệu.

Cách đo:
- Bộ kiểm tra đo tĩnh (tam giác, xương, texture, dung lượng).
- **Xưởng giáp** (khung Xem nhân vật, nâng cấp ở giai đoạn 4) hiển thị số đo lúc chạy: tam giác, lượt vẽ, ms tạo dáng, độ xuyên thân. Đây cũng chính là bộ đo xuyên thân đang có ở `.claude/kt-test.js`, đưa vào làm công cụ chính thức.

---

## 5. Lúc chạy: thứ tự tính một khung cho mỗi nhân vật

1. Lõi cho trạng thái: pha đòn, `t/dur`, vận tốc, `flash`, `killType`…
2. `poseFor` cho đích tay (như hiện tại).
3. Nếu có clip: `MotionLayer` lấy tư thế clip theo pha đã kéo giãn, trộn với clip đứng/đi.
4. Phần tự tính chạy chồng: vặn eo, IK hai tay vào `grip_R/grip_L`, né mũ và thân, thở, giật khi trúng.
5. Chết: dùng clip `die_<killType>` nếu có, không thì dùng 3 kiểu ngã tự tính.
6. Ghi ra xương (skinned) hoặc nhóm (rigid/builtin).

---

## 6. Bộ kiểm tra (`npm run assets`)

Mỗi lỗi có **mã, tài sản, lý do, gợi ý sửa**. Lỗi làm dừng build; cảnh báo chỉ in ra.

| Mã | Mức | Kiểm tra |
|---|---|---|
| `LICENSE` | lỗi | Thiếu giấy phép, hoặc không thuộc danh sách cho phép (CC0-1.0, CC-BY-4.0; CC-BY bắt buộc `attribution`) |
| `FORMAT` | lỗi | Không phải GLB, đọc không được, sai trục / đơn vị (lệch > 10× so với chiều cao người) |
| `BUDGET_TRIS` / `BUDGET_DRAW` / `BUDGET_BONES` / `BUDGET_TEX` / `BUDGET_SIZE` | lỗi/cảnh báo | Theo bảng mục 4 |
| `STYLE_TEX` | cảnh báo | Texture lớn hoặc không phải lọc nearest |
| `BONE_MAP` | lỗi | Thiếu vai trò xương bắt buộc, hoặc tên xương không có trong file (in danh sách tên có thật) |
| `PROPORTION` | lỗi | Tỉ lệ tay/chân sau khi co về 1,93 m lệch quá xa người chuẩn (IK không với tới vũ khí) |
| `SOCKET` | lỗi | Vũ khí thiếu `grip_R`, `grip_L` hoặc `tip` |
| `REACH` | cảnh báo | Tầm với hình (vai → mũi) lệch `range` quá 15% |
| `STATS` | lỗi | Số gameplay ngoài khoảng hợp lệ (âm, `wind` < 0,25 s…), thiếu ô đòn |
| `MOTION_MARKS` | lỗi | Clip đòn thiếu `windEnd/relEnd`, mốc sai thứ tự, hoặc vượt độ dài clip |
| `MOTION_RIG` | lỗi | Clip không khớp rig của nhân vật dùng nó |
| `TELEGRAPH` | cảnh báo | Tư thế ở `windEnd` của 3 đòn quá giống nhau (đo hướng mũi vũ khí), người chơi khó đọc đòn |
| `REF` | lỗi | Skill trỏ tới clip hoặc vũ khí không tồn tại |
| `GEN_STALE` | lỗi (CI) | File `*.gen.*` không khớp với `content/` (quên chạy `npm run assets`) |

---

## 7. Mạng và phát hành

- **Giao thức** (`server/src/protocol.ts`): `create/join` gửi thêm `character` (id nhân vật). `RosterWire` mang `character` và `weapon` dạng id. Máy chủ kiểm tra id có trong `content.gen.ts`; id lạ thì dùng mặc định.
- **GitHub Pages**: GLB nằm trong `client/public/assets/` và được Vite chép kèm. Tải lười: chỉ tải model của người có mặt trong phòng.
- **Bản claude.ai** (`client/scripts/artifact.mjs` gộp thành một trang, giới hạn 16 MB): manifest có cờ `"artifact": true` thì tài sản được nhúng vào trang. Tổng phần nhúng ≤ 4 MB, bộ kiểm tra báo lỗi nếu vượt. Mặc định chỉ nhúng hiệp sĩ voxel.
- **Ghi công**: sinh `credits` từ manifest, hiện trong mục **Giới thiệu** mới ở menu (tác giả, nguồn, giấy phép).
- **CI** (`.github/workflows/deploy.yml`): thêm bước `npm run assets -- --check` cạnh `typecheck` và `sim`.

---

## 8. Kế hoạch hiện thực

Mỗi giai đoạn kết thúc ở trạng thái **game chạy bình thường, có commit riêng**, và có tiêu chí "xong" đo được.

### Giai đoạn 0: Chốt quyết định (nửa ngày)
- Chốt 5 quyết định ở mục 1, bảng ngân sách, danh sách giấy phép.
- Chốt có nhận Mixamo không (mục 10). Đề xuất **không** đưa vào bản phát hành.
- **Xong khi**: tài liệu này hết mục "chờ chốt".

### Giai đoạn 1: Tách giao diện nhân vật, bỏ số đo cố định (1–2 ngày) **← nền móng, làm trước**
- Tạo `CharacterRig` và số đo theo rig. Đổi `K_DIM`, `EYE_H`, `HEAD_BOX`, `TORSO_BOX`, `bodyClear`, `TWO_B` sang đọc từ rig. Grip tay trái đọc từ socket của vũ khí.
- Bọc hiệp sĩ voxel hiện tại thành `BuiltinKnightRig`.
- Đưa bộ đo xuyên thân (`.claude/kt-test.js`) vào repo thành `client/tools/rig-check.js`, chạy được trong Xưởng giáp.
- **Xong khi**: nhìn không khác gì bản hiện tại; bộ đo cho cùng kết quả (xuyên thân ≤ 3,5 cm, tay luôn bám cán); khung hình không chậm hơn.

### Giai đoạn 2: Khung nội dung và bộ kiểm tra (2 ngày)
- Tạo `content/`, `tools/assets/` (Node, `@gltf-transform/core` + `@gltf-transform/functions`), lệnh `npm run assets` và `--check`.
- Chuyển kiếm, rìu hiện tại sang `content/weapons/*/weapon.stats.json`. Sinh `shared/src/content.gen.ts`; `WEAPONS` đọc từ đó.
- Viết đủ mã lỗi ở mục 6 cho phần đã có (giấy phép, ngân sách, số gameplay, `GEN_STALE`). Thêm bước CI.
- **Xong khi**: `npm run sim` cho kết quả giống hệt trước (tất định); mỗi mã lỗi có một mẫu hỏng cố ý trong `tools/assets/fixtures/` để chứng minh nó bắt được.

### Giai đoạn 3: Nhập vũ khí (1–2 ngày)
- `WeaponRig` đọc GLB + socket, thay `buildWeapon` cho vũ khí nhập (vũ khí voxel cũ vẫn là mặc định).
- Kiểm tra `SOCKET`, `REACH`. Xưởng giáp chọn được vũ khí nhập.
- **Thử với**: một thanh kiếm và một cây rìu từ gói Quaternius hoặc KayKit (mục 10).
- **Xong khi**: hai tay bám đúng `grip_R/grip_L` ở mọi đòn (bộ đo), góc nhìn thứ nhất đúng, ngân sách đạt.

### Giai đoạn 4: Nhập nhân vật (3–4 ngày)
- `GltfRig` cho hai kiểu rigid và skinned. Bảng ánh xạ xương có sẵn mẫu cho KayKit / Quaternius UAL / Mixamo.
- Tự đo số đo, co về 1,93 m, tự tính vùng va chạm thân, tô màu phe.
- Nâng Xưởng giáp: chọn nhân vật, hiện số đo hiệu năng và độ xuyên thân.
- **Thử với**: trước tiên một nhân vật blocky của Kenney (rigid, hợp phong cách), sau đó hiệp sĩ KayKit (skinned).
- **Xong khi**: bộ đo xuyên thân ≤ 5 cm, tay luôn bám cán, ngân sách đạt, cả 3 kiểu ngã và bước gập gối chạy đúng trên model nhập.

### Giai đoạn 5: Lớp clip chuyển động (3 ngày)
- `MotionLayer` dùng `AnimationMixer`: đứng/đi lặp theo vận tốc, clip đòn kéo giãn theo mốc pha, clip chết theo `killType`, rồi phần tự tính chạy chồng.
- Kiểm tra `MOTION_MARKS`, `MOTION_RIG`, `TELEGRAPH`.
- **Thử với**: bộ clip kiếm của Quaternius UAL trên nhân vật cùng rig, hoặc bộ clip KayKit trên hiệp sĩ KayKit.
- **Xong khi**: thời điểm chạm của clip lệch lúc trúng của lõi ≤ 1 khung (16 ms); 3 đòn qua được `TELEGRAPH`; tạo dáng ≤ 0,6 ms/nhân vật.

### Giai đoạn 6: Skill bậc 1 (1–2 ngày)
- Skill là bộ số cho một ô `slash/stab/over` của vũ khí, nằm trong `content.gen.ts`. Máy chủ và AI dùng như đòn thường.
- **Xong khi**: thêm một skill chỉ bằng file JSON (không sửa code), `npm run sim` vẫn tất định, AI dùng được.

### Giai đoạn 7: Mạng, phát hành, ghi công (1–2 ngày)
- Id nhân vật trong giao thức, máy chủ kiểm tra id, tải lười GLB.
- Cờ `artifact` và giới hạn nhúng cho bản claude.ai.
- Mục **Giới thiệu** với ghi công tự sinh.
- **Xong khi**: phòng 5 người với 5 nhân vật khác nhau chạy ổn; bản claude.ai vẫn ≤ 16 MB và chạy được với bot.

**Tổng ước lượng: khoảng 2,5–3,5 tuần làm việc**, có thể dừng sau giai đoạn nào cũng được vì mỗi giai đoạn tự đứng.

---

## 9. Rủi ro chính

| Rủi ro | Giảm thiểu |
|---|---|
| Model nhập có tỉ lệ tay/chân lạ khiến IK không với tới cán | Co về chiều cao chuẩn, kiểm tra `PROPORTION`, đo bằng bộ xuyên thân |
| Clip làm lệch cảm giác đọc đòn (gameplay chính của game) | Clip kéo theo pha của lõi; kiểm tra `TELEGRAPH`; luôn có đường lui về tư thế tự tính |
| Model tải về lệch phong cách voxel | `STYLE_TEX`, ưu tiên gói blocky / low-poly, ngân sách texture nhỏ |
| Nhiều model trong phòng 5 người làm chậm máy yếu | Ngân sách theo phòng, tải lười, đo trong Xưởng giáp |
| Giấy phép không rõ ràng | Chỉ nhận CC0 / CC-BY, lưu link nguồn và ngày tải trong manifest |

---

## 10. Mẫu miễn phí để thử

Thứ tự khuyên dùng, kèm việc mỗi mẫu giúp kiểm tra:

| Thứ tự | Gói | Giấy phép | Dùng để thử | Ghi chú |
|---|---|---|---|---|
| 1 | **KayKit – Character Pack: Adventurers** (Kay Lousberg) | CC0 | Nhân vật skinned + hơn 25 vũ khí/phụ kiện | Có glTF, đã rig và có animation; low-poly gần với phong cách game. Có Knight, Barbarian… |
| 2 | **KayKit – Character Animations** | CC0 | Clip cho rig KayKit (idle, đi, chết…) | Làm để dùng chung với các nhân vật KayKit |
| 3 | **Quaternius – LowPoly Medieval Weapons** | CC0 | Vũ khí (kiếm, rìu, chùy…) | 22 vũ khí, định dạng FBX/OBJ/Blend → cần chuyển sang GLB (Blender) |
| 4 | **Quaternius – Universal Animation Library (1 và 2)** | CC0 | Clip trên một rig người chung, hơn 120 + 130 clip | Có cả clip chết và di chuyển 8 hướng; bản 2 miễn phí phần lớn, phần còn lại trả phí |
| 5 | **Kenney – Blocky Characters** | CC0 | Nhân vật khối cứng (rigid), hợp phong cách voxel nhất | Cần kiểm tra định dạng trong file tải về; nếu không có GLB thì chuyển bằng Blender |
| (6) | Mixamo (Adobe) | Điều khoản riêng của Adobe, không phải CC | Chỉ để thử retarget trên máy | Dùng trong game được, nhưng không được phân phối file gốc; không khớp quy định "chỉ CC0/CC-BY". Đề xuất không đưa vào bản phát hành. |

Gợi ý bộ thử đầu tiên: **Knight của KayKit Adventurers + kiếm và rìu trong cùng gói** (một gói, một rig, có sẵn vũ khí) cho giai đoạn 3–4, rồi thêm **KayKit Character Animations** cho giai đoạn 5.

Luôn mở trang tải để xác nhận lại giấy phép và phiên bản trước khi đưa vào `content/`, và ghi link + ngày tải vào manifest.
