# PROJECT CONTEXT — Study Connect (HCMUS — ĐH Khoa học Tự nhiên, ĐHQG-HCM)

Tài liệu ngữ cảnh kỹ thuật và nghiệp vụ dùng để bàn giao cho thành viên nhóm khi phát triển và bảo trì dự án.

## 1. Tổng quan & Tech Stack
- **Mục tiêu:** Nền tảng kết nối học nhóm, quản lý lịch bận, điểm danh và chia sẻ tài liệu/kinh nghiệm từ khóa trên dành cho **toàn bộ sinh viên Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM (HCMUS)**.
- **Frontend:** React 19 + Vite 8 + Tailwind CSS v4 + `react-router-dom` + `lucide-react`.
- **Backend / Database / Auth:** Supabase (`epjcdonizzpqurqhtcvd`, gói Free — PostgreSQL 17, Auth, RLS, Triggers, Realtime, Storage).
- **Deploy & Repo:** GitHub Public (`https://github.com/anhvulm/study-connect`, MIT License, CI GitHub Actions xanh) tự động deploy lên Vercel (`https://study-connect-pi-livid.vercel.app`).
- **Học kỳ hiển thị:** HK1 2026–2027.

## 2. Cấu trúc thư mục chính (`src/`)
- `src/App.jsx`: Điều phối đăng nhập, định tuyến URL (`/`, `/dashboard`, `/courses`, `/courses/:courseCode`, `/courses/:courseCode/groups/:groupId`, `/profile`, `/admin`, `/reset-password`), bảo vệ quyền truy cập `/admin`, nạp dữ liệu Supabase, lọc theo 6 đơn vị và đăng ký/hủy học phần.
- `src/supabaseClient.js`: Khởi tạo Supabase client từ biến môi trường `.env`.
- `src/constants/academic.js`: Hằng số toàn trường HCMUS (khóa `K26`–`K22`, 9 Khoa / 24 Ngành trong `HCMUS_FACULTIES` & `HCMUS_MAJORS`, giữ alias tương thích ngược `FIT_MAJORS`/`FIT_SPECIALIZATIONS`), `SYSTEM_ROLES` (`student`, `moderator`, `admin`) và helper phân quyền/tách chuyên ngành.
- `src/utils/domainValidation.js`: Ràng buộc nghiệp vụ dùng chung (sức chứa `2..80`, kiểm tra điều kiện vào/duyệt thành viên/khóa nhóm `canStudentJoinGroup`, kiểm tra đề xuất nhóm `validateGroupProposal`, regex email 8 số & 10 số `STUDENT_EMAIL_REGEX`, ngưỡng Public 60%, vắng > 2 buổi, dung lượng 15 MB).
- `src/utils/adminStats.js`: Hàm thuần thống kê quản trị (`buildGroupGrowthSeries` theo 14 ngày / 8 tuần / 6 tháng, `buildUserGroupStats`, `validateSystemSettings`, nhãn `REPORT_TARGET_LABELS` & `AUDIT_ACTION_META`).
- `src/utils/scheduleConflict.js`: Phân tích chuỗi/giờ học, kiểm tra xung đột lịch và tạo link Google Calendar chuẩn `dates` + `recur=RRULE:FREQ=WEEKLY`.
- `src/utils/resourceStorage.js`: Tải/xóa tệp trên bucket Supabase Storage `study-resources` (≤ 15 MB).
- `src/components/Auth.jsx`: Đăng nhập / Đăng ký (`Đăng ký`) chuẩn sinh viên toàn trường HCMUS (chấp nhận cả 8 số & 10 số, dropdown Ngành học theo 9 Khoa / 24 Ngành), 3 thẻ điền nhanh tài khoản Demo 8 số đại diện đủ 3 vai trò (`26000002` Admin, `26000001` Kiểm duyệt/Mentor, `26000006` SV), Quên mật khẩu & Đặt lại mật khẩu.
- `src/components/ProfilePage.jsx`: Hồ sơ cá nhân (`/profile`) hiển thị badge phân quyền 3 cấp & cảnh báo hạn chế tạo nhóm, chọn Ngành học theo 9 Khoa / 24 Ngành HCMUS & đổi mật khẩu.
- `src/components/Navbar.jsx`: Thanh điều hướng responsive (menu hamburger xổ xuống trên màn hình `< 1024px`, thanh ngang gọn sạch từ `1024px` trở lên kèm mục `Quản trị`/`Kiểm duyệt` cho `admin`/`moderator`), menu hồ sơ (kèm vai trò 3 cấp, lối vào `/admin` & nút mở lại Hướng dẫn sử dụng), chuông thông báo cá nhân hóa Realtime (`notifications`, chống tràn mép trên mobile), nhóm của tôi và nút tìm kiếm nhanh (giữ phím tắt nền `Ctrl + K`).
- `src/components/OnboardingModal.jsx`: Popup Hướng dẫn sử dụng nhanh 4 bước cho người mới (tự hiện mỗi lần vào web cho đến khi bấm `"Không hiện nữa"` mới lưu `sc_onboarding_done_<uid>` trong `localStorage`; đóng thường bằng `X`/`Esc`/`Bắt đầu sử dụng` vẫn hiện lại lần sau để tiện demo; mở lại bất cứ lúc nào qua nút `?` góc dưới phải hoặc menu tài khoản).
- `src/components/CoursePattern.jsx`: Ảnh bìa SVG tự sinh cho thẻ môn học.
- `src/components/CourseDetail.jsx`: Chi tiết môn (5 tab: `Khóa học`, `Góc Khóa trên`, `Nhóm ôn tập`, `Kho tài liệu`, `Thành viên`), chọn GV, đề cương 5 chương, luồng đề xuất nhóm (qua `CourseGroupModal`), vào nhóm **1 chạm** khi chưa đăng ký môn, hủy yêu cầu `PENDING`, badge `is_official` / `is_locked` / `approval_status` / `requires_member_approval`, nút báo cáo vi phạm (`ReportModal`) và cảnh báo trùng lịch.
- `src/components/CourseGroupModal.jsx`: Modal tạo / đề xuất nhóm ôn tập, kiểm tra trước bằng `validateGroupCapacity` & `validateGroupProposal` + `system_settings`, công tắc `"Cho bất kỳ ai vào / Duyệt thành viên mới"` (`requires_member_approval`), checkbox nhóm chính thức `is_official` dành riêng cho Admin.
- `src/components/ReportModal.jsx`: Hộp thoại gửi báo cáo vi phạm tái sử dụng cho 4 loại đối tượng (`group`, `message`, `resource`, `tip`) lưu vào bảng `reports`.
- `src/components/BusySchedulePanel.jsx`: Lưới lịch bận cá nhân 3 buổi × 7 ngày, tô đỏ ô trùng giờ với nhóm.
- `src/components/GroupRoom.jsx`: Phòng học nhóm (4 tab: `Lịch học / Poll`, `Điểm danh`, `Thảo luận`, `Tài liệu`), khu vực Duyệt/Từ chối thành viên `PENDING` ở cột phải, banner & khóa thao tác khi `is_locked`, công tắc `requires_member_approval` trong modal sửa nhóm, báo cáo nhóm/tin nhắn (`ReportModal`), chat Supabase Realtime.
- `src/components/GroupSchedulePollTab.jsx`: Bảng `"Đề xuất khoảng thời gian rảnh"` 3 buổi × 7 ngày (bấm chọn ô -> chỉnh giờ -> Submit ngay bên dưới, hỗ trợ nhập tự do), khối thống kê đề xuất nổi bật cho Mentor/Trưởng nhóm bấm `"Chốt lịch phù hợp nhất"`, danh sách bình chọn đồng bộ mẫu số `acceptedMembers`.
- `src/components/GroupAttendanceTab.jsx`: Điểm danh `PRESENT / ABSENT / EXCUSED`, ghi chú lý do, Ma trận tổng hợp, Xuất CSV (UTF-8 BOM), cảnh báo đỏ khi vắng > 2 buổi.
- `src/components/GroupResourcesTab.jsx`: Kho tài liệu nội bộ nhóm (upload file ≤ 15 MB / dán link) + bình chọn Public >= 60%.
- `src/components/AdminPage.jsx` & `src/components/admin/**`: Trang Quản trị & Kiểm duyệt (`/admin`, tải `React.lazy` riêng) gồm 7 tab: `AdminOverviewTab` (4 KPI + biểu đồ SVG tăng trưởng nhóm + top môn + thao tác gần nhất), `AdminApprovalsTab` (xét duyệt đề xuất tạo nhóm), `AdminGroupsTab` (lập nhóm chính thức, xem thành viên, gắn/gỡ chính thức, tạm khóa/mở khóa, đổi trưởng nhóm, xóa nhóm), `AdminUsersTab` (tra cứu hồ sơ nhóm làm trưởng/tham gia, cấp/thu hồi `moderator`, khóa quyền tạo nhóm, gửi nhắc nhở), `AdminReportsTab` (xem bằng chứng trực tiếp, cảnh cáo, xóa nội dung vi phạm, đóng/khóa nhóm, chốt xử lý báo cáo), `AdminSettingsTab` (cấu hình `system_settings`), `AdminAuditTab` (lọc & tìm lịch sử thao tác `audit_logs`).
- `src/components/ConfirmModal.jsx` & `src/components/ErrorBoundary.jsx`: Hộp thoại xác nhận và màn hình bẫy lỗi toàn app.

