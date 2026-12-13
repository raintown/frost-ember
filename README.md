# Frost & Ember — Phase 5 (Mobile, Tối ưu, Deploy)
```
npm install
npm run dev -w @fe/server     # terminal 1: Colyseus :2567 (20Hz)
npm run dev -w @fe/client     # terminal 2: http://localhost:5173
npx -w @fe/server tsx packages/server/scripts/smoke.ts   # test tự động (cần server đang chạy)
```
- Chơi ngay: ghép phòng công khai, đếm ngược 5s rồi khóa.
- Tạo phòng riêng: mã 4 ký tự, host bấm Bắt đầu. Vào qua `/?room=F9X2`.
- Reconnect: token lưu trong sessionStorage; F5 hoặc rớt mạng <60s lấy lại nhân vật.
- Deploy client trỏ server: biến `VITE_SERVER_URL=wss://...`

## Phase 3 — điều khiển
WASD di chuyển · Shift chạy · giữ E tương tác · F ăn súp · **Space**: lấy đuốc (đứng gần lửa, tốn 5 Fire_HP) / vụt quái · **Click chuột**: ném Đá Lửa · **giữ Q hoặc chuột giữa**: PingWheel (↑ Củi, → Súp, ↓ Thủ nhà, ← Cứu tôi).
Mobile: joystick nổi dạng vòng tròn bên trái và cụm nút pixel bên phải; Ăn, Đuốc, Ném, Ping có màu phân biệt, nhãn Quicksand nằm trên ribbon ở chân nút.
Mô phỏng tua nhanh: `FE_TIMESCALE=8 npm run start -w @fe/server` rồi `npx tsx packages/server/scripts/sim.ts`.


## Phase 4
- **Visual:** sprite pixel-art vẽ bằng code (`client/src/sprites.ts`), tuyết rơi nghiêng theo gió (mạnh dần theo Phase), tàn lửa, ánh lửa nhấp nháy, rung màn hình khi quái chạm lửa.
- **Audio:** `client/src/audio.ts` — nhạc lo-fi sinh bằng WebAudio, BPM 75/90/110/130 + chuỗi hợp âm riêng mỗi Phase; SFX chặt cây, lửa lách tách, gió, ping, vụt đuốc. **M** để tắt tiếng.
- **Emote:** phím 1–4 hoặc nút góc phải trên.
- **Nền và điều khiển cảm ứng:** địa hình tuyết dùng texture tuần hoàn 256×256 với tuyết sáng chiếm chủ đạo và nhiễu nhẹ; quầng lửa màu hổ phách có mép tròn mềm. Joystick cảm ứng dùng vòng tròn, các nút Ăn, Đuốc, Ném và Ping có màu tương phản cùng nhãn Quicksand.
- **Supabase (tùy chọn):** chạy `supabase/schema.sql`, bật Anonymous sign-ins, copy `.env.example`. Không cấu hình -> chế độ offline (xu/skin lưu localStorage, chỉ để dev).
  Server (service role) xác thực token, kiểm tra skin sở hữu, và là bên duy nhất cộng xu (`award_shards`).
- **Sau trận:** bảng tổng kết + danh hiệu (Vua Đốt Củi, Thiên Thần Rã Đông, Thợ Săn Bóng Đêm, Đầu Bếp Tí Hon) + Ember Shards.


## Intro & cốt truyện
Xem `STORY.md`. Lần đầu mở game: "Chạm để bắt đầu" -> intro ~9s -> menu (cần một lần chạm để trình duyệt cho phép âm thanh).

## Phase 5
- **Mobile:** joystick nổi dạng vòng tròn + nút có biểu tượng/nhãn Quicksand, theo dõi từng ngón tay; **tự tương tác** khi đứng yên gần vật thể; mũi tên chỉ về đống lửa; gợi ý theo tình huống; hướng dẫn cách chơi (hiện lần đầu, trong menu khi đang chơi); PWA (toàn màn hình), giữ màn hình sáng, chặn kéo-làm-mới/zoom. Thử giao diện cảm ứng trên máy tính: thêm `?touch=1` vào URL.
- **Băng thông:** schema dùng kiểu số nhỏ (int16/float32), làm tròn vị trí, bỏ trường đổi liên tục -> giảm ~60%.
- **Test:** `npm run test:dom` (luồng menu bằng jsdom), `npm run smoke -w @fe/server`, `npm run stress -w @fe/server -- rooms=50 per=6 secs=60` (bật `FE_METRICS=1` ở server để xem CPU/RAM).
- **Deploy:** xem `DEPLOY.md`.

## Thoát trận
- Nút 🚪 (hoặc phím **Esc**) trong ván -> hộp xác nhận. Phòng chờ có nút "← Rời phòng".
- Chơi với Bot (không còn người thật khác): thoát = ván kết thúc, Bot cũng thoát (phòng đóng).
- Còn người chơi thật khác: nhân vật của người thoát **chết** (nằm lại, không ai rã đông được), mọi người chơi tiếp đến hết trận. Người thoát giữa trận không nhận Ember Shards; vẫn hiện trong bảng tổng kết với nhãn "Đã rời trận".
- Mất mạng/đóng tab (không bấm thoát) vẫn là Bot tạm điều khiển 60 giây để quay lại, như trước.

## Phong cách pixel-art
- Menu, cửa hàng, hướng dẫn, phòng chờ và hộp thoại dùng **Quicksand** 500/600/700 với bộ ký tự tiếng Việt; logo và khung panel 9-slice được sinh từ ma trận pixel.
- HUD dùng thanh 10 ô gọn cho Lửa/Lạnh/Sức; kho đồ và trạng thái nồi/đuốc/ấm tách khỏi bảng sinh tồn; gợi ý được ghim ở khu vực HUD thay vì giữa màn chơi. HUD và nhãn DOM cập nhật tối đa 30 lần/giây.
- Nút cảm ứng có vùng chạm mở rộng, né safe-area; Ping hỗ trợ giữ-kéo hoặc chạm để chọn. Intro dùng logo bitmap và ánh sáng dither Bayer.
- HUD chữ, gợi ý, nhãn người chơi và thông báo dùng DOM; thế giới và hiệu ứng vẫn render bằng Phaser. Các thay đổi không đổi luật chơi hay giao thức mạng.
- Phaser và GameScene chỉ được tải khi vào trận; menu và intro không cần tải engine game trước.
- Bộ 32 icon 9x9 tự vẽ (`client/src/icons.ts`) thay toàn bộ emoji: nút điều khiển, HUD, túi đồ, ping, emote, hướng dẫn, menu. Nút hành động cảm ứng dạng vuông cắt góc có viền/bevel (`client/src/px.ts`).
- Palette, logo, khung và sprite thế giới nằm dưới dạng ma trận trong `packages/client/art/`; `npm run audit:pixel` kiểm tra kích thước/bảng màu, sinh contact sheet, logo PNG ×1–×4 và khung 9-slice.
- Skin dùng ID `explorer`, `ember_robot`, `snow_hunter`, `snowman`; cơ sở dữ liệu Supabase hiện hữu cần chạy migration `supabase/migrations/20261212_rename_skins.sql`.
- Thêm icon mới: thêm lưới 9x9 vào `icons.ts`, dùng `ico('tên', cỡ)` trong HTML hoặc `ic_tên` trong Phaser.
