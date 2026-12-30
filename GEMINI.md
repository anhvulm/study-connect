# Workspace Rules — Study Connect (HCMUS — Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM)

## 1. Nguồn sự thật bắt buộc
- Luôn đọc @c:\Project\study-connect\project-context.md và @c:\Project\study-connect\docs\schema.md trước khi viết code hoặc SQL.
- Tuyệt đối không đoán tên bảng, cột, RLS policy hay trigger ngoài @c:\Project\study-connect\docs\schema.md (có thể tra cứu trực tiếp qua Supabase MCP nếu đã kết nối).
- Khi cần thay đổi DB: luôn lưu file SQL vào `docs/migrations/`. Khi đã kết nối Supabase MCP và tự tin thay đổi an toàn, được phép tự chạy migration, kiểm chứng lại (advisors + truy vấn kiểm tra) và tự cập nhật @c:\Project\study-connect\docs\schema.md mà không cần chờ xác nhận trước (trừ thao tác phá hủy dữ liệu như `DROP TABLE` / `TRUNCATE` hoặc khi có điểm chưa rõ).

## 2. Nguyên tắc làm việc
- Thiếu dữ kiện hoặc có điểm chưa rõ thì dừng lại hỏi trực tiếp, không tự ý suy diễn; còn lại khi đã rõ yêu cầu và tự tin chạy ổn thì chủ động thực hiện và kiểm chứng luôn không cần hỏi lại.
- Chia thay đổi theo cụm nhỏ, chỉ sửa đúng file liên quan, giữ khớp props giữa `src/App.jsx` và `src/components/**`.
- Tuyệt đối không sửa `.env`. Không tự ý chạy `git push` khi chưa được yêu cầu.

## 3. Quy tắc nghiệp vụ cứng
- Phạm vi toàn trường **ĐH Khoa học Tự nhiên, ĐHQG-HCM (HCMUS)** (9 Khoa / 24 Ngành đại học).
- MSSV đúng 8 số (`UNIQUE` ở `profiles`). Email đăng ký & đăng nhập chấp nhận chuẩn `@student.hcmus.edu.vn` cả **8 chữ số** (`26000001@...`) lẫn **10 chữ số** (`8 số MSSV + 2 số cuối CCCD`); luôn tự cắt 8 số đầu làm `mssv`. Bộ 20 tài khoản Demo đã chuẩn hóa sang **8 chữ số `26000001`–`26000020`** (`Study@123`).
- Phân quyền hệ thống 3 cấp trên `profiles.system_role`: `'student'` (Sinh viên), `'moderator'` (Người kiểm duyệt / Mentor khóa trên), `'admin'` (Quản trị viên). Cờ `profiles.can_create_group` khóa tạo nhóm cho tài khoản spam.
- Luồng kiểm duyệt nhóm: SV tạo nhóm -> kiểm tra khóa spam, từ khóa cấm & giới hạn nhóm từ `system_settings` -> `study_groups.approval_status = 'PENDING'` (trừ khi bật `auto_approve_groups` hoặc người tạo là `moderator`/`admin`). Nhóm hỗ trợ công tắc `requires_member_approval` (thành viên mới vào ở trạng thái `PENDING` chờ Trưởng nhóm/Mentor duyệt thành `ACCEPTED`), nhãn nhóm chính thức `is_official` và tạm khóa `is_locked`.
- Sức chứa tối đa 80 SV/nhóm (`max_members` trong `[2, 80]`), tách Mentor (`role = 'mentor'`) khỏi sức chứa sinh viên.
- Bắt buộc đăng ký học phần (`course_enrollments`) trước khi tạo/vào nhóm; chặn hủy môn khi còn ở trong nhóm.
- Điểm danh: cảnh báo đỏ và cho phép mời rời nhóm khi `ABSENT > 2`.
- Tài liệu nhóm mặc định `is_public = false`, tự động Public khi đạt >= 60% đồng ý qua DB trigger.

## 4. Kiểm chứng
- Sau khi sửa code, luôn chạy `npm run lint`, `npm test` và `npm run build` để chắc chắn không lỗi biên dịch rồi mới báo xong.
- Khi thay đổi nghiệp vụ hoặc DB, cập nhật lại @c:\Project\study-connect\project-context.md và @c:\Project\study-connect\docs\schema.md.