## 3. Quy tắc nghiệp vụ cốt lõi (Domain Rules)
1. **Định danh HCMUS (8 số & 10 số):**
   - MSSV cố định đúng **8 chữ số**, ràng buộc `UNIQUE` ở `profiles`.
   - Email đăng ký/đăng nhập chấp nhận cả **8 số** (`26000001@student.hcmus.edu.vn`) lẫn **10 số** (`8 số MSSV + 2 số cuối CCCD@student.hcmus.edu.vn`). Tự cắt 8 số đầu điền khóa cứng vào `mssv`.
   - Bộ 20 tài khoản Demo đã nâng cấp in-place lên 8 số `26000001`–`26000020` (`Study@123`, mật khẩu giữ nguyên).
2. **Phân quyền 3 cấp (`profiles.system_role`):**
   - `student`: Sinh viên tiêu chuẩn (tạo nhóm gửi đề xuất duyệt nếu chưa bật `auto_approve_groups`).
   - `moderator`: Mentor / Kiểm duyệt (giữ nguyên mã vai trò `moderator` ở DB do Admin cấp, đồng nhất nhãn hiển thị là `Mentor / Kiểm duyệt`; xét duyệt đề xuất nhóm, xử lý báo cáo vi phạm, tạo nhóm không cần chờ duyệt; không duyệt thành viên ngang sang nhóm khác mà mình không quản lý).
   - `admin`: Quản trị viên hệ thống (toàn quyền: quản lý nhóm chính thức/tạm khóa/xóa/đổi trưởng nhóm, cấp/thu hồi quyền Kiểm duyệt, khóa quyền tạo nhóm tài khoản spam, chỉnh `system_settings`).
   - Tài khoản `admin` hiện có: `26120480` (Lâm Anh Vũ), `26120019` (Trần Thị Minh Ánh), Demo `26000002` (Trần Quốc Bảo).
   - Tài khoản `moderator` (Mentor) hiện có: `26000001`, `26000003`, `26000004`, `26000005`.
