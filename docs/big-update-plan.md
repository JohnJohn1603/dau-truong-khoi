# Big update: Kho nhân vật và vũ khí (bản 0.2)

Kế hoạch chi tiết, viết dựa trên code tại commit `bf2149d` (nhánh `main`). Phần thiết kế kỹ thuật (định dạng manifest, mã lỗi của bộ kiểm tra, cách kéo giãn clip) nằm ở [asset-import-plan.md](asset-import-plan.md). Tài liệu này trả lời: **làm gì, ở file nào, theo thứ tự nào, xong thì đo bằng gì.**

---

## 1. Mục tiêu

**Người chơi thấy gì sau bản 0.2**
- Chọn nhân vật và vũ khí từ danh sách (không còn cố định Kiếm/Rìu và một mẫu hiệp sĩ).
- Vũ khí mới có cảm giác khác nhau thật (tốc độ, tầm, sát thương, thể lực), và đều cầm hai tay.
- Nhân vật nhập từ gói miễn phí (KayKit, Quaternius, Kenney) đứng cạnh hiệp sĩ voxel trong cùng phòng 5 người, có chuyển động đòn đánh riêng.
- Mục **Giới thiệu** ghi công tác giả tài sản.

**Người làm game được gì**
- Thêm nhân vật / vũ khí / bộ chuyển động / skill biến thể bằng cách thêm file vào `content/` và chạy `npm run assets`. Không sửa code.
- Sửa số cân bằng trong file JSON, có công cụ đo tỉ lệ thắng giữa các vũ khí trước khi public.
- Push lên `main` là trang game và máy chủ cùng lên bản mới **an toàn**: máy chủ chỉ triển khai khi kiểm tra qua, client cũ vào máy chủ mới thì được báo tải lại.

**Ngoài phạm vi bản 0.2**: loại đòn thứ 4, combo, khiên / vũ khí một tay / vũ khí tầm xa, nhân vật không phải người, tài khoản, ghép trận tự động, nhiều máy chủ.

---

## 2. Hiện trạng code: những chỗ đang chặn việc "chỉ cần import"

Đây là danh sách cụ thể những gì phải đổi. Mỗi mục có giai đoạn xử lý (mục 4).

### 2.1 Lõi `shared/`
| Chỗ | Hiện tại | Vấn đề | Giai đoạn |
|---|---|---|---|
| `shared/src/data.ts` `WeaponId` | `'sword' \| 'axe'` | Kiểu cố định, thêm vũ khí phải sửa code | 1 |
| `shared/src/data.ts` `WEAPONS` | Hằng số viết tay | Phải sinh từ `content/` | 1, 2 |
| `shared/src/data.ts` `Weapon` | Có sẵn 3 trường `slash/stab/over` | Ổn (giữ 3 ô đòn), chỉ thêm `class` (nhóm tư thế) và id dạng chuỗi | 1 |
| `shared/src/ai.ts` | Đọc `f.weapon.slash.range`, thời gian từ `f.atk` | Đã tổng quát, không cần sửa | – |
| `shared/src/sim.ts` | Xét trúng theo `range/arc`, không biết gì về hình | Đúng với quyết định giữ cách xét trúng | – |

### 2.2 Máy chủ `server/`
| Chỗ | Hiện tại | Vấn đề | Giai đoạn |
|---|---|---|---|
| `server.ts` `onMsg` `create/join` | `c.weapon = m.weapon === 'axe' ? 'axe' : 'sword'` | Viết cứng 2 vũ khí | 1 |
| `server.ts` `startRoom` `pickW` | Bot chọn ngẫu nhiên giữa 2 vũ khí | Phải chọn trong danh mục | 1 |
| `server.ts` `FFA_BOTS`, `HUMAN_TABS` | Tên bot và màu áo cố định | Bot cần nhân vật; người chơi cần nhân vật | 5 |
| `protocol.ts` | `weapon: WeaponId`; không có phiên bản | Không chọn được nhân vật; client cũ vào máy chủ mới không bị phát hiện | 8 |
| `headless.ts` | `WEAPONS.sword/axe` | Cần chạy theo danh mục + đo cân bằng | 1, 9 |

