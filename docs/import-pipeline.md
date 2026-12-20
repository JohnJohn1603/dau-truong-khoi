# Cổng import tài sản (nhân vật, vũ khí, động tác, skill)

Trạng thái: **bản nháp để thiết kế**. Chưa có code. Các mục đánh dấu **[QUYẾT ĐỊNH]** cần người làm game chốt trước khi hiện thực.

## 1. Mục tiêu và ngoài phạm vi

**Mục tiêu**
- Nhập được model nhân vật, vũ khí, động tác và skill từ nguồn bên ngoài (model free trên mạng) hoặc từ artist sau này, mà không cần sửa code chiến đấu.
- Mỗi tài sản được kiểm tra khi nhập. Lỗi phải báo rõ ràng, không để lỗi lọt vào lúc đang chơi.
- Designer chỉnh được thông số đòn (thời gian, sát thương, hitbox) bằng dữ liệu, không cần sửa code.
- Giữ được giấy phép và nguồn gốc của mọi tài sản.

**Ngoài phạm vi (giai đoạn này)**
- Trình chỉnh sửa trong game.
- Nạp tài sản lúc đang chạy từ nguồn do người chơi tải lên.
- Hệ thống LOD, streaming, nén texture nâng cao.

## 2. Nguyên tắc

1. **Tài sản là dữ liệu, không phải code.** Code chỉ đọc theo quy ước. Thêm một nhân vật mới không được cần sửa `models.js`.
2. **Tách hình khỏi gameplay.** Lưới chỉ phục vụ hiển thị. Hitbox, thời gian đòn và sát thương nằm trong dữ liệu riêng.
3. **Fail sớm.** Kiểm tra toàn bộ lúc build hoặc lúc nhập. Không có tài sản "gần đúng" đi vào game.
4. **Một nguồn sự thật cho quy ước.** Tài liệu này và bộ kiểm tra phải đồng bộ với nhau. Khi đổi quy ước, sửa cả hai.

## 3. Quy ước chung (áp dụng cho mọi tài sản)

| Mục | Quy định |
|---|---|
| Đơn vị | 1 đơn vị = 1 m |
| Trục | Y hướng lên, nhân vật nhìn về phía -Z (khớp với `buildKnight`: "front = -z") |
| Gốc | Giữa bàn chân, mặt đất là y = 0 |
| Định dạng nhập | GLB (GLTF nhị phân). Nguồn khác (FBX, OBJ) phải chuyển trước |
| Đa giác | Nhân vật ≤ **[QUYẾT ĐỊNH: 20 000]** tam giác. Vũ khí ≤ **[QUYẾT ĐỊNH: 3 000]** |
| Texture | Tối đa 1024 px, PNG hoặc JPG. Không dùng texture trên 2048 px |
| Số xương | Nhân vật ≤ **[QUYẾT ĐỊNH: 64]** xương |
| Vật liệu | Tối đa 4 vật liệu mỗi nhân vật |

Lý do chọn con số: web cần tải nhanh và chạy mượt trên máy yếu. Các con số trên là điểm xuất phát, cần đo lại khi có model thật.

## 4. Cấu trúc thư mục tài sản

```
client/assets/
  characters/<ten-nhan-vat>/
    manifest.json
    model.glb          (lưới, vật liệu, khung xương; có thể kèm animation)
  weapons/<ten-vu-khi>/
    manifest.json
    model.glb
  motions/<ten-bo-dong-tac>/
    manifest.json
    clips.glb          (chỉ dùng khi tách clip ra file riêng)
    events.json        (sự kiện trong clip, xem mục 8)
  skills/<ten-skill>.json
```

Tên thư mục chỉ dùng chữ thường, số và dấu gạch ngang.

## 5. Manifest (mỗi tài sản đều có)

Ví dụ cho nhân vật:

```json
{
  "id": "knight-grey",
  "kind": "character",
  "version": 1,
  "name": "Hiệp sĩ xám",
  "source": {
    "url": "https://...",
    "author": "Tên tác giả",
    "license": "CC0-1.0",
    "attribution": ""
  },
  "file": "model.glb",
  "skeleton": "humanoid-v1",
  "bones": { "...": "xem mục 6" },
  "sockets": { "...": "xem mục 7" }
}
```

Quy tắc:
- `license` là bắt buộc. Chỉ nhận **CC0-1.0** hoặc **CC-BY-4.0**. Với CC-BY, `attribution` là bắt buộc và được in trong trang Giới thiệu của game.
- Tài sản có giấy phép "phi thương mại" hoặc không rõ giấy phép thì **không được nhập**. Đây là quy định cứng, không phải khuyến nghị.
- `version` tăng khi đổi nội dung. Mục đích là để biết bản nào đang chạy khi có lỗi.

## 6. Nhân vật và khung xương

