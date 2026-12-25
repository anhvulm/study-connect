-- =====================================================================================
-- Study Connect (FIT · HCMUS) · Migration P1.3
-- Supabase Storage (study-resources, tối đa 15 MB) + Bảng notifications cá nhân hóa + Realtime
--
-- File: docs/migrations/20261225_p1_3_storage_and_notifications.sql
-- =====================================================================================

-- 1. CỘT METADATA TỆP ĐÍNH KÈM TRONG public.resources
alter table public.resources
  add column if not exists storage_path text,
  add column if not exists file_name text,
  add column if not exists file_size integer,
  add column if not exists mime_type text;

-- 2. BUCKET STORAGE study-resources (tối đa 15 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-resources',
  'study-resources',
  true,
  15728640,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do nothing;

-- Storage RLS (chỉ tạo mới nếu chưa tồn tại — tránh lệnh DROP)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'study_resources_select_public'
  ) then
    create policy study_resources_select_public on storage.objects
      for select
      using (bucket_id = 'study-resources');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'study_resources_insert_own_folder'
  ) then
    create policy study_resources_insert_own_folder on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'study-resources'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'study_resources_delete_own_folder'
  ) then
    create policy study_resources_delete_own_folder on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'study-resources'
        and (storage.foldername(name))[1] = (select auth.uid())::text
      );
  end if;
end $$;

-- 3. BẢNG public.notifications CÁ NHÂN HÓA
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'general',
  title text not null,
  body text,
  link_path text,
  is_read boolean not null default false,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notifications' and policyname = 'notifications_select_own'
  ) then
    create policy notifications_select_own on public.notifications
      for select to authenticated
      using (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notifications' and policyname = 'notifications_update_own'
  ) then
    create policy notifications_update_own on public.notifications
      for update to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notifications' and policyname = 'notifications_delete_own'
  ) then
    create policy notifications_delete_own on public.notifications
      for delete to authenticated
      using (user_id = (select auth.uid()));
  end if;
end $$;

-- 4. TRIGGERS TẠO THÔNG BÁO TỰ ĐỘNG (SECURITY DEFINER, khóa EXECUTE khỏi client)
create or replace function public.notify_group_member_joined()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group record;
  v_course_code text;
  v_member_name text;
begin
  if coalesce(new.status, 'ACCEPTED') <> 'ACCEPTED' then
    return new;
  end if;

  select g.id, g.name, g.course_id, g.creator_id
    into v_group
  from public.study_groups g
  where g.id = new.group_id;

  if not found or new.user_id = v_group.creator_id then
    return new;
  end if;

  select c.code into v_course_code from public.courses c where c.id = v_group.course_id;
  select p.full_name into v_member_name from public.profiles p where p.id = new.user_id;

  insert into public.notifications (user_id, type, title, body, link_path)
  select distinct recipient_id,
    'member_joined',
    coalesce(v_member_name, 'Một sinh viên') || ' đã tham gia nhóm ' || v_group.name,
    coalesce(v_course_code, 'Học phần') || ' · Nhóm có thành viên mới.',
    case when v_course_code is not null
      then '/courses/' || v_course_code || '/groups/' || v_group.id::text
      else '/courses'
    end
  from (
    select v_group.creator_id as recipient_id
    union
    select gm.user_id
    from public.group_members gm
    where gm.group_id = v_group.id
      and gm.role = 'mentor'
      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
  ) r
  where r.recipient_id is not null and r.recipient_id <> new.user_id;

  return new;
end;
$$;

create or replace trigger trg_notify_group_member_joined
  after insert on public.group_members
  for each row execute function public.notify_group_member_joined();

create or replace function public.notify_schedule_finalized()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course_code text;
  v_actor uuid := auth.uid();
begin
  if new.schedule_text is not distinct from old.schedule_text then
    return new;
  end if;

  select c.code into v_course_code from public.courses c where c.id = new.course_id;

  insert into public.notifications (user_id, type, title, body, link_path)
  select gm.user_id,
    'schedule_finalized',
    'Nhóm ' || new.name || ' đã cập nhật lịch học',
    'Lịch chính thức: ' || new.schedule_text,
    case when v_course_code is not null
      then '/courses/' || v_course_code || '/groups/' || new.id::text
      else '/courses'
    end
  from public.group_members gm
  where gm.group_id = new.id
    and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
    and (v_actor is null or gm.user_id <> v_actor);

  return new;