### 2.3 Client `client/`
| Chỗ | Hiện tại | Vấn đề | Giai đoạn |
|---|---|---|---|
| `models.js` `buildWeapon(kind)` | `if(kind==='sword') … else …` (rìu) | Hình vũ khí viết cứng | 4 |
| `models.js` `K_DIM`, `EYE_H`, `HEAD_BOX`, `TORSO_BOX`, `bodyClear`, `TWO_B`, `VM_SH` | Số đo của đúng một mẫu hiệp sĩ | Model khác kích thước sẽ sai IK, sai né thân, sai tầm mắt | 3 |
| `models.js` grip tay trái | `(0, -0.18 × K_WPN, 0)` | Phải lấy từ socket vũ khí | 4 |
| `models.js` `SKIN` | Bảng màu theo **mã màu áo** | Phải theo nhân vật + màu phe | 5 |
| `models.js` `setupKnight` / `setupViewmodel` | Luôn `buildKnight` | Cần dựng theo nhân vật của từng người đấu | 5 |
| `index.html` | Nút Kiếm/Rìu viết tay (`data-key="pw"`, `"bw"`), khung xem cũng vậy | Danh sách phải sinh từ danh mục | 1 |
| `config.js` `CFG.pw/bw`, `TABARD` | Giá trị `'sword'/'axe'`, màu theo độ khó | Id chuỗi bất kỳ; lưu `localStorage` phải chịu được id cũ / đã xoá | 1 |
| `match.js` `pickW`, `FFA_BOTS` (đánh tự do 3 người trên máy), `CFG.bw==='axe'?…` | Chọn giữa 2 vũ khí, bot không có nhân vật | Chọn trong danh mục; bot có nhân vật | 1, 5 |
| `match.js` kết quả trận | Ghi `pw/bw` = id vũ khí vào kết quả tester | Giữ id builtin `sword`/`axe` để dữ liệu cũ vẫn đọc được | 1 |
| `net.js` | Gửi `weapon: CFG.pw` | Thêm `character`, `contentVersion` | 8 |
| `preview.js` | Chọn Kiếm/Rìu, 3 bộ giáp | Thành **Xưởng giáp**: chọn mọi nhân vật / vũ khí, hiện số đo | 3, 5 |
| `.claude/kt-test.js` | Bộ đo xuyên thân, chỉ dùng tay | Đưa vào repo thành công cụ chính thức | 3 |

### 2.4 Phát hành
| Chỗ | Hiện tại | Vấn đề | Giai đoạn |
|---|---|---|---|
| `render.yaml` | `autoDeploy: true` theo `shared/**`, `server/**` | Máy chủ lên bản mới kể cả khi CI hỏng | 9 |
| `.github/workflows/deploy.yml` | `typecheck` + `sim` rồi đăng Pages | Chưa kiểm tra tài sản, chưa đo cân bằng, không điều khiển máy chủ | 2, 9 |
| `deploy/oracle/update.sh` | `git pull` + restart | Không kiểm tra trước, ngắt phòng đang chơi không báo | 9 |
| `client/scripts/artifact.mjs` | Chỉ tách `<head>/<body>`; file JS/CSS đăng kèm | GLB cũng phải đăng kèm, cần giới hạn dung lượng | 8 |

### 2.5 Số đo hiện tại (mốc so sánh, đo ở bản model tỉ lệ người thật)
- Mỗi hiệp sĩ: 41 mesh, khoảng 1.080 tam giác. Tạo dáng khoảng **0,4 ms**/hiệp sĩ. Cả khung hình trong trận khoảng **2–3 ms**.
- Bộ đo xuyên thân: tay chạm thân tối đa **3,5 cm**; góc nhìn thứ nhất tay hở cán tối đa **4,7 cm**.
- `npm run sim`: tất định (cùng hạt giống → cùng hash), phòng 5 bot đánh hết trận.

---

## 3. Quyết định đã chốt cho bản 0.2

| # | Quyết định |
|---|---|
| D1 | Giữ cách xét trúng tầm + góc + thời điểm chạm của lõi. |
| D2 | Hình ở client, số gameplay ở `shared/`. Máy chủ chỉ tin `shared/`. |
| D3 | Thời gian tính bằng giây; lõi bước 60 Hz. |
| D4 | Clip chỉ là hình, kéo giãn theo pha của lõi; thiếu clip thì dùng tư thế tự tính. |
| D5 | Giữ phong cách voxel / low-poly; có ngân sách hiệu năng theo phòng 5 người. |
| D6 | Mọi vũ khí bản 0.2 đều cầm hai tay, dùng 3 ô đòn chém / đâm / đập. |
| D7 | Mọi nhân vật được co về cao 1,93 m. Vùng trúng đòn (bán kính 0,42 m) không đổi theo model. |
| D8 | Chỉ nhận CC0-1.0 và CC-BY-4.0. Mixamo chỉ dùng thử trên máy, không đưa vào bản phát hành. |
| D9 | Trang game và máy chủ phải cùng `contentVersion`; lệch thì client được yêu cầu tải lại. |
| D10 | Máy chủ chỉ triển khai sau khi CI qua. |

