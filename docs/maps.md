# Dựng map bằng MagicaVoxel

Mỗi map là một thư mục trong `content/maps/<id>/` gồm file `.vox` (lưu từ MagicaVoxel) và `manifest.json`. Lệnh `npm run assets` đọc file `.vox`, kiểm tra, rồi sinh:

- lưới va chạm và chỗ xuất phát cho lõi game (`shared/src/content.gen.ts`);
- file khối cho trang game (`client/public/assets/maps/<id>-<băm>.bin`).

Sửa map xong chỉ cần lưu file `.vox` rồi chạy lại lệnh, va chạm tự đúng theo hình.

Map mẫu: `content/maps/arena` (Đấu trường cổ, sân vuông có cột) và `content/maps/grove` (Rừng thiêng, sân tròn có vật cản đối xứng), `content/maps/keep` (Sân thành, sân hẹp cho tay đôi), `content/maps/fort` (Pháo đài, dựng quanh chỗ cao thấp; dựng bằng script `tools/maps/fort.mjs`). Mở `map.vox` trong MagicaVoxel để xem cách đặt.

## Tạo map mới

1. Tạo thư mục `content/maps/<id>/`. `id` chỉ gồm chữ thường, số và gạch ngang, ví dụ `forest-ring`.
2. Dựng map trong MagicaVoxel, lưu thành `content/maps/<id>/map.vox`.
3. Chép `content/maps/arena/manifest.json` sang, rồi sửa tên, màu và các mục khác.
4. Chạy `npm run assets`. Nếu có lỗi, lệnh in ra dòng **LỖI** kèm cách sửa.
5. Chạy `npm run dev`, chọn map ở mục **Đấu trường** trong menu.

## Quy ước khi dựng

**Hướng và tỉ lệ**
- Trục Z của MagicaVoxel là hướng lên.
- `"voxel"` trong manifest là cạnh một khối, tính bằng mét.
  - Đấu trường cổ dùng `1` (khối to, texture voxel có sẵn).
  - Muốn chi tiết hơn thì dùng `0.5`. Nhân vật cao khoảng 1,9 m, tức khoảng 4 khối 0,5 m.
- Gốc toạ độ (giữa ô lưới của MagicaVoxel) là giữa sân. Nên đặt vùng đánh nhau quanh gốc.

**Sàn**
- Lớp Z thấp nhất là sàn; người đứng trên mặt sàn. Muốn chọn lớp khác thì đặt `"ground"`.
- Ô nào trong vùng đi được mà thiếu sàn, bộ kiểm tra sẽ cảnh báo.

**Va chạm**
- Bất kỳ khối nào nằm từ mặt sàn lên tới ngang đầu (1,9 m) đều chặn người: tường, cột, đá, thùng…
- Khối cao hơn mức đó không chặn: mái, cành cây, cờ treo cao.
- Muốn khối thấp mà đi xuyên được (cỏ cao, bụi hoa), cho màu đó vào `"pass"`.
- Mặc định mọi khối thấp đều chặn như tường. Muốn có chỗ cao thấp thì xem mục dưới.

**Địa hình cao thấp (bệ, bậc thang)** — cần `"voxel": 1`.
- Màu trong `"floor"`: khối đứng lên được, mỗi khối cao 1 m. Chồng hai khối là bệ cao 2 m.
- Màu trong `"slab"`: khối nửa, vẽ nửa dưới, cao 0,5 m. Dùng làm bậc thang. Khối nửa phải nằm trên cùng của chồng.
- Mặt đất của một ô = chồng khối `floor` / `slab` liền nhau tính từ mặt sàn lên. Phía trên phải trống ít nhất 1,9 m, không thì ô đó vẫn là tường.
- Đi bộ bước lên được bậc 0,5 m. Đang nhảy thì lên được bệ cao hơn chỗ đứng 1 m. Bước khỏi mép thì rơi xuống.
- Đứng cao hơn đối thủ từ 0,4 m thì đòn mạnh hơn 10%. Chênh nhau quá 1,1 m thì đòn không chạm.
- Bị Đạp khiên, Xông tới hay đòn đập trúng trên map có bệ thì trượt xa hơn. Văng khỏi chỗ cao từ 0,9 m trở lên lúc đó thì ngã choáng 0,7 s, mất 6 máu. Bệ có vòng bậc thì an toàn hơn, bệ vách đứng thì nguy hiểm hơn.
- Chỗ cao hơn ô bên cạnh quá 1 m thì không lên được từ ô đó. Bộ kiểm tra tính điều này khi xét các chỗ xuất phát có đi tới nhau được không.
- Ví dụ: tế đàn giữa map `grove` (mặt 4×4 cao 1 m, vòng bậc 0,5 m) và bệ giữa map `keep`. Map `fort` có ụ và cầu vách đứng: đứng trên cao lợi hơn nhưng dễ bị hất ngã.

