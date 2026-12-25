# Tài liệu Chuẩn bị Báo cáo & Vấn đáp — Study Connect (FIT · HCMUS)

Tài liệu này được thiết kế để **1 người có thể trả lời trọn vẹn** hoặc **nhóm 3 người chia vai** khi trình bày và trả lời thẩm vấn môn *Nhập môn CNTT — Chương 7: Kỹ thuật Phần mềm*. Toàn bộ câu trả lời đều bám sát bằng chứng thực tế trong mã nguồn và cơ sở dữ liệu, **trung thực với cả điểm mạnh lẫn hạn chế kỹ thuật** (giảng viên đánh giá rất cao tư duy kỹ sư khách quan thay vì nói quá).

---

## Cách chia vai (nếu nhóm có 3 người)
- **Người 1 (Product / Nghiệp vụ & Demo):** Trình bày bài toán, 6 câu hỏi Slide 6 (Câu 1 & 4), điều khiển demo trực tiếp trên web.
- **Người 2 (Kiến trúc / Database & Bảo mật):** Giải thích kiến trúc, ERD/Sequence (`docs/ARCHITECTURE_AND_DIAGRAMS.md`), cơ chế RLS, Trigger `FOR UPDATE`, duyệt Public 60% và Heatmap ẩn danh.
- **Người 3 (Kiểm thử / CI-CD & Quản trị AI):** Trình bày chiến lược test (17 unit test biên + QA 52 task), GitHub Actions CI, tối ưu bundle, câu chuyện fix lỗi `42501` và nguyên tắc kiểm soát AI.

*(Nếu chỉ 1 người báo cáo: đọc liền mạch Phần A → B → C, giữ thời lượng demo đúng 5 phút.)*

---

## Phần A — Trả lời chuẩn 6 câu hỏi thảo luận (Slide 6)

### 1. Xác định 3 yêu cầu chức năng và 2 yêu cầu chất lượng
**Yêu cầu chức năng (Functional Requirements — đã hoàn thiện đủ):**
1. **Quản lý học phần & Tìm/Tạo/Tham gia nhóm ôn tập:** Đăng ký học phần (`course_enrollments`), tìm kiếm nhanh `Ctrl + K`, lọc theo 6 đơn vị/khoa & trạng thái còn chỗ, kiểm tra xung đột lịch bận cá nhân, tham gia/rời nhóm với sức chứa tối đa 80 SV (tách Mentor khỏi sức chứa).
2. **Cộng tác trong phòng học nhóm:** Thảo luận Realtime (WebSocket), bình chọn lịch học kèm Heatmap giờ rảnh chung ẩn danh, xuất lịch sang Google Calendar (`RRULE:FREQ=WEEKLY`), điểm danh chuyên cần (`PRESENT / ABSENT / EXCUSED`, Ma trận, xuất CSV UTF-8, cảnh báo đỏ khi vắng > 2 buổi).
3. **Kết nối khóa trên & Chia sẻ tài liệu có kiểm duyệt:** Góc Khóa trên chia sẻ kinh nghiệm học & lợi ích môn học; tải tài liệu lên Supabase Storage (≤ 15 MB) hoặc dán link; tài liệu nhóm mặc định nội bộ và tự động Public ra kho môn khi đạt `>= 60%` đồng ý.

**Yêu cầu chất lượng / Phi chức năng (Non-Functional Requirements):**
1. **Bảo mật & Toàn vẹn dữ liệu (`Security & Correctness`):** Bật RLS trên 16/16 bảng; khóa cứng ở tầng DB chống người ngoài đọc chat/tài liệu nội bộ, chống tự sửa MSSV/vai trò Mentor, chống đăng ký trùng chỗ cuối bằng `SELECT ... FOR UPDATE`.
2. **Hiệu năng & Khả năng sử dụng (`Efficiency & Usability`):** Tách code-splitting (`React.lazy` + vendor chunk) giảm bundle chính từ `779 kB` xuống `118 kB`, phủ 19 index cho toàn bộ khóa ngoại, giao diện responsive tương thích Desktop/Tablet/Mobile, phản hồi thao tác nhanh dưới 1–2 giây trên tập dữ liệu hiện tại.