### 6.1 Bộ phận bắt buộc

Code chiến đấu hiện đọc các bộ phận sau (xem `buildKnight` trong `client/src/models.js`). Khung xương nhập vào phải ánh xạ được tới đủ các bộ phận này:

| Bộ phận trong code | Vai trò | Ghi chú |
|---|---|---|
| `legL`, `legR` | Hông, điểm xoay chân | Có thể có thêm đầu gối (`shin`) |
| `torso` | Thân, điểm xoay ở eo | Xoay để tránh tay |
| `head` | Đầu, điểm xoay ở cổ | Có thể nghiêng để né |
| `armR`, `armL` | Vai, khuỷu, cổ tay | Chuỗi IK 2 xương |
| `pivot` | Điểm cầm vũ khí chính | Gắn vào tay phải |

### 6.2 Bảng ánh xạ xương

Mỗi model có tên xương khác nhau (Mixamo, Quaternius, Blender...). Manifest phải có bảng ánh xạ từ tên trong file sang vai trò chuẩn:

```json
"bones": {
  "hips": "Hips",
  "torso": "Spine2",
  "head": "Head",
  "shoulder_R": "RightShoulder",
  "upper_arm_R": "RightArm",
  "lower_arm_R": "RightForeArm",
  "hand_R": "RightHand",
  "upper_leg_L": "LeftUpLeg",
  "lower_leg_L": "LeftLeg",
  "foot_L": "LeftFoot"
}
```

Vai trò chuẩn (không đổi tên) là các khóa phía trên. Bộ kiểm tra phải báo lỗi nếu thiếu khóa nào.

### 6.3 Hình dạng (kích thước)

Code IK dùng độ dài cố định `K_DIM.armA = 0.32` và `armB = 0.30`. Model nhập vào phải có độ dài tay gần với giá trị này, sai lệch tối đa **[QUYẾT ĐỊNH: 15%]**. Nếu vượt, bộ kiểm tra báo lỗi và đề nghị tỉ lệ scale. Đây là điểm dễ hỏng nhất khi đổi model.

### 6.4 Màu và giáp

Thông số `SKIN` và `TABARD` hiện mã hóa màu theo phe. Với model nhập vào, màu lấy từ vật liệu trong GLB. Phe được gán bằng một trường trong manifest, không dựa vào mã màu.

## 7. Vũ khí và điểm gắn

### 7.1 Socket

Vũ khí không là một phần của khung xương. Nó gắn vào các socket:

```json
"sockets": {
  "hand_R": { "bone": "hand_R", "offset": [0, -0.05, 0], "rotation": [0, 0, 0] },
  "grip_L": { "local": [0, -0.18, 0] }
}
```

- `hand_R`: nơi tay phải cầm. Tương ứng với `pivot` trong code.
- `grip_L`: điểm tay trái. Hiện code tính theo `(0, -0.18 * K_WPN, 0)` so với tay phải. Vũ khí nhập vào phải khai báo điểm này, nếu không IK tay trái sẽ sai.

### 7.2 Thông số vũ khí

```json
{
  "kind": "weapon",
  "file": "model.glb",
  "length": 1.12,
  "grip_length": 0.4,
  "hitshape": { "type": "capsule", "from": [0, 0, 0], "to": [0, 1.1, 0], "radius": 0.05 },
  "sockets": { "...": "như trên" }
}
```

- `length`: chiều dài tổng, dùng để kiểm tra tỉ lệ với nhân vật.
- `hitshape`: vùng va chạm của lưỡi. Không lấy từ lưới hiển thị.

## 8. Motion (động tác) và sự kiện

Đây là phần **chưa có quyết định**. Hiện tư thế đang do code tính theo thời gian thực (IK, nghiêng người, thở). Có ba hướng:

- **[QUYẾT ĐỊNH A] Chỉ dùng clip:** toàn bộ động tác là clip keyframe, code chỉ phát clip và pha trộn (blend). Dễ cho nghệ sĩ, nhưng phải viết lại phần tư thế.
- **[QUYẾT ĐỊNH B] Clip cho đòn, code cho phần còn lại:** clip cho đòn đánh, skill. Code vẫn điều khiển thở, nghiêng, IK khi cầm vũ khí. Cân bằng nhất, và đề xuất làm trước.
- **[QUYẾT ĐỊNH C] Giữ hoàn toàn code:** không nhận clip. Chỉ nhận model. Chỉ phù hợp nếu không có artist làm động tác.

Đề xuất: **B**.

### 8.1 Khai báo sự kiện

Mỗi clip có file `events.json` đi kèm:

