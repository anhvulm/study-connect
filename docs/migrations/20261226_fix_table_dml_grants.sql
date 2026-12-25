-- Fix missing table-level DML grants for authenticated (and service_role)
-- Root cause: pg_default_acl for role `postgres` in schema `public` only grants
-- TRUNCATE, REFERENCES, TRIGGER, MAINTAIN (Dxtm) instead of DML (arwd),
-- causing PostgREST 403 / SQLSTATE 42501 on tables created by `postgres`.
-- All 6 tables already have RLS enabled with strict ownership/membership policies.
-- Intentionally does NOT grant privileges to `anon`.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.course_enrollments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_busy_schedules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.attendance_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.attendance_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.resource_public_votes TO authenticated;
-- notifications rows are inserted exclusively by SECURITY DEFINER triggers
GRANT SELECT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.course_enrollments,
  public.user_busy_schedules,
  public.attendance_sessions,
  public.attendance_records,
  public.resource_public_votes,
  public.notifications
TO service_role;

-- Reload PostgREST schema/privilege cache
NOTIFY pgrst, 'reload schema';
