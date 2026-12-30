-- =====================================================================================
-- Study Connect (HCMUS) · Migration Chặng 1
-- 1. Phân quyền 3 cấp: student | moderator (Kiểm duyệt / Mentor) | admin
-- 2. Xét duyệt đề xuất tạo nhóm (approval_status), duyệt thành viên vào nhóm (requires_member_approval),
--    nhóm chính thức khoa/lớp (is_official) và tạm khóa nhóm (is_locked)
-- 3. Bảng quản trị: system_settings, reports (báo cáo vi phạm), audit_logs (lịch sử thao tác)
-- 4. Chuẩn hóa 20 tài khoản Demo sang MSSV 8 chữ số (26000001..26000020) theo StudyConnect.xlsx
-- 5. Tối ưu RLS policies bằng (select auth.uid()) và schema nội bộ `private` (0 lệnh DROP)
-- =====================================================================================

-- 1. CỘT PHÂN QUYỀN & HẠN CHẾ TẠO NHÓM TRÊN public.profiles
alter table public.profiles
  add column if not exists system_role text not null default 'student',
  add column if not exists can_create_group boolean not null default true,
  add column if not exists create_ban_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_system_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_system_role_check
      check (system_role in ('student', 'moderator', 'admin'));
  end if;
end $$;

-- 2. SCHEMA NỘI BỘ `private` CHO HELPER KIỂM TRA QUYỀN HỆ THỐNG (không lộ qua PostgREST RPC)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
     and exists (
       select 1
       from public.profiles p
       where p.id = p_user_id
         and p.system_role = 'admin'
         and coalesce(p.status, 'ACTIVE') = 'ACTIVE'
     );
$$;

create or replace function private.is_moderator_or_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
     and exists (
       select 1
       from public.profiles p
       where p.id = p_user_id
         and p.system_role in ('admin', 'moderator')
         and coalesce(p.status, 'ACTIVE') = 'ACTIVE'
     );
$$;

revoke all on function private.is_admin(uuid) from public, anon;
grant execute on function private.is_admin(uuid) to authenticated, service_role;

revoke all on function private.is_moderator_or_admin(uuid) from public, anon;
grant execute on function private.is_moderator_or_admin(uuid) to authenticated, service_role;

-- Mở rộng is_group_manager: Admin hệ thống cũng có quyền quản trị mọi nhóm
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
       private.is_admin(p_user_id)
       or exists (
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

-- 3. NÂNG CẤP IN-PLACE 20 TÀI KHOẢN DEMO LÊN MSSV 8 SỐ (26000001..26000020) & GÁN QUYỀN MẪU
do $$
declare
  rec record;
  v_uid uuid;
  v_new_email text;
begin
  for rec in
    select *
    from (
      values
        ('240101', '26000001', 'K26', 'CNTT01', 'Công nghệ thông tin', 'moderator'),
        ('240102', '26000002', 'K26', 'CNTT02', 'Khoa học máy tính', 'admin'),
        ('250103', '26000003', 'K26', 'CNTT01', 'Công nghệ thông tin', 'moderator'),
        ('250104', '26000004', 'K26', 'CNTT03', 'Toán - Tin', 'moderator'),
        ('250105', '26000005', 'K26', 'CNTT02', 'Khoa học dữ liệu', 'moderator'),
        ('260201', '26000006', 'K26', 'CNTT01', 'Công nghệ thông tin', 'student'),
        ('260202', '26000007', 'K26', 'CNTT01', 'Khoa học máy tính', 'student'),
        ('260203', '26000008', 'K26', 'CNTT02', 'Công nghệ thông tin', 'student'),
        ('260204', '26000009', 'K26', 'CNTT02', 'Trí tuệ nhân tạo', 'student'),
        ('260205', '26000010', 'K26', 'CNTT03', 'Toán - Tin', 'student'),
        ('260206', '26000011', 'K26', 'CNTT03', 'Kỹ thuật điện tử - viễn thông', 'student'),
        ('260207', '26000012', 'K26', 'CNTT01', 'Hóa học', 'student'),
        ('260208', '26000013', 'K26', 'CNTT02', 'Vật lý học', 'student'),
        ('270209', '26000014', 'K26', 'CNTT01', 'Sinh học', 'student'),
        ('270210', '26000015', 'K26', 'CNTT01', 'Khoa học dữ liệu', 'student'),
        ('270211', '26000016', 'K26', 'CNTT02', 'Công nghệ sinh học', 'student'),
        ('270212', '26000017', 'K26', 'CNTT02', 'Công nghệ thông tin', 'student'),
        ('270213', '26000018', 'K26', 'CNTT03', 'Khoa học môi trường', 'student'),
        ('270214', '26000019', 'K26', 'CNTT03', 'Khoa học vật liệu', 'student'),
        ('270215', '26000020', 'K26', 'CNTT01', 'Công nghệ thông tin', 'student')
    ) as t(old_mssv, new_mssv, new_cohort, new_class, new_major, new_role)
  loop
    select p.id into v_uid
    from public.profiles p
    where p.mssv in (rec.old_mssv, rec.new_mssv)
    limit 1;

    if v_uid is not null then
      v_new_email := rec.new_mssv || '@student.hcmus.edu.vn';

      update auth.users
      set email = v_new_email,
          raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
            'mssv', rec.new_mssv,
            'email', v_new_email,
            'cohort', rec.new_cohort,
            'class_name', rec.new_class,
            'major', rec.new_major
          ),
          updated_at = now()
      where id = v_uid;

      update auth.identities
      set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object(
            'email', v_new_email,
            'mssv', rec.new_mssv
          ),
          updated_at = now()
      where user_id = v_uid
        and provider = 'email';

      update public.profiles
      set mssv = rec.new_mssv,
          cohort = rec.new_cohort,
          class_name = rec.new_class,
          major = rec.new_major,
          system_role = rec.new_role
      where id = v_uid;
    end if;
  end loop;

  -- Cấp quyền Admin cho tài khoản thật của thành viên ban phát triển đã có trên hệ thống
  update public.profiles
  set system_role = 'admin'
  where mssv in ('26120480', '26120019');
