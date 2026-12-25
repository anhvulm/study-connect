| loai | doi_tuong | chi_tiet |
| --- | --- | --- |
| 1_COLUMN | attendance_records | note (text) |
| 1_COLUMN | attendance_records | session_id (uuid, NOT NULL) |
| 1_COLUMN | attendance_records | status (text, NOT NULL, DEFAULT 'PRESENT'::text) |
| 1_COLUMN | attendance_records | updated_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | attendance_records | user_id (uuid, NOT NULL) |
| 1_COLUMN | attendance_sessions | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | attendance_sessions | created_by (uuid) |
| 1_COLUMN | attendance_sessions | group_id (uuid, NOT NULL) |
| 1_COLUMN | attendance_sessions | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | attendance_sessions | session_date (date, NOT NULL, DEFAULT CURRENT_DATE) |
| 1_COLUMN | attendance_sessions | title (text, NOT NULL) |
| 1_COLUMN | course_enrollments | course_id (uuid, NOT NULL) |
| 1_COLUMN | course_enrollments | enrolled_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | course_enrollments | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | course_enrollments | selected_lecturer (text) |
| 1_COLUMN | course_enrollments | user_id (uuid, NOT NULL) |
| 1_COLUMN | courses | chapters (ARRAY, DEFAULT '{}'::text[]) |
| 1_COLUMN | courses | code (text, NOT NULL) |
| 1_COLUMN | courses | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | courses | credits (integer, DEFAULT 4) |
| 1_COLUMN | courses | department (text, DEFAULT 'CNTT'::text) |
| 1_COLUMN | courses | description (text) |
| 1_COLUMN | courses | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | courses | lecturers (ARRAY, DEFAULT '{}'::text[]) |
| 1_COLUMN | courses | name (text, NOT NULL) |
| 1_COLUMN | group_members | group_id (uuid, NOT NULL) |
| 1_COLUMN | group_members | joined_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | group_members | role (text, NOT NULL, DEFAULT 'member'::text) |
| 1_COLUMN | group_members | status (text, DEFAULT 'ACCEPTED'::text) |
| 1_COLUMN | group_members | user_id (uuid, NOT NULL) |
| 1_COLUMN | group_members | warning_count (integer, DEFAULT 0) |
| 1_COLUMN | group_messages | content (text, NOT NULL) |
| 1_COLUMN | group_messages | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | group_messages | group_id (uuid, NOT NULL) |
| 1_COLUMN | group_messages | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | group_messages | user_id (uuid, NOT NULL) |
| 1_COLUMN | notifications | body (text) |
| 1_COLUMN | notifications | created_at (timestamp with time zone, NOT NULL, DEFAULT now()) |
| 1_COLUMN | notifications | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | notifications | is_read (boolean, NOT NULL, DEFAULT false) |
| 1_COLUMN | notifications | link_path (text) |
| 1_COLUMN | notifications | title (text, NOT NULL) |
| 1_COLUMN | notifications | type (text, NOT NULL, DEFAULT 'general'::text) |
| 1_COLUMN | notifications | user_id (uuid, NOT NULL) |
| 1_COLUMN | profiles | class_name (text) |
| 1_COLUMN | profiles | cohort (text, NOT NULL, DEFAULT 'K26'::text) |
| 1_COLUMN | profiles | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | profiles | full_name (text, NOT NULL) |
| 1_COLUMN | profiles | id (uuid, NOT NULL) |
| 1_COLUMN | profiles | is_senior (boolean, NOT NULL, DEFAULT false) |
| 1_COLUMN | profiles | major (text, NOT NULL, DEFAULT 'Khoa học Máy tính'::text) |
| 1_COLUMN | profiles | mssv (text) |
| 1_COLUMN | profiles | status (text, DEFAULT 'ACTIVE'::text) |
| 1_COLUMN | profiles | support_course_code (text) |
| 1_COLUMN | resource_public_votes | approved (boolean, NOT NULL, DEFAULT true) |
| 1_COLUMN | resource_public_votes | resource_id (uuid, NOT NULL) |
| 1_COLUMN | resource_public_votes | user_id (uuid, NOT NULL) |
| 1_COLUMN | resource_public_votes | voted_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | resources | course_id (uuid, NOT NULL) |
| 1_COLUMN | resources | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | resources | file_name (text) |
| 1_COLUMN | resources | file_size (integer) |
| 1_COLUMN | resources | group_id (uuid) |
| 1_COLUMN | resources | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | resources | is_public (boolean, DEFAULT true) |
| 1_COLUMN | resources | mime_type (text) |
| 1_COLUMN | resources | public_approved_at (timestamp with time zone) |
| 1_COLUMN | resources | semester (text, DEFAULT 'HK1 2026-2027'::text) |
| 1_COLUMN | resources | storage_path (text) |
| 1_COLUMN | resources | tag (text, NOT NULL, DEFAULT 'Tài liệu'::text) |
| 1_COLUMN | resources | title (text, NOT NULL) |
| 1_COLUMN | resources | uploader_id (uuid, NOT NULL) |
| 1_COLUMN | resources | url (text, NOT NULL) |
| 1_COLUMN | schedule_options | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | schedule_options | created_by (uuid, NOT NULL) |
| 1_COLUMN | schedule_options | group_id (uuid, NOT NULL) |
| 1_COLUMN | schedule_options | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | schedule_options | time_slot (text, NOT NULL) |
| 1_COLUMN | schedule_votes | option_id (uuid, NOT NULL) |
| 1_COLUMN | schedule_votes | user_id (uuid, NOT NULL) |
| 1_COLUMN | senior_tips | author_id (uuid, NOT NULL) |
| 1_COLUMN | senior_tips | course_id (uuid, NOT NULL) |
| 1_COLUMN | senior_tips | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | senior_tips | future_benefits (text, NOT NULL) |
| 1_COLUMN | senior_tips | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | senior_tips | study_experience (text, NOT NULL) |
| 1_COLUMN | senior_tips | title (text, NOT NULL) |
| 1_COLUMN | study_groups | course_id (uuid, NOT NULL) |
| 1_COLUMN | study_groups | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | study_groups | creator_id (uuid, NOT NULL) |
| 1_COLUMN | study_groups | day_of_week (integer) |
| 1_COLUMN | study_groups | description (text) |
| 1_COLUMN | study_groups | end_time (text) |
| 1_COLUMN | study_groups | format (text, NOT NULL, DEFAULT 'Online'::text) |
| 1_COLUMN | study_groups | goal (text, NOT NULL, DEFAULT 'Ôn tập định kỳ'::text) |
| 1_COLUMN | study_groups | group_code (text) |
| 1_COLUMN | study_groups | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | study_groups | max_members (integer, NOT NULL, DEFAULT 8) |
| 1_COLUMN | study_groups | meeting_link (text) |
| 1_COLUMN | study_groups | name (text, NOT NULL) |
| 1_COLUMN | study_groups | schedule_text (text, NOT NULL) |
| 1_COLUMN | study_groups | start_time (text) |
| 1_COLUMN | study_groups | status (text, NOT NULL, DEFAULT 'Đang mở'::text) |
| 1_COLUMN | tip_upvotes | tip_id (uuid, NOT NULL) |
| 1_COLUMN | tip_upvotes | user_id (uuid, NOT NULL) |
| 1_COLUMN | user_busy_schedules | created_at (timestamp with time zone, DEFAULT now()) |
| 1_COLUMN | user_busy_schedules | day_of_week (integer, NOT NULL) |
| 1_COLUMN | user_busy_schedules | end_time (text) |
| 1_COLUMN | user_busy_schedules | id (uuid, NOT NULL, DEFAULT gen_random_uuid()) |
| 1_COLUMN | user_busy_schedules | note (text) |
| 1_COLUMN | user_busy_schedules | room (text) |
| 1_COLUMN | user_busy_schedules | session_period (text, NOT NULL) |
| 1_COLUMN | user_busy_schedules | start_time (text) |
| 1_COLUMN | user_busy_schedules | user_id (uuid, NOT NULL) |
| 2_TRIGGER | attendance_records | trg_notify_attendance_absent [AFTER INSERT] -> EXECUTE FUNCTION notify_attendance_absent() |
| 2_TRIGGER | attendance_records | trg_notify_attendance_absent [AFTER UPDATE] -> EXECUTE FUNCTION notify_attendance_absent() |
| 2_TRIGGER | course_enrollments | trg_guard_course_enrollment_change [BEFORE DELETE] -> EXECUTE FUNCTION guard_course_enrollment_change() |
| 2_TRIGGER | course_enrollments | trg_guard_course_enrollment_change [BEFORE UPDATE] -> EXECUTE FUNCTION guard_course_enrollment_change() |
| 2_TRIGGER | group_members | trg_notify_group_member_joined [AFTER INSERT] -> EXECUTE FUNCTION notify_group_member_joined() |
| 2_TRIGGER | group_members | trg_sync_group_resources_on_member_change [AFTER DELETE] -> EXECUTE FUNCTION sync_group_resources_on_member_change() |
| 2_TRIGGER | group_members | trg_sync_group_resources_on_member_change [AFTER INSERT] -> EXECUTE FUNCTION sync_group_resources_on_member_change() |
| 2_TRIGGER | group_members | trg_sync_group_resources_on_member_change [AFTER UPDATE] -> EXECUTE FUNCTION sync_group_resources_on_member_change() |
| 2_TRIGGER | group_members | trg_validate_group_member_write [BEFORE INSERT] -> EXECUTE FUNCTION validate_group_member_write() |
| 2_TRIGGER | group_members | trg_validate_group_member_write [BEFORE UPDATE] -> EXECUTE FUNCTION validate_group_member_write() |
| 2_TRIGGER | profiles | trg_guard_profile_immutable_fields [BEFORE UPDATE] -> EXECUTE FUNCTION guard_profile_immutable_fields() |
| 2_TRIGGER | resource_public_votes | trg_sync_resource_public_status [AFTER DELETE] -> EXECUTE FUNCTION sync_resource_public_status() |
| 2_TRIGGER | resource_public_votes | trg_sync_resource_public_status [AFTER INSERT] -> EXECUTE FUNCTION sync_resource_public_status() |
| 2_TRIGGER | resource_public_votes | trg_sync_resource_public_status [AFTER UPDATE] -> EXECUTE FUNCTION sync_resource_public_status() |
| 2_TRIGGER | resources | trg_notify_group_resource_events [AFTER INSERT] -> EXECUTE FUNCTION notify_group_resource_events() |
| 2_TRIGGER | resources | trg_notify_group_resource_events [AFTER UPDATE] -> EXECUTE FUNCTION notify_group_resource_events() |
| 2_TRIGGER | study_groups | trg_guard_study_group_update [BEFORE UPDATE] -> EXECUTE FUNCTION guard_study_group_update() |
| 2_TRIGGER | study_groups | trg_notify_schedule_finalized [AFTER UPDATE] -> EXECUTE FUNCTION notify_schedule_finalized() |
| 3_FUNCTION | attendance_session_group | CREATE OR REPLACE FUNCTION public.attendance_session_group(p_session_id uuid)  RETURNS uuid  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select s.group_id from public.attendance_sessions s where s.id = p_session_id; $function$  |
| 3_FUNCTION | get_group_common_availability | CREATE OR REPLACE FUNCTION public.get_group_common_availability(p_group_id uuid)  RETURNS TABLE(day_of_week integer, session_period text, busy_count integer, total_members integer, free_count integer)  LANGUAGE plpgsql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_total integer; begin   if auth.uid() is null or not public.is_group_member(p_group_id) then     raise exception 'Bạn không phải thành viên của nhóm này.'       using errcode = '42501';   end if;    select count(*)::integer into v_total   from public.group_members gm   where gm.group_id = p_group_id     and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';    return query   with days as (     select generate_series(2, 8) as dow   ),   periods as (     select unnest(array['Sáng', 'Chiều', 'Tối']) as period_key   ),   grid as (     select d.dow, p.period_key     from days d     cross join periods p   ),   busy_agg as (     select       ubs.day_of_week,       ubs.session_period,       count(distinct ubs.user_id)::integer as busy_cnt     from public.user_busy_schedules ubs     join public.group_members gm       on gm.user_id = ubs.user_id      and gm.group_id = p_group_id      and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'     group by ubs.day_of_week, ubs.session_period   )   select     g.dow as day_of_week,     g.period_key as session_period,     coalesce(b.busy_cnt, 0) as busy_count,     v_total as total_members,     greatest(0, v_total - coalesce(b.busy_cnt, 0)) as free_count   from grid g   left join busy_agg b     on b.day_of_week = g.dow    and b.session_period = g.period_key   order by g.dow, array_position(array['Sáng', 'Chiều', 'Tối'], g.period_key); end; $function$  |
| 3_FUNCTION | guard_course_enrollment_change | CREATE OR REPLACE FUNCTION public.guard_course_enrollment_change()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ begin   if coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then     return coalesce(new, old);   end if;    if tg_op = 'UPDATE' then     if new.course_id is distinct from old.course_id        or new.user_id is distinct from old.user_id then       raise exception 'Không được đổi học phần hoặc tài khoản của bản ghi đăng ký. Hãy hủy và đăng ký lại.'         using errcode = '42501';     end if;     return new;   end if;    -- tg_op = 'DELETE'   if exists (     select 1     from public.group_members gm     join public.study_groups g on g.id = gm.group_id     where gm.user_id = old.user_id       and g.course_id = old.course_id   ) then     raise exception 'Bạn đang là thành viên nhóm ôn tập của học phần này. Hãy rời nhóm trước khi hủy đăng ký môn.'       using errcode = 'P0001';   end if;   return old; end; $function$  |
| 3_FUNCTION | guard_profile_immutable_fields | CREATE OR REPLACE FUNCTION public.guard_profile_immutable_fields()  RETURNS trigger  LANGUAGE plpgsql  SET search_path TO 'public' AS $function$ begin   if coalesce(auth.jwt() ->> 'role', '') in ('authenticated', 'anon') then     if new.id is distinct from old.id        or new.mssv is distinct from old.mssv        or new.is_senior is distinct from old.is_senior        or new.status is distinct from old.status then       raise exception 'Không được tự thay đổi MSSV, vai trò Mentor hoặc trạng thái tài khoản.'         using errcode = '42501';     end if;   end if;   return new; end; $function$  |
| 3_FUNCTION | guard_study_group_update | CREATE OR REPLACE FUNCTION public.guard_study_group_update()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_students int; begin   if coalesce(auth.jwt() ->> 'role', '') = 'authenticated' then     if new.creator_id is distinct from old.creator_id        or new.course_id is distinct from old.course_id then       raise exception 'Không được thay đổi người tạo nhóm hoặc học phần của nhóm.'         using errcode = '42501';     end if;   end if;    if new.max_members < old.max_members then     select count(*) into v_students     from public.group_members gm     where gm.group_id = new.id       and gm.role <> 'mentor'       and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';      if v_students > new.max_members then       raise exception 'Không thể giảm sức chứa xuống % vì nhóm đang có % sinh viên.', new.max_members, v_students         using errcode = 'P0001';     end if;   end if;    return new; end; $function$  |
| 3_FUNCTION | handle_new_user | CREATE OR REPLACE FUNCTION public.handle_new_user()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ begin   insert into public.profiles (     id, full_name, cohort, is_senior, major, mssv, class_name, support_course_code, status   )   values (     new.id,     coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),     coalesce(new.raw_user_meta_data->>'cohort', 'K26'),     coalesce((new.raw_user_meta_data->>'is_senior')::boolean, false),     coalesce(new.raw_user_meta_data->>'major', 'Công nghệ Thông tin'),     nullif(new.raw_user_meta_data->>'mssv', ''),     nullif(new.raw_user_meta_data->>'class_name', ''),     nullif(new.raw_user_meta_data->>'support_course_code', ''),     coalesce(new.raw_user_meta_data->>'status', 'ACTIVE')   )   on conflict (id) do update set     full_name = excluded.full_name,     cohort = excluded.cohort,     is_senior = excluded.is_senior,     major = excluded.major,     mssv = coalesce(excluded.mssv, public.profiles.mssv),     class_name = coalesce(excluded.class_name, public.profiles.class_name),     support_course_code = coalesce(excluded.support_course_code, public.profiles.support_course_code);   return new; end; $function$  |
| 3_FUNCTION | is_enrolled | CREATE OR REPLACE FUNCTION public.is_enrolled(p_course_id uuid, p_user_id uuid DEFAULT auth.uid())  RETURNS boolean  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select p_course_id is not null      and p_user_id is not null      and exists (        select 1        from public.course_enrollments e        where e.course_id = p_course_id          and e.user_id = p_user_id      ); $function$  |
| 3_FUNCTION | is_group_manager | CREATE OR REPLACE FUNCTION public.is_group_manager(p_group_id uuid, p_user_id uuid DEFAULT auth.uid())  RETURNS boolean  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select p_group_id is not null      and p_user_id is not null      and (        exists (          select 1          from public.study_groups g          where g.id = p_group_id            and g.creator_id = p_user_id        )        or exists (          select 1          from public.group_members gm          where gm.group_id = p_group_id            and gm.user_id = p_user_id            and gm.role = 'mentor'            and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'        )      ); $function$  |
| 3_FUNCTION | is_group_member | CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id uuid, p_user_id uuid DEFAULT auth.uid())  RETURNS boolean  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select p_group_id is not null      and p_user_id is not null      and (        exists (          select 1          from public.group_members gm          where gm.group_id = p_group_id            and gm.user_id = p_user_id            and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'        )        or exists (          select 1          from public.study_groups g          where g.id = p_group_id            and g.creator_id = p_user_id        )      ); $function$  |
| 3_FUNCTION | notify_attendance_absent | CREATE OR REPLACE FUNCTION public.notify_attendance_absent()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_session record;   v_group record;   v_course_code text;   v_absent_count integer; begin   if new.status <> 'ABSENT' then     return new;   end if;   if tg_op = 'UPDATE' and old.status = 'ABSENT' then     return new;   end if;    select s.id, s.title, s.group_id into v_session   from public.attendance_sessions s where s.id = new.session_id;   if not found then     return new;   end if;    select g.id, g.name, g.course_id into v_group   from public.study_groups g where g.id = v_session.group_id;   select c.code into v_course_code from public.courses c where c.id = v_group.course_id;    select count(*)::integer into v_absent_count   from public.attendance_records ar   join public.attendance_sessions s on s.id = ar.session_id   where s.group_id = v_group.id     and ar.user_id = new.user_id     and ar.status = 'ABSENT';    insert into public.notifications (user_id, type, title, body, link_path)   values (     new.user_id,     case when v_absent_count > 2 then 'attendance_danger' else 'attendance_absent' end,     case when v_absent_count > 2       then 'Cảnh báo đỏ: Bạn đã vắng ' \\|\\| v_absent_count \\|\\| ' buổi tại ' \\|\\| v_group.name       else 'Bạn được ghi nhận vắng buổi ' \\|\\| v_session.title     end,     case when v_absent_count > 2       then 'Đã vượt giới hạn 2 buổi vắng không phép. Hãy liên hệ Mentor/Trưởng nhóm ngay.'       else 'Hiện tại: ' \\|\\| v_absent_count \\|\\| '/2 buổi vắng cho phép.' \\|\\| coalesce(' Lý do: ' \\|\\| new.note, '')     end,     case when v_course_code is not null       then '/courses/' \\|\\| v_course_code \\|\\| '/groups/' \\|\\| v_group.id::text       else '/courses'     end   );    return new; end; $function$  |
| 3_FUNCTION | notify_group_member_joined | CREATE OR REPLACE FUNCTION public.notify_group_member_joined()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_group record;   v_course_code text;   v_member_name text; begin   if coalesce(new.status, 'ACCEPTED') <> 'ACCEPTED' then     return new;   end if;    select g.id, g.name, g.course_id, g.creator_id     into v_group   from public.study_groups g   where g.id = new.group_id;    if not found or new.user_id = v_group.creator_id then     return new;   end if;    select c.code into v_course_code from public.courses c where c.id = v_group.course_id;   select p.full_name into v_member_name from public.profiles p where p.id = new.user_id;    insert into public.notifications (user_id, type, title, body, link_path)   select distinct recipient_id,     'member_joined',     coalesce(v_member_name, 'Một sinh viên') \\|\\| ' đã tham gia nhóm ' \\|\\| v_group.name,     coalesce(v_course_code, 'Học phần') \\|\\| ' · Nhóm có thành viên mới.',     case when v_course_code is not null       then '/courses/' \\|\\| v_course_code \\|\\| '/groups/' \\|\\| v_group.id::text       else '/courses'     end   from (     select v_group.creator_id as recipient_id     union     select gm.user_id     from public.group_members gm     where gm.group_id = v_group.id       and gm.role = 'mentor'       and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'   ) r   where r.recipient_id is not null and r.recipient_id <> new.user_id;    return new; end; $function$  |
| 3_FUNCTION | notify_group_resource_events | CREATE OR REPLACE FUNCTION public.notify_group_resource_events()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_group record;   v_course_code text; begin   if new.group_id is null then     return new;   end if;    select g.id, g.name, g.course_id into v_group   from public.study_groups g where g.id = new.group_id;   if not found then     return new;   end if;   select c.code into v_course_code from public.courses c where c.id = v_group.course_id;    if tg_op = 'INSERT' then     insert into public.notifications (user_id, type, title, body, link_path)     select gm.user_id,       'group_resource_pending',       'Tài liệu mới chờ bình chọn Public: ' \\|\\| new.title,       'Nhóm ' \\|\\| v_group.name \\|\\| ' · Đạt >= 60% đồng ý sẽ tự công khai ra kho môn.',       case when v_course_code is not null         then '/courses/' \\|\\| v_course_code \\|\\| '/groups/' \\|\\| v_group.id::text         else '/courses'       end     from public.group_members gm     where gm.group_id = v_group.id       and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'       and gm.user_id <> new.uploader_id;   elsif tg_op = 'UPDATE' and old.is_public = false and new.is_public = true then     insert into public.notifications (user_id, type, title, body, link_path)     select gm.user_id,       'resource_public_approved',       'Đã duyệt Public (>= 60%): ' \\|\\| new.title,       'Tài liệu của nhóm ' \\|\\| v_group.name \\|\\| ' đã xuất hiện trên Kho tài liệu môn ' \\|\\| coalesce(v_course_code, '') \\|\\| '.',       case when v_course_code is not null         then '/courses/' \\|\\| v_course_code         else '/courses'       end     from public.group_members gm     where gm.group_id = v_group.id       and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';   end if;    return new; end; $function$  |
| 3_FUNCTION | notify_schedule_finalized | CREATE OR REPLACE FUNCTION public.notify_schedule_finalized()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_course_code text;   v_actor uuid := auth.uid(); begin   if new.schedule_text is not distinct from old.schedule_text then     return new;   end if;    select c.code into v_course_code from public.courses c where c.id = new.course_id;    insert into public.notifications (user_id, type, title, body, link_path)   select gm.user_id,     'schedule_finalized',     'Nhóm ' \\|\\| new.name \\|\\| ' đã cập nhật lịch học',     'Lịch chính thức: ' \\|\\| new.schedule_text,     case when v_course_code is not null       then '/courses/' \\|\\| v_course_code \\|\\| '/groups/' \\|\\| new.id::text       else '/courses'     end   from public.group_members gm   where gm.group_id = new.id     and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'     and (v_actor is null or gm.user_id <> v_actor);    return new; end; $function$  |
| 3_FUNCTION | recalculate_group_resources_public_status | CREATE OR REPLACE FUNCTION public.recalculate_group_resources_public_status(p_group_id uuid, p_allow_demote boolean DEFAULT false)  RETURNS void  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   r record; begin   if p_group_id is null      or not exists (select 1 from public.study_groups g where g.id = p_group_id) then     return;   end if;    for r in     select res.id from public.resources res where res.group_id = p_group_id   loop     perform public.recalculate_resource_public_status(r.id, p_allow_demote);   end loop; end; $function$  |
| 3_FUNCTION | recalculate_resource_public_status | CREATE OR REPLACE FUNCTION public.recalculate_resource_public_status(p_resource_id uuid, p_allow_demote boolean DEFAULT true)  RETURNS void  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_group_id   uuid;   v_is_public  boolean;   v_total      int;   v_yes        int;   v_reached    boolean; begin   select r.group_id, r.is_public     into v_group_id, v_is_public   from public.resources r   where r.id = p_resource_id;    -- Chỉ áp dụng cơ chế 60% cho tài liệu gắn với một nhóm cụ thể   if not found or v_group_id is null then     return;   end if;    select count(*) into v_total   from public.group_members gm   where gm.group_id = v_group_id     and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED';    select count(*) into v_yes   from public.resource_public_votes v   join public.group_members gm     on gm.group_id = v_group_id    and gm.user_id = v.user_id    and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'   where v.resource_id = p_resource_id     and v.approved = true;    v_reached := v_total > 0 and (v_yes::numeric / v_total::numeric) >= 0.6;    if v_reached then     if v_is_public is distinct from true then       update public.resources       set is_public = true,           public_approved_at = coalesce(public_approved_at, now())       where id = p_resource_id;     end if;   elsif p_allow_demote and v_is_public is distinct from false then     update public.resources     set is_public = false,         public_approved_at = null     where id = p_resource_id;   end if; end; $function$  |
| 3_FUNCTION | resource_group | CREATE OR REPLACE FUNCTION public.resource_group(p_resource_id uuid)  RETURNS uuid  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select r.group_id from public.resources r where r.id = p_resource_id; $function$  |
| 3_FUNCTION | schedule_option_group | CREATE OR REPLACE FUNCTION public.schedule_option_group(p_option_id uuid)  RETURNS uuid  LANGUAGE sql  STABLE SECURITY DEFINER  SET search_path TO 'public' AS $function$   select so.group_id from public.schedule_options so where so.id = p_option_id; $function$  |
| 3_FUNCTION | sync_group_resources_on_member_change | CREATE OR REPLACE FUNCTION public.sync_group_resources_on_member_change()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ begin   if tg_op = 'INSERT' then     perform public.recalculate_group_resources_public_status(new.group_id, false);   elsif tg_op = 'DELETE' then     perform public.recalculate_group_resources_public_status(old.group_id, false);   else     perform public.recalculate_group_resources_public_status(new.group_id, false);     if old.group_id is distinct from new.group_id then       perform public.recalculate_group_resources_public_status(old.group_id, false);     end if;   end if;   return null; end; $function$  |
| 3_FUNCTION | sync_resource_public_status | CREATE OR REPLACE FUNCTION public.sync_resource_public_status()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ begin   perform public.recalculate_resource_public_status(coalesce(new.resource_id, old.resource_id), true);   return coalesce(new, old); end; $function$  |
| 3_FUNCTION | validate_group_member_write | CREATE OR REPLACE FUNCTION public.validate_group_member_write()  RETURNS trigger  LANGUAGE plpgsql  SECURITY DEFINER  SET search_path TO 'public' AS $function$ declare   v_group            public.study_groups%rowtype;   v_is_api           boolean := coalesce(auth.jwt() ->> 'role', '') = 'authenticated';   v_old_role         text    := null;   v_old_counted      boolean := false;   v_exclude_user     uuid    := null;   v_new_counted      boolean;   v_students         int; begin   if tg_op = 'UPDATE' then     if v_is_api and (new.group_id is distinct from old.group_id or new.user_id is distinct from old.user_id) then       raise exception 'Không được chuyển thành viên sang nhóm hoặc tài khoản khác.'         using errcode = '42501';     end if;     v_old_role     := old.role;     v_old_counted  := old.role <> 'mentor' and coalesce(old.status, 'ACCEPTED') = 'ACCEPTED';     v_exclude_user := old.user_id;   end if;    select * into v_group   from public.study_groups   where id = new.group_id   for update;    if not found then     raise exception 'Nhóm ôn tập không tồn tại.' using errcode = 'P0001';   end if;    new.role := coalesce(nullif(trim(new.role), ''), 'member');   if new.role not in ('member', 'leader', 'mentor') then     raise exception 'Vai trò thành viên không hợp lệ: %', new.role using errcode = '22023';   end if;    if v_is_api then     if tg_op = 'INSERT' and not public.is_enrolled(v_group.course_id, new.user_id) then       raise exception 'Bạn cần đăng ký học phần trước khi tham gia hoặc tạo nhóm ôn tập của môn này.'         using errcode = 'P0001';     end if;      if new.role = 'mentor'        and v_old_role is distinct from 'mentor'        and not exists (select 1 from public.profiles p where p.id = new.user_id and p.is_senior = true) then       raise exception 'Chỉ tài khoản Mentor (khóa trên) mới được nhận vai trò mentor trong nhóm.'         using errcode = '42501';     end if;      if new.role = 'leader' and new.user_id is distinct from v_group.creator_id then       raise exception 'Chỉ người tạo nhóm mới giữ vai trò trưởng nhóm.'         using errcode = '42501';     end if;      if tg_op = 'INSERT'        and new.user_id is distinct from v_group.creator_id        and new.role <> 'mentor'        and coalesce(v_group.status, 'Đang mở') <> 'Đang mở' then       raise exception 'Nhóm hiện đang ở trạng thái "%", không nhận thêm sinh viên mới.', v_group.status         using errcode = 'P0001';     end if;   end if;    v_new_counted := new.role <> 'mentor' and coalesce(new.status, 'ACCEPTED') = 'ACCEPTED';    if v_new_counted and not v_old_counted then     select count(*) into v_students     from public.group_members gm     where gm.group_id = new.group_id       and gm.role <> 'mentor'       and coalesce(gm.status, 'ACCEPTED') = 'ACCEPTED'       and (v_exclude_user is null or gm.user_id <> v_exclude_user);      if v_students >= v_group.max_members then       raise exception 'Nhóm đã đạt sức chứa sinh viên tối đa (%/% SV).', v_students, v_group.max_members         using errcode = 'P0001';     end if;   end if;    return new; end; $function$  |
| 4_POLICY | attendance_records | attendance_records_manage_manager [ALL] USING (is_group_manager(attendance_session_group(session_id))) WITH CHECK ((is_group_manager(attendance_session_group(session_id)) AND is_group_member(attendance_session_group(session_id), user_id))) |
| 4_POLICY | attendance_records | attendance_records_select_member [SELECT] USING (is_group_member(attendance_session_group(session_id))) |
| 4_POLICY | attendance_sessions | attendance_sessions_manage_manager [ALL] USING (is_group_manager(group_id)) WITH CHECK (is_group_manager(group_id)) |
| 4_POLICY | attendance_sessions | attendance_sessions_select_member [SELECT] USING (is_group_member(group_id)) |
| 4_POLICY | course_enrollments | enrollments_manage_own [ALL] USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id)) |
| 4_POLICY | course_enrollments | enrollments_select_auth [SELECT] USING (true) |
| 4_POLICY | courses | Cho phép đọc courses [SELECT] USING (true) |
| 4_POLICY | group_members | Tự rời nhóm [DELETE] USING ((auth.uid() = user_id)) |
| 4_POLICY | group_members | group_members_delete_manager [DELETE] USING ((is_group_manager(group_id) AND (user_id IS DISTINCT FROM ( SELECT g.creator_id    FROM study_groups g   WHERE (g.id = group_members.group_id))))) |
| 4_POLICY | group_members | group_members_insert_self [INSERT] WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1    FROM study_groups g   WHERE ((g.id = group_members.group_id) AND is_enrolled(g.course_id)))))) |
| 4_POLICY | group_members | group_members_update_manager [UPDATE] USING (is_group_manager(group_id)) WITH CHECK (is_group_manager(group_id)) |
| 4_POLICY | group_members | Đọc thành viên [SELECT] USING (true) |
| 4_POLICY | group_messages | group_messages_delete_own_or_manager [DELETE] USING (((user_id = ( SELECT auth.uid() AS uid)) OR is_group_manager(group_id))) |
| 4_POLICY | group_messages | group_messages_insert_member [INSERT] WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND is_group_member(group_id))) |
| 4_POLICY | group_messages | group_messages_select_member [SELECT] USING (is_group_member(group_id)) |
| 4_POLICY | notifications | notifications_delete_own [DELETE] USING ((user_id = ( SELECT auth.uid() AS uid))) |
| 4_POLICY | notifications | notifications_select_own [SELECT] USING ((user_id = ( SELECT auth.uid() AS uid))) |
| 4_POLICY | notifications | notifications_update_own [UPDATE] USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid))) |
| 4_POLICY | profiles | Cho phép đọc profiles [SELECT] USING (true) |
| 4_POLICY | profiles | Tự sửa profile [UPDATE] USING ((( SELECT auth.uid() AS uid) = id)) WITH CHECK ((( SELECT auth.uid() AS uid) = id)) |
| 4_POLICY | resource_public_votes | resource_votes_delete_own [DELETE] USING ((user_id = ( SELECT auth.uid() AS uid))) |
| 4_POLICY | resource_public_votes | resource_votes_insert_member [INSERT] WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND is_group_member(resource_group(resource_id)))) |
| 4_POLICY | resource_public_votes | resource_votes_select_member [SELECT] USING (is_group_member(resource_group(resource_id))) |
| 4_POLICY | resource_public_votes | resource_votes_update_member [UPDATE] USING (((user_id = ( SELECT auth.uid() AS uid)) AND is_group_member(resource_group(resource_id)))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND is_group_member(resource_group(resource_id)))) |
| 4_POLICY | resources | Xóa tài liệu của mình [DELETE] USING ((auth.uid() = uploader_id)) |
| 4_POLICY | resources | resources_insert_valid [INSERT] WITH CHECK (((uploader_id = ( SELECT auth.uid() AS uid)) AND (((group_id IS NULL) AND (is_public IS DISTINCT FROM false)) OR ((group_id IS NOT NULL) AND (is_public = false) AND is_group_member(group_id) AND (EXISTS ( SELECT 1    FROM study_groups g   WHERE ((g.id = resources.group_id) AND (g.course_id = resources.course_id)))))))) |
| 4_POLICY | resources | resources_select_visible [SELECT] USING (((is_public IS DISTINCT FROM false) OR (uploader_id = ( SELECT auth.uid() AS uid)) OR ((group_id IS NOT NULL) AND is_group_member(group_id)))) |
| 4_POLICY | schedule_options | schedule_options_delete_owner_or_manager [DELETE] USING (((created_by = ( SELECT auth.uid() AS uid)) OR is_group_manager(group_id))) |
| 4_POLICY | schedule_options | schedule_options_insert_member [INSERT] WITH CHECK (((created_by = ( SELECT auth.uid() AS uid)) AND is_group_member(group_id))) |
| 4_POLICY | schedule_options | schedule_options_select_member [SELECT] USING (is_group_member(group_id)) |
| 4_POLICY | schedule_votes | schedule_votes_delete_own [DELETE] USING ((user_id = ( SELECT auth.uid() AS uid))) |
| 4_POLICY | schedule_votes | schedule_votes_insert_member [INSERT] WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND is_group_member(schedule_option_group(option_id)))) |
| 4_POLICY | schedule_votes | schedule_votes_select_member [SELECT] USING (is_group_member(schedule_option_group(option_id))) |
| 4_POLICY | senior_tips | Xóa senior_tips của mình [DELETE] USING ((auth.uid() = author_id)) |
| 4_POLICY | senior_tips | Đăng senior_tips [INSERT] WITH CHECK ((auth.uid() = author_id)) |
| 4_POLICY | senior_tips | Đọc senior_tips [SELECT] USING (true) |
| 4_POLICY | study_groups | Trưởng nhóm xóa nhóm [DELETE] USING ((auth.uid() = creator_id)) |
| 4_POLICY | study_groups | study_groups_insert_enrolled [INSERT] WITH CHECK (((creator_id = ( SELECT auth.uid() AS uid)) AND ((max_members >= 2) AND (max_members <= 80)) AND is_enrolled(course_id))) |
| 4_POLICY | study_groups | study_groups_update_manager [UPDATE] USING (is_group_manager(id)) WITH CHECK ((is_group_manager(id) AND ((max_members >= 2) AND (max_members <= 80)))) |
| 4_POLICY | study_groups | Đọc nhóm [SELECT] USING (true) |
| 4_POLICY | tip_upvotes | Bấm upvote [INSERT] WITH CHECK ((auth.uid() = user_id)) |
| 4_POLICY | tip_upvotes | Hủy upvote [DELETE] USING ((auth.uid() = user_id)) |
| 4_POLICY | tip_upvotes | Đọc upvotes [SELECT] USING (true) |
| 4_POLICY | user_busy_schedules | busy_schedules_manage_own [ALL] USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id)) |