### 2. Các thành phần chính của hệ thống
Theo sơ đồ tại `docs/ARCHITECTURE_AND_DIAGRAMS.md`:
- **Frontend SPA (`React 19 + Vite 8 + Tailwind v4`, deploy Vercel):** Giao diện, định tuyến URL (`react-router-dom`), phát hiện trùng lịch phía client.
- **Tầng API & Xác thực (`Supabase Auth + PostgREST`):** Quản lý JWT phiên đăng nhập, chuẩn email 10 số HCMUS, khôi phục mật khẩu, kiểm tra quyền trên mọi request.
- **Tầng Realtime & Lưu trữ tệp (`Supabase Realtime + Storage`):** Đẩy tin nhắn chat và thông báo cá nhân tức thời qua WebSocket; lưu trữ tệp học thuật ≤ 15 MB có whitelist MIME.
- **Cơ sở dữ liệu (`PostgreSQL 17`):** 16 bảng, 19 FK indexes, RLS 100%, 18 triggers bảo vệ quy tắc nghiệp vụ và RPC thống kê ẩn danh.
- **Module mở rộng độc lập (GĐ2):** Dịch vụ AI gợi ý nhóm/chủ đề (thiết kế tách rời để lỗi AI không ảnh hưởng luồng lõi).

### 3. Ít nhất 3 tình huống kiểm thử quan trọng
1. **Kiểm thử giá trị biên sức chứa (Boundary Value Analysis):** Sức chứa nhóm hợp lệ là `[2..80]` (đã viết unit test tự động tại `src/utils/domainValidation.test.js` kiểm tra `1, 2, 80, 81`, kèm kiểm tra Mentor không chiếm slot SV).
2. **Kiểm thử tranh chấp đồng thời (Concurrency / Race Condition):** 2 sinh viên cùng bấm "Tham gia" khi nhóm chỉ còn đúng 1 chỗ → Trigger `validate_group_member_write()` khóa hàng bằng `SELECT ... FOR UPDATE` đảm bảo chỉ 1 người vào được, người thứ 2 nhận thông báo từ chối rõ ràng.
3. **Kiểm thử bảo mật & phân quyền (Security Testing):** Sinh viên chưa vào nhóm dán thẳng URL phòng nhóm hoặc gọi API đọc `group_messages` / `resources (is_public = false)` → bị chặn bởi RLS và URL guard; SV thử hủy học phần khi còn trong nhóm → bị chặn bởi trigger `guard_course_enrollment_change()`.

### 4. Mô hình phát triển phần mềm được chọn và vì sao
- **Chọn: Agile kết hợp Iterative & Incremental (lặp và tăng trưởng).**
- **Bằng chứng thực tế trong `git log`:** Nhóm chia nhỏ theo các vòng lặp có bản chạy được sau mỗi mốc:
  - *Vòng 1 (MVP):* 20 môn học, Auth chuẩn HCMUS, nhóm ôn tập, lịch bận, điểm danh & vote 60%.
  - *Vòng 2 (`P0`):* Siết bảo mật RLS, Triggers, chuyển chat polling 5s → Realtime.
  - *Vòng 3 (`P1.1 → P1.3`):* URL routing, Hồ sơ/Quên mật khẩu, Heatmap + CSV + Google Calendar RRULE, Upload file Storage & Thông báo Realtime.
  - *Vòng 4 (`P2 → P2.2` + Tối ưu):* `ErrorBoundary`, `ConfirmModal`, trạng thái tuyển SV, 19 FK indexes, code-splitting, unit test & CI.
- **Vì sao không dùng Waterfall:** Thời gian chỉ có 4 tuần, yêu cầu nghiệp vụ của sinh viên FIT (chuẩn email 10 số, sức chứa 80, tách Mentor, quy chế vắng > 2 buổi) thay đổi và làm rõ dần trong quá trình thử nghiệm; Agile giúp kiểm chứng sớm trên người dùng và sửa lỗi thực tế nhanh.

