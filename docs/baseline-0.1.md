# Mốc đo trước big update 0.2

Đo trên nhánh `big-update` ngay sau khi tách khỏi `main` tại `bf2149d` (chưa đổi luật hay số liệu). Mọi giai đoạn sau so với các con số này.

## Tất định (`npm run sim:hash`)

```
HASH {"s42":1247788516,"s7":-272263548,"room5":801503193,"ticks":[8141,7412,10957]}
```

- `s42`, `s7`: tay đôi tự do 3 người (người chơi đứng yên + 2 bot Khó), hạt giống 42 và 7.
- `room5`: phòng 5 bot dựng bằng `setupRoom`, hạt giống 5.
- Đổi cấu trúc code (đổi tên, tách file, đổi kiểu `WeaponId`) thì dòng này **phải giữ nguyên**. Chỉ được đổi khi cố ý đổi luật hoặc số liệu, và khi đó ghi mốc mới vào đây.

## Hình và chuyển động (khung Xem nhân vật, bộ đo `.claude/kt-test.js`)

| Đo | Kiếm | Rìu |
|---|---|---|
| Tay chạm thân lớn nhất (mọi đòn, mọi chuỗi đòn) | 3,5 cm (`Lup>torso`, gồng đâm) | 4,0 cm (`Lup>torso`, gồng đâm) |
| Tay hụt cán lớn nhất (bot) | 0 | 0 |
| Tay hụt cán góc nhìn thứ nhất (đo trước đó) | 4,7 cm | 4,7 cm |

## Hiệu năng (trình duyệt trong app, `npm run dev`)

| Đo | Giá trị |
|---|---|
| Một khung hình trong trận, tay đôi (mô phỏng + vẽ) | 1,9 ms |
| Một khung hình, đánh tự do 3 người | chưa đo (lần đo G0 ghi 1,45 ms nhưng đặt nhầm tên chế độ nên thực ra vẫn là tay đôi) |
| `updateKnight` một hiệp sĩ | 0,24 ms |
| Hiệp sĩ: số mesh / tam giác | 43 / 1.080 |

Các số hiệu năng dao động ±20% giữa các lần đo; so sánh theo xu hướng, không theo từng phần trăm.

## Ghi chú đo (cập nhật ở giai đoạn 3)

- Bộ đo giờ nằm trong repo: Xưởng giáp → **Kiểm tra rig** (`client/src/dev/rig-check.js`). Nhịp thở và hướng giật khi trúng đòn có yếu tố ngẫu nhiên, nên độ chạm thân dao động khoảng 3,5–4,1 cm giữa các lần chạy với cùng code.
- Muốn biết một thay đổi có làm đổi hình hay không, so **dấu vân tay tư thế** với bộ sinh số ngẫu nhiên cố định (cùng chuỗi đòn, so vị trí tay / thân / đầu từng khung). Giai đoạn 3 cho dấu vân tay giống hệt code trước khi tách: `sword:-1419623298/715 axe:933077271/715`. Chạy trên **trang vừa tải lại**: danh sách ứng viên vặn eo / gập khuỷu được sắp xếp tại chỗ và giữ thứ tự giữa các lần chạy, nên lần chạy thứ hai trên cùng trang có thể khác (khi hai ứng viên bằng điểm). Giai đoạn 4 vẫn cho đúng giá trị này với kiếm và rìu dựng sẵn.
- Hiệu năng phụ thuộc tải máy lúc đo: so code cũ và mới **liền nhau trong cùng phiên**, lấy trung vị nhiều lần đo. Ở giai đoạn 3: khung hình 2,8–3,3 ms và tạo dáng 0,52–0,64 ms (code mới) so với 3,1–3,2 ms và 0,58–0,66 ms (code cũ).