end $$;

-- 4. BẢNG CẤU HÌNH HỆ THỐNG, BÁO CÁO VI PHẠM & LỊCH SỬ THAO TÁC (AUDIT LOG)
create table if not exists public.system_settings (
  id integer primary key default 1 check (id = 1),
  max_groups_per_student integer not null default 3 check (max_groups_per_student between 1 and 20),
  banned_keywords text[] not null default array['cá độ', 'cờ bạc', 'mua bán điểm', 'học thuê', 'thi hộ']::text[],
  auto_approve_groups boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamp with time zone not null default now()
);

insert into public.system_settings (id, max_groups_per_student, auto_approve_groups)
values (1, 3, false)
on conflict (id) do nothing;

create index if not exists idx_system_settings_updated_by
  on public.system_settings (updated_by);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('group', 'message', 'resource', 'tip')),
  group_id uuid references public.study_groups(id) on delete set null,
  target_id uuid,
  evidence_snapshot text,
  reason text not null,
  details text,
  status text not null default 'PENDING' check (status in ('PENDING', 'RESOLVED', 'DISMISSED')),
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_reports_reporter_id on public.reports (reporter_id);
create index if not exists idx_reports_group_id on public.reports (group_id);
create index if not exists idx_reports_resolved_by on public.reports (resolved_by);
create index if not exists idx_reports_status_created on public.reports (status, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  target_name text,
  details text,
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

alter table public.system_settings enable row level security;
alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;

-- Cấp quyền DML tường minh cho authenticated và service_role (tránh lỗi 42501 do pg_default_acl)
grant select, update on table public.system_settings to authenticated;
grant select, insert, update, delete on table public.reports to authenticated;
grant select, insert on table public.audit_logs to authenticated;

grant select, insert, update, delete on table
  public.system_settings,
  public.reports,
  public.audit_logs
to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'system_settings' and policyname = 'system_settings_select_auth'
  ) then
    create policy system_settings_select_auth on public.system_settings
      for select to authenticated
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'system_settings' and policyname = 'system_settings_update_admin'
  ) then
    create policy system_settings_update_admin on public.system_settings
      for update to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_insert_auth'
  ) then
    create policy reports_insert_auth on public.reports
      for insert to authenticated
      with check (reporter_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_select_own_or_mod'
  ) then
    create policy reports_select_own_or_mod on public.reports
      for select to authenticated
      using (reporter_id = (select auth.uid()) or private.is_moderator_or_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_update_mod'
  ) then
    create policy reports_update_mod on public.reports
      for update to authenticated
      using (private.is_moderator_or_admin())
      with check (private.is_moderator_or_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reports' and policyname = 'reports_delete_admin'
  ) then
    create policy reports_delete_admin on public.reports
      for delete to authenticated
      using (private.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'audit_logs' and policyname = 'audit_logs_select_mod'
  ) then
    create policy audit_logs_select_mod on public.audit_logs
      for select to authenticated
      using (private.is_moderator_or_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'audit_logs' and policyname = 'audit_logs_insert_mod'
  ) then
    create policy audit_logs_insert_mod on public.audit_logs
      for insert to authenticated
      with check (actor_id = (select auth.uid()) and private.is_moderator_or_admin());
  end if;
