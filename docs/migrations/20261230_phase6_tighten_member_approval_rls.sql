-- Migration: 20261230_phase6_tighten_member_approval_rls.sql
-- Mục tiêu:
--   1. Siết policy UPDATE trên public.group_members: bỏ quyền duyệt ngang của
--      moderator ngoài nhóm (chỉ is_group_manager(group_id) gồm Trưởng nhóm
--      của nhóm, Mentor trong nhóm hoặc Admin dự phòng mới được cập nhật /
--      duyệt thành viên PENDING -> ACCEPTED).
--      Đồng bộ chặt chẽ với policy DELETE (group_members_delete_manager).
--   2. Đồng nhất tên gọi 'moderator' trong thông báo tự động thành
--      'Mentor / Kiểm duyệt'.

alter policy group_members_update_manager
on public.group_members
using (public.is_group_manager(group_id))
with check (public.is_group_manager(group_id));

create or replace function public.notify_profile_moderation_change()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_actor uuid := auth.uid();
begin
  if new.can_create_group is distinct from old.can_create_group then
    insert into public.notifications (user_id, type, title, body, link_path)
    values (
      new.id,
      case when new.can_create_group then 'account_unrestricted' else 'account_restricted' end,
      case when new.can_create_group then 'Đã mở lại quyền đề xuất tạo nhóm mới' else 'Tài khoản bị tạm khóa quyền tạo nhóm mới' end,
      case
        when new.can_create_group then 'Bạn có thể tiếp tục đề xuất tạo nhóm học tập trên Study Connect.'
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
        when new.system_role = 'moderator' then 'Bạn đã được cấp quyền Mentor / Kiểm duyệt'
        else 'Quyền Mentor / Kiểm duyệt đã được thu hồi'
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
$function$;

revoke execute on function public.notify_profile_moderation_change() from public, anon, authenticated;
