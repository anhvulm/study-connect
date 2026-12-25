-- =====================================================================================
-- Study Connect (FIT · HCMUS) · Migration P0
-- Siết RLS · Khóa quy tắc nghiệp vụ cứng ở tầng DB · Mở quyền quản trị cho Mentor · Realtime chat
--
-- File   : docs/migrations/20261225_p0_security_rls_realtime.sql
-- Cách chạy: Supabase Dashboard -> SQL Editor -> dán toàn bộ file -> Run (chạy 1 lần).
-- Tính chất: Idempotent (chạy lại nhiều lần vẫn an toàn) và bọc trong 1 transaction
--            (lỗi ở bất kỳ bước nào sẽ rollback toàn bộ, không để DB ở trạng thái dở dang).
--
-- Quy ước "nguồn gọi":
--   * auth.jwt() ->> 'role' = 'authenticated' -> request từ app (người dùng đăng nhập) => áp dụng đầy đủ ràng buộc.
--   * auth.jwt() ->> 'role' IS NULL / 'service_role' -> Admin chạy trên SQL Editor / Dashboard / luồng đăng ký
--     của Supabase Auth => được phép bảo trì, seed dữ liệu (vẫn giữ ràng buộc sức chứa).
-- =====================================================================================

begin;

-- =====================================================================================
-- 0. HELPER FUNCTIONS (SECURITY DEFINER -> bỏ qua RLS bên trong, tránh đệ quy policy)
-- =====================================================================================

