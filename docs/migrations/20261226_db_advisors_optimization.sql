-- =====================================================================================
-- Study Connect (FIT · HCMUS) · Migration DB Advisors Optimization
-- 1. Thu hồi quyền EXECUTE khỏi public/anon/authenticated cho 6 hàm trigger SECURITY DEFINER cũ
-- 2. Bổ sung 19 index phủ cho toàn bộ khóa ngoại (foreign keys) chưa có index
--
-- File: docs/migrations/20261226_db_advisors_optimization.sql
-- Ghi chú: Các cảnh báo auth_rls_initplan / multiple_permissive_policies cần DROP POLICY
--          sẽ giữ ở tài liệu tối ưu riêng (file tùy chọn chạy trên SQL Editor nếu cần).
-- =====================================================================================

-- 1. Thu hồi quyền gọi RPC của 6 hàm trigger SECURITY DEFINER
revoke all on function public.guard_course_enrollment_change() from public, anon, authenticated;
revoke all on function public.guard_study_group_update() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.sync_group_resources_on_member_change() from public, anon, authenticated;
revoke all on function public.sync_resource_public_status() from public, anon, authenticated;
revoke all on function public.validate_group_member_write() from public, anon, authenticated;

-- 2. Tạo 19 index phủ cho các khóa ngoại (FK)
create index if not exists idx_attendance_records_user_id
  on public.attendance_records (user_id);

create index if not exists idx_attendance_sessions_created_by
  on public.attendance_sessions (created_by);

create index if not exists idx_attendance_sessions_group_id
  on public.attendance_sessions (group_id);

create index if not exists idx_course_enrollments_course_id
  on public.course_enrollments (course_id);

create index if not exists idx_group_members_user_id
  on public.group_members (user_id);

create index if not exists idx_group_messages_group_id_created
  on public.group_messages (group_id, created_at);

create index if not exists idx_group_messages_user_id
  on public.group_messages (user_id);

create index if not exists idx_resource_public_votes_user_id
  on public.resource_public_votes (user_id);

create index if not exists idx_resources_course_id
  on public.resources (course_id);

create index if not exists idx_resources_group_id
  on public.resources (group_id);

create index if not exists idx_resources_uploader_id
  on public.resources (uploader_id);

create index if not exists idx_schedule_options_created_by
  on public.schedule_options (created_by);

create index if not exists idx_schedule_options_group_id
  on public.schedule_options (group_id);

create index if not exists idx_schedule_votes_user_id
  on public.schedule_votes (user_id);

create index if not exists idx_senior_tips_author_id
  on public.senior_tips (author_id);

create index if not exists idx_senior_tips_course_id
  on public.senior_tips (course_id);

create index if not exists idx_study_groups_course_id
  on public.study_groups (course_id);

create index if not exists idx_study_groups_creator_id
  on public.study_groups (creator_id);

create index if not exists idx_tip_upvotes_user_id
  on public.tip_upvotes (user_id);