end $$;

-- 5. MỞ RỘNG CỘT KIỂM DUYỆT TRÊN public.study_groups & public.group_members
alter table public.study_groups
  add column if not exists approval_status text not null default 'APPROVED',
  add column if not exists requires_member_approval boolean not null default false,
  add column if not exists is_official boolean not null default false,
  add column if not exists is_locked boolean not null default false,
  add column if not exists locked_reason text,
  add column if not exists rejection_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamp with time zone;

create index if not exists idx_study_groups_reviewed_by
  on public.study_groups (reviewed_by);

create index if not exists idx_study_groups_approval_status
  on public.study_groups (approval_status, created_at desc);

update public.group_members
set status = 'ACCEPTED'
where status is null or status not in ('PENDING', 'ACCEPTED');

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'study_groups_approval_status_check'
      and conrelid = 'public.study_groups'::regclass
  ) then
    alter table public.study_groups
      add constraint study_groups_approval_status_check
      check (approval_status in ('PENDING', 'APPROVED', 'REJECTED'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'group_members_status_check'
      and conrelid = 'public.group_members'::regclass
  ) then
    alter table public.group_members
      add constraint group_members_status_check
      check (status in ('PENDING', 'ACCEPTED'));
  end if;
end $$;

-- 6. CẬP NHẬT TRIGGERS BẢO VỆ NGHIỆP VỤ & THÔNG BÁO KIỂM DUYỆT

-- 6.1 handle_new_user: tài khoản đăng ký mới luôn khởi tạo system_role = 'student'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id, full_name, cohort, is_senior, major, mssv, class_name, support_course_code, status, system_role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'cohort', 'K26'),
    coalesce((new.raw_user_meta_data->>'is_senior')::boolean, false),
    coalesce(new.raw_user_meta_data->>'major', 'Công nghệ thông tin'),
    nullif(new.raw_user_meta_data->>'mssv', ''),
    nullif(new.raw_user_meta_data->>'class_name', ''),
    nullif(new.raw_user_meta_data->>'support_course_code', ''),
    'ACTIVE',
    'student'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    cohort = excluded.cohort,
    is_senior = excluded.is_senior,
    major = excluded.major,
    mssv = coalesce(excluded.mssv, public.profiles.mssv),
    class_name = coalesce(excluded.class_name, public.profiles.class_name),
    support_course_code = coalesce(excluded.support_course_code, public.profiles.support_course_code);
  return new;
end;
$$;

-- 6.2 guard_profile_immutable_fields: khóa id/mssv tuyệt đối; chỉ Admin mới đổi được system_role / can_create_group / status
create or replace function public.guard_profile_immutable_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.mssv is distinct from old.mssv then
      raise exception 'Không được tự thay đổi định danh hoặc MSSV.'
        using errcode = '42501';
    end if;

    if private.is_admin(auth.uid()) then
      if old.id = auth.uid()
         and (new.system_role <> 'admin' or coalesce(new.status, 'ACTIVE') <> 'ACTIVE') then
        raise exception 'Quản trị viên không thể tự gỡ quyền Admin hoặc tự khóa tài khoản của chính mình.'
          using errcode = '42501';
      end if;
    else
      if new.is_senior is distinct from old.is_senior
         or new.status is distinct from old.status
         or new.system_role is distinct from old.system_role
         or new.can_create_group is distinct from old.can_create_group
         or new.create_ban_reason is distinct from old.create_ban_reason then
        raise exception 'Không được tự thay đổi vai trò hệ thống, quyền Mentor hoặc trạng thái tài khoản.'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- 6.3 notify_profile_moderation_change: tự thông báo & ghi Audit Log khi Admin cấp quyền / khóa quyền tạo nhóm