---

## 4. Các giai đoạn

Quy ước chung cho mọi giai đoạn:
- Làm trên nhánh `big-update`; mỗi giai đoạn là một hoặc vài commit, game chạy được sau mỗi commit.
- "Xong khi" phải đo được. Ba phép đo dùng xuyên suốt: **hash tất định** của `npm run sim`, **bộ đo rig** (xuyên thân, bám cán, ms tạo dáng), **ngân sách** (tam giác, lượt vẽ, dung lượng).
- Ước lượng tính theo ngày làm việc của một người.

### Giai đoạn 0: Chuẩn bị (0,5 ngày)
- Tạo nhánh `big-update`.
- Ghi mốc: hash `npm run sim` cho hạt giống 42 và 7, số đo mục 2.5, ảnh chụp Xưởng giáp 3 bộ giáp × 2 vũ khí.
- Thêm `npm run sim -- --hash` in hash ra một dòng để so tự động.
- **Xong khi**: mốc được lưu trong `docs/baseline-0.1.md`.

### Giai đoạn 1: Danh mục vũ khí thay cho Kiếm/Rìu viết cứng (1,5 ngày)
Mục tiêu: hệ thống chạy với **id vũ khí dạng chuỗi bất kỳ**, nhưng vẫn chỉ có kiếm và rìu, và kết quả trận giống hệt.

- `shared/src/data.ts`
  - `WeaponId = string`. `Weapon` thêm `class: 'sword' | 'axe'` (nhóm tư thế cầm, dùng ở client), `order` (thứ tự hiển thị).
  - `WEAPONS` thành `Record<string, Weapon>` + hàm `weaponById(id)` trả mặc định nếu id lạ; `DEFAULT_WEAPON = 'sword'`.
- `server/src/server.ts`
  - `create/join`: `c.weapon = weaponById(m.weapon).id` (bỏ so sánh `'axe'`).
  - `startRoom`: bot chọn vũ khí bằng `sim.rng` trong danh mục (không dùng `Math.random` để giữ tái lập được khi cần).
- `server/src/protocol.ts`: `weapon: string`.
- `server/src/headless.ts`: lặp qua danh mục thay vì `WEAPONS.sword/axe`.
- Client
  - `index.html`: bỏ các nút vũ khí viết tay; `ui.js` sinh nút từ `WEAPONS` (tên, mô tả ngắn).
  - `config.js`: `CFG.pw/bw` nhận id bất kỳ; khi đọc `localStorage` mà id không còn thì về mặc định.
  - `match.js`, `training.js`, `net.js`, `preview.js`: thay `WEAPONS[CFG.bw==='axe'?'axe':'sword']` bằng `weaponById(...)`.
  - `models.js` `buildWeapon(id)`: tạm thời chọn hình theo `weapon.class`.
- **Xong khi**: hash `npm run sim` bằng mốc; chơi tay đôi, phòng tập, phòng mạng như cũ; thêm thử một vũ khí thứ ba trong code (rồi bỏ) thì menu, phòng mạng và bot đều tự có nó.

### Giai đoạn 2: Thư mục nội dung và bộ kiểm tra (2,5 ngày)
- Thêm thư mục:
  ```
  content/weapons/sword/weapon.stats.json
  content/weapons/axe/weapon.stats.json
  tools/assets/            (Node ESM: index.mjs, check-*.mjs, gen-*.mjs, fixtures/)
  ```
- Phụ thuộc mới (devDependencies ở gốc): `@gltf-transform/core`, `@gltf-transform/functions`, `@gltf-transform/extensions`.
- `npm run assets` (gốc `package.json`):
  1. Đọc mọi `content/**/manifest.json`, `*.stats.json`, `skills/*.json`.
  2. Kiểm tra theo bảng mã lỗi (asset-import-plan mục 6). Giai đoạn này làm: `LICENSE`, `STATS`, `REF`, `GEN_STALE`, khung báo lỗi.
  3. Sinh `shared/src/content.gen.ts` (vũ khí, skill, `CONTENT_VERSION` = hash nội dung) và `client/src/content.gen.js` (danh mục hình, ghi công).