3. **Kiểm duyệt nhóm & Thành viên:**
   - `study_groups.approval_status`: `'PENDING' | 'APPROVED' | 'REJECTED'`. SV bị khóa `can_create_group = false`, dùng từ khóa cấm hoặc vượt `max_groups_per_student` bị chặn ở tầng DB trigger (`trg_validate_study_group_insert`).
   - `study_groups.requires_member_approval`: Khi `true`, SV mới bấm vào nhóm sẽ ở `group_members.status = 'PENDING'` chờ Trưởng nhóm/Mentor duyệt thành `'ACCEPTED'` (DB trigger ép trạng thái, client không thể tự vượt rào).
   - `study_groups.is_official`: Nhãn nhóm chính thức khoa/lớp (chỉ Admin tạo/gắn nhãn).
   - `study_groups.is_locked`: Tạm khóa nhóm (chặn sửa/vào nhóm mới, chỉ Admin khóa/mở khóa).
4. **Sức chứa, Điểm danh & Duyệt Public 60%:**
   - Tối đa **80 SV/nhóm** (`max_members` trong `[2, 80]`), tách Mentor (`role = 'mentor'`) khỏi sức chứa.
   - Bắt buộc đăng ký học phần (`course_enrollments`) trước khi tạo/vào nhóm; chặn hủy môn khi còn ở trong nhóm.
   - Điểm danh: cảnh báo đỏ và cho phép mời rời nhóm khi `ABSENT > 2`.
   - Tài liệu nhóm mặc định `is_public = false`, tự động Public khi đạt >= 60% đồng ý qua DB trigger.