create or replace function public.notify_profile_moderation_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if new.can_create_group is distinct from old.can_create_group then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.id,
      case when new.can_create_group then 'account_unrestricted' else 'account_restricted' end,
      case when new.can_create_group
        then 'Đã mở lại quyền đề xuất tạo nhóm mới'
        else 'Tài khoản bị tạm khóa quyền tạo nhóm mới'
      end,
      case when new.can_create_group
        then 'Bạn có thể tiếp tục đề xuất tạo nhóm học tập trên Study Connect.'
        else coalesce('Lý do: ' || nullif(trim(new.create_ban_reason), ''), 'Tài khoản vi phạm quy định tạo nhóm. Liên hệ Quản trị viên nếu cần hỗ trợ.')
      end,
      '/profile'
    );

    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      case when new.can_create_group then 'UNRESTRICT_USER' else 'RESTRICT_USER' end,
      'user',
      new.id::text,
      new.full_name,
      case when new.can_create_group then 'Mở lại quyền tạo nhóm' else coalesce(new.create_ban_reason, 'Khóa quyền tạo nhóm') end
    );
  end if;

  if new.system_role is distinct from old.system_role then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.id,
      case when new.system_role in ('moderator', 'admin') then 'role_granted' else 'role_revoked' end,
      case
        when new.system_role = 'admin' then 'Bạn đã được cấp quyền Quản trị viên hệ thống'
        when new.system_role = 'moderator' then 'Bạn đã được cấp quyền Người kiểm duyệt'
        else 'Quyền Người kiểm duyệt đã được thu hồi'
      end,
      case
        when new.system_role in ('moderator', 'admin') then 'Bạn có thể truy cập trang Quản trị để xét duyệt nhóm và xử lý báo cáo.'
        else 'Tài khoản của bạn đã chuyển về quyền Sinh viên tiêu chuẩn.'
      end,
      case when new.system_role in ('moderator', 'admin') then '/admin' else '/profile' end
    );

    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      case when new.system_role in ('moderator', 'admin') then 'GRANT_ROLE' else 'REVOKE_ROLE' end,
      'user',
      new.id::text,
      new.full_name,
      'Đổi vai trò hệ thống: ' || old.system_role || ' -> ' || new.system_role
    );
  end if;

  return new;
end;
$$;

create or replace trigger trg_notify_profile_moderation_change
  after update on public.profiles
  for each row execute function public.notify_profile_moderation_change();

-- 6.4 validate_study_group_insert: kiểm tra khóa spam, giới hạn số nhóm, từ khóa cấm và gán approval_status
create or replace function public.validate_study_group_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_api boolean := coalesce(auth.jwt() ->> 'role', '') = 'authenticated';
  v_profile public.profiles%rowtype;
  v_settings public.system_settings%rowtype;
  v_led_count integer;
  v_combined_text text;
  v_kw text;
begin
  if not v_is_api then
    return new;
  end if;

  select * into v_profile from public.profiles where id = new.creator_id;
  if not found then
    raise exception 'Không tìm thấy hồ sơ người dùng.' using errcode = '42501';
  end if;

  if not coalesce(v_profile.can_create_group, true) and not private.is_admin(new.creator_id) then
    raise exception 'Tài khoản của bạn đang bị hạn chế quyền tạo nhóm mới.%',
      coalesce(' Lý do: ' || nullif(trim(v_profile.create_ban_reason), ''), '')
      using errcode = '42501';
  end if;

  select * into v_settings from public.system_settings where id = 1;

  if not private.is_admin(new.creator_id) and v_settings.banned_keywords is not null then
    v_combined_text := lower(coalesce(new.name, '') || ' ' || coalesce(new.description, ''));
    foreach v_kw in array v_settings.banned_keywords loop
      if nullif(trim(v_kw), '') is not null and position(lower(trim(v_kw)) in v_combined_text) > 0 then
        raise exception 'Tên hoặc mô tả nhóm chứa từ khóa bị cấm: "%".', trim(v_kw)
          using errcode = 'P0001';
      end if;
    end loop;
  end if;

  new.is_locked := false;
  new.locked_reason := null;
  new.rejection_reason := null;

  if private.is_moderator_or_admin(new.creator_id) then
    new.approval_status := 'APPROVED';
    new.reviewed_by := new.creator_id;
    new.reviewed_at := now();
    if not private.is_admin(new.creator_id) then
      new.is_official := false;
    end if;
  else
    new.is_official := false;
    select count(*)::integer into v_led_count
    from public.study_groups g
    where g.creator_id = new.creator_id
      and g.approval_status in ('PENDING', 'APPROVED')
      and coalesce(g.status, 'Đang mở') <> 'Đã kết thúc';

    if v_led_count >= coalesce(v_settings.max_groups_per_student, 3) then
      raise exception 'Mỗi sinh viên chỉ được đề xuất / làm trưởng tối đa % nhóm đang hoạt động.',
        coalesce(v_settings.max_groups_per_student, 3)
        using errcode = 'P0001';
    end if;

    if coalesce(v_settings.auto_approve_groups, false) then
      new.approval_status := 'APPROVED';
      new.reviewed_at := now();
    else
      new.approval_status := 'PENDING';
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
  end if;

  return new;