-- Thành viên hợp lệ của nhóm (status ACCEPTED) hoặc chính người tạo nhóm
create or replace function public.is_group_member(p_group_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_group_id is not null
     and p_user_id is not null
     and (
       exists (
         select 1
         from public.group_members gm
         where gm.group_id = p_group_id
           and gm.user_id = p_user_id
           and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
       )
       or exists (
         select 1
         from public.study_groups g
         where g.id = p_group_id
           and g.creator_id = p_user_id
       )
     );
$$;

-- Người quản trị nhóm: người tạo nhóm (creator_id) HOẶC Mentor (role = 'mentor', ACCEPTED) trong nhóm
create or replace function public.is_group_manager(p_group_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_group_id is not null
     and p_user_id is not null
     and (
       exists (
         select 1
         from public.study_groups g
         where g.id = p_group_id
           and g.creator_id = p_user_id
       )
       or exists (
         select 1
         from public.group_members gm
         where gm.group_id = p_group_id
           and gm.user_id = p_user_id
           and gm.role = 'mentor'
           and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
       )
     );
$$;

-- Đã đăng ký học phần (course_enrollments)
create or replace function public.is_enrolled(p_course_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_course_id is not null
     and p_user_id is not null
     and exists (
       select 1
       from public.course_enrollments e
       where e.course_id = p_course_id
         and e.user_id = p_user_id
     );
$$;

-- Tra group_id từ các bảng con (dùng trong policy của bảng không có cột group_id)
create or replace function public.schedule_option_group(p_option_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select so.group_id from public.schedule_options so where so.id = p_option_id;
$$;

create or replace function public.attendance_session_group(p_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.group_id from public.attendance_sessions s where s.id = p_session_id;
$$;

create or replace function public.resource_group(p_resource_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select r.group_id from public.resources r where r.id = p_resource_id;
$$;

-- Khóa quyền gọi helper functions khỏi PUBLIC/anon (chỉ cho authenticated dùng trong RLS)
revoke all on function public.is_group_member(uuid, uuid) from public, anon;
grant execute on function public.is_group_member(uuid, uuid) to authenticated;

revoke all on function public.is_group_manager(uuid, uuid) from public, anon;
grant execute on function public.is_group_manager(uuid, uuid) to authenticated;

revoke all on function public.is_enrolled(uuid, uuid) from public, anon;
grant execute on function public.is_enrolled(uuid, uuid) to authenticated;

revoke all on function public.schedule_option_group(uuid) from public, anon;
grant execute on function public.schedule_option_group(uuid) to authenticated;

revoke all on function public.attendance_session_group(uuid) from public, anon;
grant execute on function public.attendance_session_group(uuid) to authenticated;

revoke all on function public.resource_group(uuid) from public, anon;
grant execute on function public.resource_group(uuid) to authenticated;


-- =====================================================================================
-- 1. RÀNG BUỘC DỮ LIỆU
-- =====================================================================================

-- 1.1 Sức chứa nhóm: 2 <= max_members <= 80 (chuẩn hóa dữ liệu cũ trước khi thêm CHECK)
update public.study_groups
set max_members = least(80, greatest(2, max_members))
where max_members < 2 or max_members > 80;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'study_groups_max_members_range'
      and conrelid = 'public.study_groups'::regclass
  ) then
    alter table public.study_groups
      add constraint study_groups_max_members_range check (max_members between 2 and 80);
  end if;
end $$;


-- =====================================================================================
-- 2. TRIGGERS KHÓA QUY TẮC NGHIỆP VỤ
-- =====================================================================================

-- 2.1 profiles: người dùng không được tự đổi MSSV / vai trò Mentor / trạng thái tài khoản
--     (đăng ký mới vẫn tự chọn Mentor được vì luồng handle_new_user chạy ngoài ngữ cảnh 'authenticated')
create or replace function public.guard_profile_immutable_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.mssv is distinct from old.mssv
       or new.is_senior is distinct from old.is_senior
       or new.status is distinct from old.status then
      raise exception 'Không được tự thay đổi MSSV, vai trò Mentor hoặc trạng thái tài khoản.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_immutable_fields on public.profiles;
create trigger trg_guard_profile_immutable_fields
  before update on public.profiles
  for each row execute function public.guard_profile_immutable_fields();


-- 2.2 course_enrollments: chặn hủy môn khi còn ở trong nhóm của môn đó
--     + chặn "lách" bằng cách UPDATE đổi course_id / user_id của bản ghi đăng ký
create or replace function public.guard_course_enrollment_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if new.course_id is distinct from old.course_id
       or new.user_id is distinct from old.user_id then
      raise exception 'Không được đổi học phần hoặc tài khoản của bản ghi đăng ký. Hãy hủy và đăng ký lại.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- tg_op = 'DELETE'
  if exists (
    select 1
    from public.group_members gm
    join public.study_groups g on g.id = gm.group_id
    where gm.user_id = old.user_id
      and g.course_id = old.course_id
  ) then
    raise exception 'Bạn đang là thành viên nhóm ôn tập của học phần này. Hãy rời nhóm trước khi hủy đăng ký môn.'
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_guard_course_enrollment_change on public.course_enrollments;
create trigger trg_guard_course_enrollment_change
  before update or delete on public.course_enrollments
  for each row execute function public.guard_course_enrollment_change();


-- 2.3 group_members: bắt buộc đăng ký môn, xác thực vai trò, khóa sức chứa SV (chống race condition)
create or replace function public.validate_group_member_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group            public.study_groups%rowtype;
  v_is_api           boolean := coalesce(auth.jwt() ->> 'role', '') = 'authenticated';
  v_old_role         text    := null;
  v_old_counted      boolean := false;
  v_exclude_user     uuid    := null;
  v_new_counted      boolean;
  v_students         int;
begin
  if tg_op = 'UPDATE' then
    if v_is_api and (new.group_id is distinct from old.group_id or new.user_id is distinct from old.user_id) then
      raise exception 'Không được chuyển thành viên sang nhóm hoặc tài khoản khác.'
        using errcode = '42501';
    end if;
    v_old_role     := old.role;
    v_old_counted  := old.role <> 'mentor' and coalesce(old.status, 'ACCEPTED') = 'ACCEPTED';
    v_exclude_user := old.user_id;
  end if;

  -- Khóa hàng nhóm để các lượt tham gia đồng thời phải xếp hàng (chống vượt sức chứa)
  select * into v_group
  from public.study_groups
  where id = new.group_id
  for update;

  if not found then
    raise exception 'Nhóm ôn tập không tồn tại.' using errcode = 'P0001';
  end if;

  new.role := coalesce(nullif(trim(new.role), ''), 'member');
  if new.role not in ('member', 'leader', 'mentor') then
    raise exception 'Vai trò thành viên không hợp lệ: %', new.role using errcode = '22023';
  end if;

  if v_is_api then
    -- Bắt buộc đăng ký học phần trước khi vào / tạo nhóm
    if tg_op = 'INSERT' and not public.is_enrolled(v_group.course_id, new.user_id) then
      raise exception 'Bạn cần đăng ký học phần trước khi tham gia hoặc tạo nhóm ôn tập của môn này.'
        using errcode = 'P0001';
    end if;

    -- Chỉ tài khoản Mentor (is_senior) mới được mang vai trò mentor
    if new.role = 'mentor'
       and v_old_role is distinct from 'mentor'
       and not exists (select 1 from public.profiles p where p.id = new.user_id and p.is_senior = true) then
      raise exception 'Chỉ tài khoản Mentor (khóa trên) mới được nhận vai trò mentor trong nhóm.'
        using errcode = '42501';
    end if;

    -- Chỉ người tạo nhóm mới được mang vai trò leader
    if new.role = 'leader' and new.user_id is distinct from v_group.creator_id then
      raise exception 'Chỉ người tạo nhóm mới giữ vai trò trưởng nhóm.'
        using errcode = '42501';
    end if;
  end if;

  -- Sức chứa: Mentor không tính vào sức chứa sinh viên
  v_new_counted := new.role <> 'mentor' and coalesce(new.status, 'ACCEPTED') = 'ACCEPTED';

  if v_new_counted and not v_old_counted then
    select count(*) into v_students
    from public.group_members gm
    where gm.group_id = new.group_id
      and gm.role <> 'mentor'
      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
      and (v_exclude_user is null or gm.user_id <> v_exclude_user);

    if v_students >= v_group.max_members then
      raise exception 'Nhóm đã đạt sức chứa sinh viên tối đa (%/% SV).', v_students, v_group.max_members
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_group_member_write on public.group_members;
create trigger trg_validate_group_member_write
  before insert or update on public.group_members
  for each row execute function public.validate_group_member_write();


-- 2.4 study_groups: không cho đổi người tạo / học phần; không giảm sức chứa thấp hơn sĩ số hiện tại
create or replace function public.guard_study_group_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_students int;
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'authenticated' then
    if new.creator_id is distinct from old.creator_id
       or new.course_id is distinct from old.course_id then
      raise exception 'Không được thay đổi người tạo nhóm hoặc học phần của nhóm.'
        using errcode = '42501';
    end if;
  end if;

  if new.max_members < old.max_members then
    select count(*) into v_students
    from public.group_members gm
    where gm.group_id = new.id
      and gm.role <> 'mentor'
      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';

    if v_students > new.max_members then
      raise exception 'Không thể giảm sức chứa xuống % vì nhóm đang có % sinh viên.', new.max_members, v_students
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_study_group_update on public.study_groups;
create trigger trg_guard_study_group_update
  before update on public.study_groups
  for each row execute function public.guard_study_group_update();


-- 2.5 Duyệt Public tài liệu nhóm >= 60%: tách hàm tính lại dùng chung
create or replace function public.recalculate_resource_public_status(
  p_resource_id   uuid,
  p_allow_demote  boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_id   uuid;
  v_is_public  boolean;
  v_total      int;
  v_yes        int;
  v_reached    boolean;
begin
  select r.group_id, r.is_public
    into v_group_id, v_is_public
  from public.resources r
  where r.id = p_resource_id;

  -- Chỉ áp dụng cơ chế 60% cho tài liệu gắn với một nhóm cụ thể
  if not found or v_group_id is null then
    return;
  end if;

  select count(*) into v_total
  from public.group_members gm
  where gm.group_id = v_group_id
    and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';

  select count(*) into v_yes
  from public.resource_public_votes v
  join public.group_members gm
    on gm.group_id = v_group_id
   and gm.user_id = v.user_id
   and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
  where v.resource_id = p_resource_id
    and v.approved = true;

  v_reached := v_total > 0 and (v_yes::numeric / v_total::numeric) >= 0.6;

  if v_reached then
    if v_is_public is distinct from true then
      update public.resources
      set is_public = true,
          public_approved_at = coalesce(public_approved_at, now())
      where id = p_resource_id;
    end if;
  elsif p_allow_demote and v_is_public is distinct from false then
    update public.resources
    set is_public = false,
        public_approved_at = null
    where id = p_resource_id;
  end if;
end;
$$;

-- Tính lại toàn bộ tài liệu của 1 nhóm (bỏ qua nếu nhóm đã bị xóa — tránh xung đột khi cascade)
create or replace function public.recalculate_group_resources_public_status(
  p_group_id      uuid,
  p_allow_demote  boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  if p_group_id is null
     or not exists (select 1 from public.study_groups g where g.id = p_group_id) then
    return;
  end if;

  for r in
    select res.id from public.resources res where res.group_id = p_group_id
  loop
    perform public.recalculate_resource_public_status(r.id, p_allow_demote);
  end loop;
end;
$$;

-- Trigger cũ trên resource_public_votes (trg_sync_resource_public_status) giữ nguyên tên,
-- chỉ thay thân hàm để gọi hàm dùng chung. Khi phiếu thay đổi: cho phép bật VÀ tắt Public như trước.
create or replace function public.sync_resource_public_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recalculate_resource_public_status(coalesce(new.resource_id, old.resource_id), true);
  return coalesce(new, old);
end;
$$;

-- Khi thành viên vào / rời / bị mời rời nhóm: tính lại tỷ lệ 60%.
-- Quyết định thiết kế: CHỈ tự động bật Public (không tự gỡ) để tài liệu đã công khai
-- không bị "biến mất" khỏi Kho tài liệu môn chỉ vì nhóm có thêm thành viên mới.
create or replace function public.sync_group_resources_on_member_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.recalculate_group_resources_public_status(new.group_id, false);
  elsif tg_op = 'DELETE' then
    perform public.recalculate_group_resources_public_status(old.group_id, false);
  else
    perform public.recalculate_group_resources_public_status(new.group_id, false);
    if old.group_id is distinct from new.group_id then
      perform public.recalculate_group_resources_public_status(old.group_id, false);
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_group_resources_on_member_change on public.group_members;
create trigger trg_sync_group_resources_on_member_change
  after insert or update or delete on public.group_members
  for each row execute function public.sync_group_resources_on_member_change();

-- Hàm tính lại chỉ dùng nội bộ trong trigger, không mở cho client gọi RPC
revoke all on function public.recalculate_resource_public_status(uuid, boolean) from public, anon, authenticated;
revoke all on function public.recalculate_group_resources_public_status(uuid, boolean) from public, anon, authenticated;


-- =====================================================================================
-- 3. SIẾT ROW LEVEL SECURITY (drop đúng tên policy hiện có trong docs/schema.md)
-- =====================================================================================

-- 3.1 courses: sinh viên không được tự thêm môn (chỉ Admin quản lý 20 học phần chuẩn)
drop policy if exists "SV thêm môn học" on public.courses;


-- 3.2 profiles: chỉ sửa hồ sơ của chính mình (bổ sung WITH CHECK tường minh)
drop policy if exists "Tự sửa profile" on public.profiles;
create policy "Tự sửa profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);


-- 3.3 user_busy_schedules: chỉ chính chủ đọc lịch bận (giữ policy busy_schedules_manage_own)
drop policy if exists "busy_schedules_select_auth" on public.user_busy_schedules;


-- 3.4 group_messages: chỉ thành viên nhóm đọc / gửi; xóa: chính chủ hoặc quản trị nhóm
drop policy if exists "Đọc tin nhắn nhóm" on public.group_messages;
drop policy if exists "Gửi tin nhắn nhóm" on public.group_messages;
drop policy if exists "Xóa tin nhắn của mình" on public.group_messages;
drop policy if exists group_messages_select_member on public.group_messages;
drop policy if exists group_messages_insert_member on public.group_messages;
drop policy if exists group_messages_delete_own_or_manager on public.group_messages;

create policy group_messages_select_member on public.group_messages
  for select to authenticated
  using (public.is_group_member(group_id));

create policy group_messages_insert_member on public.group_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_group_member(group_id)
  );

create policy group_messages_delete_own_or_manager on public.group_messages
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_group_manager(group_id)
  );


-- 3.5 resources: tài liệu nội bộ nhóm (is_public = false) chỉ thành viên nhóm / người tải lên thấy
drop policy if exists "Đọc tài liệu" on public.resources;
drop policy if exists "Thêm tài liệu" on public.resources;
drop policy if exists resources_select_visible on public.resources;
drop policy if exists resources_insert_valid on public.resources;
-- Giữ nguyên policy "Xóa tài liệu của mình" (DELETE USING auth.uid() = uploader_id)

create policy resources_select_visible on public.resources
  for select to authenticated
  using (
    is_public is distinct from false
    or uploader_id = (select auth.uid())
    or (group_id is not null and public.is_group_member(group_id))
  );

create policy resources_insert_valid on public.resources
  for insert to authenticated
  with check (
    uploader_id = (select auth.uid())
    and (
      -- Tài liệu chung của môn: luôn công khai
      (resources.group_id is null and resources.is_public is distinct from false)
      or
      -- Tài liệu nhóm: bắt buộc nội bộ, người tải là thành viên, nhóm đúng học phần
      (
        resources.group_id is not null
        and resources.is_public = false
        and public.is_group_member(resources.group_id)
        and exists (
          select 1
          from public.study_groups g
          where g.id = resources.group_id
            and g.course_id = resources.course_id
        )
      )
    )
  );


-- 3.6 resource_public_votes: chỉ thành viên nhóm của tài liệu mới xem / bỏ phiếu
drop policy if exists "resource_votes_select_auth" on public.resource_public_votes;
drop policy if exists "resource_votes_manage_own" on public.resource_public_votes;
drop policy if exists resource_votes_select_member on public.resource_public_votes;
drop policy if exists resource_votes_insert_member on public.resource_public_votes;
drop policy if exists resource_votes_update_member on public.resource_public_votes;
drop policy if exists resource_votes_delete_own on public.resource_public_votes;

create policy resource_votes_select_member on public.resource_public_votes
  for select to authenticated
  using (public.is_group_member(public.resource_group(resource_id)));

create policy resource_votes_insert_member on public.resource_public_votes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_group_member(public.resource_group(resource_id))
  );

create policy resource_votes_update_member on public.resource_public_votes
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and public.is_group_member(public.resource_group(resource_id))
  )
  with check (
    user_id = (select auth.uid())
    and public.is_group_member(public.resource_group(resource_id))
  );

create policy resource_votes_delete_own on public.resource_public_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));


-- 3.7 schedule_options: chỉ thành viên nhóm đọc / đề xuất; xóa: người đề xuất hoặc quản trị nhóm
drop policy if exists "Đọc phương án lịch" on public.schedule_options;
drop policy if exists "Thêm phương án lịch" on public.schedule_options;
drop policy if exists "Xóa phương án lịch" on public.schedule_options;
drop policy if exists schedule_options_select_member on public.schedule_options;
drop policy if exists schedule_options_insert_member on public.schedule_options;
drop policy if exists schedule_options_delete_owner_or_manager on public.schedule_options;

create policy schedule_options_select_member on public.schedule_options
  for select to authenticated
  using (public.is_group_member(group_id));

create policy schedule_options_insert_member on public.schedule_options
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.is_group_member(group_id)
  );

