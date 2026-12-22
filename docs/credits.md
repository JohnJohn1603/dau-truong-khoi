# Nguồn tài nguyên bên ngoài

Danh sách model, map, vũ khí lấy từ ngoài được sinh tự động vào `CREDITS` (`client/src/content.gen.js`) từ mục `source` của từng manifest.

## Âm thanh (`client/public/assets/sfx/`)

Tất cả là CC0 (miễn bản quyền, không bắt buộc ghi tên). Các file đã được cắt khoảng lặng đầu, chuẩn hoá âm lượng, chuyển sang mp3 mono 64 kbps.

| File trong game | Nguồn | Tác giả | Trang |
|---|---|---|---|
| `swing*`, `swingH*` | 20 Sword Sound Effects (Attacks and Clashes): sword.1/3/4/5/6 | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes |
| `clash*` | cùng gói: sword_clash.2/4/5/8 | StarNinjas | như trên |
| `block*`, `thud*` | Metal Impact Sounds: clink1/2/3, thud2/3 | (OpenGameArt) | https://opengameart.org/content/metal-impact-sounds |
| `hit*`, `break1`, `cloth*`, `step*` | RPG Audio (bản trên OpenGameArt): chop, knifeSlice2, metalPot1, cloth1/3, footstep00–08 | Kenney | https://kenney.nl/assets/rpg-audio · https://opengameart.org/content/50-rpg-sound-effects |

Thiếu file nào (hoặc trình duyệt không giải mã được mp3) thì game tự dùng lại tiếng tạo bằng code.
