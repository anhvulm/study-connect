-- =====================================================================================
-- Study Connect (HCMUS) · Migration Chặng 4
-- 1. Vá lỗi đổi trưởng nhóm khi nhóm đầy sức chứa + ghi Audit Log nhãn nhóm chính thức
-- 2. Trigger tự thông báo & ghi Audit Log khi có báo cáo vi phạm mới / đã xử lý (reports)
-- 3. Trigger ghi Audit Log khi Admin cập nhật quy tắc hệ thống (system_settings)
-- 4. Thu hồi quyền EXECUTE trực tiếp của hàm trigger SECURITY DEFINER khỏi public/anon/authenticated
-- =====================================================================================

-- 1. Cập nhật notify_study_group_moderation(): sửa đổi trưởng nhóm bằng UPDATE trước, chỉ INSERT khi chưa là thành viên
create or replace function public.notify_study_group_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course_code text;
  v_creator_name text;
  v_new_leader_label text;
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
      values (v_actor, 'REJECT_GROUP', 'group', new.id::text, new.name, coalesce(nullif(trim(new.rejection_reason), ''), 'Từ chối đề xuất nhóm'));
    end if;
  end if;

  if new.is_official is distinct from old.is_official then
    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      case when new.is_official then 'SET_OFFICIAL_GROUP' else 'UNSET_OFFICIAL_GROUP' end,
      'group',
      new.id::text,
      new.name,
      case when new.is_official then 'Gắn nhãn nhóm chính thức khoa/trường' else 'Gỡ nhãn nhóm chính thức' end
    );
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
      case when new.is_locked then coalesce(nullif(trim(new.locked_reason), ''), 'Tạm khóa nhóm') else 'Mở khóa nhóm' end
    );
  end if;

  if new.creator_id is distinct from old.creator_id then
    -- Hạ vai trò trưởng nhóm cũ (giữ nguyên mentor nếu có)
    update public.group_members
    set role = 'member'
    where group_id = new.id
      and user_id = old.creator_id
      and role = 'leader';

    -- Nếu trưởng nhóm mới đã ở trong nhóm -> UPDATE trực tiếp để không vướng kiểm tra đầy sức chứa ở BEFORE INSERT
    if exists (
      select 1
      from public.group_members gm
      where gm.group_id = new.id
        and gm.user_id = new.creator_id
    ) then
      update public.group_members
      set role = case when role = 'mentor' then 'mentor' else 'leader' end,
          status = 'ACCEPTED'
      where group_id = new.id
        and user_id = new.creator_id;
    else
      insert into public.group_members (group_id, user_id, role, status)
      values (
        new.id,
        new.creator_id,
        case when exists (select 1 from public.profiles p where p.id = new.creator_id and p.is_senior = true) then 'mentor' else 'leader' end,
        'ACCEPTED'
      );
    end if;

    select nullif(trim(p.full_name || coalesce(' (' || nullif(trim(p.mssv), '') || ')', '')), '')
      into v_new_leader_label
    from public.profiles p
    where p.id = new.creator_id;

    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.creator_id,
      'leader_assigned',
      'Bạn được bổ nhiệm làm Trưởng nhóm "' || new.name || '"',
      'Quản trị viên đã chuyển quyền phụ trách nhóm môn ' || coalesce(v_course_code, '') || ' cho bạn.',
      case when v_course_code is not null then '/courses/' || v_course_code || '/groups/' || new.id::text else '/courses' end
    );

    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      'CHANGE_GROUP_LEADER',
      'group',
      new.id::text,
      new.name,
      'Chuyển trưởng nhóm sang ' || coalesce(v_new_leader_label, new.creator_id::text)
    );
  end if;

  return new;
end;
$$;

-- 2. Trigger thông báo & Audit Log cho public.reports
create or replace function public.notify_report_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_label text;
  v_actor uuid := auth.uid();
begin
  v_target_label := case new.target_type
    when 'group' then 'Nhóm học'
    when 'message' then 'Tin nhắn'
    when 'resource' then 'Tài liệu'
    when 'tip' then 'Bài chia sẻ'
    else 'Nội dung'
  end;

  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link_path)
    select p.id,
      'report_submitted',
      'Báo cáo vi phạm mới: ' || v_target_label,
      new.reason,
      '/admin'
    from public.profiles p
    where p.system_role in ('admin', 'moderator')
      and coalesce(p.status, 'ACTIVE') = 'ACTIVE'
      and p.id <> new.reporter_id;
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.status is distinct from old.status and new.status in ('RESOLVED', 'DISMISSED') then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.reporter_id,
      'report_resolved',
      case
        when new.status = 'RESOLVED' then 'Báo cáo về ' || v_target_label || ' đã được xử lý'
        else 'Báo cáo về ' || v_target_label || ' đã được xem xét'
      end,
      coalesce(nullif(trim(new.resolution_note), ''), new.reason),
      '/courses'
    );

    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      v_actor,
      case when new.status = 'RESOLVED' then 'RESOLVE_REPORT' else 'DISMISS_REPORT' end,
      'report',
      new.id::text,
      left(coalesce(nullif(trim(new.evidence_snapshot), ''), new.reason), 140),
      coalesce(nullif(trim(new.resolution_note), ''), new.reason)
    );
  end if;

  return new;
end;
$$;

create or replace trigger trg_notify_report_events
  after insert or update on public.reports
  for each row execute function public.notify_report_events();

-- 3. Trigger Audit Log cho public.system_settings
create or replace function public.audit_system_settings_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_kw_count integer := coalesce(array_length(new.banned_keywords, 1), 0);
begin
  if new.max_groups_per_student is distinct from old.max_groups_per_student
     or new.auto_approve_groups is distinct from old.auto_approve_groups
     or new.banned_keywords is distinct from old.banned_keywords then
    insert into public.audit_logs (actor_id, action, target_type, target_id, target_name, details)
    values (
      coalesce(v_actor, new.updated_by),
      'UPDATE_SETTINGS',
      'settings',
      '1',
      'Quy tắc hệ thống',
      'Giới hạn ' || new.max_groups_per_student || ' nhóm/SV · Tự động duyệt: '
        || case when new.auto_approve_groups then 'Bật' else 'Tắt' end
        || ' · ' || v_kw_count || ' từ khóa cấm'
    );
  end if;

  return new;
end;
$$;

create or replace trigger trg_audit_system_settings_update
  after update on public.system_settings
  for each row execute function public.audit_system_settings_update();

-- 4. Thu hồi quyền EXECUTE trực tiếp của hàm trigger SECURITY DEFINER khỏi client
revoke all on function public.notify_study_group_moderation() from public, anon, authenticated;
revoke all on function public.notify_report_events() from public, anon, authenticated;
revoke all on function public.audit_system_settings_update() from public, anon, authenticated;

notify pgrst, 'reload schema';