- `npm run assets -- --check`: chạy kiểm tra và so file sinh ra, không ghi; dùng trong CI.
- `shared/src/data.ts` import `WEAPONS` từ `content.gen.ts`.
- CI: thêm `npm run assets -- --check` vào job `check`.
- `tools/assets/fixtures/`: mỗi mã lỗi một mẫu hỏng cố ý; `npm run assets -- --selftest` chạy chúng và kỳ vọng đúng mã lỗi.
- **Xong khi**: hash sim bằng mốc; selftest qua; sửa một con số trong `content/` mà quên chạy `npm run assets` thì CI đỏ với `GEN_STALE`.

### Giai đoạn 3: Giao diện nhân vật, bỏ số đo cố định (2 ngày) **← nền móng phần hình**
- `client/src/rig/`:
  - `rig.js`: định nghĩa `CharacterRig` (bộ phận + `dims`: `hipY, thigh, shin, torsoY, shX, shY, shFwd, neckY, armA, armB, eyeH, eyeZ`, `colBoxes`, `twoHand` (vị trí tay hai tay) ).
  - `builtin-knight.js`: chuyển `buildKnight`, `knightMats`, `buildArm`, `SKIN` vào đây, trả về rig có `dims` = giá trị `K_DIM` hiện tại.
- `models.js`: mọi hàm đang đọc `K_DIM`, `EYE_H`, `HEAD_BOX`, `TORSO_BOX`, `SH_FWD`, `bodyClear`, `TWO_B` chuyển sang đọc `rig.dims` (truyền rig vào `updateKnight`, `shoulderAt`, `setBodyFrame`, `solveArm`, `arcHand`). Biến tạm dùng chung (`_S`, `_D`…) giữ nguyên.
- Tầm mắt người chơi (`main.js`) và vai góc nhìn thứ nhất (`VM_SH`) đọc từ rig của người chơi.
- `client/tools/rig-check.js`: đưa bộ đo từ `.claude/kt-test.js` vào repo (xuyên thân theo hình khối, bám cán, ms tạo dáng, cho mọi chuỗi đòn). Xưởng giáp có nút **Kiểm tra rig** chạy nó và in bảng kết quả.
- **Xong khi**: nhìn không khác bản 0.1; rig-check cho đúng mốc (≤ 3,5 cm, bám cán, 4,7 cm góc nhìn thứ nhất); ms tạo dáng không tăng quá 10%.

### Giai đoạn 4: Nhập vũ khí (2 ngày)
- `content/weapons/<id>/manifest.json` + `model.glb` (asset-import-plan mục 3.2). Kiếm, rìu voxel hiện tại có manifest kiểu `"builtin": "sword"` để dùng chung đường đi.
- Bộ kiểm tra thêm: `FORMAT`, `BUDGET_*`, `STYLE_TEX`, `SOCKET`, `REACH` (vai → `tip` khi duỗi, so với `range`).
- Bộ sinh: tối ưu GLB (`dedup`, `prune`, `weld`, `quantize`), đặt vào `client/public/assets/<hash>.glb`.
- Client `client/src/rig/weapon.js`: `WeaponRig` tải GLB bằng `GLTFLoader` (`three/examples/jsm/loaders/GLTFLoader.js` có trong three 0.128), đặt gốc theo `grip_R`, trả `gripL` và `tip`. Cache theo id.
- `models.js`: tay trái IK vào `gripL` thay `(0,-0.18×K_WPN,0)`; góc nhìn thứ nhất cũng vậy. Tải xong mới hiện (tạm hiện vũ khí voxel theo `class`).
- **Thử với**: kiếm và rìu trong gói KayKit Adventurers.
- **Xong khi**: rig-check với vũ khí nhập đạt mốc; `REACH` bắt được một vũ khí cố ý dài gấp đôi; ngân sách đạt.

