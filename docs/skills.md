# Skill nhân vật (bản nháp thiết kế)

Bản thiết kế, **chưa code**. Viết dựa trên code tại commit `b88f31c`. Mọi con số là điểm xuất phát để thử, sẽ chỉnh sau khi đo (mục 7).

Quyết định đã chốt: **skill gắn với nhân vật, không gắn với vũ khí.** Vũ khí quyết định *cách đánh* (tốc độ, tầm, sát thương). Nhân vật quyết định *lối chơi* (một skill chủ động và một nội tại). Nhờ vậy chỉ phải cân bằng 6 nhân vật, không phải 6 × 3 tổ hợp.

---

## 1. Nguyên tắc

Cái hay của game là **đọc nhau**: đối thủ chém hướng nào, có đang nhử không, và đỡ đúng lúc. Skill phải **thêm một lựa chọn vào màn đọc nhau**, không được bỏ qua nó.

Mọi skill phải qua đủ 4 điều sau:

1. **Có báo trước.** Có tư thế, âm thanh và màu sáng riêng. Skill tấn công phải gồng **≥ 350 ms**, tức phản xạ người (~250 ms) cộng ping (~100 ms). Skill phòng thủ được vào thế nhanh hơn, nhưng phải có lúc thu thế để bị trừng phạt.
2. **Có cách khắc chế bằng thứ người chơi đã có:** chém, đỡ, nhử (Q), lách (nhấn đúp A/D), hoặc skill khác. Không có skill nào "không gì thắng được".
3. **Có giá.** Trả bằng khí thế (mục 2), có khi kèm thể lực.
4. **Không lấy đi quyền điều khiển quá lâu.** Không choáng quá 0,8 s (bằng choáng khi bị phá thế đỡ hiện nay). Không tự nhắm. Không có sát thương không đỡ được.

**Không làm:** bất tử, hồi máu, đánh xa, choáng diện rộng, skill trúng xuyên thế đỡ mà không có cách né.

---

## 2. Hệ thống chung

### 2.1 Phím
- **V** dùng skill. **Space** nhảy: nhảy đúng lúc thì qua được đòn chém ngang (không qua đâm, đập).
- Bấm khi chưa đủ khí thế: có tiếng "tách", thanh khí thế nháy đỏ, không làm gì thêm.

### 2.2 Thanh khí thế (0–100)
Nằm dưới thanh thể lực của mình. Đối thủ cũng thấy thanh khí thế của bạn, để biết lúc nào phải dè chừng.

| Sự kiện | Khí thế |
|---|---|
| Đỡ trúng | +25 |
| Phản đòn trúng | +20 (cộng thêm phần đỡ) |
| Chém trúng | +15 |
| Bị chém trúng | +5 |
| Đầu trận | bắt đầu ở 30 |
| Sang hiệp mới | giữ lại một nửa |

Khí thế không tự hồi theo thời gian. Muốn có phải đánh nhau, không thể đứng chờ.

### 2.3 Giá
- **Skill nhẹ: 50–60.** Đạp khiên, Thế phản, Tường khiên, Chém lốc (50), Xông tới (60).
- **Skill nặng: 65–100.** Gồng sắt (100), Lướt chém (65).

### 2.4 Trạng thái
Mỗi skill là một trạng thái mới của nhân vật trong `shared/src/sim.ts`, chạy giống đòn đánh: gồng → hiệu lực → thu. Trong lúc dùng skill không chém, không đỡ, không lách được, trừ khi skill ghi khác.

---

## 3. Bảy nhân vật

Cả sáu là nhân vật KayKit (CC0) cùng một khung xương, dùng chung clip chuyển động của Hiệp Sĩ (`"motion": "kaykit-knight"`).

### Pháp Sư Xương (`kaykit-skeleton-mage`): phá thủ
**Skill: Đạp khiên** (giá 40)
- Gồng 400 ms, rồi đạp ra trước mặt: tầm 1,8 m, cung 70°.
- Trúng người **đang đỡ** (hoặc đang trong Thế phản / Tường khiên / Gồng sắt): phá thế, họ mất 30 thể lực và khựng 0,5 s.
- Trúng người **không đỡ**: chỉ đẩy lùi 1 m, không gây sát thương.
- Đạp **không phải đòn đánh**, nên không kích hoạt Thế phản và không đỡ được.
- **Thua:** bị chém trúng trong lúc gồng sẽ mất đòn đạp. Đạp trượt thì kẹt 0,35 s.

**Nội tại: Vững tay.** Đỡ đòn tốn ít thể lực hơn 25%.