create policy schedule_options_delete_owner_or_manager on public.schedule_options
  for delete to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_group_manager(group_id)
  );


-- 3.8 schedule_votes: chỉ thành viên nhóm đọc / bình chọn; hủy phiếu của chính mình
drop policy if exists "Đọc bình chọn lịch" on public.schedule_votes;
drop policy if exists "Bình chọn lịch" on public.schedule_votes;
drop policy if exists "Hủy bình chọn lịch" on public.schedule_votes;
drop policy if exists schedule_votes_select_member on public.schedule_votes;
drop policy if exists schedule_votes_insert_member on public.schedule_votes;
drop policy if exists schedule_votes_delete_own on public.schedule_votes;

create policy schedule_votes_select_member on public.schedule_votes
  for select to authenticated
  using (public.is_group_member(public.schedule_option_group(option_id)));

create policy schedule_votes_insert_member on public.schedule_votes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_group_member(public.schedule_option_group(option_id))
  );

create policy schedule_votes_delete_own on public.schedule_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));


-- 3.9 attendance_sessions: thành viên nhóm xem; quản trị nhóm (người tạo / Mentor) quản lý
drop policy if exists "attendance_sessions_select_auth" on public.attendance_sessions;
drop policy if exists "attendance_sessions_manage_leader" on public.attendance_sessions;
drop policy if exists attendance_sessions_select_member on public.attendance_sessions;
drop policy if exists attendance_sessions_manage_manager on public.attendance_sessions;