end;
$$;

create or replace trigger trg_validate_study_group_insert
  before insert on public.study_groups
  for each row execute function public.validate_study_group_insert();

-- 6.5 guard_study_group_update: bảo vệ quyền duyệt nhóm, tạm khóa nhóm, đổi trưởng nhóm & sức chứa
create or replace function public.guard_study_group_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_students int;
  v_is_api boolean := coalesce(auth.jwt() ->> 'role', '') = 'authenticated';
  v_is_admin boolean := private.is_admin();
  v_is_mod boolean := private.is_moderator_or_admin();
  v_settings public.system_settings%rowtype;
  v_combined_text text;
  v_kw text;
begin
  if v_is_api then
    if new.course_id is distinct from old.course_id then
      raise exception 'Không được thay đổi học phần của nhóm.'
        using errcode = '42501';
    end if;

    if (new.creator_id is distinct from old.creator_id or new.is_official is distinct from old.is_official)
       and not v_is_admin then
      raise exception 'Chỉ Quản trị viên mới có quyền đổi trưởng nhóm hoặc gắn nhãn nhóm chính thức.'
        using errcode = '42501';
    end if;

    if (new.is_locked is distinct from old.is_locked or new.locked_reason is distinct from old.locked_reason)
       and not v_is_admin then
      raise exception 'Chỉ Quản trị viên mới có quyền tạm khóa hoặc mở khóa nhóm.'
        using errcode = '42501';
    end if;

    if old.is_locked and not v_is_admin then
      raise exception 'Nhóm đang bị Quản trị viên tạm khóa, không thể chỉnh sửa.'
        using errcode = '42501';
    end if;

    if (new.approval_status is distinct from old.approval_status
        or new.rejection_reason is distinct from old.rejection_reason
        or new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at)
       and not v_is_mod then
      raise exception 'Chỉ Quản trị viên hoặc Người kiểm duyệt mới được xét duyệt trạng thái nhóm.'
        using errcode = '42501';
    end if;

    if v_is_mod and new.approval_status is distinct from old.approval_status then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;

    if not v_is_admin and (new.name is distinct from old.name or new.description is distinct from old.description) then
      select * into v_settings from public.system_settings where id = 1;
      if v_settings.banned_keywords is not null then
        v_combined_text := lower(coalesce(new.name, '') || ' ' || coalesce(new.description, ''));
        foreach v_kw in array v_settings.banned_keywords loop
          if nullif(trim(v_kw), '') is not null and position(lower(trim(v_kw)) in v_combined_text) > 0 then
            raise exception 'Tên hoặc mô tả nhóm chứa từ khóa bị cấm: "%".', trim(v_kw)
              using errcode = 'P0001';
          end if;
        end loop;
      end if;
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

-- 6.6 notify_study_group_moderation: thông báo đề xuất mới, kết quả duyệt, tạm khóa, đổi trưởng nhóm + Audit Log
create or replace function public.notify_study_group_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course_code text;
  v_creator_name text;
  v_actor uuid := auth.uid();
