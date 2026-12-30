-- Migration: 20261230_phase7_consolidate_rls_policies.sql
-- Mục tiêu:
--   Xử lý triệt để 4 cảnh báo `multiple_permissive_policies` từ Supabase Performance Advisors
--   nhưng vẫn giữ nguyên 100% ngữ nghĩa phân quyền hiện có trên:
--     1. public.attendance_records (tách FOR ALL thành INSERT/UPDATE/DELETE, gộp SELECT)
--     2. public.attendance_sessions (tách FOR ALL thành INSERT/UPDATE/DELETE, gộp SELECT)
--     3. public.course_enrollments (tách FOR ALL thành INSERT/UPDATE/DELETE, giữ 1 SELECT)
--     4. public.group_members (gộp 2 policy DELETE thành 1 policy duy nhất)

-- 1. public.attendance_records
alter policy attendance_records_select_member
on public.attendance_records
using (
  public.is_group_member(public.attendance_session_group(session_id))
  or public.is_group_manager(public.attendance_session_group(session_id))
);

drop policy if exists attendance_records_manage_manager on public.attendance_records;

create policy attendance_records_insert_manager
on public.attendance_records
for insert
to authenticated
with check (
  public.is_group_manager(public.attendance_session_group(session_id))
  and public.is_group_member(public.attendance_session_group(session_id), user_id)
);

create policy attendance_records_update_manager
on public.attendance_records
for update
to authenticated
using (public.is_group_manager(public.attendance_session_group(session_id)))
with check (
  public.is_group_manager(public.attendance_session_group(session_id))
  and public.is_group_member(public.attendance_session_group(session_id), user_id)
);

create policy attendance_records_delete_manager
on public.attendance_records
for delete
to authenticated
using (public.is_group_manager(public.attendance_session_group(session_id)));

-- 2. public.attendance_sessions
alter policy attendance_sessions_select_member
on public.attendance_sessions
using (
  public.is_group_member(group_id)
  or public.is_group_manager(group_id)
);

drop policy if exists attendance_sessions_manage_manager on public.attendance_sessions;

create policy attendance_sessions_insert_manager
on public.attendance_sessions
for insert
to authenticated
with check (public.is_group_manager(group_id));

create policy attendance_sessions_update_manager
on public.attendance_sessions
for update
to authenticated
using (public.is_group_manager(group_id))
with check (public.is_group_manager(group_id));

create policy attendance_sessions_delete_manager
on public.attendance_sessions
for delete
to authenticated
using (public.is_group_manager(group_id));

-- 3. public.course_enrollments
drop policy if exists enrollments_manage_own on public.course_enrollments;

create policy enrollments_insert_own
on public.course_enrollments
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy enrollments_update_own
on public.course_enrollments
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy enrollments_delete_own
on public.course_enrollments
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- 4. public.group_members
drop policy if exists "Tự rời nhóm" on public.group_members;
drop policy if exists group_members_delete_manager on public.group_members;

create policy group_members_delete_self_or_manager
on public.group_members
for delete
to authenticated
using (
  ((select auth.uid()) = user_id)
  or private.is_admin()
  or (
    public.is_group_manager(group_id)
    and user_id is distinct from (
      select g.creator_id
      from public.study_groups g
      where g.id = group_members.group_id
    )
  )
);