### 5. AI hỗ trợ nhóm ở những công việc nào
- **Phân tích & Thiết kế:** Gợi ý các trường hợp biên dễ sót (trùng chỗ cuối, tự sửa `is_senior`), dựng nháp sơ đồ ERD/Sequence/DFD từ schema thật.
- **Hiện thực:** Sinh mã giao diện Tailwind, viết hàm phân tích chuỗi giờ tiếng Việt (`scheduleConflict.js`), viết SQL migration cho RLS/Triggers/RPC.
- **Kiểm thử & Vận hành:** Đọc log lỗi Postgres/PostgREST để khoanh vùng nguyên nhân nhanh (điển hình là lỗi `42501`), gợi ý bộ unit test và danh sách 52 tình huống QA.
- **Tài liệu:** Tổng hợp `project-context.md`, `docs/schema.md`, `README.md`.

### 6. Những quyết định/thao tác bắt buộc con người kiểm tra trước khi thực hiện
1. **Chốt quy tắc nghiệp vụ & phạm vi:** Ví dụ giữ song song 20 tài khoản Demo 6 số, chọn sức chứa `80` thay vì `12`, quyết định bỏ placeholder AI để tập trung luồng lõi.
2. **Duyệt thay đổi cơ sở dữ liệu & quyền bảo mật:** Mọi thao tác mang tính phá hủy (`DROP TABLE`, `TRUNCATE`, sửa chính sách RLS/GRANT) phải được kiểm tra kỹ trước khi chạy lên môi trường thật.
3. **Xác nhận kết quả kiểm thử độc lập (Validation):** Không tin hoàn toàn vào test do AI viết — thành viên nhóm phải tự thao tác trực tiếp trên bản production (chính nhờ test tay mới phát hiện ngay lỗi `42501` trên `course_enrollments`!).
4. **Quyết định triển khai & bảo vệ bí mật:** Không đưa `.env`, mật khẩu thật hay khóa `service_role` vào prompt; kiểm soát lệnh `git push` lên nhánh `main`.

---

## Phần B — 15 câu hỏi "thẩm vấn" xoáy nhất & cách trả lời

### Q1. Code dự án này AI viết hết hả? Em hiểu thực sự chỗ nào?
> **Cách trả lời:** "Nhóm em dùng AI làm trợ lý lập trình đúng như tinh thần bài giảng cho phép, nhưng **kiến trúc nghiệp vụ và các cơ chế then chốt nhóm em nắm rõ và kiểm soát trực tiếp**. Ví dụ em có thể giải thích ngay 3 cơ chế khó nhất trong DB mà nhóm thiết kế: (1) khóa hàng `SELECT ... FOR UPDATE` chống 2 SV tranh chỗ cuối; (2) cách tách RLS bằng hàm `SECURITY DEFINER` tránh đệ quy vô hạn; và (3) trigger tự động tính tỷ lệ `>= 60%` duyệt Public tài liệu." *(Sau đó sẵn sàng mở `docs/schema.md` chỉ đúng hàm nếu thầy hỏi tiếp.)*

### Q2. Làm sao đảm bảo 2 sinh viên cùng bấm "Tham gia" khi nhóm chỉ còn 1 chỗ không bị vượt sức chứa?
> **Trả lời:** "Nếu chỉ kiểm tra số lượng ở Frontend (React) thì 2 người bấm cùng lúc vẫn sẽ lọt cả 2. Vì vậy nhóm em xử lý ở **tầng PostgreSQL** trong trigger `BEFORE INSERT` tên là `validate_group_member_write()`: ngay đầu trigger có câu lệnh `SELECT * FROM public.study_groups WHERE id = new.group_id FOR UPDATE`. Câu lệnh này khóa hàng của nhóm đó trong transaction; request thứ 2 buộc phải chờ request thứ 1 commit xong rồi mới đếm lại số sinh viên (`role <> 'mentor'`), thấy đã đủ `max_members` nên ném ngoại lệ `P0001` từ chối ngay."

### Q3. Nếu sinh viên dùng DevTools/Postman gửi request trực tiếp sửa `is_senior = true` để làm Mentor hoặc đọc trộm tin nhắn nhóm khác thì sao?
> **Trả lời:** "Hệ thống không dựa vào việc ẩn nút trên giao diện. Thứ nhất, mọi bảng đều bật **Row-Level Security (RLS)**: bảng `group_messages`, `schedule_options`, `attendance_*` và tài liệu nội bộ đều dùng policy `is_group_member(group_id)` nên người ngoài gọi thẳng API vẫn nhận kết quả rỗng. Thứ hai, bảng `profiles` gắn trigger `trg_guard_profile_immutable_fields`: nếu request từ role `authenticated` cố đổi `mssv`, `is_senior` hoặc `status` sẽ lập tức bị Postgres chặn với mã lỗi `42501`."

