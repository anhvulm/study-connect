# PROJECT CONTEXT — Study Connect (FIT · HCMUS)

Tài liệu ngữ cảnh kỹ thuật và nghiệp vụ dùng để bàn giao cho thành viên nhóm hoặc AI khi bắt đầu phiên làm việc mới.

## 1. Tổng quan & Tech Stack
- **Mục tiêu:** Nền tảng kết nối học nhóm, quản lý lịch bận, điểm danh và chia sẻ tài liệu/kinh nghiệm từ khóa trên dành riêng cho sinh viên Khoa CNTT — Trường ĐH Khoa học Tự nhiên (HCMUS).
- **Frontend:** React + Vite + Tailwind CSS + `lucide-react`.
- **Backend / Database / Auth:** Supabase (PostgreSQL, Auth, RLS, Triggers).
- **Deploy & Repo:** GitHub (`anhvulm/study-connect`) tự động deploy lên Vercel.
- **Học kỳ hiển thị:** HK1 2026–2027.

## 2. Cấu trúc thư mục chính (`src/`)
- `src/App.jsx`: Điều phối đăng nhập, định tuyến URL bằng `react-router-dom` (`/`, `/dashboard`, `/courses`, `/courses/:courseCode`, `/courses/:courseCode/groups/:groupId`, `/profile`, `/reset-password`), nạp dữ liệu Supabase (`profiles`, `courses`, `study_groups`, `group_members`, `course_enrollments`, `user_busy_schedules`, `senior_tips`, `resources`), lọc theo 6 đơn vị/khoa và đăng ký/hủy học phần.
- `src/supabaseClient.js`: Khởi tạo Supabase client từ biến môi trường `.env`.
- `src/constants/academic.js`: Hằng số dùng chung (khóa `K26`–`K22`, 4 ngành FIT, 8 chuyên ngành) và helper tách/ghép `major` + chuyên ngành.
- `src/utils/scheduleConflict.js`: Bộ máy phân tích chuỗi/giờ học, kiểm tra xung đột lịch (đối chiếu nhóm/poll với `user_busy_schedules` và `allMyGroups`) và tạo link Google Calendar chuẩn `dates` + `recur=RRULE:FREQ=WEEKLY`.
- `src/components/Auth.jsx`: Đăng nhập / Đăng ký chuẩn sinh viên Khoa CNTT — HCMUS, bảng điền nhanh 3 tài khoản Demo, **Quên mật khẩu** (`resetPasswordForEmail`) và màn hình **Đặt lại mật khẩu mới** (`PASSWORD_RECOVERY`).
- `src/components/ProfilePage.jsx`: Trang hồ sơ cá nhân (`/profile`) cho phép sửa họ tên, khóa, lớp, ngành/chuyên ngành, môn phụ trách (Mentor) và đổi mật khẩu (các trường `mssv`, `is_senior`, `status` khóa cứng).
- `src/utils/resourceStorage.js`: Tải/xóa tệp trực tiếp trên bucket Supabase Storage `study-resources` (≤ 15 MB) và định dạng dung lượng.
- `src/components/Navbar.jsx`: Thanh điều hướng chuẩn Moodle HCMUS, menu hồ sơ (MSSV, lớp, vai trò Mentor, lối tắt `/profile`), chuông thông báo cá nhân hóa từ bảng `notifications` (đồng bộ **Supabase Realtime**, lưu `is_read` trên DB), tìm kiếm nhanh `Ctrl + K` (tìm theo tên môn, mã môn, khoa, giảng viên, nhóm).
- `src/components/CoursePattern.jsx`: Ảnh bìa SVG tự sinh cho từng thẻ môn học.
- `src/components/CourseDetail.jsx`: Trang chi tiết môn (5 tab: `Khóa học`, `Góc Khóa trên`, `Nhóm ôn tập`, `Kho tài liệu`, `Thành viên`), hiển thị 3 giảng viên phụ trách (cho phép SV chọn GV lớp mình học), đề cương 5 chương, ràng buộc đăng ký môn trước khi vào/tạo nhóm và cảnh báo trùng lịch.
- `src/components/BusySchedulePanel.jsx`: Lưới lịch bận cá nhân 3 buổi (Sáng/Chiều/Tối) x 7 ngày (T2–CN) trên `Trang tổng quan`, có sửa giờ/phòng học chi tiết và tô đỏ ô bị trùng giờ với nhóm đang học.
- `src/components/GroupRoom.jsx`: Phòng học nhóm (4 tab: `Lịch học / Poll`, `Điểm danh`, `Thảo luận`, `Tài liệu`), cảnh báo trùng lịch ngay trên banner và từng khung giờ Poll, chat **Supabase Realtime** (thay thế polling 5s), tách quyền **Người tạo nhóm** (giải tán nhóm) và **Mentor hỗ trợ** (sửa lịch/link, chốt lịch, điểm danh, mời rời nhóm), cột thành viên tách Mentor khỏi sức chứa.
- `src/components/GroupAttendanceTab.jsx`: Tạo buổi điểm danh, chấm `PRESENT / ABSENT / EXCUSED`, chấm nhanh cả lớp, ghi chú lý do (`note`), xem **Ma trận tổng hợp**, **Xuất CSV (UTF-8 Excel)**, cảnh báo đỏ và nút mời rời nhóm cho thành viên vắng quá 2 buổi.
- `src/components/GroupResourcesTab.jsx`: Kho tài liệu nội bộ nhóm (hỗ trợ cả **upload file ≤ 15 MB lên Supabase Storage** và dán link ngoài) cùng cơ chế bình chọn duyệt Public đạt ngưỡng >= 60%.