end;
$$;

create or replace trigger trg_notify_schedule_finalized
  after update of schedule_text on public.study_groups
  for each row execute function public.notify_schedule_finalized();

create or replace function public.notify_attendance_absent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_group record;
  v_course_code text;
  v_absent_count integer;
begin
  if new.status <> 'ABSENT' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'ABSENT' then
    return new;
  end if;

  select s.id, s.title, s.group_id into v_session
  from public.attendance_sessions s where s.id = new.session_id;
  if not found then
    return new;
  end if;

  select g.id, g.name, g.course_id into v_group
  from public.study_groups g where g.id = v_session.group_id;
  select c.code into v_course_code from public.courses c where c.id = v_group.course_id;

  select count(*)::integer into v_absent_count
  from public.attendance_records ar
  join public.attendance_sessions s on s.id = ar.session_id
  where s.group_id = v_group.id
    and ar.user_id = new.user_id
    and ar.status = 'ABSENT';

  insert into public.notifications (user_id, type, title, body, link_path)
  values (
    new.user_id,
    case when v_absent_count > 2 then 'attendance_danger' else 'attendance_absent' end,
    case when v_absent_count > 2
      then 'Cảnh báo đỏ: Bạn đã vắng ' || v_absent_count || ' buổi tại ' || v_group.name
      else 'Bạn được ghi nhận vắng buổi ' || v_session.title
    end,
    case when v_absent_count > 2
      then 'Đã vượt giới hạn 2 buổi vắng không phép. Hãy liên hệ Mentor/Trưởng nhóm ngay.'
      else 'Hiện tại: ' || v_absent_count || '/2 buổi vắng cho phép.' || coalesce(' Lý do: ' || new.note, '')
    end,
    case when v_course_code is not null
      then '/courses/' || v_course_code || '/groups/' || v_group.id::text
      else '/courses'
    end
  );

  return new;
end;
$$;

create or replace trigger trg_notify_attendance_absent
  after insert or update of status on public.attendance_records
  for each row execute function public.notify_attendance_absent();

create or replace function public.notify_group_resource_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group record;
  v_course_code text;
begin
  if new.group_id is null then
    return new;
  end if;

  select g.id, g.name, g.course_id into v_group
  from public.study_groups g where g.id = new.group_id;
  if not found then
    return new;
  end if;
  select c.code into v_course_code from public.courses c where c.id = v_group.course_id;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link_path)
    select gm.user_id,
      'group_resource_pending',
      'Tài liệu mới chờ bình chọn Public: ' || new.title,
      'Nhóm ' || v_group.name || ' · Đạt >= 60% đồng ý sẽ tự công khai ra kho môn.',
      case when v_course_code is not null
        then '/courses/' || v_course_code || '/groups/' || v_group.id::text
        else '/courses'
      end
    from public.group_members gm
    where gm.group_id = v_group.id
      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
      and gm.user_id <> new.uploader_id;
  elsif tg_op = 'UPDATE' and old.is_public = false and new.is_public = true then
    insert into public.notifications (user_id, type, title, body, link_path)
    select gm.user_id,
      'resource_public_approved',
      'Đã duyệt Public (>= 60%): ' || new.title,
      'Tài liệu của nhóm ' || v_group.name || ' đã xuất hiện trên Kho tài liệu môn ' || coalesce(v_course_code, '') || '.',
      case when v_course_code is not null
        then '/courses/' || v_course_code
        else '/courses'
      end
    from public.group_members gm
    where gm.group_id = v_group.id
      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';
  end if;

  return new;
end;
$$;

create or replace trigger trg_notify_group_resource_events
  after insert or update of is_public on public.resources
  for each row execute function public.notify_group_resource_events();

revoke all on function public.notify_group_member_joined() from public, anon, authenticated;
revoke all on function public.notify_schedule_finalized() from public, anon, authenticated;
revoke all on function public.notify_attendance_absent() from public, anon, authenticated;
revoke all on function public.notify_group_resource_events() from public, anon, authenticated;

-- 5. SUPABASE REALTIME CHO BẢNG notifications
alter table public.notifications replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