### Pháp Sư (`kaykit-mage`): phản đòn
**Skill: Thế phản** (giá 50)
- Vào thế 150 ms, giữ thế 0,5 s.
- Bị chém, đâm hoặc đập trong lúc giữ thế: không mất máu, tự phản một nhát nhanh, sát thương bằng 70% đòn thường, hướng theo đòn vừa nhận.
- Hết 0,5 s mà không ai đánh: kẹt 0,4 s thu thế, đó là lúc dễ bị đánh.
- **Thua:** nhử (Q) cho phí thế, Đạp khiên, hoặc đơn giản là chờ.

**Nội tại: Lắt léo.** Nhử (Q) tốn ít thể lực hơn 30%.

### Sát Thủ (`kaykit-rogue-hooded`): áp sát
**Skill: Xông tới** (giá 60)
- Gồng 450 ms (hạ thấp người, giáo/kiếm chĩa thẳng), rồi lao thẳng 4 m trong 0,3 s, cuối đường lao là một nhát đâm.
- Không đổi hướng được sau khi đã lao.
- Trúng: 70% sát thương đòn đâm của vũ khí, đẩy lùi 1,5 m.
- **Thua:** lách ngang, đỡ đúng hướng đâm, hoặc Thế phản. Lao trượt thì kẹt 0,4 s ở cuối đường lao.

**Nội tại: Nhanh chân.** Chạy nhanh hơn 8%.

### Chiến Binh Man (`kaykit-barbarian`): chịu đòn
**Skill: Gồng sắt** (giá 100)
- Kích hoạt 200 ms (nhân vật ánh xám), hiệu lực 1,2 s.
- Trong lúc gồng, đòn của mình **không bị ngắt** khi trúng đòn, nhưng **vẫn mất máu đủ**.
- **Thua:** Đạp khiên phá được, bị đánh liên tiếp vẫn chết, hoặc đối thủ lùi ra khỏi tầm cho hết 1,2 s.

**Nội tại: Dày mình.** Nhận ít sát thương hơn 5%, đi chậm hơn 5%.

### Hiệp Sĩ (`kaykit-knight`): thủ toàn hướng
**Skill: Tường khiên** (giá 50)
- Vào thế 150 ms, giữ thế 1,2 s: đỡ được **mọi hướng**, kể cả sau lưng; đòn bị đỡ bật kẻ tấn công ra 0,65 s.
- Mỗi đòn đỡ trong thế tốn ít thể lực hơn đỡ thường (85%). Không chạy được, chỉ đi chậm.
- Hết thể lực trong thế thì bị phá thế như đỡ thường.
- **Thua:** Đạp khiên, nhử cho cạn thể lực, hoặc chờ hết 1 s.

**Nội tại: Sức bền.** Hồi thể lực nhanh hơn 20%.

### Đạo Tặc (`kaykit-rogue`): cơ động
**Skill: Lướt chém** (giá 65)
- Gồng 250 ms, rồi lướt vòng cung 2,5 m theo hướng A/D đang bấm (mặc định sang phải), vẫn quay mặt vào đối thủ gần nhất.
- Trong 0,8 s sau khi lướt, đòn chém tiếp theo ra nhanh hơn 45%.
- Trong 0,25 s đang lướt, **né được mọi đòn** (lúc gồng 0,25 s trước đó thì chưa).
- **Thua:** đối thủ chờ lướt xong rồi mới ra đòn, hoặc đánh trúng lúc đang gồng.

**Nội tại: Nhẹ người.** Lách (nhấn đúp A/D) tốn ít thể lực hơn 30%.

### Hồn Xương (`kaykit-skeleton-whirl`): đánh vòng
Model Skeleton Warrior của bộ KayKit Skeletons (CC0).

**Skill: Chém lốc** (giá 50)
- Lấy đà 450 ms (vòng tròn bán kính 2,3 m đầy dần dưới chân), rồi xoay một vòng trong 0,35 s, chém **mọi người** trong vòng, mỗi người một lần; thu thế 0,5 s.
- Sát thương bằng 80% đòn chém của vũ khí. Tính như một nhát chém ngang: đỡ, đỡ chuẩn, phản đòn, nhảy qua đều được; đỡ phải quay mặt về phía người xoay.
- Trúng lúc đang lấy đà thì bị ngắt như các skill khác.
- **Thua:** đỡ hoặc nhảy đúng lúc, lùi ra khỏi vòng, hoặc đánh trúng lúc lấy đà.

**Nội tại: Hăng máu.** Nạp khí thế nhanh hơn 25%.

---

### Lối đánh (mục `style` trong manifest nhân vật)
Mỗi nhân vật có một lối đánh: đổi clip vung và nhịp mọi đòn vũ khí.

