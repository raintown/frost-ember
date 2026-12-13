SDD: Thiết kế lại giao diện Frost & Ember (pixel-art, ưu tiên mobile)
Phiên bản 0.1 · 12/12/2026 · Trạng thái: bản nháp chờ bạn duyệt. Chưa sửa dòng code nào.
1. Mục tiêu và phạm vi
Mục tiêu. Đưa toàn bộ giao diện về đúng phong cách 5 ảnh tham chiếu (game, login, introduce, skin-store, intro) theo luật của skill Strict Pixel Art Builder: một lưới pixel, một bảng màu khóa, không mixel, không viền mờ. Điện thoại là thiết bị chính, desktop là phần mở rộng.
Trong phạm vi: logo, menu, Cách chơi, Cửa hàng skin, phòng chờ, hộp thoại, bảng tổng kết, intro, HUD, nút điều khiển cảm ứng, vòng Ping, nhân vật, quái, cây/bụi/đá, đống lửa, nồi, mặt đất, ánh sáng, icon vật phẩm.
Ngoài phạm vi: luật chơi, cân bằng, âm thanh, mạng. Server chỉ đổi danh sách skin (mục 3, dòng 6).
Giữ nguyên chức năng: thoát trận có xác nhận, tự tương tác, gợi ý theo tình huống, Ping, emote, kết nối lại, xu Supabase. Bộ test hiện có (server 27, giao diện 30) phải xanh sau mỗi phase.
2. Hiện trạng và điều cần nói thẳng
• Bản ổn định gần nhất là frost-ember-pixel.zip (kèm tính năng thoát trận). Bản sửa dở ở lượt trước (font Tiny5, khung 9-slice, sprite 16x16) chưa chạy thử trên trình duyệt nên mình bỏ; SDD này thay thế nó.
• 5 ảnh là ảnh AI 1344x756, không phải pixel-exact: cỡ «pixel» thay đổi giữa các vùng và có mixel. Vì vậy mình vẽ lại từng thành phần trên lưới sạch, không dò theo ảnh. Ảnh dùng để lấy bố cục, tỉ lệ, chất liệu (gỗ, kim loại, tuyết) và màu.
• Lượng tử hóa 5 ảnh cho ra khoảng 40 sắc xanh-slate gần giống nhau (ví dụ #27335d, #2b3b64, #293762). Đây đúng là lỗi «palette quá phức tạp» của skill, nên phải gom thành ramp 4 đến 5 bậc (mục 4.2).
• Môi trường của mình không có trình duyệt hay điện thoại thật. Mỗi phase mình giao kèm ảnh contact-sheet dựng từ chính ma trận pixel, test tự động, và nhờ bạn gửi ảnh chụp trên máy thật để đối chiếu.
3. Quyết định cho các yêu cầu chưa khớp nhau
#
Brief
Quyết định
Lý do
1
Đoạn đầu gợi ý VT323, Silkscreen, Pixelify; gạch đầu dòng cuối chốt Quicksand
Dùng Quicksand (500, 600, 700) cho mọi chữ giao diện
Gạch đầu dòng là chỉ định cuối cùng, và chữ trong ảnh là sans tròn đậm. Bỏ Tiny5 và VT323
2
Quicksand không phải font pixel
Ghi nhận là ngoại lệ chữ
Luật «không anti-aliasing» áp cho bitmap (sprite, icon, khung, logo, nền). Chữ là vector nhưng phải ở cỡ px nguyên, tọa độ nguyên, không transform lẻ, bóng chữ cứng
3
Logo vẽ bitmap, Handjet làm fallback
Bitmap là nguồn chính. Handjet chỉ nạp lười khi bitmap lỗi. Phụ đề (BÃO TUYẾT & LỬA TRẠI) là chữ Quicksand đặt lên biển phụ bitmap
Tránh vẽ dấu tiếng Việt cao 5 pixel. Cần bạn xác nhận ở Q1
4
Chữ logo «bo góc nhẹ»
Cắt góc chéo 1 pixel trong ma trận. Khung giao diện dùng góc bậc thang
Bo cung mượt vi phạm luật lưới
5
Logo xuất ×1 đến ×4
Hiển thị đúng ×S, cùng cỡ pixel với giao diện. Xuất thêm 4 file PNG ×1..×4 cho nơi khác
Thu nhỏ lẻ gây mixel
6
Nhân vật giống ảnh
4 skin mới: Nhà thám hiểm, Người máy lửa, Thợ săn tuyết, Ông già tuyết (khóa). Đổi id skin ở shared và SQL
Skin cũ (Cư dân, Gấu, Chim cánh cụt, Pháp sư) không có trong ảnh
7
Ảnh thiếu vật phẩm của game
Mình thiết kế thêm cùng phong cách (mục 6.2)
Theo brief
4. Token thiết kế
4.1 Lưới, cỡ, chạm
• 1 pixel nghệ thuật = S pixel CSS, S thuộc {2, 3, 4} theo cạnh ngắn của viewport: dưới 720 thì 2, từ 720 đến 959 thì 3, từ 960 trở lên thì 4. Điện thoại luôn ×2. Mọi thứ (sprite, icon, khung, logo, nền, khoảng cách) là bội của S.
• Canvas game có kích thước logic bằng viewport chia S (làm tròn lên), phóng bằng CSS nguyên với image-rendering: pixelated. Sprite nạp 1×; ánh sáng và hạt cùng độ phân giải; vị trí vẽ làm tròn về lưới. Đơn vị thế giới của server giữ nguyên (3 đơn vị = 1 pixel) nên server không đổi.
• Góc nhìn: 3/4 từ trên xuống, như game.png. Không xoay.
• Đổi S (xoay màn hình, đổi cỡ cửa sổ): tạo lại ảnh khung, đổi cỡ canvas (debounce 150 ms), ván không bị ngắt.
• Cỡ chữ (px nguyên): 14 nhãn, 16 nội dung, 18 nút, 22 tiêu đề thẻ và ribbon, 28 tiêu đề từ tablet. Line-height nguyên. Không dùng rem, em, vw.
• Mục tiêu chạm tối thiểu 44x44 px CSS (22 pixel ở S=2). Nút chính tối thiểu 56 px. Tôn trọng safe-area và prefers-reduced-motion.
4.2 Bảng màu khóa (đề xuất 41 màu, chốt ở Phase 0)
Họ
Các bậc (tối đến sáng)
Dùng cho
Ink
#151322
viền, bóng cứng
Night
#1b2247 · #27335d · #37486c · #526b89
trời, nền, bóng mặt đất
Frost và Snow
#7b93ac · #aeb4b8 · #dfe8ee · #f4f8fb
tuyết, băng, mắt ma
Slate
#1d242f · #2a323d · #3b4654
nền panel, ô nhập, thẻ
Metal
#5a5e67 · #8e949c
góc kim loại
Wood
#3a2118 · #693a2d · #845b41 · #ae755b · #c29677
khung, nút gỗ, thân cây, củi
Cream
#d9a67d · #f5d6a9
da, chữ, cháo
Ember
#7a2e1a · #b4502a · #cb703c · #e89a4a · #dfab53
nút chính, tiêu đề, lửa
Flame
#ffd36a · #fff1b8
tim lửa, tia lửa
Red
#8f2227 · #d4452a
quả, lửa, cảnh báo
Pine và OK
#1f3d34 · #2f5a45 · #4a7f52 · #628f59 · #8fbf7a
cây, bụi, nút Đang dùng
Void
#1c1430 · #2f2250 · #5b3f8c · #8a6bc4
quái bóng đêm
Lock
#3a3d46 · #5b5e66
nút Khóa
Quy tắc: mỗi họ 4 đến 5 bậc, bóng dịch về xanh/tím, sáng dịch về ấm; không dùng đen hay trắng thuần (đen là Ink, trắng là #f4f8fb); mỗi sprite tối đa 12 màu; mọi ma trận chỉ chứa màu trong bảng (audit tự động). Hiệu ứng chuyển sáng tối dùng dither Bayer 2x2 giữa hai bậc kề nhau, không dùng gradient mượt.
4.3 Chữ
• Quicksand 700 cho tiêu đề và nút (IN HOA như ảnh), 600 cho nhãn và HUD, 500 cho nội dung (viết thường). Nạp @fontsource/quicksand 3 subset (latin, latin-ext, vietnamese), font-display: swap, fallback system-ui. Handjet chỉ cho logo fallback.
• Màu: chữ kem #f5d6a9 trên slate, tiêu đề cam #e89a4a, độ tương phản tối thiểu 4.5:1 (kiểm tự động).
• Bóng chữ cứng 0 Spx 0 Ink; không blur, không glow.
• Container chứa ảnh pixel có chiều rộng và vị trí nguyên (hàm snap), vì lề lẻ 0,5 px làm nhòe cả ảnh.
5. Kiến trúc kỹ thuật
• A. Canvas độ phân giải thấp (mục 4.1). Thay cho canvas full-res và việc tự làm tròn 3 px hiện nay.
• B. Lớp DOM cho mọi chữ và điều khiển. HUD, gợi ý, nút cảm ứng, vòng Ping, nhãn tên trên đầu nhân vật, toast chuyển sang HTML phủ lên canvas. Lý do: chữ Quicksand vẽ trong canvas rồi phóng nguyên ×S sẽ vỡ khối trên màn hình DPR cao, còn chữ DOM luôn sắc ở độ phân giải thiết bị. Nhãn tên cập nhật mỗi khung hình bằng translate nguyên; HUD chỉ cập nhật khi giá trị đổi.
• C. Một nguồn asset. Ma trận ký tự trong art/*.ts, qua validator (kích thước, bảng màu), rồi bộ sinh: (1) texture Phaser 1×, (2) ảnh khung 9-slice ×S cho CSS, (3) logo ×1..×4 (PNG), (4) contact-sheet để xem trước. Lệnh audit:pixel chạy local và CI.
• D. An toàn chuyển đổi. Giữ giao diện cũ sau cờ ?ui=legacy đến hết Phase 4 để so sánh và quay lại.
• Phụ thuộc: thêm @fontsource/quicksand, @fontsource/handjet (nạp lười); bỏ @fontsource/tiny5, @fontsource/vt323.
6. Danh mục phần tử (khóa theo skill, bước 1)
6.1 Có trong ảnh và game dùng thật
Nhóm
Phần tử
Lưới (pixel)
Giao diện
Logo và biển phụ; khung panel gỗ, góc kim loại, tuyết mép trên; ribbon tiêu đề có đuôi; thẻ (khung gỗ trong, 4 góc kim loại); nút chính cam, nút gỗ, nút xanh Đang dùng, nút xám Khóa; ô nhập; đường kẻ; HUD slate có 4 tick góc; thanh 10 ô
9-slice; logo khoảng 156x50
Nhân vật
Nhà thám hiểm, Người máy lửa, Thợ săn tuyết, Ông già tuyết
20x24, 2 khung idle
Quái
Lurker (ma tím mắt trắng như game.png), Brute
20x22 và 32x30
Thế giới
Cây, bụi quả, đống đá, củi dạt, đống lửa (củi xếp sao), vạc gang cháo kem, ô tuyết, mảng đất nâu, cỏ khô
32x38, 22x16, 28x20, 18x8, 40x22, 28x24, ô 16x16
Vật phẩm
Củi, than, nấm, đuốc
16x16
Hiệu ứng
Tuyết rơi, xoáy gió bão ở mép màn hình (phase 3 và 4), tia lửa, hơi nước nồi, vầng sáng chia dải
1 đến 3 pixel; xoáy 24x16
6.2 Game cần nhưng ảnh thiếu (mình thiết kế thêm, cùng phong cách)
Nhựa thông, quả, bát súp, đá lửa, mảnh Ember (xu), icon HUD (lửa, lạnh, sức, đồng hồ), icon Ping (củi, súp, khiên, thập đỏ), icon điều khiển (bàn tay, đuốc, bát, mục tiêu, bong bóng), emote (cười, tim, ngón cái, ngạc nhiên), dấu tích, ổ khóa, mũi tên quay lại, biến thể đóng băng và đã rời của 4 nhân vật (dựng từ bảng màu, không tint), quái dính đòn. Lưới: vật phẩm và icon nút 16x16; icon HUD và emote 12x12; icon giao diện 10x10. Tổng khoảng 100 ma trận.
6.3 Chỉ có trong ảnh, game không dùng
Rìu, xẻng, búa, cuốc, thịt, cá, giỏ than, bình giữ nhiệt, chăn, hộp cứu thương, thảo mộc, đèn lồng, súng, cung, cassette, cậu bé khuấy nồi. Mặc định không vẽ (luật zero unrequested items). Chỉ khi bạn duyệt Q2 mới vẽ để làm nền menu desktop từ 1024 px trở lên; trên điện thoại không hiển thị. Cô gái đội beanie chính là Nhà thám hiểm nên không thuộc nhóm này.
7. Đặc tả màn hình (mobile-first)
Mỗi màn có 3 bố cục kiểm tra: điện thoại dọc (390x844, S=2), điện thoại ngang (844x390, S=2), desktop (1280x720, S=3).
S1. Intro (intro.png, 9 giây, chỉ lần đầu). Giữ kịch bản cũ, vẽ lại bằng sprite và bảng màu mới; logo bitmap thay chữ; câu chữ là Quicksand DOM. Nút Bỏ qua tối thiểu 44 px.
S2. Menu (login.png). Thành phần: logo; panel gỗ có góc kim loại và tuyết mép trên; ô nhập tên; CHƠI NGAY (nút chính cam, cao 22 pixel); TẠO PHÒNG RIÊNG (nút gỗ); hàng ô mã phòng và VÀO PHÒNG; đường kẻ; 3 nút nhỏ CỬA HÀNG SKIN, CÁCH CHƠI, XEM LẠI INTRO. Nền: trời đêm, mây khối, vầng sáng ấm chia dải, tuyết rơi, xoáy gió hai mép. Nút có trạng thái thường, nhấn (lún 1 pixel, đảo sáng tối), mờ. Điện thoại dọc: panel rộng bằng màn hình trừ lề 2 pixel; 3 nút nhỏ nằm 1 hàng nếu đủ chỗ, không thì xếp 3 hàng. Lỗi hiện dưới ô nhập, chữ đỏ.
+----------------------------+
|        [ LOGO  x2 ]        |
|   (BÃO TUYẾT & LỬA TRẠI)   |
| +------------------------+ |
| |  Nhập tên              | |
| |   [   CHƠI NGAY    ]   | |
| |   [ TẠO PHÒNG RIÊNG ]  | |
| | [Nhập mã phòng][VÀO]   | |
| | ---------------------- | |
| | [SKIN] [CÁCH] [INTRO]  | |
| +------------------------+ |
|   vầng sáng + vạc + tuyết  |
+----------------------------+
S3. Cách chơi (introduce.png). Ribbon CÁCH CHƠI; 3 thẻ: Thu thập & giữ lửa (củi, than), Nấu cháo & sinh tồn (vạc trên lửa), Điều khiển & hợp tác (phím và cần điều khiển; mình bổ sung Ping và nút cảm ứng vào lời mô tả). Nút ĐÃ HIỂU ở đáy. Điện thoại: mỗi lượt 1 thẻ, vuốt ngang có scroll-snap, 3 chấm trang bằng pixel, nút ĐÃ HIỂU ghim đáy. Desktop: 3 thẻ cạnh nhau như ảnh. Vẫn tự hiện ở lần chơi đầu tiên.
S4. Cửa hàng skin (skin-store.png). 4 thẻ gồm nhân vật idle ×S, tên và nút trạng thái: ĐANG DÙNG (xanh, dấu tích), CHỌN (cam), MUA kèm giá (cam, icon xu, hiện khi đủ xu), KHÓA (xám, ổ khóa, hiện khi chưa đủ xu; chạm hiện «Cần N Ember Shards»). Nút QUAY LẠI có mũi tên. Điện thoại: lưới 2x2 cuộn dọc. Số xu hiện ở góc ribbon.
S5. Phòng chờ (ảnh không có, dựng bằng bộ UI). Mã phòng cỡ lớn trong ô khắc, danh sách người chơi kèm nhân vật 1 khung, đếm ngược, nút BẮT ĐẦU và RỜI PHÒNG. Cập nhật tại chỗ, không dựng lại nút (giữ bản sửa lỗi cũ).
S6. HUD (intro.png). Panel slate, viền 1 pixel xanh sương, 4 tick góc. Mỗi hàng: icon 12x12, thanh 10 ô (ô 3x6 pixel, khe 1), giá trị (Quicksand 600, 16 px). Hàng Lửa, Lạnh, Sức và hàng đồng hồ 4:32 / 8:00. Dưới 25% thì ô nhấp nháy đỏ. Túi đồ 2 ô khắc, chip Nồi (n/2 hoặc XONG), chip Đuốc (giây), chip Ấm bụng. Plate gợi ý: icon và tối đa 2 dòng, mỗi dòng không quá 40 ký tự. Ngang và desktop: panel góc trái trên, gợi ý giữa trên.
+----------------------------+
| [HUD slate]       [?][F][X]|
|  Lửa  ||||||||||  100      |
|  Lạnh ||||||||||  100      |
|  Sức  ||||||||||  100      |
|  4:32 / 8:00               |
|  [ô][ô]  Nồi 1/2           |
|    [ gợi ý: icon + chữ ]   |
|                            |
|         (thế giới)         |
|                            |
| (joystick)     [Ném][Đuốc] |
|            [Ăn][Ping][TÁC] |
+----------------------------+
S7. Điều khiển cảm ứng. Joystick nổi (vòng bậc thang) ở nửa trái. Cụm nút góc phải dưới: nút chính TƯƠNG TÁC 28x28 pixel (cam), 4 nút phụ 22x22 (Ăn, Đuốc/Vụt, Ném, Ping; nền gỗ), nhãn Quicksand 14 px nằm ngoài nút. Giữ tự tương tác khi đứng yên, mỗi ngón theo dõi độc lập, vùng chạm cộng 6 px, né tai thỏ và thanh điều hướng.
S8. Vòng Ping. Khung gỗ 4 ô (Củi, Súp, Thủ nhà, Cứu tôi), icon 16x16 và nhãn; chọn bằng giữ-kéo (chuột, phím Q) hoặc chạm (cảm ứng).
S9. Hộp xác nhận thoát trận. Panel nhỏ, ribbon ngắn, 2 nút (THOÁT cam, Ở LẠI gỗ). Không bao giờ tự ẩn khi server cập nhật.
S10. Tổng kết. Panel gỗ lớn; bảng người chơi (nhân vật, tên, củi, rã đông, hạ quái, súp, xu), danh hiệu; người đã rời có nhãn; nút CHƠI LẠI.
8. Nghệ thuật thế giới
• Mặt đất: ô 16x16 gồm nền xanh đêm, mảng tuyết sáng, mảng đất nâu, cỏ khô (như game.png), chia dải bằng dither Bayer 2x2.
• Ánh sáng: vầng sáng quanh lửa chia 4 dải (tâm kem ấm, rìa xanh lạnh), bán kính theo Fire_HP. Độ tối theo 4 phase: hoàng hôn tím cam đến bão tuyết xanh thẫm.
• Bóng: mỗi sprite có bóng elip 2 tông dưới chân.
• Nhân vật: viền Ink 1 pixel, 3 tông mỗi vùng, tối đa 12 màu; lật ngang khi quay trái phải; idle 2 khung, 400 ms.
• Ngọn lửa: 3 cỡ theo Fire_HP, mỗi cỡ 3 khung; đổi khung chứ không phóng lẻ.
• Quái: ma tím mắt trắng, đuôi khói 2 khung; dính đòn thì nháy 1 khung trắng.
• Bão: phase 3 và 4 thêm xoáy gió 3 biến thể trôi dọc mép màn hình, tuyết rơi nghiêng.
• Đóng băng và đã rời: bảng màu xanh băng và xám dựng từ bảng khóa.
9. Mobile, hiệu năng, truy cập
• Canvas logic khoảng 215x470 pixel ở S=2. Ngân sách: hạt tối đa 120, DOM cập nhật tối đa 30 lần/giây, nhãn tên tối đa 6.
• Xoay màn hình: tính lại S và bố cục dưới 300 ms, không ngắt ván.
• Tắt xoáy gió và rung màn hình khi prefers-reduced-motion. Focus bàn phím nhìn thấy được.
• Overlay FPS bằng ?fps=1 để bạn đo trên máy thật. DPR lẻ (ví dụ 2,625) vẫn chạy nhưng pixel có thể không đều tuyệt đối; ghi chú trong audit.
10. Kiểm toán và kiểm thử (skill bước 5)
Mã
Điều kiện
Cách kiểm
A1
Mọi ma trận chỉ dùng màu trong bảng; mỗi sprite tối đa 12 màu
validator
A2
Ma trận đều chiều rộng, đúng lưới đã khai
validator
A3
Mọi ảnh pixel hiển thị đúng ×S; logo ×S
test DOM: width = naturalWidth × S
A4
Không blur, gradient, bo góc, transform: scale/rotate trên phần tử pixel
lint CSS
A5
Chữ cỡ px nguyên, Quicksand đã nạp, tương phản tối thiểu 4.5:1
test và script
A6
Nút chạm tối thiểu 44x44 px; không tràn ngang ở 8 viewport: 320x568, 360x640, 390x844, 412x915, 844x390, 768x1024, 1280x720, 1920x1080
test hình học
A7
Không còn emoji và hình tròn mượt trong giao diện
quét mã
A8
Test cũ (server 27, giao diện 30) xanh; thêm test cho từng màn
CI
A9
60 fps desktop; từ 45 fps trên điện thoại tầm trung
bạn đo bằng ?fps=1
11. Kế hoạch triển khai
Phase
Nội dung
Giao
Xong khi
P0
Khóa lưới và bảng màu; pipeline asset; validator; audit; nạp font
palette.json, ma trận mẫu (logo, 1 nhân vật, 1 khung), contact-sheet, audit:pixel
Bạn duyệt 41 màu và mẫu logo
P1
Canvas độ phân giải thấp, lớp DOM, cờ ?ui=legacy
Ván hiện tại chạy trên nền mới với nhân vật cũ
Test cũ xanh, khung hình ổn
P2
Bộ UI và logo; Menu, Cách chơi, Cửa hàng skin, phòng chờ, hộp thoại, tổng kết
zip, ảnh 3 viewport
Bạn duyệt ảnh chụp trên máy thật
P3
Nghệ thuật thế giới: nhân vật, quái, props, lửa, đất, ánh sáng, phase, bão
zip, contact-sheet
Bạn duyệt ảnh chụp trong ván
P4
HUD, gợi ý, nút cảm ứng, vòng Ping, nhãn, intro
zip
Chơi trọn ván trên điện thoại
P5 (tùy chọn)
Props trang trí menu desktop, tối ưu
zip
Q2 được duyệt
Ước lượng 12 đến 17 lượt làm việc. Mỗi phase kết thúc bằng một zip chạy được; mình chỉ sang phase tiếp theo sau khi bạn duyệt.
12. Rủi ro
Rủi ro
Mức
Giảm thiểu
Chữ Quicksand mượt trên nền pixel có thể lệch tông
Trung bình
Là ngoại lệ do brief chọn; bóng chữ cứng; đổi font chỉ cần đổi một biến
DOM HUD tốn hiệu năng
Thấp
Cập nhật theo thay đổi, gộp trong requestAnimationFrame
DPR lẻ làm pixel không đều
Trung bình
Chọn S theo CSS px; bạn gửi ảnh để kiểm
Khoảng 100 ma trận vẽ tay, chất lượng có thể không đều
Cao
Contact-sheet mỗi lượt, sửa lặp, bạn duyệt mẫu trước khi mở rộng
Chưa có thiết bị thật trong môi trường của mình
Cao
Ảnh chụp của bạn là cổng nghiệm thu mỗi phase
Đổi id skin ảnh hưởng dữ liệu Supabase
Thấp
Alpha chưa có dữ liệu thật; vẫn kèm SQL migrate
Phạm vi lớn
Cao
Chia phase, giữ cờ legacy, duyệt từng phase
13. Câu hỏi cần bạn chốt
1.  Handjet: chỉ làm fallback runtime cho logo và phụ đề là Quicksand DOM (đề xuất), hay sinh ma trận phụ đề từ Handjet? Trả lời: chỉ làm fallback runtime cho logo và phụ đề là Quicksand DOM.
2.  Đồ trang trí trong login.png (vạc, cậu bé, rìu, đèn lồng...) có vẽ cho menu desktop không? Mặc định: không; nếu có thì ở Phase 5 và chỉ từ 1024 px. Trả lời: không.
3.  Skin: đổi sang 4 nhân vật trong ảnh; Khóa nghĩa là chưa đủ Ember Shards (nút xám kèm giá); đủ xu thì thành nút MUA. Giữ giá 0, 100, 150, 300? Trả lời: đổi sang 4 nhân vật trong ảnh; Khóa nghĩa là chưa đủ Ember Shards (nút xám kèm giá); đủ xu thì thành nút MUA. Giữ giá 0, 100, 150, 300.
4.  Cây lấy củi: giống cây trong ảnh nhưng không có táo; bụi quả có quả đỏ (hái xong thì mất quả). Đồng ý? Trả lời: Đồng ý.
5.  Điện thoại dùng S=2 (thấy nhiều map hơn, khung mỏng) hay S=3 (to hơn, ít map hơn)? Đề xuất 2, có ?s=3 để thử. Trả lời: 2.
6.  Chuyển HUD và nút cảm ứng sang DOM (viết lại phần touch và HUD) có ổn không? Trả lời: phần này giữ như cũ nếu nó đã tốt, nếu bạn có đề xuất tốt hơn thì cứ thực hiện.
7.  IN HOA cho nút và tiêu đề theo ảnh, nội dung viết thường: ổn không? Trả lời: Ổn, sau khi chỉnh sửa chạy game thật nếu có phản hồi khác thì sửa sau.
8.  Nhân vật 20x24 (chi tiết như ảnh, nặng hơn) hay 16x16 (gọn, ít chi tiết)? Đề xuất 20x24. Trả lời: Nhân vật 20x24 (chi tiết như ảnh, nặng hơn).
9.  Hiệu ứng bão (xoáy gió ở mép màn hình, có trong game.png) nằm trong phạm vi Phase 3 và 4 chứ? Trả lời: game có thêm thử thách về xoáy gió này thì tốt, ví dụ như 1 khoảng thời gian xuất hiện gió xoáy, nếu ai ở ngoài bóng lửa thì các chỉ số giảm nhanh hơn bình thường.
Cách duyệt: trả lời theo số hoặc sau từng câu hỏi, sau đó nhắn «approve» để mình tiếp tục
