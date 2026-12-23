# Bản thử Godot (nhánh `godot-proto`)

Bản thu nhỏ để đánh giá việc chuyển Đấu Trường Khối sang Godot 4.8, làm bản tải về cho Linux và Windows.
Bản web (`client/`, `server/`, `shared/`) không bị đụng tới.

## Có gì

- **Lõi chiến đấu** (`scripts/sim.gd`): chuyển từ `shared/src/sim.ts`. Có:
  - chém, đâm, đập, đổi đòn, nhử;
  - đỡ, đỡ chuẩn, phản đòn khớp loại;
  - lách, nhảy qua chém ngang;
  - địa hình cao thấp: đánh từ trên cao, bị hất ngã khỏi bệ;
  - song đao, dao găm đâm lưng.

  **Chưa có skill nhân vật.**
- **Bot** (`scripts/brain.gd`): chuyển từ `shared/src/ai.ts`, cả phần giữ chỗ cao và tìm bậc leo.
- **Bộ số ngẫu nhiên** (`scripts/rng.gd`): giống hệt bản web. Với cùng hạt giống, hai bên ra cùng một dãy số.
- **Map** (`scripts/world.gd`): dựng từ đúng dữ liệu map của bản web, cùng cách đổ tối góc khối.
  - Thêm bóng mềm, SSAO, SSIL, glow, sương có thể tích, tông màu ACES.
  - Lửa đuốc làm bằng hạt.
- **Nhân vật** (`scripts/fighter_view.gd`):
  - model KayKit, hoạt ảnh theo trạng thái lõi như `client/src/rig/motion.js`;
  - đồ cầm lấy từ chính model.
- **Màn chơi** (`scripts/main.gd`):
  - tay đôi với bot;
  - góc nhìn thứ nhất bằng chính thân nhân vật (đầu ẩn đi); phím T đổi sang góc nhìn sau lưng;
  - bảng máu và thể lực, chữ báo, máu văng, rung camera.

Số liệu không nhân đôi. `npm run godot:export` (`tools/godot/export.mts`) đọc `content/` và `shared/src`, rồi:
- ghi số liệu ra `data/game.json`;
- chép model sang `assets/characters/`.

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
| Chạy nhanh | Shift |
| Đổi góc nhìn | T |
| Độ khó bot | 1 / 2 / 3 |
| Đấu lại | Enter |
| Nhả chuột | Esc |

## Kiểm tra

Bot đấu bot không cần màn hình: in tỉ lệ thắng, độ dài trận, số sự kiện, và dãy số ngẫu nhiên để so với bản web.

```bash
npm run godot:test -- 20 fort hard
```

Tự đấu rồi chụp ảnh ở các mốc thời gian (giây). Lệnh này mở một cửa sổ trong vài giây.

```bash
godot --path godot -- --auto --shot /tmp/a.png --at 10.5,13,18
```

- Thêm `--tp` để chụp góc nhìn sau lưng.
- Thêm `--map arena` để đổi map.

Chụp riêng map:

```bash
godot --path godot res://tests/shot.tscn -- fort /tmp/map.png
```

## Kết quả đo (20 trận bot Khó, Hiệp Sĩ cầm kiếm dài, so với bản web)

| | Godot | Web |
|---|---|---|
| Độ dài trận, Pháo đài | 97,5 s | 100,1 s |
| Độ dài trận, Đấu trường | 87,9 s | 95,9 s |
| Trúng / đỡ chuẩn / phản đòn mỗi trận (Pháo đài) | 18,9 / 10,9 / 9,2 | 20,9 / 8,6 / 9,2 |

Khung hình: 60 khung/giây (giới hạn bởi đồng bộ màn hình) trên Intel UHD (Raptor Lake), với mọi hiệu ứng ở trên.

## Chưa làm

- Skill nhân vật.
- Chế độ tập.
- Menu chọn nhân vật, vũ khí, map. Hiện chỉ đổi được bằng dòng lệnh: `--map`, `--weapon`.
- Âm thanh.
- Chơi mạng.
- Tay cầm riêng cho góc nhìn thứ nhất. Hiện dùng thân nhân vật, nên khi ngẩng hoặc cúi thì tay không theo.
- Trộn nửa người khi vừa đi vừa ra đòn.
- Đóng gói bản cài: cần tải bộ xuất bản khoảng 1,3 GB.