### Q4. Slide 44 ví dụ sức chứa 2–12, sao nhóm em làm tới 80?
> **Trả lời:** "Nhóm em khảo sát thực tế ở Khoa CNTT: các nhóm ôn thi cuối kỳ theo lớp/khóa có thể đông hơn 12 bạn (hoặc mở buổi ôn tập chung do Mentor khóa trên hướng dẫn). Vì vậy nhóm chốt miền giá trị `[2..80]` (mặc định tạo nhóm là 8 SV, có thể tùy chỉnh tới 80), khóa cứng bằng `CHECK (max_members BETWEEN 2 AND 80)` trong DB và viết unit test kiểm tra đúng các giá trị biên `1, 2, 80, 81`. Mentor không bị tính vào giới hạn này."

### Q5. Slide 4 và 27 có tính năng "AI gợi ý nhóm & chủ đề ôn tập", sao web của em không có?
> **Trả lời:** "Ban đầu nhóm có khối `AI Study Advisor`, nhưng khi đối chiếu **Slide 12** (cân nhắc chi phí, rủi ro và phạm vi 4 tuần) và nguyên tắc trung thực sản phẩm, nhóm quyết định **xóa bỏ giao diện giả lập** để tập trung làm thật, chắc chắn toàn bộ luồng cốt lõi (đăng ký môn, chống trùng lịch, Realtime, Storage, bảo mật). Về kiến trúc (*Extensibility*), hệ thống đã có sẵn dữ liệu cấu trúc (`courses.chapters`, `user_busy_schedules`, `study_groups`) và lớp RPC/API tách biệt để ở giai đoạn 2 có thể gắn thêm dịch vụ AI gợi ý mà không cần sửa kiến trúc lõi — và nếu dịch vụ AI lỗi, SV vẫn tìm/vào nhóm bình thường (*Fault Tolerance*)."

### Q6. Trong Use Case mẫu (Slide 31) có "Quản trị viên — Xử lý báo cáo vi phạm", sao chưa làm?
> **Trả lời:** "Nhóm ưu tiên hoàn thiện 3 vai trò vận hành hàng ngày trước là **Sinh viên**, **Mentor khóa trên** và **Trưởng nhóm** (kèm cơ chế tự quản kỷ luật điểm danh vắng > 2 buổi và bỏ phiếu 60% kiểm duyệt tài liệu Public). Vai trò **Quản trị viên (Admin)** và bảng báo cáo vi phạm được nhóm ghi nhận rõ trong sơ đồ Use Case là **hướng phát triển Giai đoạn 2**, tránh ôm đồm làm dang dở."

### Q7. Trong quá trình làm với AI, nhóm có gặp lỗi nghiêm trọng nào trên môi trường thật không?
> **Trả lời (Rất ăn điểm!):** "Có ạ — đây là bài học thực tế nhất của nhóm về **Integration Testing** và **Corrective Maintenance**. Khi mới deploy lên Vercel, toàn bộ code React build sạch, RLS policy viết đúng cú pháp, nhưng bấm *Đăng ký học phần* thì bị lỗi `403`. Nhóm tra cứu trực tiếp Supabase Postgres Logs và phát hiện lỗi `42501 permission denied`: do `pg_default_acl` của role `postgres` chỉ cấp `TRUNCATE/REFERENCES/TRIGGER` chứ không tự cấp `SELECT/INSERT/UPDATE/DELETE` cho `authenticated` ở 6 bảng tạo mới (`course_enrollments`, `user_busy_schedules`, `notifications`, `attendance_*`, `resource_public_votes`). Ngoài ra hàm `catch` ở Frontend ban đầu nuốt mất `err.message`. Nhóm đã viết migration `20261226_fix_table_dml_grants.sql` cấp đúng quyền tối thiểu (riêng `notifications` không cấp `INSERT` vì chỉ trigger tạo), sửa Frontend hiển thị rõ lỗi và kiểm tra lại logs."