### Giai đoạn 5: Nhập nhân vật + chọn nhân vật (4 ngày)
- `content/characters/<id>/manifest.json` + `model.glb` (asset-import-plan mục 3.1). Hiệp sĩ voxel thành `"builtin": "knight"` với 3 biến thể màu hiện có.
- Bộ kiểm tra thêm: `BONE_MAP` (in danh sách tên xương thật trong file), `PROPORTION`, ngân sách xương.
- `tools/assets/presets/`: bảng ánh xạ xương mẫu `kaykit.json`, `quaternius-ual.json`, `mixamo.json`.
- Bộ sinh: đo `dims` từ tư thế gốc sau khi co về 1,93 m; tính `colBoxes` từ xương đầu / ngực + khung bao lưới; ghi vào `client/src/content.gen.js`.
- Client `client/src/rig/gltf-rig.js`:
  - Kiểu **rigid**: gắn mesh vào nhóm theo xương.
  - Kiểu **skinned**: `SkinnedMesh`; các "bộ phận" của rig là xương, `updateKnight` ghi quay vào xương (chân, ngực, đầu); tay dùng IK 2 xương ghi vào xương vai / khuỷu.
  - Tô màu phe vào vật liệu khai báo `tint`.
- Chọn nhân vật:
  - `shared`: `RosterEntry` thêm `character: string` (chỉ để truyền, lõi không dùng).
  - Menu và sảnh phòng mạng: danh sách nhân vật sinh từ danh mục; `CFG.pc` lưu lựa chọn.
  - `server.ts`: `FFA_BOTS` gắn nhân vật; người chơi gửi `character`, máy chủ kiểm tra id.
  - `models.js` `setupKnight`: dựng rig theo `f.character`.
- Xưởng giáp: chọn nhân vật / vũ khí bất kỳ, hiện `dims`, tam giác, lượt vẽ, ms, kết quả rig-check.
- **Thử với**: một nhân vật Kenney Blocky (rigid) trước, rồi Knight KayKit (skinned).
- **Xong khi**: mỗi nhân vật nhập qua rig-check (xuyên thân ≤ 5 cm, bám cán), 3 kiểu ngã + bước gập gối + thở + giật đều chạy; phòng 5 người với 5 nhân vật khác nhau giữ khung hình ≤ 6 ms trên máy hiện tại.
- **Ghi chú khi làm (G5b)**:
  - Skinned không ghi quay vào từng xương. Xương của mỗi vai trò được **chuyển hẳn vào nhóm tương ứng của rig** (cùng khung gốc như lưới khối cứng), nên IK, né thân, thở, giật, ngã không phải viết lại. Xương phụ (cổ, xương vai, ngón, bàn chân) vẫn là con của xương cha nên đi theo.
  - Góc nhìn thứ nhất dựng cả lưới da, rồi thu mọi xương không thuộc cánh tay đó về một điểm ở vai.
  - Kiểm tra rig đo bằng hộp ẩn bọc phần da của từng đoạn tay, vì lưới da không nằm trong nhóm tay.
  - `manifest.preset` lấy bảng xương từ `tools/assets/presets/` (mixamo; kaykit và quaternius-ual **chưa đối chiếu với file thật**).
  - Mẫu thử là `bone-guard` (Vệ Binh, `tools/assets/samples/make-skinned.mjs`), chưa thử với Knight KayKit.
  - Bài học về tỉ lệ: các tư thế hai tay được đặt cho hiệp sĩ dựng sẵn. Nhân vật có tay ngắn (< 0,6 m sau khi co), vai cao, hoặc vai không lệch về trước (`shFwd` = 0) sẽ bị bắp tay trái xuyên ngực khi gồng đâm. Vệ Binh bản đầu bị 8,9 cm; sau khi chỉnh tay dài 0,62 m, hạ vai 4 cm, đưa vai ra trước 4 cm thì còn 3,3–3,6 cm. Model tải về có thể cần giai đoạn sau cho phép **chỉnh bộ tư thế hai tay theo nhân vật**.

### Giai đoạn 6: Lớp clip chuyển động (3 ngày)
- `content/motions/<id>/manifest.json` + `clips.glb` với `marks` (asset-import-plan mục 3.3).
- Bộ kiểm tra thêm: `MOTION_MARKS`, `MOTION_RIG`, `TELEGRAPH` (so hướng mũi vũ khí ở `windEnd` của 3 đòn).
- Client `client/src/rig/motion.js`:
  - Một `AnimationMixer` mỗi nhân vật có clip. Đứng / đi lặp, tốc độ đi theo vận tốc và `strideM`.
  - Clip đòn: thời gian clip được ánh xạ từng đoạn theo `f.state`, `f.t/f.dur` (vào đòn → `0..windEnd`, ra đòn → `windEnd..relEnd`, hồi → `relEnd..end`). Đổi đòn giữa chừng thì chuyển clip có trộn 80 ms.
  - Chết: `die_<killType>` nếu có, không thì 3 kiểu ngã tự tính.
  - Sau clip: IK tay trái vào `gripL`, né thân, thở, giật khi trúng chạy chồng (cộng thêm, có trọng số).
  - Sự kiện `sound` / `vfx` phát qua `effects.js`.
