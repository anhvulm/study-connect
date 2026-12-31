# Study Connect — HCMUS

[![CI — Lint, Test & Build](https://github.com/anhvulm/study-connect/actions/workflows/ci.yml/badge.svg)](https://github.com/anhvulm/study-connect/actions/workflows/ci.yml)

Nền tảng kết nối học nhóm, quản lý lịch bận, điểm danh chuyên cần và chia sẻ tài liệu / kinh nghiệm khóa trên dành cho **toàn bộ sinh viên Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM (HCMUS)** (9 Khoa / 24 Ngành).

> **Đồ án môn học:** Nhập môn Công nghệ thông tin — Khoa Công nghệ Thông tin, Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM  
> **Bản chạy thực tế (Vercel):** https://study-connect-pi-livid.vercel.app

## Tài khoản Demo dùng thử nhanh
Mật khẩu mặc định chung: `Study@123` (có thể chọn nhanh 1 chạm ngay trên màn hình Đăng nhập):

| Vai trò | MSSV / Email | Mục đích kiểm thử |
| --- | --- | --- |
| **Quản trị viên (`admin`)** | `26000002` (`26000002@student.hcmus.edu.vn`) | Toàn quyền `/admin` (7 tab), cấu hình hệ thống, phân quyền, quản lý nhóm chính thức |
| **Mentor / Kiểm duyệt (`moderator`)** | `26000001` (`26000001@student.hcmus.edu.vn`) | Duyệt đề xuất nhóm, xử lý báo cáo vi phạm, quản lý phòng nhóm `G001` |
| **Sinh viên (`student`)** | `26000006` (`26000006@student.hcmus.edu.vn`) | Đăng ký học phần, vào nhóm 1 chạm, đề xuất nhóm mới, bình chọn lịch & tài liệu |

## Tech Stack
- **Frontend:** React 19 + Vite 8 + Tailwind CSS v4 + `react-router-dom` + `lucide-react`
- **Backend / Database / Realtime / Storage:** Supabase (PostgreSQL 17, Auth, RLS, Triggers, Realtime, Storage)
- **Deploy:** Vercel (SPA rewrite cấu hình tại `vercel.json`)

## Tính năng chính
1. **Xác thực chuẩn sinh viên HCMUS & Hồ sơ cá nhân (`/profile`, `/reset-password`):**
   - Chấp nhận email Outlook trường `@student.hcmus.edu.vn` cả **8 chữ số** (`26000001@...`) lẫn **10 chữ số** (`8 số MSSV + 2 số cuối CCCD@...`), tự trích xuất khóa cứng 8 số MSSV (`UNIQUE`).
   - Hỗ trợ điền nhanh 3 tài khoản Demo 8 số đại diện đủ 3 vai trò từ bộ `26000001`–`26000020` (`Study@123`), Quên mật khẩu & Đổi mật khẩu.
   - Chỉnh sửa thông tin học vụ (họ tên, khóa `K26`–`K22`, lớp, ngành học theo 9 Khoa / 24 Ngành HCMUS, chuyên ngành, môn phụ trách Mentor) trong khi MSSV/vai trò hệ thống được bảo vệ bởi DB trigger.
2. **Phân quyền 3 cấp, Kiểm duyệt nhóm & Trang Quản trị (`/admin`):**
   - 3 vai trò hệ thống trên `profiles.system_role`: **Sinh viên** (`student`), **Mentor / Kiểm duyệt** (`moderator`), **Quản trị viên** (`admin`).
   - Luồng đề xuất tạo nhóm: tự động kiểm tra khóa tạo nhóm (`can_create_group`), từ khóa cấm và giới hạn nhóm từ `system_settings` qua DB trigger; nhóm hỗ trợ công tắc **duyệt thành viên mới** (`requires_member_approval` — chỉ Trưởng nhóm/Mentor của nhóm đó hoặc Admin dự phòng được duyệt), nhãn chính thức (`is_official`) và tạm khóa (`is_locked`).
   - Hệ thống **báo cáo vi phạm** (`reports`) cho nhóm học, tin nhắn, tài liệu và bài chia sẻ.
   - Trang `/admin` (code-splitting riêng) gồm 7 tab: **Tổng quan** (4 KPI + biểu đồ SVG tăng trưởng nhóm), **Xét duyệt**, **Nhóm học** (lập nhóm chính thức, gắn/gỡ nhãn, khóa/mở khóa, đổi trưởng nhóm, xóa), **Thành viên** (tra cứu hồ sơ nhóm, phân quyền Mentor / Kiểm duyệt, khóa tạo nhóm, gửi nhắc nhở), **Báo cáo** (xem bằng chứng trực tiếp, cảnh cáo, xóa nội dung & file Storage, đóng/khóa nhóm), **Cài đặt** (`system_settings`) và **Nhật ký** (`audit_logs`).
3. **Trang chủ tối giản, Navbar responsive, 20 học phần HCMUS & Hướng dẫn người mới:**
   - Trang chủ hiển thị đúng thứ tự: **Mốc thời gian → Các môn đã đăng ký → Các học phần truy cập gần đây**; thanh điều hướng responsive (menu hamburger cho màn hình `< 1024px`, thanh ngang cho desktop); tích hợp popup **Hướng dẫn sử dụng 4 bước** (`OnboardingModal`) có nút **`Không hiện nữa`** để tránh ẩn nhầm khi demo.
   - 20 học phần thật thuộc 6 đơn vị (`CNTT`, `Toán - Tin học`, `Vật lý - VLKT`, `Hóa học`, `Sinh học`, `Thỉnh giảng PLĐC`), mỗi môn 3 giảng viên và đề cương 5 chương.
   - Vào nhóm / tạo nhóm **1 chạm** khi chưa đăng ký môn (tự xác nhận đăng ký học phần kèm tham gia/đề xuất nhóm); chặn hủy môn khi còn ở trong nhóm hoặc còn yêu cầu chờ duyệt.
   - Tìm kiếm nhanh toàn cục theo tên môn, mã môn, khoa, giảng viên và nhóm.
4. **Lịch bận cá nhân & Phòng học nhóm (`/dashboard`, `/courses/:courseCode/groups/:groupId`):**
   - Lưới lịch bận 3 buổi × 7 ngày, tự động đối chiếu trùng giờ với các nhóm đang học và nhóm dự kiến tham gia; lịch tháng và Mốc thời gian đồng bộ trực tiếp.
   - **Sức chứa & Duyệt thành viên:** Tối đa 80 SV/nhóm (`max_members` trong `[2, 80]`), tách Mentor khỏi sức chứa; khu vực duyệt/từ chối yêu cầu `PENDING` ngay trong phòng nhóm.
   - **Đề xuất khoảng thời gian rảnh & Poll:** Bảng 3 buổi × 7 ngày cho phép chọn ô → chỉnh giờ → bấm gửi (hỗ trợ nhập tự do); thống kê đề xuất nổi bật giúp Mentor/Trưởng nhóm chốt lịch phù hợp nhất và xuất link **Google Calendar** chuẩn múi giờ VN + lặp hàng tuần (`RRULE`).
   - **Điểm danh chuyên cần:** Chấm `PRESENT / ABSENT / EXCUSED`, chấm hàng loạt, ghi chú lý do, **Ma trận tổng hợp**, **Xuất CSV (UTF-8 Excel)**, cảnh báo đỏ và mời rời nhóm khi `ABSENT > 2`.
   - **Thảo luận nhóm & Thông báo Realtime:** Chat tức thời và chuông thông báo cá nhân hóa qua **Supabase Realtime**.
   - **Kho tài liệu & Duyệt Public ≥ 60%:** Hỗ trợ upload file trực tiếp ≤ 15 MB (Supabase Storage `study-resources`) và dán link; tài liệu nhóm mặc định nội bộ và tự động Public ra kho môn khi đạt `>= 60%` đồng ý qua DB trigger.

## Cài đặt & Chạy cục bộ

> Yêu cầu môi trường: **Node.js ≥ 20** và dự án **Supabase** đã chạy các migration trong `docs/migrations/`.

1. Tải mã nguồn về máy:
   ```bash
   git clone https://github.com/anhvulm/study-connect.git
   cd study-connect
   ```
2. Cài dependencies:
   ```bash
   npm install
   ```
3. Sao chép `.env.example` thành `.env` ở thư mục gốc và điền thông tin Supabase project:
   ```env
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
   ```
4. Chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```

## Scripts hữu ích
- `npm run dev` — chạy dev server Vite
- `npm run build` — biên dịch bản production (`dist/`)
- `npm run lint` — kiểm tra chất lượng mã nguồn bằng `oxlint`
- `npm test` — chạy bộ unit test (`node --test`)
- `npm run preview` — xem trước bản production build

## Tài liệu kỹ thuật
- [project-context.md](project-context.md): Ngữ cảnh kỹ thuật, cấu trúc mã nguồn và quy tắc nghiệp vụ cốt lõi.
- [docs/schema.md](docs/schema.md): Danh mục bảng, cột, triggers, functions và RLS policies hiện hành trên Supabase.
- `docs/migrations/`: Lưu toàn bộ SQL migration theo mốc thời gian.

## Kiểm thử tự động & CI/CD
- **CI (`.github/workflows/ci.yml`):** Tự động chạy `npm ci`, `npm run lint` (`oxlint`), `npm test` (24 unit test gồm kiểm thử giá trị biên sức chứa, email HCMUS 8/10 số, đề xuất/cấu hình kiểm duyệt, thống kê tăng trưởng nhóm, trùng lịch, duyệt Public 60%) và `npm run build` trên mỗi lần push hoặc Pull Request vào `main`.
- **CD (Vercel):** Tự động biên dịch và triển khai bản production khi nhánh `main` cập nhật.

## Giấy phép & Thư viện mã nguồn mở
Dự án phát hành theo giấy phép **MIT** (xem [LICENSE](LICENSE)). Các thư viện mã nguồn mở chính được sử dụng đều có giấy phép tương thích:
- `react`, `react-dom`, `react-router-dom`, `vite`, `tailwindcss`, `@supabase/supabase-js`: **MIT License**
- `lucide-react`: **ISC License**
