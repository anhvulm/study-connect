# Workspace Rules — Study Connect (FIT · HCMUS)

## 1. Nguồn sự thật bắt buộc
- Luôn đọc @project-context.md và @docs/schema.md trước khi viết code hoặc SQL.
- Tuyệt đối không đoán tên bảng, cột, RLS policy hay trigger ngoài @docs/schema.md (có thể tra cứu trực tiếp qua Supabase MCP nếu đã kết nối).
- Khi cần thay đổi DB: luôn lưu file SQL vào `docs/migrations/`. Khi đã kết nối Supabase MCP và tự tin thay đổi an toàn, được phép tự chạy migration, kiểm chứng lại (advisors + truy vấn kiểm tra) và tự cập nhật @docs/schema.md mà không cần chờ xác nhận trước (trừ thao tác phá hủy dữ liệu như `DROP TABLE` / `TRUNCATE` hoặc khi có điểm chưa rõ).

## 2. Nguyên tắc làm việc
- Thiếu dữ kiện hoặc có điểm chưa rõ thì dừng lại hỏi trực tiếp, không tự ý suy diễn; còn lại khi đã rõ yêu cầu và tự tin chạy ổn thì chủ động thực hiện và kiểm chứng luôn không cần hỏi lại.
- Chia thay đổi theo cụm nhỏ, chỉ sửa đúng file liên quan, giữ khớp props giữa `src/App.jsx` và `src/components/**`.
- Tuyệt đối không sửa `.env`. Không tự ý chạy `git push` khi chưa được yêu cầu.

## 3. Quy tắc nghiệp vụ cứng
- MSSV đúng 8 số (`UNIQUE` ở `profiles`), đăng ký mới bắt buộc email 10 số `@student.hcmus.edu.vn`; giữ song song đăng nhập cho 20 tài khoản Demo 6 số.
- Sức chứa tối đa 80 SV/nhóm (`max_members <= 80`), tách Mentor (`role = 'mentor'`) khỏi sức chứa sinh viên.
- Bắt buộc đăng ký học phần (`course_enrollments`) trước khi tạo/vào nhóm; chặn hủy môn khi còn ở trong nhóm.
- Điểm danh: cảnh báo đỏ và cho phép mời rời nhóm khi `ABSENT > 2`.
- Tài liệu nhóm mặc định `is_public = false`, tự động Public khi đạt >= 60% đồng ý qua DB trigger.

## 4. Kiểm chứng
- Sau khi sửa code, luôn chạy `npm run build` để chắc chắn không lỗi biên dịch rồi mới báo xong.
- Khi thay đổi nghiệp vụ hoặc DB, nhắc cập nhật lại @project-context.md và @docs/schema.md.