## 3. Quy tắc nghiệp vụ cốt lõi (Domain Rules)
1. **Định danh & Chống tài khoản ảo (Clone):**
   - MSSV cố định đúng **8 chữ số**, ràng buộc `UNIQUE` trong bảng `profiles`.
   - Đăng ký mới bắt buộc dùng Email Outlook trường chuẩn 10 số: `^[0-9]{8}[0-9]{2}@student.hcmus.edu.vn$` (`8 số MSSV + 2 số cuối CCCD`). Cấm email cá nhân (Gmail, Yahoo...).
   - Hệ thống tự cắt 8 số đầu từ email để điền khóa cứng vào `mssv`.
2. **Khóa học, Ngành & Chuyên ngành (Khoa CNTT):**
   - Khóa học chỉ hiển thị mã khóa gọn: `K26`, `K25`, `K24`, `K23`, `K22` (không gắn nhãn Năm 1/Năm 2).
   - 4 ngành chính thức:
     1. `Nhóm ngành Máy tính và Công nghệ thông tin`
     2. `Công nghệ thông tin`
     3. `Khoa học máy tính`
     4. `Trí tuệ nhân tạo`
   - Ô chọn **Chuyên ngành** (không bắt buộc) chỉ mở cho các khóa đã phân chuyên ngành (`K24`, `K23`, `K22`).
3. **Học phần & Đăng ký nhóm:**
   - Bộ dữ liệu gồm 20 học phần chuẩn HCMUS thuộc 6 đơn vị (`CNTT`, `Toán - Tin học`, `Vật lý - VLKT`, `Hóa học`, `Sinh học`, `Thỉnh giảng PLĐC`), mỗi môn có 3 giảng viên và đề cương 5 chương.
   - Bắt buộc đăng ký học phần (`course_enrollments`) trước khi tạo hoặc tham gia nhóm ôn tập của môn đó.
   - Chặn hủy đăng ký học phần nếu người dùng vẫn đang là thành viên nhóm của môn đó.
4. **Sức chứa nhóm & Vai trò Mentor:**
   - Sức chứa tối đa **80 sinh viên/nhóm** (`max_members <= 80`).
   - Tài khoản có `role = 'mentor'` (hoặc `is_senior = true`) **không tính vào sức chứa sinh viên**.
5. **Điểm danh & Kỷ luật nhóm:**
   - Thành viên vắng không phép **quá 2 buổi** (`ABSENT > 2`) tự động bị gắn cảnh báo đỏ và Mentor/Trưởng nhóm có quyền mời rời nhóm.
6. **Duyệt Public tài liệu nhóm (>= 60%):**
   - Tài liệu tải trong phòng nhóm mặc định là nội bộ (`is_public = false`).
   - Thành viên bỏ phiếu trong `resource_public_votes`. Khi tỷ lệ đồng ý đạt **>= 60%** tổng thành viên hợp lệ (`status = 'ACCEPTED'`), Database Trigger tự động bật `is_public = true` để đẩy ra kho tài liệu chung của môn học.