### Q8. Slide 23 nêu yêu cầu "5.000 SV đồng thời mùa thi" và "phản hồi < 2 giây" — nhóm chứng minh thế nào?
> **Trả lời (Trung thực tuyệt đối):** "Nhóm xin nói thẳng là **chưa chạy Load Test giả lập 5.000 người dùng đồng thời** do giới hạn hạ tầng Free tier của Supabase/Vercel và thời gian 4 tuần. Tuy nhiên nhóm đã làm 3 tối ưu nền tảng đo đạc được: (1) tách code-splitting (`React.lazy` + vendor chunks) đưa bundle JS chính từ `779 kB` xuống **`118 kB`** (`30.9 kB` gzip); (2) đánh đủ **19 index** cho toàn bộ khóa ngoại (`unindexed_foreign_keys: 19 -> 0`); (3) thay cơ chế polling 5 giây ở chat nhóm bằng WebSocket Realtime để giảm mạnh số query lặp. Nhóm cũng nhận diện rõ nút thắt lớn nhất nếu scale lên 5.000 SV là hàm `fetchAllData` trong `App.jsx` hiện tải chưa phân trang — cần bổ sung pagination/filtering phía server và nâng cấp gói kết nối DB khi triển khai quy mô toàn trường."

### Q9. Mở code thấy `CourseDetail.jsx` hơn 2.400 dòng và `GroupRoom.jsx` hơn 1.700 dòng — vậy có dễ bảo trì không?
> **Trả lời:** "Thưa thầy, nhóm **thừa nhận thẳng đây là nợ kỹ thuật lớn nhất về Maintainability** của phiên bản đầu tiên, đúng như câu Slide 48: *'Phần mềm dễ tạo ra chưa chắc dễ bảo trì'*. Nhóm đã bắt đầu tách các phần chuyên biệt ra riêng (`GroupAttendanceTab`, `GroupResourcesTab`, `ConfirmModal`, `scheduleConflict.js`, `domainValidation.js`, `resourceStorage.js`), nhưng cố ý **không tái cấu trúc lớn 2 file trên ngay sát ngày nộp** để tránh rủi ro phát sinh lỗi hồi quy (regression) ảnh hưởng demo. Sau đợt nộp này, bước *Preventive Maintenance* ưu tiên số 1 là tách 5 tab trong `CourseDetail` và custom hooks tải dữ liệu ra các module dưới 400 dòng."

### Q10. Cơ chế duyệt Public 60% tài liệu nhóm hoạt động ra sao nếu sau khi Public có thêm người vào nhóm làm tỷ lệ tụt xuống dưới 60%?
> **Trả lời:** "Nhóm đã lường trước tình huống này ở tầng DB. Hàm `recalculate_resource_public_status(p_resource_id, p_allow_demote)` có tham số `p_allow_demote`: khi thành viên **bỏ phiếu hoặc rút phiếu**, `p_allow_demote = true` nên nếu tỷ lệ rớt xuống dưới 60% tài liệu quay về nội bộ. Nhưng khi **nhóm có thêm thành viên mới** (`sync_group_resources_on_member_change`), trigger truyền `p_allow_demote = false` — nghĩa là nhóm đông lên sẽ không tự động gỡ bỏ các tài liệu đã được cộng đồng nhóm thông qua trước đó."

### Q11. Heatmap gợi ý giờ rảnh chung có vi phạm quyền riêng tư lịch bận cá nhân không?
> **Trả lời:** "Không ạ. Bảng `user_busy_schedules` bị khóa chặt bằng RLS `auth.uid() = user_id` nên không ai đọc được lịch bận chi tiết (phòng học, ghi chú) của bạn khác. Để vẽ Heatmap trong phòng nhóm, nhóm viết hàm RPC `get_group_common_availability(p_group_id)` chạy `SECURITY DEFINER`: bước đầu tiên hàm kiểm tra `is_group_member(p_group_id)` (người ngoài gọi bị chặn `42501`), sau đó chỉ `COUNT(DISTINCT user_id)` trả về con số tổng hợp ẩn danh `busy_count / free_count` theo 3 buổi × 7 ngày."