**Tường bao:** luôn dựng tường kín quanh vùng đánh nhau. Thiếu tường thì người chơi bị chặn bởi bức tường vô hình ở mép map, và bộ kiểm tra cảnh báo `MAP_OPEN`.

## Màu đánh dấu (`markers`)

Khối màu đánh dấu không được vẽ thành khối; game đọc nó thành một vật đặc biệt.

| Mục | Ý nghĩa | Bắt buộc |
|---|---|---|
| `spawn` | Chỗ xuất phát. Mỗi cụm khối liền nhau (nhìn từ trên xuống) là một chỗ, người đứng ở tâm cụm. Đặt ngay trên mặt sàn. | Có. Ít nhất **5 chỗ**, vì phòng đông nhất có 5 người. |
| `duel` | Hai chỗ cho trận tay đôi. Thiếu thì tay đôi dùng hai chỗ `spawn` xa nhau nhất. | Không. Nếu có thì đúng 2 chỗ. |
| `torch` | Đuốc: que gỗ, lửa lập loè, ánh sáng cam. Đặt trên đỉnh cột hoặc tường. | Không. Tối đa 16 cái, nên dưới 8 cái vì mỗi đuốc là một nguồn sáng. |

Mọi chỗ xuất phát phải đi tới được nhau, không bị tường vây kín.

Lấy mã màu trong MagicaVoxel: chọn màu ở bảng màu, đọc mã dạng `#rrggbb` ở ô màu, rồi viết **chữ thường** vào manifest.

## Texture (`materials`)

Mặc định mỗi khối có đúng màu đã chọn trong MagicaVoxel, kèm chút vân nhẹ. Muốn dùng texture voxel của game thì gán màu cho texture:

```json
"materials": { "#8b8e92": "cobble", "#cbb27c": "sand" }
```

Texture có sẵn:

| Tên | Hình |
|---|---|
| `grass` | Cỏ: mặt trên xanh, cạnh bên có viền cỏ |
| `sand` | Cát |
| `dirt` | Đất |
| `cobble` | Đá cuội |
| `brick` | Gạch |
| `stone` | Đá |
| `log` | Thân cây |
| `leaves` | Lá |

## Các mục khác trong manifest

| Mục | Ý nghĩa |
|---|---|
| `name` | Tên hiện trong menu. |
| `desc` | Dòng mô tả ngắn dưới tên trong menu (không bắt buộc). |
| `order` | Thứ tự trong menu (nhỏ đứng trước). |
| `sky` | Không khí: `"dusk"` (hoàng hôn, mặc định), `"day"` (trưa nắng), `"mist"` (sương mù, tầm nhìn ~40 m). |
| `plane` | `"meadow"`: đồng cỏ vô tận bao quanh map. `null` (mặc định): không có, chỉ thấy bầu trời phía dưới mép map. |
| `banners` | Cờ treo, ví dụ `{ "at": [x, y, z], "rot": 90, "style": 0 }`. Toạ độ tính bằng mét; `rot` là độ xoay quanh trục đứng; `style` 0 là cờ đỏ, 1 là cờ xanh. |
| `floor`, `slab` | Màu khối đứng lên được (cao 1 m) và khối nửa làm bậc (0,5 m). Xem "Địa hình cao thấp". |
| `source` | Giấy phép như vũ khí và nhân vật. Map tự dựng ghi `"license": "OWN"`. |

## Giới hạn

| Mục | Khuyên | Tối đa |
|---|---|---|
| Khối lộ mặt (khối bị bao kín 6 mặt không tính) | 120 000 | 250 000 |
| Diện tích đi được | — | từ 40 m²; trên 6000 m² có cảnh báo |
| Đuốc | 8 | 16 |
| Xoay model trong cảnh | Không hỗ trợ | Dùng Tool → Rotate ngay trên model |

- Có thể chia map thành nhiều model trong một cảnh MagicaVoxel; vị trí từng model được giữ nguyên.
- Model hoặc lớp bị ẩn (tắt con mắt) thì không được đưa vào game.

## Mã lỗi

| Mã | Nghĩa |
|---|---|
| `MAP_FILE` | Thiếu file `.vox`, file hỏng, hoặc có model bị xoay. |
| `MAP_SPAWN` | Thiếu chỗ xuất phát, chỗ xuất phát bị khối chặn, hoặc bị tường ngăn cách. |
| `MAP_COLOR` | Mã màu sai dạng, hoặc (cảnh báo) màu trong manifest không có khối nào dùng. |
| `MAP_SIZE` | Vùng đi được quá nhỏ (lỗi) hoặc quá rộng (cảnh báo). |
| `MAP_OPEN` | (Cảnh báo) Vùng đi được chạm mép map, hoặc có chỗ thiếu sàn. |
| `MAP_BUDGET` | Quá nhiều khối hoặc quá nhiều đuốc. |
| `MAP_TERRAIN` | Dùng `floor` / `slab` khi `voxel` khác 1. |