create policy attendance_sessions_select_member on public.attendance_sessions
  for select to authenticated
  using (public.is_group_member(group_id));

create policy attendance_sessions_manage_manager on public.attendance_sessions
  for all to authenticated
  using (public.is_group_manager(group_id))
  with check (public.is_group_manager(group_id));


-- 3.10 attendance_records: thành viên nhóm xem; quản trị nhóm chấm công cho thành viên của nhóm
drop policy if exists "attendance_records_select_auth" on public.attendance_records;
drop policy if exists "attendance_records_manage_leader" on public.attendance_records;
drop policy if exists attendance_records_select_member on public.attendance_records;
drop policy if exists attendance_records_manage_manager on public.attendance_records;

create policy attendance_records_select_member on public.attendance_records
  for select to authenticated
  using (public.is_group_member(public.attendance_session_group(session_id)));

create policy attendance_records_manage_manager on public.attendance_records
  for all to authenticated
  using (public.is_group_manager(public.attendance_session_group(session_id)))
  with check (
    public.is_group_manager(public.attendance_session_group(session_id))
    and public.is_group_member(public.attendance_session_group(session_id), user_id)
  );


-- 3.11 study_groups: tạo nhóm phải đăng ký môn + sức chứa hợp lệ; sửa: quản trị nhóm; xóa: chỉ người tạo
drop policy if exists "Tạo nhóm" on public.study_groups;
drop policy if exists "Trưởng nhóm sửa nhóm" on public.study_groups;
drop policy if exists study_groups_insert_enrolled on public.study_groups;
drop policy if exists study_groups_update_manager on public.study_groups;
-- Giữ nguyên: "Đọc nhóm" (SELECT) và "Trưởng nhóm xóa nhóm" (DELETE chỉ creator_id)