### Q12. Tại sao hệ thống bắt buộc email 10 số HCMUS khi đăng ký nhưng vẫn cho đăng nhập 6 số?
> **Trả lời:** "Để chống tài khoản ảo, mọi đăng ký mới bắt buộc đúng chuẩn `8 số MSSV + 2 số cuối CCCD + @student.hcmus.edu.vn`, hệ thống tự tách khóa cứng MSSV `UNIQUE`. Còn 20 tài khoản 6 số (`240101`–`270215`, mật khẩu `Study@123`) là bộ dữ liệu giả lập phục vụ chấm bài/demo nhanh mà không cần email trường thật; nhóm tách riêng regex đăng ký (`STUDENT_EMAIL_REGEX`) và đăng nhập (`DEMO_EMAIL_REGEX`) nên không ai có thể tạo tài khoản 6 số mới."

### Q13. Quyền của Trưởng nhóm và Mentor khác nhau thế nào?
> **Trả lời:** "Hàm `is_group_manager(group_id)` cấp quyền quản trị chung cho cả **Người tạo nhóm (`creator_id`)** và **Mentor hỗ trợ (`role = 'mentor'`)**: sửa lịch/link/trạng thái tuyển SV, chốt lịch poll, tạo buổi điểm danh và mời rời thành viên vắng quá 2 buổi. Tuy nhiên chỉ duy nhất `creator_id` có quyền **Giải tán nhóm** (khóa ở policy `DELETE` của `study_groups`), và không ai được mời `creator_id` ra khỏi nhóm (khóa ở policy `group_members_delete_manager`)."

### Q14. Quy trình kiểm thử và CI/CD của nhóm gồm những gì?
> **Trả lời:** "Gồm 3 lớp: (1) **Kiểm thử tự động & tĩnh cục bộ/CI:** `.github/workflows/ci.yml` tự chạy `oxlint` (0 lỗi, 0 cảnh báo), `npm test` (17 unit test bằng `node --test` kiểm tra xung đột lịch, biên sức chứa `1, 2, 80, 81`, email 10 số, ngưỡng 60%, vắng > 2, file 15 MB) và `npm run build` mỗi khi push/PR lên `main`; (2) **Continuous Deployment:** Vercel tự deploy khi `main` cập nhật; (3) **Kiểm thử thủ công/chấp nhận:** Bảng QA 52 tình huống kiểm thử 2 cửa sổ trực tiếp trên production."

### Q15. Giấy phép phần mềm và bản quyền mã nguồn mở nhóm xử lý ra sao?
> **Trả lời:** "Dự án đặt giấy phép **MIT** (`LICENSE`). Toàn bộ thư viện phụ thuộc chính (`react`, `react-dom`, `react-router-dom`, `vite`, `tailwindcss`, `@supabase/supabase-js` đều MIT; `lucide-react` ISC) đều tương thích mở, không dính thư viện Copyleft mạnh (GPL) gây xung đột. Khi dùng AI, nhóm kiểm tra lại logic/nguồn gốc code, không copy nguyên khối không rõ nguồn và không gửi khóa bí mật hay dữ liệu cá nhân thật vào prompt."

---

## Phần C — Kịch bản Demo 5 phút "không bao giờ fail"

### Chuẩn bị 5 phút trước khi lên trình bày
1. Mở sẵn **Cửa sổ 1 (Chrome thường):** Đăng nhập tài khoản **Mentor** `240101` (`Study@123`) tại `https://study-connect-pi-livid.vercel.app`.
2. Mở sẵn **Cửa sổ 2 (Chrome ẩn danh):** Đăng nhập tài khoản **Sinh viên** `260201` (`Study@123`).
3. Mở sẵn 2 tab phụ ở Cửa sổ 1: **GitHub Repo** (hiển thị Actions CI + `docs/ARCHITECTURE_AND_DIAGRAMS.md`) và **Terminal** (sẵn sàng gõ `npm test` nếu thầy hỏi về kiểm thử).
4. Kiểm tra mạng/4G dự phòng.

### Luồng Demo đúng 5 phút