## 4. Nhật ký quyết định đã chốt (Decisions Log)
- **Tài khoản Demo (Cách B):** Tạm giữ 20 tài khoản demo 6 số (`240101`–`270215`, mật khẩu `Study@123`) được phép đăng nhập song song với chuẩn 10 số mới; sẽ tham vấn thêm 2 đồng đội trước khi quyết định có chuyển đổi toàn bộ sang 8 số/10 số hay không.
- **Loại bỏ placeholder:** Đã xóa hoàn toàn khối `AI Study Advisor (Giai đoạn 2)` khỏi `CourseDetail.jsx` để mọi thành phần trên web đều là tính năng hoạt động thật.
- **Tên ngành CNTT:** Chủ động bỏ cụm "(Chương trình tăng cường tiếng Anh)" cho gọn và chuẩn hóa.
- **Bảo mật & Toàn vẹn P0 (`20261225_p0_security_rls_realtime.sql`):**
  - Đã siết RLS toàn bộ bảng nội bộ nhóm (`group_messages`, `schedule_options`, `schedule_votes`, `attendance_*`, `resource_public_votes`, tài liệu `is_public = false`) và `user_busy_schedules` (chỉ chính chủ đọc).
  - Đã khóa ở tầng DB qua triggers/CHECK: `max_members` trong `[2, 80]`, chặn hủy môn khi còn trong nhóm, bắt buộc `course_enrollments` trước khi tạo/vào nhóm, khóa `mssv`/`is_senior`/`status` khi `UPDATE profiles`, và tự động bật `is_public` (>= 60%) khi thành viên nhóm thay đổi (không tự gỡ Public khi nhóm đông thêm).
  - Đã tắt nút SV tự thêm môn học ở FE và xóa policy `INSERT` trên `courses`.
  - Đã mở quyền quản trị nhóm (lịch, điểm danh, mời rời nhóm) cho cả `creator_id` lẫn thành viên `role = 'mentor'`; quyền Giải tán nhóm chỉ thuộc `creator_id`.
  - Đã bật Supabase Realtime cho `group_messages` và thay polling 5s bằng WebSocket Realtime.
- **Cụm P1.1 (URL Routing & Hồ sơ / Quên mật khẩu):**
  - Đã tích hợp `react-router-dom` + `vercel.json` (SPA fallback) để F5 giữ nguyên trang, dùng Back/Forward trình duyệt và share link môn/nhóm trực tiếp; tự động chặn URL vào phòng nhóm chưa tham gia.
  - Đã thêm trang `ProfilePage` (`/profile`) sửa thông tin học vụ & đổi mật khẩu, và luồng `Quên mật khẩu` / `Đặt lại mật khẩu` (`/reset-password`) ở `Auth.jsx`.
- **Cụm P1.2 (Điểm danh, Google Calendar RRULE & Gợi ý giờ rảnh chung):**
  - Đã thêm RPC `public.get_group_common_availability(p_group_id)` (`20261225_p1_2_group_availability_rpc.sql`) trả về thống kê ẩn danh số thành viên rảnh/bận theo 3 buổi × 7 ngày, gắn mini-heatmap vào tab Poll của `GroupRoom.jsx`.
  - Đã nâng cấp `GroupAttendanceTab.jsx`: ghi chú lý do (`attendance_records.note`), chế độ xem **Ma trận tổng hợp** và **Xuất CSV (UTF-8 BOM)**.
  - Đã nâng cấp nút **Thêm vào Google Calendar** sinh chuẩn `dates` + `recur=RRULE:FREQ=WEEKLY;BYDAY=...` theo giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- **Cụm P1.3 (Supabase Storage & Thông báo cá nhân Realtime):**
  - Đã tạo bucket `study-resources` (≤ 15 MB) kèm cột metadata `storage_path`, `file_name`, `file_size`, `mime_type` ở `resources` (`20261225_p1_3_storage_and_notifications.sql`); hỗ trợ tải file thật song song dán link ở cả `GroupResourcesTab.jsx` và `CourseDetail.jsx`.
  - Đã tạo bảng `public.notifications` + 4 trigger tự động (`member_joined`, `schedule_finalized`, `attendance_absent`/`attendance_danger`, `group_resource_pending`/`resource_public_approved`) và đồng bộ Realtime lên chuông thông báo ở `Navbar.jsx`.