create policy study_groups_insert_enrolled on public.study_groups
  for insert to authenticated
  with check (
    creator_id = (select auth.uid())
    and max_members between 2 and 80
    and public.is_enrolled(course_id)
  );

create policy study_groups_update_manager on public.study_groups
  for update to authenticated
  using (public.is_group_manager(id))
  with check (
    public.is_group_manager(id)
    and max_members between 2 and 80
  );


-- 3.12 group_members: tự tham gia (đã đăng ký môn); quản trị nhóm cập nhật / mời rời (không được mời người tạo)
drop policy if exists "Tự tham gia nhóm" on public.group_members;
drop policy if exists "group_members_leader_update" on public.group_members;
drop policy if exists "group_members_leader_delete" on public.group_members;
drop policy if exists group_members_insert_self on public.group_members;
drop policy if exists group_members_update_manager on public.group_members;
drop policy if exists group_members_delete_manager on public.group_members;
-- Giữ nguyên: "Đọc thành viên" (SELECT) và "Tự rời nhóm" (DELETE chính mình)

create policy group_members_insert_self on public.group_members
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.study_groups g
      where g.id = group_members.group_id
        and public.is_enrolled(g.course_id)
    )
  );

create policy group_members_update_manager on public.group_members
  for update to authenticated
  using (public.is_group_manager(group_id))
  with check (public.is_group_manager(group_id));

create policy group_members_delete_manager on public.group_members
  for delete to authenticated
  using (
    public.is_group_manager(group_id)
    and user_id is distinct from (
      select g.creator_id from public.study_groups g where g.id = group_members.group_id
    )
  );


-- =====================================================================================
-- 4. SUPABASE REALTIME CHO CHAT NHÓM (thay thế polling 5 giây ở Frontend)
-- =====================================================================================

alter table public.group_messages replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'group_messages'
     ) then
    alter publication supabase_realtime add table public.group_messages;
  end if;
end $$;


commit;


-- =====================================================================================
-- 5. KIỂM TRA NHANH SAU KHI CHẠY (tùy chọn — chạy riêng từng câu)
-- =====================================================================================
-- select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename, policyname;
-- select event_object_table, trigger_name, action_timing, event_manipulation
--   from information_schema.triggers where trigger_schema = 'public' order by event_object_table, trigger_name;
-- select conname from pg_constraint where conname = 'study_groups_max_members_range';
-- select * from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'group_messages';
