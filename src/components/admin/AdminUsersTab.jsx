import { useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import ConfirmModal from '../ConfirmModal'
import {
  getSystemRoleLabel,
  isAdminProfile,
  isModeratorOrAdminProfile,
} from '../../constants/academic'
import {
  Search,
  ShieldCheck,
  Award,
  GraduationCap,
  Ban,
  CheckCircle2,
  Eye,
  Bell,
  X,
  Loader2,
} from 'lucide-react'

export default function AdminUsersTab({
  profiles = [],
  groupsById = {},
  coursesById = {},
  userStats = {},
  isAdmin = false,
  currentUserId,
  writeAuditLog,
  onReload,
  showToast,
}) {
  const [roleFilter, setRoleFilter] = useState('all') // 'all' | 'admin' | 'moderator' | 'student' | 'restricted'
  const [search, setSearch] = useState('')
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [busy, setBusy] = useState(false)

  // Hộp thoại khóa quyền tạo nhóm
  const [restrictOpen, setRestrictOpen] = useState(false)
  const [restrictReason, setRestrictReason] = useState('')

  // Hộp thoại gửi nhắc nhở / cảnh cáo
  const [warnOpen, setWarnOpen] = useState(false)
  const [warnTitle, setWarnTitle] = useState('')
  const [warnBody, setWarnBody] = useState('')

  // Xác nhận cấp/thu hồi quyền hoặc mở khóa
  const [confirmState, setConfirmState] = useState(null)

  const counts = useMemo(
    () => ({
      all: profiles.length,
      admin: profiles.filter((p) => isAdminProfile(p)).length,
      moderator: profiles.filter((p) => p.system_role === 'moderator').length,
      student: profiles.filter((p) => !isModeratorOrAdminProfile(p)).length,
      restricted: profiles.filter((p) => p.can_create_group === false).length,
    }),
    [profiles]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return profiles.filter((p) => {
      if (roleFilter === 'admin' && !isAdminProfile(p)) return false
      if (roleFilter === 'moderator' && p.system_role !== 'moderator') return false
      if (roleFilter === 'student' && isModeratorOrAdminProfile(p)) return false
      if (roleFilter === 'restricted' && p.can_create_group !== false) return false
      if (!q) return true
      return (
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.mssv || '').toLowerCase().includes(q) ||
        (p.class_name || '').toLowerCase().includes(q) ||
        (p.major || '').toLowerCase().includes(q) ||
        (p.cohort || '').toLowerCase().includes(q)
      )
    })
  }, [profiles, roleFilter, search])

  const selectedUser = useMemo(
    () => (selectedUserId ? profiles.find((p) => p.id === selectedUserId) || null : null),
    [profiles, selectedUserId]
  )
  const selectedStats = selectedUser ? userStats[selectedUser.id] : null
  const isTargetSelf = selectedUser?.id === currentUserId
  const isTargetAdmin = isAdminProfile(selectedUser)
  const canAdminModifyTarget = isAdmin && selectedUser && !isTargetSelf && !isTargetAdmin

  const handleRoleChange = (targetUser, nextRole) => {
    const granting = nextRole === 'moderator'
    setConfirmState({
      title: granting ? 'Cấp quyền Mentor / Kiểm duyệt?' : 'Thu hồi quyền Mentor / Kiểm duyệt?',
      description: granting
        ? `Cấp quyền Mentor / Kiểm duyệt cho ${targetUser.full_name} (${targetUser.mssv || 'N/A'}) để xét duyệt nhóm và xử lý báo cáo?`
        : `Chuyển ${targetUser.full_name} về quyền Sinh viên tiêu chuẩn?`,
      confirmText: granting ? 'Cấp quyền' : 'Thu hồi quyền',
      tone: granting ? 'primary' : 'warn',
      action: async () => {
        setBusy(true)
        const { error } = await supabase
          .from('profiles')
          .update({ system_role: nextRole })
          .eq('id', targetUser.id)
        setBusy(false)
        if (error) {
          showToast?.('Không thể đổi vai trò: ' + error.message, 'warn')
          return
        }
        showToast?.(
          granting
            ? `Đã cấp quyền Mentor / Kiểm duyệt cho ${targetUser.full_name}.`
            : `Đã thu hồi quyền Mentor / Kiểm duyệt của ${targetUser.full_name}.`
        )
        await onReload?.()
      },
    })
  }

  const handleUnrestrict = (targetUser) => {
    setConfirmState({
      title: 'Mở lại quyền tạo nhóm?',
      description: `Cho phép ${targetUser.full_name} tiếp tục đề xuất tạo nhóm mới?`,
      confirmText: 'Mở lại quyền',
      tone: 'primary',
      action: async () => {
        setBusy(true)
        const { error } = await supabase
          .from('profiles')
          .update({ can_create_group: true, create_ban_reason: null })
          .eq('id', targetUser.id)
        setBusy(false)
        if (error) {
          showToast?.('Không thể mở lại quyền: ' + error.message, 'warn')
          return
        }
        showToast?.(`Đã mở lại quyền tạo nhóm cho ${targetUser.full_name}.`)
        await onReload?.()
      },
    })
  }

  const handleConfirmRestrict = async (e) => {
    e.preventDefault()
    if (!selectedUser) return
    const reason = restrictReason.trim()
    if (!reason) {
      showToast?.('Vui lòng nhập lý do khóa quyền tạo nhóm.', 'warn')
      return
    }

    setBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({ can_create_group: false, create_ban_reason: reason })
      .eq('id', selectedUser.id)
    setBusy(false)

    if (error) {
      showToast?.('Không thể khóa quyền tạo nhóm: ' + error.message, 'warn')
      return
    }
    showToast?.(`Đã khóa quyền tạo nhóm của ${selectedUser.full_name}.`)
    setRestrictOpen(false)
    setRestrictReason('')
    await onReload?.()
  }

  const handleSendWarning = async (e) => {
    e.preventDefault()
    if (!selectedUser) return
    const title = warnTitle.trim()
    const body = warnBody.trim()
    if (!title) {
      showToast?.('Vui lòng nhập tiêu đề nhắc nhở.', 'warn')
      return
    }

    setBusy(true)
    const { error } = await supabase.rpc('admin_send_notification', {
      p_user_id: selectedUser.id,
      p_type: 'moderation_warning',
      p_title: title,
      p_body: body || 'Vui lòng kiểm tra lại hoạt động học tập theo quy định Study Connect.',
      p_link_path: '/profile',
    })
    if (error) {
      setBusy(false)
      showToast?.('Không thể gửi thông báo: ' + error.message, 'warn')
      return
    }

    await writeAuditLog?.({
      action: 'WARN_USER',
      targetType: 'user',
      targetId: selectedUser.id,
      targetName: selectedUser.full_name,
      details: body ? `${title} — ${body}` : title,
    })
    setBusy(false)
    showToast?.(`Đã gửi thông báo tới ${selectedUser.full_name}.`)
    setWarnOpen(false)
    setWarnTitle('')
    setWarnBody('')
    await onReload?.()
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Thanh lọc & tìm kiếm */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Tất cả', count: counts.all },
            { id: 'admin', label: 'Quản trị viên', count: counts.admin },
            { id: 'moderator', label: 'Mentor / Kiểm duyệt', count: counts.moderator },
            { id: 'student', label: 'Sinh viên', count: counts.student },
            { id: 'restricted', label: 'Bị hạn chế', count: counts.restricted },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoleFilter(item.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                roleFilter === item.id
                  ? 'bg-[#004494] text-white border-[#004494]'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10.5px] tabular-nums ${
                  roleFilter === item.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, MSSV, lớp, ngành..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
          />
        </div>
      </div>

      {/* Bảng thành viên */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[740px]">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Thành viên</th>
              <th className="py-3 px-3 font-semibold">Khóa / Lớp</th>
              <th className="py-3 px-3 font-semibold">Ngành học</th>
              <th className="py-3 px-3 font-semibold">Vai trò</th>
              <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">Nhóm (Trưởng/TG)</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap">Tạo nhóm</th>
              <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  Không tìm thấy tài khoản nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const st = userStats[p.id] || {
                  ledGroups: [],
                  joinedMemberships: [],
                  pendingMemberships: [],
                }
                const roleLabel = getSystemRoleLabel(p)
                const isAdm = isAdminProfile(p)
                const isMod = p.system_role === 'moderator'

                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{p.full_name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{p.mssv || 'Chưa có MSSV'}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      <div>{p.cohort || 'K26'}</div>
                      {p.class_name && (
                        <div className="text-[11px] text-slate-500 font-mono">{p.class_name}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-[160px] truncate" title={p.major}>
                      {p.major}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {isAdm ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10.5px] font-semibold">
                          <ShieldCheck className="w-3 h-3" /> {roleLabel}
                        </span>
                      ) : isMod || p.is_senior ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-semibold">
                          <Award className="w-3 h-3" /> {roleLabel}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10.5px] font-semibold">
                          <GraduationCap className="w-3 h-3" /> {roleLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-indigo-700">{st.ledGroups.length}</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="font-semibold text-slate-800">{st.joinedMemberships.length}</span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {p.can_create_group === false ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                          <Ban className="w-3 h-3" /> Bị khóa
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mở
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId(p.id)
                          setRestrictOpen(false)
                          setWarnOpen(false)
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#0f6cbf] hover:text-[#0f6cbf] text-xs font-semibold text-slate-700 cursor-pointer transition whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem hồ sơ</span>
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Tra cứu hồ sơ */}
      {selectedUser && selectedStats && (
        <div
          onClick={() => !busy && setSelectedUserId(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-5 animate-fade-in"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{selectedUser.full_name}</h3>
                  {isAdminProfile(selectedUser) ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10.5px] font-semibold">
                      <ShieldCheck className="w-3 h-3" /> {getSystemRoleLabel(selectedUser)}
                    </span>
                  ) : selectedUser.system_role === 'moderator' || selectedUser.is_senior ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-semibold">
                      <Award className="w-3 h-3" /> {getSystemRoleLabel(selectedUser)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10.5px] font-semibold">
                      <GraduationCap className="w-3 h-3" /> {getSystemRoleLabel(selectedUser)}
                    </span>
                  )}
                  {selectedUser.support_course_code && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10.5px] font-mono font-semibold">
                      Phụ trách: {selectedUser.support_course_code}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  MSSV: <span className="font-mono font-semibold text-slate-700">{selectedUser.mssv || 'N/A'}</span> ·{' '}
                  {selectedUser.cohort || 'K26'}
                  {selectedUser.class_name ? ` · ${selectedUser.class_name}` : ''} · {selectedUser.major}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Thống kê nhanh */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {selectedStats.enrolledCount}
                </div>
                <div className="text-[11px] text-slate-500">Môn đăng ký</div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                <div className="text-lg font-bold text-indigo-800 tabular-nums">
                  {selectedStats.ledGroups.length}
                </div>
                <div className="text-[11px] text-indigo-700">Nhóm làm trưởng</div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200">
                <div className="text-lg font-bold text-[#004494] tabular-nums">
                  {selectedStats.joinedMemberships.length}
                </div>
                <div className="text-[11px] text-[#0f6cbf]">Nhóm tham gia</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                <div className="text-lg font-bold text-amber-800 tabular-nums">
                  {selectedStats.pendingMemberships.length}
                </div>
                <div className="text-[11px] text-amber-700">Chờ duyệt vào</div>
              </div>
            </div>

            {selectedUser.can_create_group === false && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                <strong>Đang bị khóa quyền tạo nhóm.</strong>
                {selectedUser.create_ban_reason ? ` Lý do: ${selectedUser.create_ban_reason}` : ''}
              </div>
            )}

            {/* Nhóm đang làm trưởng */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                Nhóm làm trưởng / đề xuất ({selectedStats.ledGroups.length})
              </h4>
              {selectedStats.ledGroups.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa lập nhóm nào.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {selectedStats.ledGroups.map((g) => (
                    <div key={g.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{g.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {coursesById[g.course_id]?.code} · {g.schedule_text}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-semibold shrink-0">
                        {g.approval_status === 'PENDING' ? 'Chờ duyệt' : g.is_locked ? 'Tạm khóa' : g.status || 'Đang mở'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Nhóm đang tham gia */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                Nhóm đang tham gia ({selectedStats.joinedMemberships.length})
              </h4>
              {selectedStats.joinedMemberships.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa tham gia nhóm nào.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {selectedStats.joinedMemberships.map((m) => {
                    const g = groupsById[m.group_id]
                    if (!g) return null
                    return (
                      <div key={m.group_id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{g.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {coursesById[g.course_id]?.code} · {g.schedule_text}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10.5px] font-semibold shrink-0">
                          {m.role === 'mentor' ? 'Mentor' : m.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Thanh hành động quản trị */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
              {canAdminModifyTarget && (
                <>
                  {selectedUser.system_role === 'moderator' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRoleChange(selectedUser, 'student')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>Thu hồi quyền Mentor / Kiểm duyệt</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRoleChange(selectedUser, 'moderator')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Cấp quyền Mentor / Kiểm duyệt</span>
                    </button>
                  )}

                  {selectedUser.can_create_group === false ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUnrestrict(selectedUser)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mở lại quyền tạo nhóm</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRestrictOpen((prev) => !prev)
                        setWarnOpen(false)
                        setRestrictReason('')
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Khóa quyền tạo nhóm</span>
                    </button>
                  )}
                </>
              )}

              {!isTargetSelf && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setWarnOpen((prev) => !prev)
                    setRestrictOpen(false)
                    setWarnTitle('')
                    setWarnBody('')
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Gửi nhắc nhở / cảnh cáo</span>
                </button>
              )}
            </div>

            {/* Form khóa quyền tạo nhóm */}
            {restrictOpen && canAdminModifyTarget && (
              <form
                onSubmit={handleConfirmRestrict}
                className="p-4 rounded-xl bg-red-50/60 border border-red-200 space-y-3"
              >
                <label className="block text-xs font-semibold text-red-900">
                  Lý do khóa quyền tạo nhóm <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows="2"
                  required
                  value={restrictReason}
                  onChange={(e) => setRestrictReason(e.target.value)}
                  placeholder="VD: Spam đề xuất tạo nhóm nhiều lần..."
                  className="w-full px-3 py-2 border border-red-300 rounded-lg bg-white text-xs focus:outline-none focus:border-red-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRestrictOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Xác nhận khóa</span>
                  </button>
                </div>
              </form>
            )}

            {/* Form gửi cảnh cáo / nhắc nhở */}
            {warnOpen && !isTargetSelf && (
              <form
                onSubmit={handleSendWarning}
                className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3"
              >
                <div>
                  <label className="block text-xs font-semibold text-amber-900 mb-1">
                    Tiêu đề thông báo <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={warnTitle}
                    onChange={(e) => setWarnTitle(e.target.value)}
                    placeholder="VD: Nhắc nhở về quy định nhóm học tập"
                    className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-amber-900 mb-1">Nội dung</label>
                  <textarea
                    rows="2"
                    value={warnBody}
                    onChange={(e) => setWarnBody(e.target.value)}
                    placeholder="Nhập nội dung nhắc nhở..."
                    className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setWarnOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Gửi thông báo</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmText={confirmState?.confirmText}
        tone={confirmState?.tone}
        loading={busy}
        onConfirm={async () => {
          const act = confirmState?.action
          setConfirmState(null)
          if (act) await act()
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}
