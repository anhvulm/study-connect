# Study Connect — FIT · HCMUS

Nền tảng kết nối học nhóm, quản lý lịch bận, điểm danh chuyên cần và chia sẻ tài liệu / kinh nghiệm khóa trên dành riêng cho sinh viên **Khoa Công nghệ Thông tin — Trường ĐH Khoa học Tự nhiên (HCMUS)**.

## Tech Stack
- **Frontend:** React 19 + Vite 8 + Tailwind CSS v4 + `react-router-dom` + `lucide-react`
- **Backend / Database / Realtime / Storage:** Supabase (PostgreSQL 17, Auth, RLS, Triggers, Realtime, Storage)
- **Deploy:** Vercel (SPA rewrite cấu hình tại `vercel.json`)

## Tính năng chính
1. **Xác thực chuẩn sinh viên FIT · HCMUS & Hồ sơ cá nhân (`/profile`, `/reset-password`):**
   - Đăng ký bắt buộc email Outlook trường chuẩn 10 số (`[8 số MSSV][2 số cuối CCCD]@student.hcmus.edu.vn`), tự trích xuất khóa cứng 8 số MSSV (`UNIQUE`).
   - Hỗ trợ song song đăng nhập nhanh cho bộ tài khoản Demo 6 số (`Study@123`), Quên mật khẩu & Đổi mật khẩu.
   - Chỉnh sửa thông tin học vụ (họ tên, khóa `K26`–`K22`, lớp, ngành/chuyên ngành, môn phụ trách Mentor) trong khi MSSV/vai trò được bảo vệ bởi DB trigger.
2. **20 học phần chuẩn HCMUS & Đăng ký học phần (`/courses`, `/courses/:courseCode`):**
   - Phân nhóm theo 6 đơn vị, mỗi môn có 3 giảng viên (SV chọn GV lớp mình học) và đề cương 5 chương.
   - Tìm kiếm nhanh toàn cục `Ctrl + K` theo tên môn, mã môn, khoa, giảng viên và nhóm.
   - Bắt buộc đăng ký học phần (`course_enrollments`) trước khi tạo/vào nhóm; chặn hủy môn khi còn ở trong nhóm (khóa cả ở Frontend lẫn DB trigger).
3. **Lịch bận cá nhân & Phát hiện xung đột (`/dashboard`):**
   - Lưới 3 buổi × 7 ngày, tự động đối chiếu trùng giờ với các nhóm đang học và nhóm dự kiến tham gia.
   - Lịch tháng và Mốc thời gian đồng bộ trực tiếp từ lịch học nhóm.
4. **Phòng học nhóm (`/courses/:courseCode/groups/:groupId`):**
   - **Sức chứa & Phân quyền:** Tối đa 80 SV/nhóm (`max_members` trong `[2, 80]`), tách Mentor khỏi sức chứa sinh viên; Mentor hỗ trợ nhóm có quyền quản trị lịch, điểm danh và kỷ luật.
   - **Bình chọn lịch (Poll) & Gợi ý giờ rảnh chung:** Heatmap ẩn danh tổng hợp qua RPC `get_group_common_availability`, chốt lịch chính thức và xuất link **Google Calendar** chuẩn múi giờ VN + lặp hàng tuần (`RRULE`).
   - **Điểm danh chuyên cần:** Chấm `PRESENT / ABSENT / EXCUSED`, chấm hàng loạt, ghi chú lý do (`note`), xem **Ma trận tổng hợp**, **Xuất CSV (UTF-8 Excel)**, cảnh báo đỏ và mời rời nhóm khi `ABSENT > 2`.
   - **Thảo luận nhóm:** Chat tức thời qua **Supabase Realtime**.
   - **Kho tài liệu & Duyệt Public >= 60%:** Hỗ trợ cả **upload file trực tiếp ≤ 15 MB** (Supabase Storage `study-resources`) và dán link ngoài; tài liệu nhóm mặc định nội bộ và tự động Public ra kho môn khi đạt `>= 60%` đồng ý qua DB trigger.
   - **Thông báo cá nhân Realtime:** Tự động thông báo khi có thành viên mới, nhóm chốt lịch, bị chấm vắng/vượt ngưỡng 2 buổi, hoặc tài liệu chờ/đạt duyệt Public 60%.

## Cài đặt & Chạy cục bộ

1. Cài dependencies:
   ```bash
   npm install
   ```
2. Tạo file `.env` ở thư mục gốc với thông tin Supabase project:
   ```env
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-or-publishable-key>
   ```
3. Chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```

## Scripts hữu ích
- `npm run dev` — chạy dev server Vite
- `npm run build` — biên dịch bản production (`dist/`)
- `npm run lint` — kiểm tra chất lượng mã nguồn bằng `oxlint`
- `npm test` — chạy bộ unit test (`node --test`)
- `npm run preview` — xem trước bản production build

## Tài liệu kỹ thuật & Báo cáo bảo vệ
- [project-context.md](project-context.md): Ngữ cảnh kỹ thuật, cấu trúc mã nguồn và quy tắc nghiệp vụ cốt lõi.
- [docs/schema.md](docs/schema.md): Danh mục bảng, cột, triggers, functions và RLS policies hiện hành trên Supabase.
- [docs/ARCHITECTURE_AND_DIAGRAMS.md](docs/ARCHITECTURE_AND_DIAGRAMS.md): Bộ sơ đồ kiến trúc, ERD, Use Case, DFD và Sequence Diagram chuẩn KTPM.
- [docs/DEFENSE_GUIDE.md](docs/DEFENSE_GUIDE.md): Tài liệu trả lời 6 câu hỏi thảo luận, 15 câu hỏi vấn đáp chuyên sâu và kịch bản demo 5 phút.
- `docs/migrations/`: Lưu toàn bộ SQL migration theo mốc thời gian.

## Kiểm thử tự động & CI/CD
- **CI (`.github/workflows/ci.yml`):** Tự động chạy `npm ci`, `npm run lint` (`oxlint`), `npm test` (17 unit test gồm kiểm thử giá trị biên sức chứa, email HCMUS, trùng lịch, duyệt Public 60%) và `npm run build` trên mỗi lần push hoặc Pull Request vào `main`.
- **CD (Vercel):** Tự động biên dịch và triển khai bản production khi nhánh `main` cập nhật.

## Giấy phép & Thư viện mã nguồn mở
Dự án phát hành theo giấy phép **MIT** (xem [LICENSE](LICENSE)). Các thư viện mã nguồn mở chính được sử dụng đều có giấy phép tương thích:
- `react`, `react-dom`, `react-router-dom`, `vite`, `tailwindcss`, `@supabase/supabase-js`: **MIT License**
- `lucide-react`: **ISC License**