- **Thử với**: KayKit Character Animations trên Knight KayKit; Quaternius UAL trên nhân vật cùng rig.
- **Xong khi**: thời điểm chạm của clip lệch lúc lõi xét trúng ≤ 16 ms; 3 đòn qua `TELEGRAPH`; ms tạo dáng ≤ 0,6 ms/nhân vật; bỏ clip ra thì mọi thứ về tư thế tự tính.

**Đã làm (bản đầu):** clip nằm ngay trong model nhân vật thay vì `content/motions/`. Manifest nhân vật khai báo `"clips"`:
ô của game → tên clip; với đòn là `["tên clip", giây bắt đầu vung, giây vung xong]`, đo bằng tốc độ mũi vũ khí; `"hand"` là xương gắn vũ khí.
- Ô: `idle walk run back strafeL strafeR block hit death dodgeL dodgeR kick`, và `two_* / one_* / dual_*` cho `idle slash stab over`
  (two: kiếm dài, rìu, chùy, giáo; one: kiếm khiên, dao găm; dual: song đao).
- `npm run assets` chỉ giữ clip được khai báo, bỏ kênh không đổi và kênh của xương điều khiển IK, lưu góc quay 16 bit.
  Clip có ngân sách riêng (`clipBytes`: khuyên 300 KB, tối đa 500 KB).
- `client/src/rig/motion.js`: mixer, trộn ~0,1 giây, đòn ánh xạ ba đoạn như trên, đi / chạy / đi lùi / chạy ngang theo vận tốc.
  Vũ khí và vật tay trái gắn vào xương tay. Góc nhìn thứ nhất vẫn tự tính.
- Hiệp Sĩ KayKit dùng 22 clip sẵn trong file của nó. Chưa có: IK tay trái bám cán chồng lên clip, chết theo kiểu đòn, `TELEGRAPH`.
- Năm nhân vật còn lại (Barbarian, Mage, Rogue, Rogue trùm đầu, Skeleton Mage) cùng khung xương, khai báo `"motion": "kaykit-knight"`:
  file của chúng không mang clip, client tải clip từ file của Hiệp Sĩ. Bộ kiểm tra so tên và thứ tự xương với nguồn.
  Cả bộ khai báo cùng `"height"` và `"eye"` để cùng tỉ lệ với clip và cùng tầm mắt ở góc nhìn thứ nhất.
- Đã thử chuyển clip sang hiệp sĩ voxel (tay theo vị trí bàn tay + IK, chân theo hướng xương): đòn đơn giản ổn, đòn phức tạp gãy khớp
  vì tỉ lệ khác xa. Bỏ hướng đó, thay cả 5 nhân vật cũ bằng nhân vật KayKit.

### Giai đoạn 7: Skill bậc 1 (1,5 ngày)
- `content/skills/<id>.json`: bộ số thay cho một ô `slash/stab/over` của một vũ khí (asset-import-plan mục 3.4), kèm `motion` tuỳ chọn.
- Vũ khí trong `weapon.stats.json` khai báo `skills: { over: "heavy-overhead" }` để thay ô mặc định; bộ sinh gộp lại thành `Weapon` hoàn chỉnh trong `content.gen.ts`. Lõi không cần biết khái niệm "skill".
- Bộ kiểm tra: `REF`, khoảng hợp lệ của số, `parryAs` phải bằng ô.
- **Xong khi**: thêm một skill chỉ bằng JSON; bot dùng được; sim tất định.

### Giai đoạn 8: Mạng, phiên bản, phát hành tài sản (2 ngày)
- `protocol.ts`:
  - Thêm `{ t: 'hello'; ver: string }` (client gửi ngay khi mở kết nối) và `{ t: 'outdated'; ver: string }` (máy chủ trả khi lệch `CONTENT_VERSION`).
  - `create/join` thêm `character?: string`; `RosterWire` thêm `character: string`, `weapon: string`.
