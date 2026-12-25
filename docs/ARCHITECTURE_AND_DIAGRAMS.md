# Kiến trúc & Bộ sơ đồ mô hình hóa — Study Connect (FIT · HCMUS)

Tài liệu này mô hình hóa toàn bộ hệ thống **Study Connect** bám sát 100% mã nguồn thực tế (`src/**`) và lược đồ cơ sở dữ liệu hiện hành (`docs/schema.md`, 16 bảng PostgreSQL 17 trên Supabase). Toàn bộ sơ đồ sử dụng **Mermaid** để hiển thị trực tiếp trên GitHub, VS Code và chèn vào slide/báo cáo.

---

## 1. Kiến trúc tổng thể hệ thống (System Architecture)

Hệ thống được tổ chức theo kiến trúc **Modular Monolith + BaaS (Backend-as-a-Service)** — phù hợp dự án khởi đầu 4 tuần (giảm độ phức tạp vận hành nhưng vẫn tách bạch lớp giao diện, API, xác thực, lưu trữ tệp và ràng buộc dữ liệu).

```mermaid
flowchart LR
    U["Người dùng (SV / Mentor / Trưởng nhóm)<br/>Desktop · Tablet · Mobile"] --> FE

    subgraph VERCEL["Vercel Edge Network (CD tự động từ GitHub main)"]
        FE["Frontend SPA — React 19 + Vite 8 + Tailwind v4<br/>Code-splitting: index 118 kB + lazy chunks"]
    end

    FE -->|"HTTPS REST + JWT"| API["Supabase PostgREST API<br/>(Tự sinh endpoint từ schema public)"]
    FE -->|"OAuth / Email + Pass"| AUTH["Supabase Auth<br/>(JWT + Reset Password)"]
    FE -->|"WebSocket"| RT["Supabase Realtime<br/>(group_messages, notifications)"]
    FE -->|"Upload / Download <= 15 MB"| ST["Supabase Storage<br/>Bucket: study-resources"]

    subgraph DB["PostgreSQL 17 (Database + Business Guardrails)"]
        RLS["Row-Level Security (16/16 bảng)<br/>+ 6 hàm helper SECURITY DEFINER"]
        TRG["18 Triggers & Constraints<br/>(FOR UPDATE, 60% Public, khóa MSSV)"]
        RPC["RPC: get_group_common_availability<br/>(Thống kê giờ rảnh ẩn danh)"]
        TBL[("16 bảng dữ liệu<br/>19 FK Covering Indexes")]
    end

    API --> RLS
    RT --> RLS
    AUTH -->|"Trigger handle_new_user"| TBL
    RLS --> TRG --> TBL
    API --> RPC --> TBL

    API -.->|"Tùy chọn — Giai đoạn 2 (Extensibility)"| AI["Dịch vụ AI gợi ý nhóm & chủ đề ôn tập<br/>(Độc lập, lỗi AI không làm sập lõi)"]
```

---

## 2. Sơ đồ Use Case (Phân quyền theo vai trò)

> **Lưu ý minh bạch phạm vi:** 3 tác nhân đầu tiên (`Sinh viên`, `Mentor khóa trên`, `Trưởng nhóm`) đã được hiện thực đầy đủ từ UI tới RLS/Trigger. Tác nhân `Quản trị viên` được đánh dấu nét đứt là hướng mở rộng giai đoạn tiếp theo.

```mermaid
flowchart LR
    SV(["Sinh viên FIT"])
    MN(["Mentor khóa trên (is_senior)"])
    LD(["Trưởng nhóm (creator_id)"])
    AD(["Quản trị viên (Giai đoạn 2)"])

    subgraph SYS["Hệ thống Study Connect"]
        UC1(("Đăng ký chuẩn 10 số HCMUS / Đăng nhập / Đổi MK"))
        UC2(("Quản lý hồ sơ & Lịch bận cá nhân"))
        UC3(("Đăng ký / Hủy học phần & Chọn GV"))
        UC4(("Tìm kiếm nhóm (Ctrl+K) & Kiểm tra trùng lịch"))
        UC5(("Tạo / Tham gia / Rời nhóm ôn tập"))
        UC6(("Thảo luận Realtime & Poll lịch + Heatmap"))
        UC7(("Tải lên tài liệu & Bình chọn Public >= 60%"))
        UC8(("Chia sẻ kinh nghiệm & Lợi ích môn học"))
        UC9(("Quản trị lịch, trạng thái nhóm & Chốt lịch"))
        UC10(("Điểm danh, Ma trận, Xuất CSV & Mời rời khi vắng > 2"))
        UC11(("Giải tán nhóm ôn tập"))
        UC12(("Xử lý báo cáo vi phạm & Quản lý danh mục môn"))
    end

    SV --- UC1
    SV --- UC2
    SV --- UC3
    SV --- UC4
    SV --- UC5
    SV --- UC6
    SV --- UC7

    MN --- UC6
    MN --- UC7
    MN --- UC8
    MN --- UC9
    MN --- UC10

    LD --- UC9
    LD --- UC10
    LD --- UC11

    AD -.- UC12
```

