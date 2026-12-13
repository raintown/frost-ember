# Hướng dẫn deploy từng bước

Ứng dụng có 3 phần: **client tĩnh**, **server Colyseus**, và **Supabase**:

- **Supabase**: đăng nhập ẩn danh và dữ liệu skin/xu.
- **Fly.io**: chạy server Colyseus.
- **Cloudflare Pages**: phát hành client web.

`Dockerfile` chạy server Node.js ở cổng `2567`; đây không phải cấu hình để chạy Colyseus trên Cloudflare Workers. Hướng dẫn này dùng Cloudflare Pages cho client.

## 1. Chuẩn bị Supabase

1. Mở project Supabase. Trang **Settings → Integrations** là phần tích hợp dịch vụ, không phải nơi lấy cấu hình runtime.
2. Vào **SQL Editor**:
   - Nếu đây là database mới, chạy nội dung trong [`supabase/schema.sql`](supabase/schema.sql).
   - Nếu database đã có bảng `profiles` và `skins`, đừng chạy lại toàn bộ schema một cách mù quáng: schema tạo policy có thể lỗi nếu policy đã tồn tại. Nếu cần đổi skin ID cũ, xem và chạy migration [`supabase/migrations/20261212_rename_skins.sql`](supabase/migrations/20261212_rename_skins.sql) trên database đã có các bảng đó.
3. Vào **Authentication → Sign In / Providers** (tên mục có thể hơi khác) và bật **Anonymous sign-ins**.
4. Vào **Project Settings → API Keys** để lấy:
   - Project URL
   - `anon`/publishable key — dùng cho client
   - `service_role`/secret key — chỉ dùng trên server, **không đưa lên Cloudflare client và không gửi trong chat**

## 2. Triển khai server lên Fly.io

Mở PowerShell tại thư mục gốc repo:

```powershell
fly auth login
```

Nếu chưa tạo app Fly, chạy:

```powershell
fly launch --no-deploy --copy-config
```

Repo đã có [`fly.toml`](fly.toml) với app name `frost-ember-server`. Nếu tên đó đã được dùng, đổi trường `app` trong file thành tên riêng của bạn. Nếu app đã tồn tại, bỏ qua `fly launch`.

Thiết lập secrets cho server; thay các giá trị mẫu bằng thông tin lấy từ Supabase:

```powershell
fly secrets set SUPABASE_URL="https://<project-ref>.supabase.co" SUPABASE_SERVICE_KEY="<service_role-secret>"
```

Deploy và kiểm tra:

```powershell
fly deploy
fly status
fly logs
```

Trong log cần thấy dạng `Frost & Ember server :2567`. URL server sẽ có dạng:

```text
wss://<app-name>.fly.dev
```

**Giữ server ở một máy**: các phòng chơi được lưu trong RAM của một tiến trình; không scale ngang nhiều máy nếu chưa cấu hình Colyseus Redis/presence.

## 3. Triển khai client lên Cloudflare Pages

Trong Cloudflare Dashboard, chọn **Workers & Pages → Create application → Pages → Connect to Git**, rồi chọn repo `frost-ember`.

Thiết lập build:

- Root directory: `/` (thư mục gốc repo)
- Build command: `npm ci && npm run build -w @fe/client`
- Build output directory: `packages/client/dist`

Thêm các biến môi trường cho **Production** (và Preview nếu cần):

```text
VITE_SERVER_URL=wss://<app-name>.fly.dev
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
```

Các biến `VITE_*` được nhúng vào client khi build, nên chỉ đặt URL và public/anon key ở đây. **Không đặt `SUPABASE_SERVICE_KEY` trên Pages.** Sau khi lưu biến, chạy deploy/redeploy để chúng được áp dụng.

Nếu muốn tiếp tục dùng Worker `frost-ember` hiện tại thay vì Pages, trước tiên kiểm tra Worker đó có cấu hình để serve static assets không. Client nằm trong `packages/client/dist`; Worker đó vẫn không thay thế server Colyseus.

## 4. Kiểm tra sau deploy

1. Mở URL Pages, tạo tên và vào một trận.
2. Kiểm tra **Fly → Logs** nếu không kết nối được; client phải dùng `wss://<app-name>.fly.dev`.
3. Có thể chạy stress test từ PowerShell tại thư mục repo:

```powershell
$env:URL = "wss://<app-name>.fly.dev"
npx -w @fe/server tsx scripts/stress.ts rooms=10 per=6 secs=30
```

Nếu game vào được nhưng xu/skin không lưu, kiểm tra lại `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` trên **Fly** và xác nhận schema/RPC đã được cài trong Supabase.
