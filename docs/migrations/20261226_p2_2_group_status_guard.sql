-- =====================================================================================
-- Study Connect (FIT · HCMUS) · Migration P2.2
-- Ràng buộc trạng thái nhóm học (Đang mở / Tạm đóng tuyển / Đã kết thúc)
-- Chặn sinh viên mới tham gia khi nhóm không ở trạng thái 'Đang mở'.
--
-- File: docs/migrations/20261226_p2_2_group_status_guard.sql
-- =====================================================================================

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'study_groups_status_check'
      and conrelid = 'public.study_groups'::regclass
  ) then
    alter table public.study_groups
      add constraint study_groups_status_check
      check (status in ('Đang mở', 'Tạm đóng tuyển', 'Đã kết thúc'));
  end if;
end $$;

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
    if tg_op = 'INSERT' and not public.is_enrolled(v_group.course_id, new.user_id) then
      raise exception 'Bạn cần đăng ký học phần trước khi tham gia hoặc tạo nhóm ôn tập của môn này.'
        using errcode = 'P0001';
    end if;

    if new.role = 'mentor'
       and v_old_role is distinct from 'mentor'
       and not exists (select 1 from public.profiles p where p.id = new.user_id and p.is_senior = true) then
      raise exception 'Chỉ tài khoản Mentor (khóa trên) mới được nhận vai trò mentor trong nhóm.'
        using errcode = '42501';
    end if;

    if new.role = 'leader' and new.user_id is distinct from v_group.creator_id then
      raise exception 'Chỉ người tạo nhóm mới giữ vai trò trưởng nhóm.'
        using errcode = '42501';
    end if;

    -- Chặn sinh viên mới tham gia khi nhóm Tạm đóng tuyển / Đã kết thúc (creator & Mentor vẫn vào được)
    if tg_op = 'INSERT'
       and new.user_id is distinct from v_group.creator_id
       and new.role <> 'mentor'
       and coalesce(v_group.status, 'Đang mở') <> 'Đang mở' then
      raise exception 'Nhóm hiện đang ở trạng thái "%", không nhận thêm sinh viên mới.', v_group.status
        using errcode = 'P0001';
    end if;
  end if;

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