begin
  select c.code into v_course_code from public.courses c where c.id = new.course_id;

  if tg_op = 'INSERT' then
    if new.approval_status = 'PENDING' then
      select p.full_name into v_creator_name from public.profiles p where p.id = new.creator_id;
      insert into public.notifications (user_id, type, title, body, link_path)
      select p.id,
        'group_proposal_pending',
        'Đề xuất tạo nhóm mới: ' || new.name,
        coalesce(v_creator_name, 'Sinh viên') || ' đề xuất lập nhóm môn ' || coalesce(v_course_code, '') || ' · Chờ xét duyệt.',
        '/admin'
      from public.profiles p
      where p.system_role in ('admin', 'moderator')
        and coalesce(p.status, 'ACTIVE') = 'ACTIVE'
        and p.id <> new.creator_id;
    elsif new.is_official then
      insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
      values (coalesce(v_actor, new.creator_id), 'CREATE_OFFICIAL_GROUP', 'group', new.id::text, new.name, 'Lập nhóm chính thức môn ' || coalesce(v_course_code, ''));
    end if;
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.approval_status is distinct from old.approval_status then
    if new.approval_status = 'APPROVED' then
      insert into public.notifications (user_id, type, title, body, link_path)
      values (
        new.creator_id,
        'group_approved',
        'Nhóm "' || new.name || '" đã được xét duyệt!',
        'Nhóm học tập môn ' || coalesce(v_course_code, '') || ' của bạn đã chính thức mở hoạt động.',
        case when v_course_code is not null then '/courses/' || v_course_code || '/groups/' || new.id::text else '/courses' end
      );
      insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
      values (v_actor, 'APPROVE_GROUP', 'group', new.id::text, new.name, 'Duyệt mở nhóm môn ' || coalesce(v_course_code, ''));
    elsif new.approval_status = 'REJECTED' then
      insert into public.notifications (user_id, type, title, body, link_path)
      values (
        new.creator_id,
        'group_rejected',
        'Đề xuất nhóm "' || new.name || '" bị từ chối',
        coalesce('Lý do: ' || nullif(trim(new.rejection_reason), ''), 'Đề xuất chưa phù hợp với quy định hiện hành.'),
        case when v_course_code is not null then '/courses/' || v_course_code else '/courses' end
      );
      insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
      values (v_actor, 'REJECT_GROUP', 'group', new.id::text, new.name, coalesce(new.rejection_reason, 'Từ chối đề xuất nhóm'));
    end if;
  end if;

  if new.is_locked is distinct from old.is_locked then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.creator_id,
      case when new.is_locked then 'group_locked' else 'group_unlocked' end,
      case when new.is_locked then 'Nhóm "' || new.name || '" đã bị tạm khóa' else 'Nhóm "' || new.name || '" đã được mở khóa' end,
      case when new.is_locked
        then coalesce('Lý do: ' || nullif(trim(new.locked_reason), ''), 'Nhóm tạm dừng hoạt động để kiểm tra theo quy định.')
        else 'Nhóm có thể tiếp tục hoạt động bình thường.'
      end,
      case when v_course_code is not null then '/courses/' || v_course_code else '/courses' end
    );
    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      case when new.is_locked then 'LOCK_GROUP' else 'UNLOCK_GROUP' end,
      'group',
      new.id::text,
      new.name,
      case when new.is_locked then coalesce(new.locked_reason, 'Tạm khóa nhóm') else 'Mở khóa nhóm' end
    );
  end if;

  if new.creator_id is distinct from old.creator_id then
    -- Đồng bộ vai trò trưởng nhóm trong group_members
    update public.group_members
    set role = 'member'
    where group_id = new.id
      and user_id = old.creator_id
      and role = 'leader';

    insert into public.group_members (group_id, user_id, role, status)
    values (
      new.id,
      new.creator_id,
      case when exists (select 1 from public.profiles p where p.id = new.creator_id and p.is_senior = true) then 'mentor' else 'leader' end,
      'ACCEPTED'
    )
    on conflict (group_id, user_id) do update
      set role = case when public.group_members.role = 'mentor' then 'mentor' else 'leader' end,
          status = 'ACCEPTED';

    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.creator_id,
      'leader_assigned',
      'Bạn được bổ nhiệm làm Trưởng nhóm "' || new.name || '"',
      'Quản trị viên đã chuyển quyền phụ trách nhóm môn ' || coalesce(v_course_code, '') || ' cho bạn.',
      case when v_course_code is not null then '/courses/' || v_course_code || '/groups/' || new.id::text else '/courses' end
    );

    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (v_actor, 'CHANGE_GROUP_LEADER', 'group', new.id::text, new.name, 'Chuyển trưởng nhóm sang user_id=' || new.creator_id::text);
  end if;

  return new;
end;
$$;

create or replace trigger trg_notify_study_group_moderation
  after insert or update on public.study_groups
  for each row execute function public.notify_study_group_moderation();