- `server.ts`: từ chối `create/join` khi chưa `hello` hoặc lệch phiên bản; kiểm tra id nhân vật / vũ khí có trong danh mục.
- `net.js`: gửi `hello`; nhận `outdated` thì hiện "Có bản mới, tải lại trang" kèm nút tải lại.
- Tải lười: khi nhận `start`, tải GLB của các nhân vật / vũ khí trong roster (song song), hiện mẫu voxel trong lúc chờ.
- Trang `/` của máy chủ trả thêm `ver` để kiểm tra nhanh.
- Bản claude.ai: `artifact.mjs` liệt kê GLB cần đăng kèm (chỉ tài sản có `"artifact": true`), báo lỗi nếu tổng > 8 MB.
- **Xong khi**: mở trang cũ (cache) vào máy chủ mới thì thấy thông báo tải lại; phòng 5 người với nhân vật khác nhau thấy đúng nhân vật của nhau; bản claude.ai vẫn chạy với bot.

### Giai đoạn 9: An toàn khi phát hành (2 ngày)
- **Chặn triển khai máy chủ khi CI hỏng**:
  - `render.yaml`: `autoDeploy: false`.
  - CI thêm job `server` (sau `check`): gọi deploy hook của Render (`secrets.RENDER_DEPLOY_HOOK`), rồi đợi trang `/` trả đúng `ver` mới (tối đa vài phút).
  - Job `pages` chạy **sau** job `server`, để trang mới không lên trước máy chủ mới.
  - `deploy/oracle/update.sh`: chạy `npm run typecheck && npm run sim && npm run assets -- --check` trước khi restart.
- **Báo trước khi máy chủ khởi động lại**: `server.ts` bắt `SIGTERM`, gửi `{ t: 'notice', msg: 'Máy chủ đang cập nhật…' }` rồi `ended` cho mọi phòng trước khi thoát.
- **Đo cân bằng**: `npm run balance` (`server/src/balance.ts`):
  - Mỗi cặp vũ khí × 200 trận tay đôi bot Khó (hạt giống cố định), in tỉ lệ thắng, thời gian hạ gục trung bình, số đòn trúng / đỡ / phản.
  - Ghi `docs/balance-latest.md`. CI **cảnh báo** (không chặn) nếu có cặp lệch quá 60/40.
- **Xong khi**: cố ý làm hỏng một file số liệu thì máy chủ không bị triển khai; `npm run balance` chạy dưới 2 phút.

### Giai đoạn 10: Ghi công, tài liệu, mẫu (1 ngày)
- Menu thêm mục **Giới thiệu**: phiên bản, danh sách ghi công sinh từ manifest.
- `README.md`: mục "Thêm nhân vật / vũ khí / chuyển động / skill" từng bước, lệnh, cách đọc lỗi.
- `content/_templates/`: manifest mẫu cho từng loại, có chú thích.
- **Xong khi**: một người chưa đọc code thêm được một vũ khí mới chỉ bằng README.

### Giai đoạn 11: Kiểm thử và phát hành 0.2 (2 ngày)
- Danh sách kiểm thử tay (mục 6.3), thử trên một máy yếu (laptop cũ hoặc giả lập CPU chậm 4× trong DevTools).
- Cập nhật link tester claude.ai, gửi tester; xem trang kết quả.
- Gắn thẻ `v0.2.0`, ghi `CHANGELOG.md`.
- **Xong khi**: đạt "Định nghĩa xong" ở mục 8.

---

## 5. Thứ tự và phụ thuộc

```
G0 ─► G1 ─► G2 ─┬─► G4 ─┐
                │       ├─► G6 ─► G7 ─┐
          G3 ───┴─► G5 ─┘             ├─► G10 ─► G11
                         G8 ──────────┤
                         G9 ──────────┘
```
- G1 và G3 độc lập với nhau (một bên lõi + máy chủ, một bên client hình) → làm song song được.
- G8 cần G5 (có `character`), G9 cần G2 (có `CONTENT_VERSION` và `--check`).
- Có thể **dừng và phát hành giữa chừng** sau G5 (đã có nhập nhân vật và vũ khí) nếu cần: khi đó G8 + G9 phải làm trước khi public.

**Tổng ước lượng: khoảng 24 ngày làm việc (5 tuần)**, chưa tính thời gian chờ chọn tài sản và phản hồi tester.

| G0 | G1 | G2 | G3 | G4 | G5 | G6 | G7 | G8 | G9 | G10 | G11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0,5 | 1,5 | 2,5 | 2 | 2 | 4 | 3 | 1,5 | 2 | 2 | 1 | 2 |

---

## 6. Kiểm thử