5. **Khóa học & Ngành/Chuyên ngành:**
   - 20 học phần thật trên DB thuộc 6 đơn vị (`CNTT`, `Toán - Tin học`, `Vật lý - VLKT`, `Hóa học`, `Sinh học`, `Thỉnh giảng PLĐC`), mỗi môn 3 GV và 5 chương đề cương.
   - 9 Khoa / 24 Ngành đại học toàn trường HCMUS khai báo tại `src/constants/academic.js`.

## 4. Nhật ký quyết định & Cột mốc
- **P0 – P2.2 & Tối ưu ban đầu (`20261225`–`20261226`):** Siết RLS, DB triggers sức chứa/60%/hủy môn, URL routing, Profile/Quên mật khẩu, Ma trận/CSV điểm danh, Google Calendar RRULE, RPC `get_group_common_availability`, Supabase Storage `study-resources` (15 MB), bảng `notifications` Realtime, `ErrorBoundary`, `ConfirmModal`, `study_groups.status`, DML grants, code-splitting (`118 kB` bundle chính), CI GitHub Actions & MIT License.
- **Chặng 0 (`20261230` — Dọn nền Workspace):**
  - Dọn dẹp các tài liệu nháp cũ và đưa các file Word/Excel góp ý vào `.gitignore` để giữ kho mã nguồn sạch sẽ.
- **Chặng 1 (`20261230` — Database Phân quyền 3 cấp, Kiểm duyệt & Demo 8 số):**
  - Phân tích `StudyConnect.xlsx`: sheet `Mon_hoc` là bản nháp cũ 6 môn mã giả (`IT101`/`MA101`), nên **giữ nguyên 20 môn thật chuẩn HCMUS** trên DB; sheet `Tai_khoan` chứa đúng 20 nhân vật Demo hiện có nâng cấp từ 6 số lên 8 số -> đã cập nhật **in-place theo UUID** đồng bộ `auth.users`, `auth.identities` và `public.profiles` sang `26000001`–`26000020`.
  - Migration `docs/migrations/20261230_phase1_hcmus_roles_moderation_and_demo8.sql` (đã áp dụng qua Supabase MCP, `0` lệnh `DROP`):
    - Thêm `profiles.system_role`, `can_create_group`, `create_ban_reason`.
    - Tạo schema nội bộ `private` (`private.is_admin`, `private.is_moderator_or_admin`).
    - Thêm bảng `system_settings`, `reports`, `audit_logs` + RLS + DML grants + FK indexes.
    - Thêm `study_groups.approval_status`, `requires_member_approval`, `is_official`, `is_locked`, `locked_reason`, `rejection_reason`, `reviewed_by`, `reviewed_at` + CHECK constraint cho `group_members.status` (`PENDING | ACCEPTED`).
    - Triggers kiểm duyệt & thông báo tự động + RPC `public.admin_send_notification`.
    - Cập nhật 23 RLS policies bằng `ALTER POLICY` dùng `(select auth.uid())`, giảm cảnh báo `auth_rls_initplan` từ `9 → 0`.
  - Mở rộng `src/constants/academic.js` (9 Khoa / 24 Ngành HCMUS, `SYSTEM_ROLES`), `src/utils/domainValidation.js` (email 8/10 số, `validateGroupProposal`, trạng thái duyệt/khóa nhóm) + unit tests, đồng bộ tối thiểu `Auth.jsx` sang 8/10 số & 3 thẻ Demo 8 số mới.
  - Xuất lại `docs/schema.md` từ DB thật (253 dòng gồm `public` + `private`).
