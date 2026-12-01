# ShopAcc — Next.js Fullstack + Prisma PostgreSQL

Toàn bộ dự án đã được hợp nhất từ `core_laravel` + `core_react` sang **Next.js 15 App Router Fullstack** kết nối **PostgreSQL** (Neon / Supabase) thông qua **Prisma ORM**, sẵn sàng deploy trọn gói trên Vercel.

## Cài đặt & chạy local

1. Cài đặt dependencies:
   ```bash
   npm install
   ```

2. Cấu hình biến môi trường trong `.env.local` (tham khảo `.env.example`):
   ```env
   DATABASE_URL="postgresql://user:password@host:5432/dbname?sslmode=require"
   APP_ENCRYPTION_KEY="chuoi-bi-mat-dai-toi-thieu-32-ky-tu"
   SEPAY_API_TOKEN="..."
   SEPAY_BASE_URL="https://my.sepay.vn/userapi"
   SEPAY_BANK_ACCOUNT="0342211914"
   SEPAY_BANK_NAME="MBBank"
   ```

3. Đẩy schema 39 bảng lên PostgreSQL và tạo dữ liệu mẫu (gồm tài khoản Admin mặc định `admin` / `Admin@123456`):
   ```bash
   npm run db:push
   npm run db:seed
   ```

4. Chạy server development:
   ```bash
   npm run dev
   ```

## Deploy lên Vercel (kèm Neon / Supabase)

1. Tạo PostgreSQL database miễn phí trên **Neon** hoặc **Supabase** (hoặc tích hợp trực tiếp Neon trong mục **Storage** trên Vercel).
2. Vào **Vercel Project Settings**:
   - **Root Directory**: để trống (mặc định là thư mục gốc `.`, KHÔNG trỏ vào `core_react` nữa).
   - **Framework Preset**: `Next.js`.
   - **Environment Variables**: thêm `DATABASE_URL`, `APP_ENCRYPTION_KEY`, và các biến `SEPAY_*`.
3. Chạy `npx prisma db push` và `npm run db:seed` một lần trỏ vào `DATABASE_URL` production để khởi tạo bảng & tài khoản Admin.
4. Push code lên nhánh `main` để Vercel tự động build & deploy.