| Mốc thời gian | Thao tác trực tiếp trên màn hình | Thông điệp nhấn mạnh cho giảng viên |
| :---: | --- | --- |
| **0:00 – 0:50** | Mở tab đăng ký (chỉ nhanh regex 10 số HCMUS chặn Gmail → tự tách MSSV 8 số). Vào Cửa sổ 2 (`260201`), nhấn `Ctrl + K` tìm `CSC10012` / `Toán - Tin học`. Mở `/dashboard` chỉ lưới **Lịch bận 3 buổi × 7 ngày** đang tô đỏ ô trùng giờ với nhóm học. | Chứng minh đúng bài toán FIT · HCMUS, tìm nhanh, phát hiện trùng lịch thực tế. |
| **0:50 – 2:15** | Mở nhóm **`Vi tích phân 1B - K26` (`MTH00003`)** song song ở cả 2 cửa sổ (`240101` Mentor và `260201` SV).<br/>• Gửi 1 tin nhắn ở Cửa sổ 1 → Cửa sổ 2 **hiện ngay lập tức** (WebSocket Realtime).<br/>• Chuyển tab `Lịch học / Poll`: chỉ **Heatmap giờ rảnh chung ẩn danh**, chỉ nút **Thêm vào Google Calendar** (có lặp hàng tuần `RRULE`), chỉ cột thành viên `9/80 SV` (**tách riêng Mentor**). | Chứng minh Realtime, bảo vệ quyền riêng tư lịch bận, phân tách Mentor khỏi sức chứa. |
| **2:15 – 3:30** | Ở Cửa sổ 1 (Mentor): mở tab **`Điểm danh`** → chuyển sang chế độ **Ma trận tổng hợp**, bấm **Xuất CSV** (giải thích UTF-8 BOM không lỗi font Excel & quy chế cảnh báo đỏ `> 2` buổi vắng).<br/>Mở tab **`Tài liệu`**: chỉ nút tải file thật (Supabase Storage ≤ 15 MB) và thanh tiến độ **Bình chọn duyệt Public >= 60%**. | Chứng minh chiều sâu nghiệp vụ thực tế và tự động hóa qua DB Trigger + Storage. |
| **3:30 – 4:15** | Ở Cửa sổ 2 (SV `260201`): thử bấm **hủy đăng ký môn `MTH00003`** → hệ thống chặn vì đang ở trong nhóm. Chỉ trạng thái `Tạm đóng tuyển` ở Cửa sổ 1 (Mentor chỉnh được nhưng **không có nút Giải tán nhóm**). | Chứng minh ràng buộc nghiệp vụ cứng & phân quyền thực sự (không chỉ giao diện). |
| **4:15 – 5:00** | Chuyển sang tab GitHub / Tài liệu: mở nhanh `docs/ARCHITECTURE_AND_DIAGRAMS.md` (chỉ Sequence `FOR UPDATE`), tab Actions CI xanh và kết thúc bằng 2 bài học KTPM (fix lỗi `42501` & lộ trình tách file lớn sau giai đoạn 1). | Ghi điểm tuyệt đối về **tư duy kỹ sư phần mềm** (SDLC, Testing, CI/CD, tự phản biện). |

### Phương án dự phòng (nếu mạng phòng học chập chờn)
- Nếu mất mạng cục bộ: chuyển sang giải thích trên bộ sơ đồ `docs/ARCHITECTURE_AND_DIAGRAMS.md`, chạy `npm test` và `npm run build` ngay trên localhost để chứng minh mã nguồn và kiểm thử tự động chạy thật.

---

## Phần D — Checklist 10 phút trước khi nộp bài
- [ ] Đã đẩy code mới nhất lên GitHub (`main`), kiểm tra **GitHub Actions CI báo xanh** và **Vercel deploy `READY`**.
- [ ] Đã chạy qua **Nhóm 1 (`T1.1–T1.5`)** trong `qa_test_checklist.md` trên điện thoại & máy tính, không còn lỗi `403`.
- [ ] Dọn sạch dữ liệu test rác (nhóm test, buổi điểm danh test, tin nhắn test lung tung) để màn hình demo sạch đẹp.
- [ ] Đọc lướt **Phần A** và **Q1, Q2, Q3, Q5, Q7, Q8, Q9** ở **Phần B** một lần trước khi vào phòng vấn đáp.