- **Chặng 2 (`20261230` — Giao diện toàn trường HCMUS, Trang chủ & Onboarding):**
  - `Auth.jsx`: đổi toàn bộ nhãn/thương hiệu sang toàn trường HCMUS, đổi tab `"Đăng ký tài khoản mới"` -> `"Đăng ký"`, bỏ câu `"10 số"`/`"6 số"` gây hiểu nhầm, rút gọn 3 khối giới thiệu cột trái và nhóm `<optgroup>` 9 Khoa / 24 Ngành.
  - `ProfilePage.jsx`: hiển thị badge phân quyền 3 cấp (`system_role`) & trạng thái `can_create_group`, dropdown Ngành học 9 Khoa HCMUS, tỉa bỏ mô tả phụ & lưu ý Demo 6 số cũ.
  - `Navbar.jsx`: tinh gọn nút tìm kiếm (bỏ `<kbd>Ctrl K</kbd>`, giữ phím tắt nền), hiển thị vai trò 3 cấp, bổ sung icon thông báo kiểm duyệt và mục `"Hướng dẫn sử dụng"`.
  - Tạo `OnboardingModal.jsx` (4 bước, điều hướng bàn phím & thanh tiến trình, lưu `sc_onboarding_done_<uid>` trong `localStorage`, mở lại qua nút `?` hoặc menu hồ sơ).
  - `App.jsx` & `BusySchedulePanel.jsx` & `ErrorBoundary.jsx`: giữ Hero Banner xanh đậm trên Trang chủ (chỉnh chữ toàn trường HCMUS), bỏ 4 thẻ thống kê số đếm, sắp xếp Trang chủ thành **(1) Mốc thời gian → (2) Các môn đã đăng ký → (3) Các học phần truy cập gần đây** (tái sử dụng `renderTimelineSection` cho cả Trang tổng quan); xóa dòng `"Mẹo: Nhấn Ctrl + K..."` và popup phím tắt cũ; đổi điều hướng mặc định khi đăng xuất/khôi phục/bẫy lỗi về `'/'`.
- **Chặng 3 (`20261230` — Kiểm duyệt nhóm, Duyệt thành viên, Báo cáo & UX Đề xuất lịch rảnh):**
  - Tách 3 component gọn: `ReportModal.jsx` (báo cáo `group`/`message`/`resource`/`tip`), `CourseGroupModal.jsx` (đề xuất nhóm + `validateGroupProposal` + `system_settings` + công tắc `requires_member_approval` + cờ `is_official` cho Admin), `GroupSchedulePollTab.jsx` (bảng `"Đề xuất khoảng thời gian rảnh"` chọn ô → chỉnh giờ → Submit + thống kê đề xuất nổi bật & nút `"Chốt lịch phù hợp nhất"` cho Mentor/Trưởng nhóm).
  - `CourseDetail.jsx`: luồng tạo nhóm gửi đề xuất duyệt (nạp `system_settings` & `myLedGroupCount`), vào nhóm / tạo nhóm **1 chạm** khi chưa đăng ký môn (tự xác nhận đăng ký môn + tham gia/xin vào nhóm), hủy yêu cầu `PENDING`, badge `Nhóm chính thức` / `Tạm khóa` / `Chờ duyệt` / `Bị từ chối` / `Duyệt thành viên` kèm lý do, nút báo cáo vi phạm cho nhóm/bài chia sẻ/tài liệu.
  - `GroupRoom.jsx`: tách `acceptedMembers` và `pendingMembers` (truyền `acceptedMembers` sang tab Điểm danh & Tài liệu), khu vực Duyệt/Từ chối thành viên `PENDING` ở cột phải, banner & khóa thao tác khi `is_locked`, công tắc `requires_member_approval` trong modal chỉnh sửa nhóm, báo cáo nhóm & tin nhắn, gộp logic `handleProposeSlot` tự cộng phiếu nếu trùng khung giờ.
  - `App.jsx`: tách `myAcceptedGroupIds` / `myAnyGroupIds` để chặn hủy môn khi còn yêu cầu `PENDING`, bảo vệ URL trực tiếp vào nhóm chưa duyệt / chưa là thành viên chính thức, và chỉ đếm nhóm `APPROVED` trên thẻ môn học.