---

## 3. Sơ đồ thực thể kết hợp — ERD (16 bảng thực tế)

```mermaid
erDiagram
    profiles {
        uuid id PK
        text mssv UK "8 chu so, khoa cung"
        text full_name
        text cohort "K26..K22"
        text major
        text class_name
        boolean is_senior "Mentor"
        text support_course_code
        text status
    }

    courses {
        uuid id PK
        text code UK "VD: CSC10012"
        text name
        text department
        int credits
        text[] lecturers
        text[] chapters
    }

    course_enrollments {
        uuid id PK
        uuid user_id FK
        uuid course_id FK
        text selected_lecturer
        timestamptz enrolled_at
    }

    study_groups {
        uuid id PK
        uuid course_id FK
        uuid creator_id FK
        text group_code
        text name
        int max_members "CHECK 2..80"
        text status "Dang mo / Tam dong / Da ket thuc"
        int day_of_week
        text start_time
        text end_time
        text schedule_text
        text meeting_link
    }

    group_members {
        uuid group_id PK,FK
        uuid user_id PK,FK
        text role "member / leader / mentor"
        text status "ACCEPTED"
        int warning_count
    }

    group_messages {
        uuid id PK
        uuid group_id FK
        uuid user_id FK
        text content
        timestamptz created_at
    }

    schedule_options {
        uuid id PK
        uuid group_id FK
        uuid created_by FK
        text time_slot
    }

    schedule_votes {
        uuid option_id PK,FK
        uuid user_id PK,FK
    }

    attendance_sessions {
        uuid id PK
        uuid group_id FK
        uuid created_by FK
        text title
        date session_date
    }

    attendance_records {
        uuid session_id PK,FK
        uuid user_id PK,FK
        text status "PRESENT / ABSENT / EXCUSED"
        text note
    }

    resources {
        uuid id PK
        uuid course_id FK
        uuid group_id FK "NULL neu tai lieu mon"
        uuid uploader_id FK
        text title
        text url
        text storage_path
        int file_size
        boolean is_public "Mac dinh false trong nhom"
        timestamptz public_approved_at
    }

    resource_public_votes {
        uuid resource_id PK,FK
        uuid user_id PK,FK
        boolean approved
    }

    senior_tips {
        uuid id PK
        uuid course_id FK
        uuid author_id FK
        text title
        text study_experience
        text future_benefits
    }

    tip_upvotes {
        uuid tip_id PK,FK
        uuid user_id PK,FK
    }

    user_busy_schedules {
        uuid id PK
        uuid user_id FK
        int day_of_week "2..8"
        text session_period "Sang / Chieu / Toi"
        text start_time
        text end_time
        text room
    }

    notifications {
        uuid id PK
        uuid user_id FK
        text type
        text title
        text body
        text link_path
        boolean is_read
    }

    profiles ||--o{ course_enrollments : "dang ky"
    courses ||--o{ course_enrollments : "co SV hoc"
    courses ||--o{ study_groups : "co nhom"
    profiles ||--o{ study_groups : "tao nhom"
    study_groups ||--o{ group_members : "chua"
    profiles ||--o{ group_members : "tham gia"
    study_groups ||--o{ group_messages : "thao luan"
    profiles ||--o{ group_messages : "gui"
    study_groups ||--o{ schedule_options : "de xuat lich"
    schedule_options ||--o{ schedule_votes : "binh chon"
    profiles ||--o{ schedule_votes : "bo phieu"
    study_groups ||--o{ attendance_sessions : "to chuc"
    attendance_sessions ||--o{ attendance_records : "ghi nhan"
    profiles ||--o{ attendance_records : "duoc diem danh"
    courses ||--o{ resources : "kho tai lieu"
    study_groups ||--o{ resources : "tai lieu noi bo"
    profiles ||--o{ resources : "tai len"
    resources ||--o{ resource_public_votes : "duyet public"
    profiles ||--o{ resource_public_votes : "bo phieu"
    courses ||--o{ senior_tips : "kinh nghiem"
    profiles ||--o{ senior_tips : "chia se"
    senior_tips ||--o{ tip_upvotes : "duoc upvote"
    profiles ||--o{ tip_upvotes : "upvote"
    profiles ||--o{ user_busy_schedules : "khai bao lich ban"
    profiles ||--o{ notifications : "nhan thong bao"
```

