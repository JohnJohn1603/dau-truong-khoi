# Đấu Trường Khối

Game đấu kiếm sinh tồn góc nhìn thứ nhất, đồ hoạ voxel, chạy trên trình duyệt. Hiện có đấu tay đôi với bot, đánh tự do 3 người (bạn và 2 bot), phòng tập phản đòn, và phòng chơi qua mạng tối đa 5 người (chỗ trống do bot đánh thay). Thắng 3 hiệp trước là thắng trận.

- **Trang game (chơi qua mạng được):** https://johnjohn1603.github.io/dau-truong-khoi/
- **Bản trên claude.ai (chỉ chơi với bot):** https://claude.ai/artifact/5U3VY2e5M5hA5eaqv9Uens
- **Lộ trình phát triển:** https://claude.ai/artifact/5hR5UfkL8GRr3q8JhR6S7j

## Chạy trên máy

Cần Node.js 18 trở lên.

```bash
npm install
npm run dev
```

Mở http://localhost:5173. Game cần chuột và bàn phím.

Các lệnh khác:

| Lệnh | Việc |
|---|---|
| `npm run build` | Build client ra `client/dist/` (bản đưa lên claude.ai, sau này GitHub Pages) |
| `npm run server` | Chạy máy chủ phòng chơi qua mạng ở `ws://localhost:8787` |
| `npm run sim` | Chạy trận mô phỏng trên Node.js (tay đôi và phòng 5 người), không cần trình duyệt, và kiểm tra tính tất định |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cho `shared/` và `server/` |

Khi chạy trên máy, phần lưu kết quả lên kho chung không hoạt động, vì kho này chỉ có trên claude.ai. Nút "Sao chép kết quả" vẫn dùng được.

## Cấu trúc thư mục

```
shared/src/      Lõi chiến đấu dùng chung, TypeScript, không phụ thuộc trình duyệt hay Three.js
  data.ts        Bảng vũ khí, cấu hình bot, thông số chỉnh được, hằng số (bước 60 Hz, giới hạn xoay…)
  sim.ts         Mô phỏng: người đấu, luật vung / đổi đòn / nhử / đỡ / phản đòn / lách / trúng đòn, hiệp và trận
  ai.ts          Bộ não bot 3 mức, tự chọn mục tiêu
  arena.ts       Va chạm với tường và cột
  rng.ts         Số ngẫu nhiên có hạt giống (cùng hạt giống → cùng kết quả)
client/          Dự án Vite: trang game chạy trên trình duyệt
  index.html     Khung trang: HUD, menu, phòng tập, màn hình cuối trận, trang kết quả
  src/core.js    Cầu nối tới lõi chiến đấu (một Sim duy nhất)
  src/effects.js Âm thanh, hạt, HUD, và xử lý sự kiện từ lõi (trúng, đỡ, phản đòn…)
  src/…          Cảnh, mô hình hiệp sĩ, điều khiển, luồng trận, phòng tập, kết quả tester, menu, vòng lặp
server/src/      Phần chạy trên Node.js; hiện có headless.ts để chạy trận không cần trình duyệt
```

Lõi chiến đấu không tự vẽ hay phát âm thanh. Nó chỉ báo ra **sự kiện** (`swing`, `hit`, `counter`, `perfect`, `dodge`, `roundEnd`…), và client quyết định hiển thị thế nào. Máy chủ ở bước 3 sẽ chạy đúng lõi này và gửi các sự kiện đó cho người chơi.

Muốn chỉnh cân bằng thì sửa `WEAPONS` (thời gian vung, sát thương, tầm đánh, thể lực) và `BOT_CFG` (độ khó bot) trong `shared/src/data.ts`.

## Chơi qua mạng (thử trên máy)