-- 6.7 validate_group_member_write: hỗ trợ chế độ duyệt thành viên mới (PENDING -> ACCEPTED), chặn nhóm chờ duyệt / tạm khóa
create or replace function public.validate_group_member_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group            public.study_groups%rowtype;
  v_is_api           boolean := coalesce(auth.jwt() ->> 'role', '') = 'authenticated';
  v_is_admin         boolean := private.is_admin();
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
    if tg_op = 'INSERT'
       and not public.is_enrolled(v_group.course_id, new.user_id)
       and not v_is_admin then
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

    if tg_op = 'INSERT' and new.user_id is distinct from v_group.creator_id then
      if coalesce(v_group.approval_status, 'APPROVED') <> 'APPROVED' then
        raise exception 'Nhóm đang chờ xét duyệt, chưa thể tiếp nhận thành viên mới.'
          using errcode = 'P0001';
      end if;

      if coalesce(v_group.is_locked, false) and not v_is_admin then
        raise exception 'Nhóm hiện đang bị tạm khóa bởi Quản trị viên.'
          using errcode = 'P0001';
      end if;

      if new.role <> 'mentor' and not v_is_admin then
        if coalesce(v_group.status, 'Đang mở') <> 'Đang mở' then
          raise exception 'Nhóm hiện đang ở trạng thái "%", không nhận thêm sinh viên mới.', v_group.status
            using errcode = 'P0001';
        end if;

        -- Áp chế độ duyệt thành viên mới ở tầng DB (client không thể tự truyền ACCEPTED để vượt rào)
        new.status := case when coalesce(v_group.requires_member_approval, false) then 'PENDING' else 'ACCEPTED' end;
      else
        new.status := 'ACCEPTED';
      end if;
    elsif tg_op = 'INSERT' then
      new.status := 'ACCEPTED';
    end if;
  end if;

  new.status := coalesce(new.status, 'ACCEPTED');

  -- Kiểm tra sức chứa: chặn cả khi xin vào (PENDING) nếu nhóm đã đầy, lẫn khi duyệt từ PENDING -> ACCEPTED
  select count(*) into v_students
  from public.group_members gm
  where gm.group_id = new.group_id
    and gm.role <> 'mentor'
    and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
    and (v_exclude_user is null or gm.user_id <> v_exclude_user);

  v_new_counted := new.role <> 'mentor' and new.status = 'ACCEPTED';

  if (v_new_counted and not v_old_counted)
     or (tg_op = 'INSERT' and new.role <> 'mentor' and new.status = 'PENDING') then
    if v_students >= v_group.max_members then
      raise exception 'Nhóm đã đạt sức chứa sinh viên tối đa (%/% SV).', v_students, v_group.max_members
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

-- 6.8 notify_group_member_joined: thông báo cả khi có yêu cầu xin vào nhóm (PENDING) lẫn khi được duyệt (ACCEPTED)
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
  v_link text;
begin
  select g.id, g.name, g.course_id, g.creator_id
    into v_group
  from public.study_groups g
  where g.id = new.group_id;

  if not found then
    return new;
  end if;

  select c.code into v_course_code from public.courses c where c.id = v_group.course_id;
  select p.full_name into v_member_name from public.profiles p where p.id = new.user_id;
  v_link := case when v_course_code is not null
    then '/courses/' || v_course_code || '/groups/' || v_group.id::text
    else '/courses'
  end;

  if tg_op = 'INSERT' and new.user_id <> v_group.creator_id then
    if coalesce(new.status, 'ACCEPTED') = 'PENDING' then
      insert into public.notifications (user_id, type, title, body, link_path)
      select distinct recipient_id,
        'member_join_request',
        coalesce(v_member_name, 'Một sinh viên') || ' xin vào nhóm ' || v_group.name,
        coalesce(v_course_code, 'Học phần') || ' · Mở phòng nhóm để duyệt hoặc từ chối.',
        v_link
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
    elsif coalesce(new.status, 'ACCEPTED') = 'ACCEPTED' then
      insert into public.notifications (user_id, type, title, body, link_path)
      select distinct recipient_id,
        'member_joined',
        coalesce(v_member_name, 'Một sinh viên') || ' đã tham gia nhóm ' || v_group.name,
        coalesce(v_course_code, 'Học phần') || ' · Nhóm có thành viên mới.',
        v_link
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
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'PENDING' and new.status = 'ACCEPTED' then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.user_id,
      'member_join_approved',
      'Yêu cầu vào nhóm "' || v_group.name || '" đã được duyệt!',
      'Bạn đã trở thành thành viên chính thức và có thể vào phòng học nhóm ngay.',
      v_link
    );
  end if;

  return new;
end;
$$;

create or replace trigger trg_notify_group_member_joined
  after insert or update of status on public.group_members
  for each row execute function public.notify_group_member_joined();