| Lối | Nhân vật | Clip | Nhịp |
|---|---|---|---|
| Cân bằng | Hiệp Sĩ, Hồn Xương | theo cách cầm vũ khí | như vũ khí |
| Nặng | Chiến Binh Man | chém chéo từ vai, bổ hai tay | lấy đà chậm hơn 7%, sát thương +1% |
| Nhanh | Đạo Tặc, Sát Thủ | đòn một tay gọn | lấy đà nhanh hơn 7%, sát thương −3% |
| Phép | Pháp Sư, Pháp Sư Xương | chém quét hai tay giơ cao | như vũ khí |

## 4. Ai khắc ai

| Skill | Mạnh khi | Thua trước |
|---|---|---|
| Đạp khiên | Đối thủ đỡ, Thế phản, Tường khiên, Gồng sắt | Bất kỳ đòn chém nhanh nào vào lúc gồng |
| Thế phản | Đối thủ chém liều, Xông tới | Nhử, Đạp khiên, chờ |
| Xông tới | Đối thủ đứng yên hoặc đang thu đòn | Lách ngang, đỡ đúng hướng, Thế phản |
| Gồng sắt | Đánh đổi đòn, Thế phản (đổi máu với nhau) | Đạp khiên, lùi ra khỏi tầm |
| Tường khiên | Bị vây trong chế độ 5 người | Đạp khiên, nhử, chờ |
| Lướt chém | Đối thủ xoay chậm, chế độ 5 người | Người đỡ kịp, chém đón |

**Cần theo dõi:**
- **Đạp khiên** khắc tới 4 thứ. Bù lại nó không gây sát thương và thua mọi đòn chém nhanh. Nếu thử thấy quá mạnh, giảm thể lực bị mất (30 → 20) trước, rồi mới tăng thời gian gồng.
- **Tường khiên** trong chế độ 5 người có thể quá mạnh. Có thể chỉnh số riêng cho chế độ này.

---

## 5. Chỗ đặt trong code (khi bắt đầu làm)

| Phần | Chỗ | Việc |
|---|---|---|
| Khai báo skill | `content/characters/*/manifest.json` | Thêm trường `"skill": "<id>"` và `"passive": "<id>"`, chạy `npm run assets` |
| Số liệu skill | File mới `content/skills.json` (hoặc trong `shared/src/data.ts`) | Mọi con số ở mục 3, chỉnh không cần sửa logic |
| Luật | `shared/src/sim.ts` | Thanh khí thế, trạng thái skill, xét trúng của đạp/lao, nội tại |
| Mạng | `shared/src/protocol.ts` | Thêm `skill` vào thao tác `act`. Gói snapshot thêm khí thế và trạng thái skill (`FIELDS`) |
| Bot | `shared/src/ai.ts` | Bot biết dùng skill và biết khắc chế (mục 6) |
| Giao diện | `client/` | Phím V, thanh khí thế, biểu tượng skill, hiệu ứng báo trước, mô tả ở màn chọn nhân vật |

**Chơi mạng:** skill chạy trong mô phỏng chung, máy chủ (hoặc máy chủ phòng) là bên phân xử. Máy khách chỉ đoán trước giống đòn chém hiện nay, không tự quyết kết quả. Hiệu ứng báo trước phải đi kèm trạng thái trong snapshot, để người ping cao vẫn thấy kịp.

---

## 6. Bot

Bot nào cũng phải:
- **Dùng skill** khi đủ khí thế, với xác suất theo độ khó (Dễ: không dùng; Vừa: thỉnh thoảng; Khó: dùng đúng lúc, ví dụ Đạp khiên khi người chơi đang giữ đỡ).
- **Khắc chế skill** của người chơi khi thấy báo trước: lách khi thấy Xông tới, nhử khi thấy Thế phản, lùi khi thấy Gồng sắt. Xác suất phản ứng theo độ khó, giống `parryP` hiện nay.

Nếu bot không biết khắc chế, người chơi sẽ chỉ dùng một skill mạnh nhất để thắng bot, và chế độ chơi với bot mất ý nghĩa.

---

## 7. Thứ tự làm và cách đo

1. **Hệ thống chung:** thanh khí thế, phím V, trạng thái skill rỗng.
2. **Đạp khiên và Thế phản.** Hai skill này tạo vòng khắc chế chính.
3. **Đo:** cho bot Khó đấu nhau vài trăm trận theo từng cặp nhân vật (cùng vũ khí). Mục tiêu là mỗi cặp có tỉ lệ thắng trong khoảng **45–55%**. Sau đó tự chơi và ghi lại mọi lần "thua vì skill mà không biết phải làm gì".
4. Làm 4 skill còn lại, đo lại.
5. Thử trong chế độ 5 người, chỉnh riêng nếu cần.

---

## 8. Câu hỏi còn mở

