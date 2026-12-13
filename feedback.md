Nhìn vào màn hình gameplay hiện tại, đứng dưới góc độ **Master Game UI/UX** kết hợp với một **người chơi khó tính**, trải nghiệm thị giác đang gặp tình trạng **"xung đột phong cách" (Style Clash)** và **"rối loạn phân cấp thông tin" (Visual Hierarchy Collapse)**.

Cảm giác đầu tiên khi vào game là: *"Tại sao nhân vật nhỏ xíu như kiến mà mấy cái nút bấm lại to như gạch thẻ? Và đây là bãi đá xám xịt thời tiền sử hay là vùng tuyết?"*

Dưới đây là phân tích chi tiết từng "bệnh", nguyên nhân kỹ thuật đằng sau nó và giải pháp triệt để để nâng tầm giao diện game của bạn.

---

### 1. Tổng quan không gian: "Bãi đá xám xịt" chứ không phải "Vùng tuyết"

* **Phản hồi của người chơi:** Nhìn nền đất loang lổ màu xanh xám đậm, thêm mấy vệt nâu cam như rỉ sét/côn trùng, hoàn toàn không có cảm giác lạnh lẽo của tuyết hay băng. Hơn nữa, họa tiết nền quá dày đặc làm nhân vật bị "chìm" vào nền.
* **Nguyên nhân kỹ thuật:**
* **Sai bảng màu (Color Palette):** Tuyết không bao giờ dùng nền xám đen làm màu chủ đạo. Tuyết phản xạ ánh sáng cực mạnh, màu chủ đạo phải là **trắng ngà, xanh băng nhạt (`#E2F1F8`, `#B8D8E8`)**, và chỉ dùng xanh đậm (`#4A6B82`) cho phần bóng đổ (shadow) hoặc vết nứt băng. Hiện tại bạn đang đảo ngược tỷ lệ này (80% tối, 20% sáng).
* **Lỗi mật độ chi tiết (Noise vs. Rest):** Các vân đá/tuyết trên tilemap lặp lại với độ tương phản quá cao và dày đặc. Trong game 2D Top-down, nền (Background) bắt buộc phải có **độ tương phản thấp (Low Contrast)** để nhân vật và vật phẩm (Foreground) nổi bật lên.
* **Hiệu ứng ánh sáng lửa trại bị "rẻ tiền":** Vòng sáng quanh lửa trại đang dùng lưới chấm bi (dithering) màu xám trắng đè lên nền, nhìn giống lỗi hiển thị (glitch) hơn là hơi ấm.


* **Hướng xử lý:**
1. Đổi toàn bộ nền sang tông **Xanh Băng Sáng (Ice Blue/White)** làm chủ đạo. Giảm 70% các họa tiết vụn trên mặt đất; chỉ để mặt tuyết phẳng mịn, thỉnh thoảng điểm xuyết vài gợn tuyết nhỏ hoặc vết nứt băng mảnh.
2. Chuyển ánh sáng lửa trại thành vòng hào quang màu **vàng cam ấm (`#FFB74D` với độ trong suốt 15-20%)** có viền mờ hoặc viền pixel tròn mềm mại để tạo sự tương phản nóng – lạnh rõ rệt với nền tuyết.



---

### 2. Các nút bấm góc dưới bên phải & Joystick bị "vỡ hình" (Mất form)