- **Chặng 4 (`20261230` — Trang Quản trị & Kiểm duyệt `/admin`):**
  - Migration `docs/migrations/20261230_phase4_admin_moderation_polish.sql` (đã áp dụng qua Supabase MCP, `0` lệnh `DROP`):
    - Vá `notify_study_group_moderation()` khi đổi trưởng nhóm ở nhóm đầy sức chứa (`UPDATE` trực tiếp trước khi `INSERT`), hiển thị tên + MSSV trong `audit_logs`, ghi thêm `SET_OFFICIAL_GROUP` / `UNSET_OFFICIAL_GROUP`.
    - Thêm `notify_report_events()` (`trg_notify_report_events`) tự thông báo Mod/Admin khi có báo cáo mới, báo lại người gửi & ghi `audit_logs` khi `RESOLVED` / `DISMISSED`.
    - Thêm `audit_system_settings_update()` (`trg_audit_system_settings_update`) tự ghi `UPDATE_SETTINGS` khi đổi `system_settings`.
    - Thu hồi quyền `EXECUTE` trực tiếp của cả 3 hàm trigger `SECURITY DEFINER` khỏi `public, anon, authenticated`. Xuất lại `docs/schema.md` (258 dòng dữ liệu).
  - Thêm `src/utils/adminStats.js` + `src/utils/adminStats.test.js` (24/24 unit test pass).
  - Xây dựng `src/components/AdminPage.jsx` (`React.lazy` tách chunk riêng `111.34 kB`) cùng 7 tab trong `src/components/admin/` (`AdminOverviewTab`, `AdminApprovalsTab`, `AdminGroupsTab`, `AdminUsersTab`, `AdminReportsTab`, `AdminSettingsTab`, `AdminAuditTab`). Không ghi trùng `audit_logs` giữa client và DB triggers (client chỉ ghi `DELETE_GROUP`, `CLOSE_GROUP`, `WARN_USER`, `DELETE_REPORTED_CONTENT`).
  - Tích hợp route `/admin` + guard quyền trực tiếp trong `App.jsx` và mục `Quản trị`/`Kiểm duyệt`, menu hồ sơ & icon thông báo mới trong `Navbar.jsx`.
- **Chặng 5 (`20261230` — Nghiệm thu, Vá lỗi biên/Realtime/Responsive, E2E & Commit):**
  - Đối chiếu 100% 40 dòng góp ý trong `Đánh giá StudyConnect.docx` với mã nguồn & DB Supabase (`epjcdonizzpqurqhtcvd`: 20 tài khoản Demo 8 số, 20 học phần thật, `system_settings`, `reports`, `audit_logs`, `0` lỗi `auth_rls_initplan`).
  - Thay `public/logo-fit.png` (logo FIT cũ) bằng `public/favicon.svg` dùng chung toàn trường HCMUS và cập nhật `index.html`, viết lại `README.md` khớp 100% tính năng Chặng 1–4 (`24 unit test`).
  - Polish giao diện & nghiệp vụ: tách 3 màu vai trò Demo (gỡ nhãn `CNTT01`) trên `Auth.jsx`; đồng bộ lời nhắn vào nhóm 1 chạm ở `CourseDetail.jsx` & `OnboardingModal.jsx`; tỉa mô tả phụ dư thừa ở `CourseDetail.jsx`, `GroupRoom.jsx`, `GroupAttendanceTab.jsx`, `GroupResourcesTab.jsx`.
  - Lọc phiếu lịch theo `acceptedMembers` (`validVotes` & `uniqueVoterCount`) ở `GroupSchedulePollTab.jsx`; bổ sung nút báo cáo vi phạm cho tài liệu nhóm trong `GroupResourcesTab.jsx` -> `GroupRoom.jsx`.
  - Polish `/admin`: tách bộ lọc `Quản trị viên` / `Người kiểm duyệt` / `Sinh viên` / `Bị hạn chế` + badge vai trò/môn phụ trách trong modal hồ sơ & tối ưu độ rộng cột bảng ở `AdminUsersTab.jsx`; xóa nhóm trước khi gửi thông báo/audit ở `AdminGroupsTab.jsx`; dọn tệp Supabase Storage khi xóa tài liệu vi phạm, bảo đảm `targetGroup` cho báo cáo nhóm và hiện tên/MSSV người nhận cảnh cáo ở `AdminReportsTab.jsx`.
  - Vá lỗi biên & đồng bộ qua rà soát sâu + E2E:
    - `App.jsx`: tự động gọi `fetchAllData` nền khi nhận thông báo Realtime đổi quyền/trạng thái (`REFRESH_DATA_NOTIF_TYPES`) và `await fetchAllData` trước khi điều hướng trong `handleOpenNotifPath` (tránh URL guard bật cảnh báo sai).
    - `CourseDetail.jsx`: lọc đề xuất `PENDING`/`REJECTED` của người khác khỏi danh sách nhóm môn học (để Mod/Admin chỉ xử lý tập trung tại `/admin` -> `Xét duyệt`, người tạo vẫn thấy đề xuất của mình).
    - `domainValidation.js` + `CourseGroupModal.jsx` + `CourseDetail.jsx` + `domainValidation.test.js`: tách tham số `isAdmin` khỏi `isPrivileged` trong `validateGroupProposal` khớp 100% DB trigger `validate_study_group_insert` (`moderator` chỉ vượt giới hạn số nhóm, không vượt từ khóa cấm/khóa tạo nhóm).
    - `Navbar.jsx`: nâng cấp menu responsive đầy đủ — ẩn thanh tab ngang dưới `1024px` sang menu hamburger xổ xuống (`#mobile-primary-nav`) dùng chung nguồn `navItems`, giữ thanh ngang đủ 4 tab từ `1024px` trở lên và chống tràn mép mobile (`fixed inset-x-3`) cho dropdown Thông báo & Nhóm của tôi; đã xác minh trên trình duyệt ở `390×844`, `779×668`, `1024×768` và `1280×800`.
  - Đã kiểm thử End-to-End trực tiếp trên trình duyệt (`http://localhost:5173`, tài khoản Demo Admin `26000002`, chế độ chỉ đọc): pass cả 5 luồng (Auth 9 Khoa/24 Ngành, Onboarding 4 bước & Trang chủ, `/admin` đủ 7 tab, `CSC10003` & phòng nhóm `G002`, responsive `779×668` & `1280×800`), `0` console errors, `0` failed requests.