1. Mở hai terminal trong thư mục dự án. Một bên chạy `npm run server`, bên kia chạy `npm run dev`.
2. Mở http://localhost:5173 ở 2–5 cửa sổ trình duyệt, nhập tên khác nhau.
3. Cửa sổ thứ nhất: **Chơi qua mạng**, rồi **Tạo phòng**. Các cửa sổ khác mở **Chơi qua mạng** là thấy phòng trong danh sách, bấm **Vào**. (Phòng qua máy chủ và vào bằng mã nằm trong mục "Chơi khác mạng, cách khác".)
4. Chủ phòng chọn để trống hay cho bot lấp chỗ, chọn độ khó bot rồi bấm **Bắt đầu**. Ai rời giữa trận thì bot điều khiển thay người đó.

### Chơi gần nhau (cùng wifi)

**Tạo phòng** chạy phòng chơi ngay trong trình duyệt của người tạo phòng (cùng đoạn code với máy chủ, `shared/src/rooms.ts`). Người vào nối thẳng tới máy đó bằng WebRTC (`client/src/p2p.js`), nên cùng wifi thì ping chỉ vài ms.
- Người cùng wifi tự thấy phòng, không cần mã (kiểu chơi LAN): máy chủ gom phòng theo địa chỉ Internet đi ra (mọi máy sau cùng cục wifi chung một địa chỉ IPv4, IPv6 thì chung 64 bit đầu) và đẩy danh sách mỗi khi phòng mở, đầy, vào trận hay đóng. Nhà mạng dùng chung địa chỉ cho nhiều nhà (CGNAT) thì có thể thấy cả phòng của người lạ cùng nhà mạng; khi đó sảnh ghi "Nối thẳng · qua Internet" thay vì "cùng mạng".
- Máy chủ vẫn cần lúc đầu, nhưng chỉ để cấp mã, liệt kê phòng và giới thiệu hai bên (vài KB). Sau đó dữ liệu trận đi thẳng giữa hai máy. Khác mạng thì trình duyệt thử nối thẳng qua Internet nhờ máy STUN công cộng (Google, Cloudflare).
- Không nối thẳng được trong 8 giây (wifi quán cà phê / trường học hay chặn các máy nói chuyện với nhau, mạng di động) thì gói tin đi vòng qua máy chủ. Sảnh chờ ghi rõ đang đi đường nào.
- Người tạo phòng phải giữ tab game mở và ở trước: trình duyệt làm chậm tab ẩn, trận của mọi người sẽ đứng theo.

Muốn bạn bè ở máy khác vào được thì máy chủ phải đặt trên mạng: xem mục Triển khai. Link claude.ai không kết nối được tới máy chủ ngoài, nên ở đó chỉ chơi được với bot.

Cách máy chủ giữ công bằng:
- Máy chủ quyết định mọi thứ. Người chơi chỉ gửi thao tác.
- Thao tác phòng thủ (đỡ, phản đòn, lách) được lùi thời điểm theo độ trễ của người bấm, tối đa 150 ms. Đòn trúng người chơi thật cũng được xét muộn đúng chừng ấy để những thao tác đó kịp tính.
- Máy của bạn tự dự đoán chuyển động và đòn của chính bạn, nên thấy ngay, rồi khớp lại theo máy chủ. Người khác hiển thị chậm 100 ms, nội suy giữa các ảnh chụp trạng thái (20 lần/giây).

## Triển khai (0 đồng)

- **Trang game:** mỗi lần push lên `main`, GitHub Actions (`.github/workflows/deploy.yml`) kiểm tra kiểu, chạy trận mô phỏng (có phòng 5 người), rồi build và đăng lên GitHub Pages. Địa chỉ máy chủ được gắn vào bản build từ biến repo `SERVER_URL`.
- **Máy chủ phòng, hiện tại: Render gói miễn phí, vùng Singapore** (`render.yaml`, không cần thẻ). Trên Render chọn **New → Blueprint**, chọn repo này; mỗi lần push lên `main` Render tự triển khai lại. Máy chủ ngủ sau khoảng 15 phút không ai chơi; khi có người bấm Tạo phòng hoặc Vào phòng, trang game tự đánh thức máy chủ (mất khoảng 30–60 giây) rồi mới kết nối.
- **Máy chủ phòng, khi Oracle có chỗ:** máy ảo Oracle Cloud Always Free ở Singapore, không ngủ. Caddy và tên miền DuckDNS (`bw-arena.duckdns.org`) lo phần `wss://`. Cách cài từng bước và các nguyên tắc để không phát sinh chi phí: [deploy/oracle/README.md](deploy/oracle/README.md). Chuyển sang Oracle chỉ cần đổi biến `SERVER_URL`.