- **Cụm P2 (Độ ổn định, Unit Test & Dọn kỹ thuật):**
  - Thêm `src/components/ErrorBoundary.jsx` bọc toàn app trong `src/main.jsx`.
  - Xử lý triệt để toàn bộ cảnh báo `oxlint` về **`0 errors / 0 warnings`** theo chuẩn React 19 Compiler.
  - Thêm bộ unit test `src/utils/scheduleConflict.test.js` (`npm test` chạy bằng `node --test`, không thêm dependency).
  - Xóa file rác template Vite (`src/App.css`, `src/assets/*`, `public/favicon.svg`, `public/icons.svg`, `.code`) và viết lại `README.md` chuẩn Study Connect.
- **Cụm P2.2 (ConfirmModal & Trạng thái tuyển SV của nhóm):**
  - Thêm `src/components/ConfirmModal.jsx` và thay thế toàn bộ 12 `window.confirm` trong `CourseDetail.jsx`, `GroupRoom.jsx`, `GroupAttendanceTab.jsx`, `GroupResourcesTab.jsx`.
  - Kích hoạt `study_groups.status` (`Đang mở` / `Tạm đóng tuyển` / `Đã kết thúc`) đồng bộ từ DB (`20261226_p2_2_group_status_guard.sql`: CHECK constraint + trigger chặn SV mới vào khi nhóm đóng) đến UI (badge, chỉnh trạng thái trong modal sửa nhóm, khóa nút đăng ký và lọc `Còn chỗ`).
- **Tối ưu DB Advisors (`20261226_db_advisors_optimization.sql`):**
  - Thu hồi quyền `EXECUTE` khỏi `PUBLIC`/`anon`/`authenticated` cho 6 hàm trigger `SECURITY DEFINER` cũ (`anon_security_definer_function_executable`: `6 → 0`).
  - Tạo 19 index phủ cho toàn bộ khóa ngoại (`unindexed_foreign_keys`: `19 → 0`).
- **Sửa lỗi quyền DML bảng & Hoàn thiện chuẩn nộp dự án (`20261226_fix_table_dml_grants.sql`):**
  - Cấp quyền DML tối thiểu cho `authenticated` (và `service_role`, không cấp `anon`) trên 6 bảng thiếu `GRANT` do `pg_default_acl` của `postgres` (`course_enrollments`, `user_busy_schedules`, `attendance_sessions`, `attendance_records`, `resource_public_votes`, và `SELECT/UPDATE/DELETE` cho `notifications`), khắc phục triệt để lỗi `403 / 42501`; cập nhật `handleToggleEnroll` hiển thị rõ `err.message`.
  - Tách code-splitting (`React.lazy` cho `CourseDetail`, `GroupRoom`, `BusySchedulePanel`, `ProfilePage` + vendor chunks trong `vite.config.js`), giảm bundle chính từ `779 kB` xuống **`118 kB`** (`0` cảnh báo Vite).
  - Bổ sung `src/utils/domainValidation.js` + `src/utils/domainValidation.test.js` nâng bộ unit test lên **17/17 pass** (giá trị biên sức chứa `1, 2, 80, 81`, email HCMUS 10 số, ngưỡng Public 60%, vắng > 2 buổi, dung lượng 15 MB).
  - Bổ sung `.github/workflows/ci.yml` (CI chạy `oxlint`, `npm test`, `npm run build`), `LICENSE` (MIT), bộ sơ đồ Mermaid (`docs/ARCHITECTURE_AND_DIAGRAMS.md`) và tài liệu vấn đáp + kịch bản demo 5 phút (`docs/DEFENSE_GUIDE.md`).

## 5. Quy ước làm việc khi tiếp quản
- Nếu yêu cầu mới thiếu dữ kiện quan trọng hoặc có điểm chưa rõ, cần hỏi trực tiếp để chốt trước khi sửa code/SQL.
- Chia nhỏ thay đổi theo từng cụm file gọn, giữ khớp `props` giữa `App.jsx` -> `Navbar` / `CourseDetail` / `GroupRoom`.
- Luôn chạy `npm run build` tại thư mục dự án trước khi `git commit` và `git push`.