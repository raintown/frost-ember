# Triển khai Public Alpha

Kiến trúc: **Client** (Cloudflare Pages) ⇄ **Server Colyseus** (Fly.io, 1 máy) ⇄ **Supabase** (auth ẩn danh + xu/skin).
Chưa có bước nào dưới đây được chạy thử trên tài khoản thật — hãy làm theo thứ tự và kiểm tra từng bước.

## 1. Supabase
1. Tạo project → **Authentication → Providers → Anonymous sign-ins: bật**.
2. SQL Editor: chạy toàn bộ `supabase/schema.sql`.
   Nếu Supabase đã được cài đặt trước đó, chạy `supabase/migrations/20261216_profiles_api_grants.sql` để cấp quyền đọc profile cho role `authenticated`.
3. Lấy `Project URL`, `anon key` (cho client) và `service_role key` (CHỈ cho server, tuyệt đối không đưa vào client).

## 2. Server → Fly.io
```bash
fly launch --no-deploy --copy-config        # đổi tên app trong fly.toml nếu trùng
fly secrets set SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_KEY=eyJ...
fly deploy
fly status && fly logs                       # tìm dòng "Frost & Ember server :2567"
```
Koyeb: tạo Web Service từ repo, builder = Dockerfile, port 2567, thêm 2 biến môi trường như trên, bật WebSocket (mặc định).

## 3. Client → Cloudflare Pages
- Build command: `npm install && npm run build -w @fe/client`
- Build output directory: `packages/client/dist`
- Environment variables: `VITE_SERVER_URL=wss://<app>.fly.dev`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## 4. Kiểm tra sau deploy
```bash
URL=wss://<app>.fly.dev npx -w @fe/server tsx scripts/stress.ts rooms=10 per=6 secs=30
```
Mở link Pages trên điện thoại thật: nhập tên → Chơi ngay → xem hướng dẫn → chơi thử 1 ván. Với iPhone/Android: "Thêm vào Màn hình chính" để chơi toàn màn hình.

## Số liệu đo (môi trường thử nghiệm: 1 vCPU, 4GB RAM, server + 300 client giả lập chạy chung máy)
| Kịch bản | Băng thông/người (trước → sau tối ưu) | CPU server | RAM | Lỗi / rớt kết nối |
|---|---|---|---|---|
| 50 phòng × 6 người (300 CCU) | 4,34 → **1,71 KB/s** (14 kbps) | ~30% của 1 nhân | ~145 MB | 0 / 0 |
| 50 phòng × (2 người + 4 Bot) | 3,37 → **1,35 KB/s** | ~21% của 1 nhân | ~130 MB | 0 / 0 |

- Thời gian xử lý logic mỗi tick trung bình ~0,03–0,06 ms; CPU chủ yếu là mã hóa/gửi gói (20 gói/giây/người), không phải AI.
- Đây **không phải** số đo trên Fly: CPU dùng chung (`shared-cpu`) có thể bị giới hạn khi tải kéo dài. Hãy chạy lệnh ở bước 4 với `rooms=50` trên server thật rồi tăng/giảm cấu hình VM.

## Giới hạn đã biết
- **Không tự mở rộng ngang.** Phòng chơi nằm trong RAM của một tiến trình, nên cấu hình mặc định là **1 máy** (scale dọc bằng cách đổi VM size). Chạy nhiều máy cần thêm Redis presence/driver của Colyseus để các máy tìm thấy phòng của nhau — chưa được làm và chưa thử.
- Chế độ offline (không cấu hình Supabase): xu/skin lưu ở máy người chơi, chỉ để dev.
- Chưa kiểm tra giao diện trên trình duyệt/thiết bị thật trong môi trường phát triển này (chỉ có test DOM tự động bằng jsdom và test server).