* **Phản hồi của người chơi:** Mấy nút `PING`, `ĂN`, `ĐUỐC`, `NÉM` và nút bàn tay nhìn như bị cắt cụt đầu đuôi, hình thù kỳ quái không ra hình vuông cũng chẳng ra hình tròn. Joystick bên trái thì mờ nhạt như bóng ma và vuông thành sắc cạnh.
* **Nguyên nhân kỹ thuật:**
* **Lỗi vẽ hình tròn bằng Pixel Art (Pixel Circle Artifacts):** Khi bạn cố vẽ một hình tròn kích thước nhỏ bằng lưới pixel hoặc dùng công cụ bo góc tự động (border-radius) rồi phóng to lên (`scale`), các góc bo bị biến thành các bậc thang thô kệch (jagged edges). Đặc biệt ở cụm nút hành động, phần khung viền pixel đang bị tràn hoặc cắt xén không đều ở 4 cạnh, tạo cảm giác bị "vỡ".
* **Joystick dùng hình vuông chồng lên nhau:** Nút điều hướng bên trái đang là 2 hình vuông mờ (`opacity` thấp) lồng vào nhau. Trong tâm lý học UX, hình vuông tạo cảm giác bị khóa cứng 4 hướng, không gợi ý được thao tác xoay 360 độ mượt mà.


* **Hướng xử lý:**
* **Đối với cụm nút hành động (Phải):** Đừng cố bo tròn hoàn toàn bằng pixel nhỏ vì rất dễ vỡ. Hãy dùng chuẩn **Chữ nhật vát góc 45 độ (Chamfered / Beveled Pixel Box)** hoặc **Hình vuông bo góc 2px chuẩn Pixel Art** (tức là cắt đúng 1-2 pixel ở 4 góc). Đặt icon nằm gọn bên trong khung, tách biệt hoàn toàn phần nhãn chữ (`ĂN`, `NÉM`...) thành một dải ruy-băng nhỏ nằm đè lên cạnh dưới của nút.
* **Đối với Joystick (Trái):** Sử dụng **Dynamic Floating Joystick** (chỉ hiện rõ khi ngón tay chạm vào màn hình, bình thường ẩn hoặc chỉ hiện một vòng tròn nét đứt mảnh). Vẽ vòng ngoài (Base) và tâm (Thumb) bằng vector mượt hoặc sprite hình tròn độ phân giải cao (ít nhất 64x64px) thay vì dùng khối vuông mờ.



---

### 3. Bảng thông số (HUD) & Nút góc trên bên phải quá "to và thô"

* **Phản hồi của người chơi:** Cái bảng `Lửa / Lạnh / Sức` chiếm gần 1/6 màn hình, che mất tầm nhìn phía trên bên trái (nếu quái vật đi từ góc này tới là chết chắc). 4 cái nút góc trên bên phải (Trái tim, Dấu hỏi, Phóng to, Cửa thoát) to đùng như nút bấm cho người già, viền đen dày cộp nhìn rất nặng nề.
* **Nguyên nhân kỹ thuật:**
* **Sai tỷ lệ Scale (UI Scaling):** Bạn đang scale toàn bộ UI theo tỷ lệ quá lớn (có thể là `3x` hoặc `4x` so với pixel gốc của nhân vật) và dùng `padding` (khoảng trống bên trong khung) quá rộng.
* **Nhồi nhét thông tin không cùng nhóm:** Bảng trên bên trái đang nhét chung: *Chỉ số sinh tồn (Lửa, Lạnh, Sức) + Túi đồ (2 ô) + Tiến độ nấu ăn (Nồi 1/2) + Tên phòng*. Việc đóng khung tất cả vào một hộp đen khổng lồ tạo ra một "bức tường" chắn tầm nhìn.


* **Hướng xử lý:**
1. **Tách và thu gọn cụm HUD sinh tồn (Góc trên trái):**
* Giảm kích thước chiều cao các thanh bar xuống còn **6px – 8px** (hiện tại đang khoảng 16px).
* Bỏ khung hộp đen bao quanh. Chỉ cần đặt 3 thanh bar nhỏ gọn sát mép trên bên trái với nền bán trong suốt (`rgba(15, 23, 42, 0.55)`).
* Đưa `Phòng TDKA - 6 người` lên nằm cùng hàng với đồng hồ `0:46/8:00 Hoàng Hôn` ở dạng chữ nhỏ không khung (text-only với bóng đổ đen).