## 5. Lộ trình các Chặng tiếp theo (Backlog đã chốt với chủ dự án)
- **Chặng 2:** ✅ Đã hoàn thành (`20261230`).
- **Chặng 3:** ✅ Đã hoàn thành (`20261230`).
- **Chặng 4:** ✅ Đã hoàn thành (`20261230`).
- **Chặng 5 (Nghiệm thu & Commit):** ✅ Đã hoàn thành (`20261230`).
- **Chặng 6 (`20261230` — Siết RLS duyệt thành viên & đồng nhất nhãn `Mentor / Kiểm duyệt`):**
  - Migration `docs/migrations/20261230_phase6_tighten_member_approval_rls.sql` (đã áp dụng qua Supabase MCP):
    - Siết policy `group_members_update_manager` chỉ cho `public.is_group_manager(group_id)` (bỏ `OR private.is_moderator_or_admin()` để `moderator` ngoài nhóm không thể duyệt thành viên vào nhóm của người khác, đồng bộ với policy `DELETE`).
    - Cập nhật thông báo tự động trong `notify_profile_moderation_change()` sang `"Mentor / Kiểm duyệt"` và thu hồi `EXECUTE` trực tiếp khỏi `public, anon, authenticated`.
  - Đồng nhất nhãn hiển thị `moderator` → `"Mentor / Kiểm duyệt"` tại `academic.js`, `Auth.jsx`, `AdminUsersTab.jsx`, `CourseGroupModal.jsx`, `CourseDetail.jsx`, `App.jsx`; đổi `"Vai trò tham gia Study Connect"` → `"Đối tượng học tập"` và `placeholder="26CNTT1"` → `"VD: Lớp sinh hoạt"` ở `Auth.jsx`.
  - Kiểm chứng SQL thực tế trên nhóm `G001`: Mentor/Trưởng nhóm (`26000001`) = `true`, Admin (`26000002`) = `true`, Moderator ngoài nhóm (`26000003`) = `false`, SV (`26000006`, `26000007`) = `false`.
- **Chặng 7 (`20261230` — Hoàn thiện UX còn tồn, seed demo `/admin` & soạn migration gộp RLS):**
  - `src/App.jsx`: thu gọn Hero banner Trang chủ (`py-5 sm:py-6`, tiêu đề `text-xl sm:text-2xl`) để hiện trọn hơn khối **Mốc thời gian** ngay khung nhìn đầu tiên trên laptop `1280×800`; truyền `profile` vào `OnboardingModal`.
  - `src/components/OnboardingModal.jsx`: bổ sung nhắc gọn `"Đề xuất khoảng thời gian rảnh"` (bước 3), **Báo cáo vi phạm** (bước 4) và dòng gợi ý `/admin` riêng cho tài khoản `admin`/`moderator`.
  - `src/components/Auth.jsx`: rút gọn câu phụ tab Đăng ký thành `"Dùng email sinh viên @student.hcmus.edu.vn (MSSV 8 số)."` (vẫn giữ hỗ trợ 8 & 10 số ở tầng xử lý).
  - Seed dữ liệu demo sạch trên Supabase (`epjcdonizzpqurqhtcvd`): gắn `is_official = true` cho `G001` & `G002`, bật `requires_member_approval = true` cho `G002` + `26000006` (`PENDING`), thêm `2` đề xuất nhóm `PENDING` (`26000007` môn `CSC10012`, `26000008` môn `MTH00045`) và `1` báo cáo `PENDING` (`26000009` trên `G005`).
  - Đã áp dụng migration `docs/migrations/20261230_phase7_consolidate_rls_policies.sql` và dọn sạch toàn bộ bản ghi `[E2E-TEST]` trên Supabase (`e2e_groups = 0`, `e2e_reports = 0`, `e2e_logs = 0`, `groups_total = 9`, `groups_pending = 2`, `reports_pending = 1`, `pending_members = 1`). Cảnh báo `multiple_permissive_policies` giảm từ **`4 → 0`**. Đã đồng bộ `docs/schema.md`. (`auth_leaked_password_protection` đang `DISABLED` do dự án chạy gói Supabase Free.)