-- 6.9 RPC gửi cảnh cáo / thông báo quản trị cho sinh viên hoặc trưởng nhóm (chỉ Admin/Moderator gọi được)
create or replace function public.admin_send_notification(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_link_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_notif_id uuid;
begin
  if not private.is_moderator_or_admin() then
    raise exception 'Chỉ Quản trị viên hoặc Người kiểm duyệt mới được gửi thông báo quản trị.'
      using errcode = '42501';
  end if;

  insert into public.notifications (user_id, type, title, body, link_path)
  values (p_user_id, coalesce(nullif(trim(p_type), ''), 'moderation_warning'), trim(p_title), p_body, p_link_path)
  returning id into v_notif_id;

  return v_notif_id;
end;
$$;

revoke all on function public.admin_send_notification(uuid, text, text, text, text) from public, anon;
grant execute on function public.admin_send_notification(uuid, text, text, text, text) to authenticated;

-- Khóa quyền gọi trực tiếp các hàm trigger SECURITY DEFINER khỏi client
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.guard_profile_immutable_fields() from public, anon, authenticated;
revoke all on function public.notify_profile_moderation_change() from public, anon, authenticated;
revoke all on function public.validate_study_group_insert() from public, anon, authenticated;
revoke all on function public.guard_study_group_update() from public, anon, authenticated;
revoke all on function public.notify_study_group_moderation() from public, anon, authenticated;
revoke all on function public.validate_group_member_write() from public, anon, authenticated;
revoke all on function public.notify_group_member_joined() from public, anon, authenticated;

-- 7. CẬP NHẬT RLS POLICIES HIỆN HỮU BẰNG `ALTER POLICY` (KHÔNG DÙNG DROP, XÓA SẠCH CẢNH BÁO auth_rls_initplan)
alter policy "Cho phép đọc profiles" on public.profiles
  to authenticated
  using (true);

alter policy "Tự sửa profile" on public.profiles
  to authenticated
  using (((select auth.uid()) = id) or private.is_admin())
  with check (((select auth.uid()) = id) or private.is_admin());

alter policy "Đọc nhóm" on public.study_groups
  to authenticated
  using (
    approval_status = 'APPROVED'
    or creator_id = (select auth.uid())
    or private.is_moderator_or_admin()
  );

alter policy study_groups_insert_enrolled on public.study_groups
  to authenticated
  with check (
    creator_id = (select auth.uid())
    and max_members >= 2 and max_members <= 80
    and (is_enrolled(course_id) or private.is_admin())
  );

alter policy study_groups_update_manager on public.study_groups
  to authenticated
  using (is_group_manager(id) or private.is_moderator_or_admin())
  with check (
    (is_group_manager(id) or private.is_moderator_or_admin())
    and max_members >= 2 and max_members <= 80
  );

alter policy "Trưởng nhóm xóa nhóm" on public.study_groups
  to authenticated
  using (((select auth.uid()) = creator_id) or private.is_admin());

alter policy "Đọc thành viên" on public.group_members
  to authenticated
  using (true);

alter policy "Tự rời nhóm" on public.group_members
  to authenticated
  using ((select auth.uid()) = user_id);

alter policy group_members_insert_self on public.group_members
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.study_groups g
      where g.id = group_members.group_id
        and (is_enrolled(g.course_id) or private.is_admin())
    )
  );

alter policy group_members_update_manager on public.group_members
  to authenticated
  using (is_group_manager(group_id) or private.is_moderator_or_admin())
  with check (is_group_manager(group_id) or private.is_moderator_or_admin());

alter policy group_members_delete_manager on public.group_members
  to authenticated
  using (
    private.is_admin()
    or (
      is_group_manager(group_id)
      and user_id is distinct from (
        select g.creator_id from public.study_groups g where g.id = group_members.group_id
      )
    )
  );

alter policy group_messages_select_member on public.group_messages
  to authenticated
  using (is_group_member(group_id) or private.is_moderator_or_admin());

alter policy group_messages_delete_own_or_manager on public.group_messages
  to authenticated
  using (
    user_id = (select auth.uid())
    or is_group_manager(group_id)
    or private.is_moderator_or_admin()
  );

alter policy resources_select_visible on public.resources
  to authenticated
  using (
    is_public is distinct from false
    or uploader_id = (select auth.uid())
    or (group_id is not null and is_group_member(group_id))
    or private.is_moderator_or_admin()
  );

alter policy "Xóa tài liệu của mình" on public.resources
  to authenticated
  using (((select auth.uid()) = uploader_id) or private.is_moderator_or_admin());

alter policy "Đọc senior_tips" on public.senior_tips
  to authenticated
  using (true);

alter policy "Đăng senior_tips" on public.senior_tips
  to authenticated
  with check ((select auth.uid()) = author_id);

alter policy "Xóa senior_tips của mình" on public.senior_tips
  to authenticated
  using (((select auth.uid()) = author_id) or private.is_moderator_or_admin());

alter policy "Đọc upvotes" on public.tip_upvotes
  to authenticated
  using (true);

alter policy "Bấm upvote" on public.tip_upvotes
  to authenticated
  with check ((select auth.uid()) = user_id);

alter policy "Hủy upvote" on public.tip_upvotes
  to authenticated
  using ((select auth.uid()) = user_id);

alter policy enrollments_manage_own on public.course_enrollments
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy busy_schedules_manage_own on public.user_busy_schedules
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
