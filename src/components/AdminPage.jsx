import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { isAdminProfile, getSystemRoleLabel } from '../constants/academic'
import { buildUserGroupStats } from '../utils/adminStats'
import AdminOverviewTab from './admin/AdminOverviewTab'
import AdminApprovalsTab from './admin/AdminApprovalsTab'
import AdminGroupsTab from './admin/AdminGroupsTab'
import AdminUsersTab from './admin/AdminUsersTab'
import AdminReportsTab from './admin/AdminReportsTab'
import AdminSettingsTab from './admin/AdminSettingsTab'
import AdminAuditTab from './admin/AdminAuditTab'
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  UserCog,
  Flag,
  Sliders,
  History,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react'

const TABS = [
  { id: 'overview', label: 'Tổng quan', Icon: LayoutDashboard },
  { id: 'approvals', label: 'Xét duyệt', Icon: ClipboardCheck },
  { id: 'groups', label: 'Nhóm học', Icon: Users },
  { id: 'users', label: 'Thành viên', Icon: UserCog },
  { id: 'reports', label: 'Báo cáo', Icon: Flag },
  { id: 'settings', label: 'Cài đặt', Icon: Sliders },
  { id: 'audit', label: 'Nhật ký', Icon: History },
]

export default function AdminPage({
  session,
  profile,
  courses = [],
  coursesById = {},
  onDataChanged,
  onOpenCourse,
  onBack,
  showToast,
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [profiles, setProfiles] = useState([])
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [reports, setReports] = useState([])
  const [settings, setSettings] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])

  const userId = session.user.id
  const isAdmin = isAdminProfile(profile)

  const loadAdminData = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setLoadError('')

    const [
      profilesRes,
      groupsRes,
      membersRes,
      enrollRes,
      reportsRes,
      settingsRes,
      auditRes,
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('study_groups')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('group_members').select('*'),
      supabase.from('course_enrollments').select('id, user_id, course_id'),
      supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('system_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
    ])

    const firstError =
      profilesRes.error ||
      groupsRes.error ||
      membersRes.error ||
      enrollRes.error ||
      reportsRes.error ||
      settingsRes.error ||
      auditRes.error

    if (firstError) {
      setLoadError('Không thể tải đầy đủ dữ liệu quản trị: ' + firstError.message)
    }

    setProfiles(profilesRes.data || [])
    setGroups(groupsRes.data || [])
    setMembers(membersRes.data || [])
    setEnrollments(enrollRes.data || [])
    setReports(reportsRes.data || [])
    setSettings(settingsRes.data || null)
    setAuditLogs(auditRes.data || [])
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAdminData(false)
    }, 0)
    return () => clearTimeout(timer)
  }, [loadAdminData])

  const handleReload = useCallback(async () => {
    await loadAdminData(true)
    onDataChanged?.()
  }, [loadAdminData, onDataChanged])

  // Ghi nhật ký cho các thao tác KHÔNG có DB trigger tự ghi (DELETE_GROUP, CLOSE_GROUP, WARN_USER, DELETE_REPORTED_CONTENT)
  const writeAuditLog = useCallback(
    async ({ action, targetType, targetId, targetName, details }) => {
      await supabase.from('audit_logs').insert([
        {
          actor_id: userId,
          action,
          target_type: targetType,
          target_id: targetId ? String(targetId) : null,
          target_name: targetName || null,
          details: details || null,
        },
      ])
    },
    [userId]
  )

  const profilesById = useMemo(() => {
    const map = {}
    for (const p of profiles) map[p.id] = p
    return map
  }, [profiles])

  const groupsById = useMemo(() => {
    const map = {}
    for (const g of groups) map[g.id] = g
    return map
  }, [groups])

  const userStats = useMemo(
    () => buildUserGroupStats(profiles, groups, members, enrollments),
    [profiles, groups, members, enrollments]
  )

  const pendingApprovalsCount = useMemo(
    () => groups.filter((g) => g.approval_status === 'PENDING').length,
    [groups]
  )
  const pendingReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'PENDING').length,
    [reports]
  )

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{getSystemRoleLabel(profile)}</span>
          </div>
          <h1 className="text-[24px] sm:text-[26px] font-bold text-[#1d2125] tracking-tight">
            {isAdmin ? 'Quản trị hệ thống' : 'Kiểm duyệt hệ thống'}
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => loadAdminData(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về trang chủ</span>
          </button>
        </div>
      </div>

      {/* Thanh 7 tab ngang */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto pb-px">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id
          const badge =
            id === 'approvals'
              ? pendingApprovalsCount
              : id === 'reports'
              ? pendingReportsCount
              : 0

          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition shrink-0 ${
                isActive ? 'text-[#004494]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums">
                  {badge}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-2 right-2 h-[2.5px] bg-[#004494] rounded-t-xs" />
              )}
            </button>
          )
        })}
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4 animate-pulse py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-slate-100 border border-slate-200" />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-slate-100 border border-slate-200" />
        </div>
      ) : activeTab === 'overview' ? (
        <AdminOverviewTab
          profiles={profiles}
          profilesById={profilesById}
          groups={groups}
          reports={reports}
          auditLogs={auditLogs}
          coursesById={coursesById}
          onSwitchTab={setActiveTab}
          onOpenCourse={onOpenCourse}
        />
      ) : activeTab === 'approvals' ? (
        <AdminApprovalsTab
          groups={groups}
          profilesById={profilesById}
          coursesById={coursesById}
          userStats={userStats}
          onReload={handleReload}
          showToast={showToast}
        />
      ) : activeTab === 'groups' ? (
        <AdminGroupsTab
          groups={groups}
          members={members}
          profiles={profiles}
          profilesById={profilesById}
          courses={courses}
          coursesById={coursesById}
          isAdmin={isAdmin}
          profile={profile}
          userId={userId}
          writeAuditLog={writeAuditLog}
          onReload={handleReload}
          onOpenCourse={onOpenCourse}
          showToast={showToast}
        />
      ) : activeTab === 'users' ? (
        <AdminUsersTab
          profiles={profiles}
          groupsById={groupsById}
          coursesById={coursesById}
          userStats={userStats}
          isAdmin={isAdmin}
          currentUserId={userId}
          writeAuditLog={writeAuditLog}
          onReload={handleReload}
          showToast={showToast}
        />
      ) : activeTab === 'reports' ? (
        <AdminReportsTab
          reports={reports}
          groupsById={groupsById}
          profilesById={profilesById}
          coursesById={coursesById}
          isAdmin={isAdmin}
          currentUserId={userId}
          writeAuditLog={writeAuditLog}
          onReload={handleReload}
          showToast={showToast}
        />
      ) : activeTab === 'settings' ? (
        <AdminSettingsTab
          key={settings?.updated_at || 'default'}
          settings={settings}
          isAdmin={isAdmin}
          currentUserId={userId}
          onReload={handleReload}
          showToast={showToast}
        />
      ) : (
        <AdminAuditTab auditLogs={auditLogs} profilesById={profilesById} />
      )}
    </div>
  )
}