- **Chặng 8 (`20261231` — Hoàn thiện Onboarding Demo & Chuẩn hóa Repo nộp Đồ án):**
  - `App.jsx` & `OnboardingModal.jsx`: đổi nút `"Bỏ qua"` → **`"Không hiện nữa"`** (`handleCloseOnboarding(dontShowAgain = false)`). Đóng thường (`X`, nền ngoài, `Esc`, `"Bắt đầu sử dụng"`) không ghi `localStorage`, giúp demo nhiều lần không bị ẩn mất hướng dẫn; chỉ khi bấm `"Không hiện nữa"` mới lưu `sc_onboarding_done_<uid> = 'true'`. Giữ nguyên khung Điền nhanh tài khoản Demo trên `Auth.jsx` để phục vụ demo/chấm đồ án.
  - Chuẩn hóa kho mã nguồn GitHub (`Public`, MIT License): thêm `.env.example`, gỡ `GEMINI.md` khỏi Git (đưa vào `.gitignore`, vẫn giữ cục bộ), xóa script `"pack"` (`repomix`) khỏi `package.json`, làm sạch `.gitignore` và tinh chỉnh `README.md` (thêm CI badge xanh, link Vercel live, bảng 3 tài khoản Demo, bước `git clone`).

### Snapshot trạng thái hiện tại (`2026-12-31`)
- **Trạng thái sản phẩm:** Hoàn chỉnh ~100% theo toàn bộ góp ý đồ án Nhập môn CNTT (HCMUS). `npm run lint` (`0` lỗi), `npm test` (`24/24` pass, 9 suites), `npm run build` xanh, CI GitHub Actions xanh (`passing`).
- **Database Supabase (`epjcdonizzpqurqhtcvd`, gói Free):**
  - `22 profiles` (100% MSSV 8 số: `3 admin`, `4 moderator` kiêm Mentor, `15 student`), `20 courses`, `9 study_groups` (gồm `2` đề xuất `PENDING`, `2` nhóm chính thức `G001`/`G002`), `1 report PENDING` (`G005`), `1 group_members PENDING` (`26000006` xin vào `G002`), `0` bản ghi `[E2E-TEST]`.
  - Advisors: `auth_rls_initplan = 0`, `multiple_permissive_policies = 0`; còn `8` hàm `SECURITY DEFINER` chủ ý cho RLS/RPC và `auth_leaked_password_protection` (bị khóa ở gói Free).
- **Hướng phát triển / nâng cấp tiếp theo (Backlog sau đồ án):**
  1. Thêm cờ môi trường `VITE_SHOW_DEMO_ACCOUNTS` để ẩn khung điền nhanh Demo khi triển khai cho sinh viên thật.
  2. Nhập thời khóa biểu tự động (`.ics` / Portal HCMUS) điền nhanh lưới `user_busy_schedules`.
  3. Gợi ý nhóm học theo độ tương hợp khung giờ rảnh, giảng viên và mục tiêu.
  4. Mở rộng danh mục học phần cho đủ 9 Khoa, thêm PWA / Web Push nhắc lịch học nhóm.
  5. Khi triển khai thật lên gói Supabase Pro: bật `Leaked Password Protection`.

## 6. Quy ước làm việc khi tiếp quản
- Luôn giữ khớp `props` giữa `App.jsx` -> `Navbar` / `CourseDetail` / `GroupRoom` / `AdminPage` / `OnboardingModal`.
- Sau mỗi chặng sửa code: chạy `npm run lint`, `npm test`, `npm run build` và cập nhật lại `project-context.md` / `docs/schema.md`.