---

## 4. Sơ đồ luồng dữ liệu — DFD (Tìm nhóm & Kiểm tra trùng lịch)

```mermaid
flowchart LR
    SV["Sinh viên"] -->|"Từ khóa (Ctrl+K), Khoa, Bộ lọc 'Còn chỗ'"| P1(("1.0 Lọc môn &<br/>tìm nhóm ôn tập"))
    D1[("D1: courses &<br/>study_groups &<br/>group_members")] -->|"Danh sách nhóm,<br/>số SV (trừ Mentor), status"| P1
    P1 -->|"Nhóm ứng viên + khung giờ"| P2(("2.0 Đối chiếu<br/>xung đột lịch"))
    D2[("D2: user_busy_schedules<br/>& nhóm đã tham gia")] -->|"Ca bận cá nhân &<br/>lịch nhóm khác"| P2
    P2 -->|"Danh sách nhóm kèm cảnh báo<br/>trùng lịch & trạng thái chỗ"| SV
    SV -->|"Bấm Tham gia nhóm"| P3(("3.0 Xác thực đăng ký môn<br/>& ghi nhận thành viên"))
    D3[("D3: course_enrollments")] -->|"Kiểm tra đã đăng ký môn"| P3
    P3 -->|"INSERT group_members (FOR UPDATE)"| D1
    P3 -->|"Trigger thông báo Realtime"| D4[("D4: notifications")]
```

---

## 5. Sơ đồ tuần tự — Sequence Diagrams

### 5.1. Tham gia nhóm ôn tập (Chống 2 SV cùng chiếm chỗ cuối)

```mermaid
sequenceDiagram
    actor SV as Sinh viên
    participant UI as React UI (CourseDetail)
    participant API as Supabase PostgREST + RLS
    participant TRG as Trigger validate_group_member_write()
    participant DB as PostgreSQL (study_groups / group_members)
    participant RT as Realtime (notifications)

    SV->>UI: Bấm "Tham gia nhóm"
    UI->>API: INSERT group_members (group_id, user_id, role='member')
    API->>API: Kiểm tra RLS group_members_insert_self<br/>(user_id = auth.uid() AND is_enrolled(course_id))
    API->>TRG: Kích hoạt BEFORE INSERT trigger
    TRG->>DB: SELECT * FROM study_groups WHERE id = group_id FOR UPDATE
    Note over TRG,DB: Khóa hàng study_groups giúp tuần tự hóa các request đồng thời.<br/>Nếu 2 SV cùng bấm khi chỉ còn 1 chỗ, request thứ 2 phải chờ và bị từ chối.
    TRG->>TRG: Kiểm tra status = 'Đang mở', vai trò hợp lệ,<br/>đếm SV hiện tại (role <> 'mentor') < max_members
    alt Hợp lệ & còn chỗ
        TRG-->>DB: Cho phép INSERT vào group_members
        DB->>RT: AFTER INSERT trigger notify_group_member_joined()<br/>gửi thông báo tới Trưởng nhóm & Mentor
        API-->>UI: 201 Created
        UI-->>SV: Toast thành công & mở phòng nhóm
    else Hết chỗ / Chưa đăng ký môn / Nhóm đóng
        TRG-->>API: RAISE EXCEPTION (SQLSTATE P0001 / 42501)
        API-->>UI: 400/403 kèm thông báo tiếng Việt
        UI-->>SV: Hiển thị lý do từ chối cụ thể
    end
```

### 5.2. Tải tài liệu nhóm & Tự động duyệt Public khi đạt >= 60%