```json
{
  "clip": "slash_h",
  "fps": 60,
  "frames": 36,
  "events": [
    { "frame": 0,  "type": "windup" },
    { "frame": 18, "type": "hitbox_on",  "box": "weapon" },
    { "frame": 24, "type": "hitbox_off", "box": "weapon" },
    { "frame": 24, "type": "cancel_window_open" },
    { "frame": 30, "type": "cancel_window_close" }
  ]
}
```

Loại sự kiện chuẩn: `windup`, `hitbox_on`, `hitbox_off`, `cancel_window_open`, `cancel_window_close`, `invuln_on`, `invuln_off`, `sound`, `vfx`.

Mọi sự kiện có `frame` và `type`. Bộ kiểm tra phải đảm bảo `hitbox_on` có `hitbox_off` tương ứng và không vượt số khung của clip.

## 9. Skill (dữ liệu chiến đấu)

Skill là một bản ghi JSON, không chứa hình học:

```json
{
  "id": "thrust_flurry",
  "kind": "skill",
  "motion": "motions/thrust-set-1",
  "clip": "thrust_fast",
  "input": "double_tap_thrust",
  "frame_data": {
    "startup": 10,
    "active": 4,
    "recovery": 18
  },
  "damage": 14,
  "stamina_cost": 20,
  "parry_type": "thrust",
  "cancels_into": ["slash_h", "thrust_flurry"]
}
```

Quy tắc:
- `frame_data` phải khớp với `events.json` của clip đã trỏ tới. Bộ kiểm tra so hai bên và báo lỗi nếu lệch quá **[QUYẾT ĐỊNH: 1 khung]**.
- `parry_type` khớp với các loại đòn hiện có (đâm xiên, chém ngang, đập thẳng). Loại mới cần đổi code, nên không đặt tự do.
- Designer sửa `damage`, `stamina_cost`, `cancels_into` mà không cần đụng tới clip.

## 10. Bộ kiểm tra khi nhập

Bộ kiểm tra chạy khi build (hoặc qua lệnh riêng). Mỗi lỗi có mã, tên tài sản và lý do. Tối thiểu cần kiểm tra:

| Mã | Kiểm tra |
|---|---|
| `LICENSE_MISSING` | Thiếu hoặc không thuộc danh sách giấy phép cho phép |
| `FORMAT` | File không phải GLB, hoặc không đọc được |
| `BUDGET_TRIS` | Vượt số tam giác |
| `BUDGET_TEX` | Texture quá lớn |
| `BONE_MISSING` | Thiếu khóa trong bảng ánh xạ hoặc tên xương không có trong file |
| `BONE_COUNT` | Vượt số xương tối đa |
| `SCALE` | Tỉ lệ tay vượt sai số cho phép |
| `SOCKET` | Thiếu socket `hand_R` hoặc `grip_L` |
| `EVENT_PAIR` | `hitbox_on` không có `hitbox_off` |
| `EVENT_RANGE` | Sự kiện vượt số khung của clip |
| `FRAMEDATA_MISMATCH` | `frame_data` lệch `events.json` |
| `REF_MISSING` | Skill trỏ tới clip hoặc tài sản không tồn tại |

Lỗi nghiêm trọng làm dừng build. Cảnh báo (ví dụ texture hơi lớn) chỉ in ra.

## 11. Quy trình cho từng vai trò

**Người làm game (bạn):**
1. Chọn model free, kiểm tra giấy phép.
2. Đặt file vào thư mục đúng cấu trúc (mục 4), viết manifest.
3. Chạy bộ kiểm tra, sửa theo lỗi báo ra.
4. Xem thử trong trang preview.

**Artist (sau này):**
1. Đọc tài liệu này và mẫu manifest.
2. Xuất GLB theo quy ước mục 3, đặt đúng tên xương hoặc khai báo bảng ánh xạ.
3. Nộp kèm manifest, chạy bộ kiểm tra trước khi báo xong.

## 12. Những việc cần chốt trước khi hiện thực

1. Chọn phương án động tác: A, B hay C (mục 8). Đề xuất B.
2. Xác nhận các giới hạn số (đa giác, số xương, sai số tỉ lệ). Đây chỉ là con số khởi điểm.
3. Chọn nguồn motion đầu tiên để thử: Mixamo, tự làm trong Blender, hay cả hai.
4. Xác nhận danh sách giấy phép được phép: đề xuất chỉ CC0-1.0 và CC-BY-4.0.
5. Quyết định vũ khí có cần nhiều điểm gắn không (ví dụ cung, khiên) hay chỉ hai tay như hiện tại.

## 13. Tham chiếu code hiện có

Các tên trong tài liệu này lấy từ `client/src/models.js` tại thời điểm viết: `buildKnight`, `buildWeapon`, `buildArm`, `K_DIM`, `K_WPN`, `VM_WPN`, `colBoxes`, `HEAD_BOX`, `TORSO_BOX`. Nếu code đổi, cập nhật lại các mục liên quan.