### 6.1 Tự động (chạy trong CI)
| Kiểm tra | Lệnh | Chặn phát hành |
|---|---|---|
| Kiểu TypeScript | `npm run typecheck` | Có |
| Tất định + phòng 5 người | `npm run sim` (so hash với mốc khi không đổi số liệu) | Có |
| Tài sản, số liệu, file sinh | `npm run assets -- --check` | Có |
| Bộ kiểm tra tự kiểm | `npm run assets -- --selftest` | Có |
| Cân bằng | `npm run balance` | Không (cảnh báo) |

### 6.2 Bán tự động (trong Xưởng giáp, chạy tay trước khi merge)
- Rig-check cho mọi nhân vật × mọi vũ khí: xuyên thân ≤ 5 cm, bám cán, ms tạo dáng.
- Ảnh chụp 3 bộ giáp builtin so với mốc G0 (không được đổi ngoài ý muốn).

### 6.3 Tay (trước khi phát hành)
- Tay đôi với bot 3 độ khó, mỗi vũ khí; phòng tập phản đòn.
- Phòng mạng 5 cửa sổ: 5 nhân vật khác nhau, có người rời giữa trận (bot thay), có người mở trang cũ (phải thấy thông báo tải lại).
- Đọc đòn: người chưa chơi phân biệt được chém / đâm / đập của mỗi nhân vật nhập trong 1–2 lần thấy.
- Chết theo 3 kiểu đòn, góc nhìn người chơi khi chết.
- Máy yếu: khung hình ổn định trong phòng 5 người.

---

## 7. Rủi ro

| Rủi ro | Dấu hiệu | Cách xử lý |
|---|---|---|
| Rig skinned khó điều khiển bằng IK như rig khối | Tay xoắn, vai méo | Làm rigid trước (G5); skinned dùng xương vai riêng, giới hạn góc xoay |
| Clip làm khó đọc đòn | Tester đỡ sai nhiều hơn bản 0.1 | `TELEGRAPH`; trộn clip với tư thế tự tính; cho phép tắt clip theo nhân vật |
| Máy chủ miễn phí yếu khi 5 người + tải tài sản | Giật, mất kết nối | Tài sản tải từ GitHub Pages, không qua máy chủ; máy chủ chỉ chạy lõi như hiện tại |
| Đổi `WeaponId` làm lệch tất định | Hash sim khác mốc | So hash ở G1, G2 trước khi đi tiếp |
| Kết quả tester cũ ghi `weapon: 'sword'/'axe'` | Trang kết quả lỗi | Id builtin giữ đúng `sword`, `axe` |
| Tài sản tải về có giấy phép không rõ | Không có link / ghi công | `LICENSE` chặn; ghi `retrieved` và link trong manifest |

---

## 8. Định nghĩa "xong" của bản 0.2

- [ ] Thêm một nhân vật, một vũ khí, một bộ clip, một skill **chỉ bằng file trong `content/`**, theo README.
- [ ] Ít nhất 2 nhân vật nhập (1 rigid, 1 skinned) và 2 vũ khí nhập chơi được trong phòng 5 người.
- [ ] `npm run sim` tất định; `npm run assets -- --check` và `--selftest` qua; `npm run balance` không có cặp lệch quá 60/40.
- [ ] Rig-check mọi tổ hợp: xuyên thân ≤ 5 cm, bám cán; tạo dáng ≤ 0,6 ms/nhân vật; khung hình phòng 5 người ≤ 6 ms trên máy dev.
- [ ] Client lệch phiên bản thấy thông báo tải lại; máy chủ không triển khai khi CI hỏng.
- [ ] Mục Giới thiệu có đủ ghi công; mọi tài sản có giấy phép hợp lệ.
- [ ] Bản claude.ai và GitHub Pages đều chạy; link tester đã cập nhật.

---

## 9. Bộ tài sản thử đầu tiên

1. **KayKit – Character Pack: Adventurers** (CC0): Knight (skinned) + kiếm, rìu trong gói → G4, G5.
2. **KayKit – Character Animations** (CC0): clip cho rig KayKit → G6.
3. **Kenney – Blocky Characters** (CC0): nhân vật khối cứng → G5 (rigid).
4. **Quaternius – LowPoly Medieval Weapons** (CC0, cần chuyển sang GLB) → G4, vũ khí thứ 3–4 cho đo cân bằng.
5. **Quaternius – Universal Animation Library** (CC0) → G6 nếu dùng nhân vật cùng rig.

Mở lại trang tải để xác nhận giấy phép trước khi đưa vào `content/`, ghi link và ngày tải vào manifest.
