-- =====================================================================================
-- Study Connect (FIT · HCMUS) · Migration P1.2
-- RPC ẩn danh tổng hợp khung giờ rảnh chung của thành viên trong nhóm (tôn trọng quyền riêng tư)
--
-- File: docs/migrations/20261225_p1_2_group_availability_rpc.sql
-- Lưu ý:
--   * Chỉ thành viên hợp lệ (is_group_member) mới gọi được.
--   * CHỈ trả về số lượng thành viên bận & tổng thành viên theo (day_of_week, session_period).
--   * Tuyệt đối KHÔNG trả về tên, MSSV, phòng học hay ghi chú cá nhân của từng người.
-- =====================================================================================

create or replace function public.get_group_common_availability(p_group_id uuid)
returns table (
  day_of_week integer,
  session_period text,
  busy_count integer,
  total_members integer,
  free_count integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total integer;
begin
  if auth.uid() is null or not public.is_group_member(p_group_id) then
    raise exception 'Bạn không phải thành viên của nhóm này.'
      using errcode = '42501';
  end if;

  select count(*)::integer into v_total
  from public.group_members gm
  where gm.group_id = p_group_id
    and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';

  return query
  with days as (
    select generate_series(2, 8) as dow
  ),
  periods as (
    select unnest(array['Sáng', 'Chiều', 'Tối']) as period_key
  ),
  grid as (
    select d.dow, p.period_key
    from days d
    cross join periods p
  ),
  busy_agg as (
    select
      ubs.day_of_week,
      ubs.session_period,
      count(distinct ubs.user_id)::integer as busy_cnt
    from public.user_busy_schedules ubs
    join public.group_members gm
      on gm.user_id = ubs.user_id
     and gm.group_id = p_group_id
     and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'
    group by ubs.day_of_week, ubs.session_period
  )
  select
    g.dow as day_of_week,
    g.period_key as session_period,
    coalesce(b.busy_cnt, 0) as busy_count,
    v_total as total_members,
    greatest(0, v_total - coalesce(b.busy_cnt, 0)) as free_count
  from grid g
  left join busy_agg b
    on b.day_of_week = g.dow
   and b.session_period = g.period_key
  order by g.dow, array_position(array['Sáng', 'Chiều', 'Tối'], g.period_key);
end;
$$;

revoke all on function public.get_group_common_availability(uuid) from public, anon;
grant execute on function public.get_group_common_availability(uuid) to authenticated;