2. **Thu nhỏ cụm nút hệ thống (Góc trên phải):**
* Giảm kích thước 4 nút này xuống còn khoảng **60% hiện tại** (tầm `36x36px` hoặc `40x40px` trên màn hình).
* Gộp nút *Hướng dẫn (`?`)* và *Thoát (`Cửa`)* vào chung 1 nút **Menu/Cài đặt (Icon bánh răng hoặc 3 gạch)** để giải phóng không gian màn hình.





---

### 4. Lỗi chồng chéo giao diện (UI Overlapping) – "Thảm họa UX"

* **Phản hồi của người chơi:** Giữa màn hình đang có cái bảng thông báo *"Bấm nút Ăn để..."* nhưng nó lại bị đè nghiến bởi bảng tên của `Bot 3 [BOT]` và tên `Gấu`! Chữ chồng lên chữ không đọc được gì cả.
* **Nguyên nhân kỹ thuật:**
* **Sai thứ tự lớp hiển thị (Z-Index Hierarchy):** Tên nhân vật (Nameplate) đang có `z-index` cao hơn hoặc ngang bằng với hộp thoại hướng dẫn (Tutorial Banner), trong khi hộp thoại hướng dẫn lại đặt ngay giữa tâm màn hình – nơi các nhân vật đang tụ tập quanh đống lửa.
* **Nameplate quá cồng kềnh:** Mỗi nhân vật đều đội một cái hộp chữ nhật viền xám to đùng (`Bot 1 [BOT]`), khi 6 người đứng gần nhau, 6 cái hộp này tạo thành một mớ hỗn độn che kín nhân vật.


* **Hướng xử lý:**
1. **Tối giản Nameplate:** Bỏ khung hộp nền đen của tên nhân vật. Chỉ dùng **chữ trắng có viền đen mảnh (1px text-outline)**, cỡ chữ nhỏ hơn 30%, bỏ chữ `[BOT]` dư thừa (hoặc chỉ để một icon robot nhỏ xíu bên cạnh tên).
2. **Đặt lại vị trí & Z-index thông báo:** Đưa thông báo hướng dẫn lên sát mép trên (ngay dưới đồng hồ) với `z-index` cao nhất (trên cả Nameplate), và thiết kế dạng thanh thông báo mỏng (Toast Notification) để không bao giờ che khuất vùng hành động quanh đống lửa.



---

### Bảng tóm tắt thông số đề xuất để sửa nhanh

| Thành phần UI | Trạng thái hiện tại (Lỗi) | Thông số / Thiết kế đề xuất |
| --- | --- | --- |
| **Nền tuyết (Tilemap)** | Xám đậm, họa tiết dày, tương phản cao | Nền **Xanh trắng sáng (`#DCEEF8`)**, giảm 70% họa tiết vụn, vân tuyết mềm. |
| **Thanh Lửa / Lạnh / Sức** | Cao ~16px, đóng hộp đen lớn | Thu gọn chiều cao còn **6–8px**, bỏ hộp khung ngoài, chỉ dùng viền 1px. |
| **Nút góc trên phải** | 4 nút to (~64px), viền dày | Thu nhỏ còn **36–40px**, gộp bớt chỉ giữ lại tối đa 2-3 nút (Cài đặt, Phóng to). |
| **Cụm nút hành động** | Vỡ cạnh tròn/vuông, chữ dính sát nút | Dùng khung **vuông vát góc 2px (Pixel Bevel)** chuẩn, chữ nằm trong dải băng đáy nút. |
| **Joystick di chuyển** | 2 hình vuông mờ chồng nhau | Dùng **vòng tròn nét mảnh** (opacity 35%), sáng rõ lên 80% khi chạm ngón tay. |
| **Tên nhân vật (Nameplate)** | Hộp đen to, đè lên thông báo | Bỏ hộp nền, dùng **chữ không nền + viền đen 1px**, hạ `z-index` xuống dưới UI hệ thống. |