- Đối thủ có thấy thanh khí thế của mình không? Bản nháp chọn **có**, để đọc nhau công bằng hơn.
- Nội tại có nên tắt trong một chế độ "thuần kỹ năng" không?
- Có cho chỉnh thông số skill trong bảng Esc như các thông số luật hiện nay không, hay chỉ máy chủ chốt?
- Nhân vật mới về sau: mỗi nhân vật một skill riêng, hay cho dùng lại skill có sẵn với nội tại khác?

---

## 9. Bản đầu đã làm (khác bản nháp ở đâu)

Số thật nằm trong `shared/src/data.ts` (`SKILL`, `MOM`, `PASSIVE`); nhân vật nào dùng skill nào ghi ở `content/characters/*/manifest.json` (`"skill"`, `"passive"`). Đo bằng:

```bash
npm run balance -w server -- --n 60
```

Những chỗ đã đổi so với mục 2–3 sau khi cho bot Khó đấu nhau:

| Chỗ | Bản nháp | Bản đầu | Vì sao |
|---|---|---|---|
| Thế phản | giữ 0,5 s, phản 70%, bật kẻ tấn công 0,45 s | giữ 0,4 s, phản 60%, ra đòn phản chậm hơn (×0,5), bật 0,3 s | Kiếm Sư Đỏ thắng 75%: nhát phản gần như chắc trúng. Giờ kẻ bị bật vẫn kịp đỡ nhát phản |
| Thế phản thành công | +25 +20 khí thế | không nạp thêm | nạp lại thì dùng liên tục |
| Tường khiên | tốn gấp đôi thể lực, giữ 1 s | tốn như đỡ thường, giữ 1,2 s, đòn bị đỡ bật kẻ tấn công 0,6 s, ra đòn thẳng được từ thế | Vệ Binh chỉ thắng 28%: thế bị khoá quá lâu mà không được lợi gì |
| Xông tới | sát thương như đòn đâm | 85% đòn đâm | Lính Gác Rơm thắng ~62% |
| Gồng sắt | 1,2 s | 1 s | Lính Khối thắng ~58% |
| Dày mình | +10% máu | nhận ít sát thương hơn 9% | cùng tác dụng, không phải đổi thanh máu |
| Sức bền | thể lực tối đa +15 | hồi thể lực nhanh hơn 20% | không phải đổi thanh thể lực |

Kết quả đo gần nhất (50 trận mỗi cặp, cùng kiếm): Hiệp Sĩ Xám 47%, Kiếm Sư Đỏ 49%, Lính Gác Rơm 62%, Lính Khối 57%, Vệ Binh 42%, Hiệp Sĩ KayKit 46%, trước hai lần giảm cuối cho Xông tới và Gồng sắt. Bot chơi khác người: số này chỉ để bắt chỗ lệch lớn, cảm giác thật phải chơi thử.

Lần đo mới nhất (100 trận mỗi cặp, bot Khó, sau khi thêm lối đánh riêng và chỉnh lại số): nhân vật 47–55% (Hiệp Sĩ 49, Chiến Binh Man 52, Đạo Tặc 48, Sát Thủ 55, Pháp Sư 51, Pháp Sư Xương 47, Hồn Xương 49); vũ khí 48–52% (Kiếm dài 50, Rìu 49, Chùy 52, Giáo 49, Kiếm khiên 51, Song đao 52, Dao găm 49).

**Chưa làm:** Lướt chém chưa tự xoay mặt người chơi về phía đối thủ (người chơi tự xoay chuột); đối thủ thấy thanh khí thế của nhau (câu hỏi mục 8 đang chọn "có").

---

## 10. Vũ khí: kiểu cầm và cơ chế riêng

| Vũ khí | Cầm | Cơ chế riêng |
|---|---|---|
| Kiếm dài | hai tay | tầm xa, đòn nặng hơn kiếm ngắn nhưng vào đòn chậm hơn |
| Kiếm khiên | kiếm ngắn tay phải, khiên tròn tay trái | khiên giơ lên che giữa khi đỡ, đỡ được góc rộng (110°), tốn ít thể lực |
| Song đao | mỗi tay một thanh | bấm đòn lần hai ngay khi nhát đầu chém xong (tới 0,12 s sau khi hồi đòn): đao tay trái chém liên hoàn, vào đòn nhanh gấp đôi. Nhát đầu bị đỡ thì mất nhịp |
| Dao găm | cầm ngược tay phải | đâm trúng sau lưng (kẻ tấn công trong 120° phía sau) là hạ gục ngay; chỉ Tường khiên chặn được |

Hình và tư thế tay trái nằm ở `client/src/rig/holds.js`; luật liên hoàn / đâm lưng ở `shared/src/sim.ts` (`combo`, `BACKSTAB_ANG`).