```mermaid
sequenceDiagram
    actor UP as Thành viên tải lên
    actor MEM as Các thành viên nhóm
    participant UI as GroupResourcesTab
    participant ST as Supabase Storage (study-resources)
    participant DB as PostgreSQL (resources & votes)
    participant TRG as Trigger sync_resource_public_status()

    UP->>UI: Chọn tệp PDF (<= 15 MB) & bấm Đăng tài liệu
    UI->>ST: Upload vào folder "{auth.uid()}/{timestamp}-{file}"
    ST-->>UI: Trả về publicUrl & storage_path
    UI->>DB: INSERT resources (group_id, is_public = false, storage_path, ...)
    Note over DB: RLS resources_insert_valid ép buộc tài liệu nhóm luôn is_public = false.<br/>Trigger notify_group_resource_events gửi thông báo chờ vote cho cả nhóm.
    DB-->>UI: Đã lưu tài liệu nội bộ nhóm

    MEM->>UI: Bấm "Đồng ý Public"
    UI->>DB: UPSERT resource_public_votes (resource_id, user_id, approved = true)
    DB->>TRG: AFTER INSERT/UPDATE/DELETE kích hoạt recalculate_resource_public_status()
    TRG->>DB: Tính tỷ lệ = (số phiếu đồng ý hợp lệ) / (tổng thành viên ACCEPTED)
    alt Tỷ lệ >= 0.60 (60%)
        TRG->>DB: UPDATE resources SET is_public = true, public_approved_at = now()
        DB->>DB: Trigger bắn thông báo resource_public_approved tới cả nhóm
        Note over DB: Tài liệu tự động hiển thị trên Kho tài liệu công khai của môn học
    else Tỷ lệ < 0.60
        TRG-->>DB: Giữ nguyên is_public = false (chỉ thành viên nhóm thấy)
    end
```

---

## 6. Bảng phân rã thành phần chính của mã nguồn

| Tầng / Module | Đường dẫn chính | Trách nhiệm cốt lõi |
| --- | --- | --- |
| **Định tuyến & Trạng thái toàn cục** | `src/main.jsx`, `src/App.jsx`, `vercel.json` | Quản lý phiên đăng nhập, định tuyến URL (`react-router-dom`), code-splitting (`React.lazy`), tải dữ liệu & xử lý đăng ký học phần. |
| **Xác thực & Hồ sơ** | `src/components/Auth.jsx`, `src/components/ProfilePage.jsx` | Đăng ký 10 số HCMUS, đăng nhập Demo 6 số, quên/đặt lại mật khẩu, chỉnh sửa thông tin học vụ. |
| **Điều hướng & Thông báo** | `src/components/Navbar.jsx`, `src/components/ErrorBoundary.jsx`, `src/components/ConfirmModal.jsx` | Thanh điều hướng Moodle HCMUS, tìm kiếm `Ctrl + K`, chuông thông báo Realtime, bẫy lỗi toàn cục và hộp thoại xác nhận đồng bộ. |
| **Môn học & Lịch bận** | `src/components/CourseDetail.jsx`, `src/components/BusySchedulePanel.jsx` | Chi tiết 20 môn học (5 tab), chọn giảng viên, góc khóa trên, lưới lịch bận 3 buổi × 7 ngày & cảnh báo trùng lịch. |
| **Phòng học nhóm** | `src/components/GroupRoom.jsx`, `src/components/GroupAttendanceTab.jsx`, `src/components/GroupResourcesTab.jsx` | Chat Realtime, Poll + Heatmap ẩn danh, Google Calendar RRULE, điểm danh + Ma trận + CSV, upload Storage & bình chọn Public 60%. |
| **Logic nghiệp vụ thuần & Kiểm thử** | `src/utils/scheduleConflict.js`, `src/utils/domainValidation.js`, `src/utils/resourceStorage.js`, `src/utils/*.test.js` | Bộ phân tích xung đột lịch, quy tắc biên sức chứa/email/60%/vắng > 2, tiện ích Storage và 17 unit test tự động (`npm test`). |
| **Cơ sở dữ liệu & Bảo mật** | `docs/schema.md`, `docs/migrations/*.sql` | 16 bảng, 19 FK indexes, RLS 100%, 6 helper + 18 triggers bảo vệ tính đúng đắn ở tầng DB. |