Trang `https://<tên-miền>/` cho biết số phòng và số người đang chơi.

## Điều khiển

| Phím | Hành động |
|---|---|
| Chuột trái | Chém ngang |
| Cuộn lên / R | Đập thẳng |
| Cuộn xuống / E | Đâm xiên |
| Chuột phải / F (giữ) | Đỡ |
| Bấm đúng nút của đòn đối thủ ngay trước khi chạm | Phản đòn khớp loại |
| Đang vung, bấm nút đòn khác | Đổi đòn giữa chừng |
| Q | Nhử đòn |
| W A S D, Shift | Di chuyển, chạy |
| Nhấn đúp A / D | Lách trái / phải |
| Esc | Tạm dừng, chỉnh thông số |
| M | Bật/tắt âm thanh |

## Cơ chế chiến đấu

Có ba tầng phòng thủ:

1. **Đỡ thường** (giữ chuột phải): đỡ được mọi đòn, nhưng tốn thể lực. Hết thể lực là vỡ thế.
2. **Đỡ chuẩn**: bấm đỡ trong khoảng 200 ms trước khi đòn chạm. Không tốn thể lực, nhưng không được phản đòn nhanh.
3. **Phản đòn khớp loại**: bấm đúng loại đòn đối thủ đang ra, trong khoảng 250 ms trước khi chạm. Đối thủ bị bật đòn và đòn của bạn ra rất nhanh. Bấm sai loại thì ăn đòn.

Thời gian từ lúc vung tới lúc chạm (kiếm / rìu):

| Đòn | Kiếm | Rìu |
|---|---|---|
| Đâm xiên | 0,55 giây | 0,60 giây |
| Chém ngang | 0,60 giây | 0,70 giây |
| Đập thẳng | 0,75 giây | 0,86 giây |

Bot có ba mức:
- **Dễ**: chỉ chém.
- **Vừa**: biết đỡ, đôi khi phản đòn.
- **Khó**: phản đòn, nhử đòn, đổi đòn và lách.

Các thông số chính (khoảng đỡ, khoảng phản đòn, tốc độ đòn, sát thương, hồi thể lực, phản xạ bot) chỉnh trực tiếp trong game, bằng bảng mở bằng phím Esc.

## Dành cho tester

- **Phòng tập phản đòn**: tập riêng từng loại đòn. Sau mỗi lần thử, game báo đúng hay sai loại, và bấm sớm hay muộn bao nhiêu ms.
- **Cuối mỗi trận**: trả lời câu hỏi "Muốn đánh thêm trận nữa không?" và ghi góp ý.
- **Người cùng tổ chức claude.ai**: kết quả tự lưu.
- **Người ngoài tổ chức**: bấm "Sao chép kết quả" rồi gửi qua nhóm chat. Người làm game dán vào mục "Kết quả tester" để gộp số liệu.

## Trạng thái

- Giai đoạn 1 (chiến đấu 1v1 với bot): đang chơi thử để xét cổng.
- Giai đoạn 3a (phòng 3 người đánh tự do qua mạng): đã xong bước 1 (lõi cho N người, 60 Hz, giả lập ping) và bước 2 (Vite + TypeScript, `shared/` `client/` `server/`). Bước 3 (máy chủ phòng, `server/src/server.ts`) đã chạy được, phòng nâng lên tối đa 5 người. Bước tiếp theo là đưa lên Oracle Always Free.
- Client vẫn viết bằng JavaScript (module ES). Phần dùng chung với máy chủ đã là TypeScript; client sẽ chuyển dần sang TypeScript.
