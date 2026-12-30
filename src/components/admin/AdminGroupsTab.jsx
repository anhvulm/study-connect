import { useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { validateGroupCapacity, countGroupStudents } from '../../utils/domainValidation'
import { WEEKDAYS } from '../../utils/scheduleConflict'
import {
  Search,
  Plus,
  BadgeCheck,
  Lock,
  Unlock,
  Trash2,
  Users,
  UserCog,
  Calendar,
  ExternalLink,
  X,
  Loader2,
  Award,
  UserCheck,
} from 'lucide-react'

const GOALS = ['Ôn tập định kỳ', 'Qua môn', 'Săn điểm cao', 'Ôn gấp trước thi']
const FORMATS = ['Online', 'Offline', 'Kết hợp']

function normalizeMeetingLink(raw, format) {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (format === 'Offline' && !/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (!trimmed.includes(' ') && trimmed.includes('.')) return `https://${trimmed}`
  return trimmed
}

export default function AdminGroupsTab({
  groups = [],
  members = [],
  profiles = [],
  profilesById = {},
  courses = [],
  coursesById = {},
  isAdmin = false,
  profile,
  userId,
  writeAuditLog,
  onReload,
  onOpenCourse,
  showToast,
}) {
  const [search, setSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'open' | 'official' | 'locked' | 'ended'
  const [busyId, setBusyId] = useState(null)

  // Modal tạo nhóm chính thức (chỉ Admin)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createForm, setCreateForm] = useState({
    course_id: courses[0]?.id || '',
    name: '',
    goal: 'Ôn tập định kỳ',
    format: 'Online',
    day_of_week: 2,
    start_time: '19:00',
    end_time: '21:00',
    schedule_text: 'Thứ 2, 19:00 - 21:00',
    meeting_link: '',
    description: '',
    max_members: 40,
    requires_member_approval: false,
    is_official: true,
  })

  // Modal xem thành viên nhóm
  const [membersModalGroup, setMembersModalGroup] = useState(null)

  // Modal khóa nhóm
  const [lockModalGroup, setLockModalGroup] = useState(null)
  const [lockReason, setLockReason] = useState('')

  // Modal đổi trưởng nhóm
  const [leaderModalGroup, setLeaderModalGroup] = useState(null)
  const [newLeaderId, setNewLeaderId] = useState('')
  const [leaderSearch, setLeaderSearch] = useState('')

  // Modal xóa nhóm
  const [deleteModalGroup, setDeleteModalGroup] = useState(null)
  const [deleteReason, setDeleteReason] = useState('')

  const approvedGroups = useMemo(
    () => groups.filter((g) => (g.approval_status || 'APPROVED') === 'APPROVED'),
    [groups]
  )

  const membersByGroupId = useMemo(() => {
    const map = {}
    for (const m of members) {
      if (!map[m.group_id]) map[m.group_id] = []
      map[m.group_id].push(m)
    }
    return map
  }, [members])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return approvedGroups.filter((g) => {
      if (courseFilter !== 'all' && g.course_id !== courseFilter) return false
      if (statusFilter === 'open' && (g.status !== 'Đang mở' || g.is_locked)) return false
      if (statusFilter === 'official' && !g.is_official) return false
      if (statusFilter === 'locked' && !g.is_locked) return false
      if (statusFilter === 'ended' && g.status !== 'Đã kết thúc') return false
      if (!q) return true
      const course = coursesById[g.course_id]
      const leader = profilesById[g.creator_id]
      return (
        (g.name || '').toLowerCase().includes(q) ||
        (g.group_code || '').toLowerCase().includes(q) ||
        (course?.code || '').toLowerCase().includes(q) ||
        (course?.name || '').toLowerCase().includes(q) ||
        (leader?.full_name || '').toLowerCase().includes(q) ||
        (leader?.mssv || '').toLowerCase().includes(q)
      )
    })
  }, [approvedGroups, courseFilter, statusFilter, search, coursesById, profilesById])

  const updateCreateSchedule = (patch) => {
    setCreateForm((prev) => {
      const next = { ...prev, ...patch }
      const dayLabel = WEEKDAYS.find((d) => d.value === Number(next.day_of_week))?.label || 'Thứ 2'
      return { ...next, schedule_text: `${dayLabel}, ${next.start_time} - ${next.end_time}` }
    })
  }

  const handleCreateOfficial = async (e) => {
    e.preventDefault()
    setCreateError('')

    if (!createForm.course_id) {
      setCreateError('Vui lòng chọn học phần.')
      return
    }
    if (createForm.start_time && createForm.end_time && createForm.start_time >= createForm.end_time) {
      setCreateError('Giờ kết thúc phải lớn hơn giờ bắt đầu.')
      return
    }
    const capCheck = validateGroupCapacity(createForm.max_members)
    if (!capCheck.valid) {
      setCreateError(capCheck.error)
      return
    }

    setBusyId('create-official')
    const { data: created, error } = await supabase
      .from('study_groups')
      .insert([
        {
          course_id: createForm.course_id,
          creator_id: userId,
          name: createForm.name.trim(),
          description: createForm.description.trim(),
          goal: createForm.goal,
          format: createForm.format,
          day_of_week: Number(createForm.day_of_week) || 2,
          start_time: createForm.start_time,
          end_time: createForm.end_time,
          schedule_text: createForm.schedule_text.trim(),
          meeting_link: normalizeMeetingLink(createForm.meeting_link, createForm.format),
          max_members: capCheck.value,
          requires_member_approval: Boolean(createForm.requires_member_approval),
          is_official: Boolean(createForm.is_official),
          status: 'Đang mở',
        },
      ])
      .select()
      .single()

    if (error || !created) {
      setBusyId(null)
      setCreateError('Không thể lập nhóm: ' + (error?.message || 'Lỗi không xác định'))
      return
    }

    const { error: memberErr } = await supabase.from('group_members').insert([
      {
        group_id: created.id,
        user_id: userId,
        role: profile?.is_senior ? 'mentor' : 'leader',
        status: 'ACCEPTED',
      },
    ])
    setBusyId(null)

    if (memberErr) {
      showToast?.('Đã lập nhóm nhưng lỗi thêm Quản trị viên vào nhóm: ' + memberErr.message, 'warn')
    } else {
      showToast?.(`Đã lập nhóm chính thức "${created.name}".`)
    }

    setShowCreateModal(false)
    setCreateForm((prev) => ({
      ...prev,
      name: '',
      description: '',
      meeting_link: '',
      requires_member_approval: false,
      is_official: true,
    }))
    await onReload?.()
  }

  const handleToggleOfficial = async (group) => {
    setBusyId(group.id)
    const nextVal = !group.is_official
    const { error } = await supabase
      .from('study_groups')
      .update({ is_official: nextVal })
      .eq('id', group.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể cập nhật nhãn chính thức: ' + error.message, 'warn')
      return
    }
    showToast?.(nextVal ? `Đã gắn nhãn Chính thức cho "${group.name}".` : `Đã gỡ nhãn Chính thức của "${group.name}".`)
    await onReload?.()
  }

  const handleConfirmLock = async (e) => {
    e.preventDefault()
    if (!lockModalGroup) return
    const reason = lockReason.trim()
    if (!reason) {
      showToast?.('Vui lòng nhập lý do tạm khóa nhóm.', 'warn')
      return
    }

    setBusyId(lockModalGroup.id)
    const { error } = await supabase
      .from('study_groups')
      .update({ is_locked: true, locked_reason: reason })
      .eq('id', lockModalGroup.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể tạm khóa nhóm: ' + error.message, 'warn')
      return
    }
    showToast?.(`Đã tạm khóa nhóm "${lockModalGroup.name}".`)
    setLockModalGroup(null)
    setLockReason('')
    await onReload?.()
  }

  const handleUnlock = async (group) => {
    setBusyId(group.id)
    const { error } = await supabase
      .from('study_groups')
      .update({ is_locked: false, locked_reason: null })
      .eq('id', group.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể mở khóa nhóm: ' + error.message, 'warn')
      return
    }
    showToast?.(`Đã mở khóa nhóm "${group.name}".`)
    await onReload?.()
  }

  const handleConfirmChangeLeader = async (e) => {
    e.preventDefault()
    if (!leaderModalGroup || !newLeaderId) return
    if (newLeaderId === leaderModalGroup.creator_id) {
      showToast?.('Người này đang là trưởng nhóm hiện tại.', 'warn')
      return
    }

    setBusyId(leaderModalGroup.id)
    const { error } = await supabase
      .from('study_groups')
      .update({ creator_id: newLeaderId })
      .eq('id', leaderModalGroup.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể đổi trưởng nhóm: ' + error.message, 'warn')
      return
    }
    const picked = profilesById[newLeaderId]
    showToast?.(`Đã chuyển trưởng nhóm "${leaderModalGroup.name}" sang ${picked?.full_name || 'thành viên mới'}.`)
    setLeaderModalGroup(null)
    setNewLeaderId('')
    setLeaderSearch('')
    await onReload?.()
  }

  const handleConfirmDelete = async (e) => {
    e.preventDefault()
    if (!deleteModalGroup) return
    const g = deleteModalGroup
    const reason = deleteReason.trim()
    const course = coursesById[g.course_id]

    setBusyId(g.id)
    const { error } = await supabase.from('study_groups').delete().eq('id', g.id)
    if (error) {
      setBusyId(null)
      showToast?.('Không thể xóa nhóm: ' + error.message, 'warn')
      return
    }

    if (g.creator_id && g.creator_id !== userId) {
      await supabase.rpc('admin_send_notification', {
        p_user_id: g.creator_id,
        p_type: 'moderation_warning',
        p_title: `Nhóm "${g.name}" đã bị Quản trị viên xóa`,
        p_body: reason
          ? `Lý do: ${reason}`
          : `Nhóm học tập môn ${course?.code || ''} đã bị gỡ khỏi hệ thống.`,
        p_link_path: course ? `/courses/${encodeURIComponent(course.code)}` : '/courses',
      })
    }

    await writeAuditLog?.({
      action: 'DELETE_GROUP',
      targetType: 'group',
      targetId: g.id,
      targetName: g.name,
      details: reason || `Xóa nhóm môn ${course?.code || ''}`,
    })
    setBusyId(null)
    showToast?.(`Đã xóa nhóm "${g.name}".`)
    setDeleteModalGroup(null)
    setDeleteReason('')
    await onReload?.()
  }

  // Danh sách ứng viên đổi trưởng nhóm
  const leaderCandidates = useMemo(() => {
    if (!leaderModalGroup) return { inGroup: [], outside: [], studentCount: 0 }
    const gMembers = membersByGroupId[leaderModalGroup.id] || []
    const studentCount = countGroupStudents(gMembers)
    const acceptedIds = new Set(
      gMembers
        .filter((m) => (m.status || 'ACCEPTED') === 'ACCEPTED' && m.user_id !== leaderModalGroup.creator_id)
        .map((m) => m.user_id)
    )
    const q = leaderSearch.trim().toLowerCase()
    const matches = (p) =>
      !q ||
      (p.full_name || '').toLowerCase().includes(q) ||
      (p.mssv || '').toLowerCase().includes(q)

    const inGroup = profiles.filter((p) => acceptedIds.has(p.id) && matches(p))
    const canAddNonMentor = studentCount < leaderModalGroup.max_members
    const outside = profiles.filter(
      (p) =>
        p.id !== leaderModalGroup.creator_id &&
        !acceptedIds.has(p.id) &&
        (canAddNonMentor || Boolean(p.is_senior)) &&
        matches(p)
    )
    return { inGroup, outside, studentCount }
  }, [leaderModalGroup, membersByGroupId, profiles, leaderSearch])

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Thanh lọc & nút lập nhóm chính thức */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên nhóm, mã môn, trưởng nhóm..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
            />
          </div>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
          >
            <option value="all">Tất cả môn ({courses.length})</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
          >
            <option value="all">Mọi trạng thái ({approvedGroups.length})</option>
            <option value="open">Đang mở</option>
            <option value="official">Nhóm chính thức</option>
            <option value="locked">Đang tạm khóa</option>
            <option value="ended">Đã kết thúc</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setCreateError('')
              setCreateForm((prev) => ({
                ...prev,
                course_id: prev.course_id || courses[0]?.id || '',
              }))
              setShowCreateModal(true)
            }}
            className="self-start lg:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lập nhóm chính thức</span>
          </button>
        )}
      </div>

      {/* Danh sách nhóm */}
      {filtered.length === 0 ? (
        <div className="py-12 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
          Không tìm thấy nhóm học tập nào khớp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((g) => {
            const course = coursesById[g.course_id]
            const leader = profilesById[g.creator_id]
            const gMembers = membersByGroupId[g.id] || []
            const acceptedStudents = countGroupStudents(gMembers)
            const mentorCount = gMembers.filter(
              (m) => m.role === 'mentor' && (m.status || 'ACCEPTED') === 'ACCEPTED'
            ).length
            const pendingCount = gMembers.filter((m) => m.status === 'PENDING').length
            const isBusy = busyId === g.id

            return (
              <article
                key={g.id}
                className={`rounded-xl border p-4 sm:p-5 bg-white flex flex-col lg:flex-row lg:items-start justify-between gap-4 ${
                  g.is_locked ? 'border-red-300 bg-red-50/20' : 'border-slate-200'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{g.name}</h3>
                    {g.is_official && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10.5px] font-semibold">
                        <BadgeCheck className="w-3 h-3" /> Chính thức
                      </span>
                    )}
                    {g.is_locked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                        <Lock className="w-3 h-3" /> Tạm khóa
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${
                        g.status === 'Đang mở'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {g.status || 'Đang mở'}
                    </span>
                    {g.requires_member_approval && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10.5px] font-semibold">
                        <UserCheck className="w-3 h-3" /> Duyệt TV
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-[#0f6cbf]">{course?.code}</span>
                    <span>{course?.name}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {g.schedule_text}
                    </span>
                    <span>·</span>
                    <span>{g.format}</span>
                    <span>·</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {acceptedStudents}/{g.max_members} SV
                    </span>
                    {mentorCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <Award className="w-3 h-3" /> {mentorCount} Mentor
                      </span>
                    )}
                    {pendingCount > 0 && (
                      <span className="text-amber-700 font-medium">({pendingCount} chờ duyệt)</span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500">
                    Trưởng nhóm:{' '}
                    <strong className="text-slate-700">{leader?.full_name || 'Chưa rõ'}</strong>
                    {leader?.mssv ? ` (${leader.mssv})` : ''}
                  </div>

                  {g.is_locked && g.locked_reason && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 inline-block">
                      Lý do khóa: <strong>{g.locked_reason}</strong>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMembersModalGroup(g)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Thành viên</span>
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleOfficial(g)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                          g.is_official
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
                        }`}
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>{g.is_official ? 'Gỡ chính thức' : 'Chính thức'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setLeaderModalGroup(g)
                          setNewLeaderId('')
                          setLeaderSearch('')
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <UserCog className="w-3.5 h-3.5" />
                        <span>Đổi trưởng</span>
                      </button>

                      {g.is_locked ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUnlock(g)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Mở khóa</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setLockModalGroup(g)
                            setLockReason('')
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Tạm khóa</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteModalGroup(g)
                          setDeleteReason('')
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal lập nhóm chính thức */}
      {showCreateModal && (
        <div
          onClick={() => busyId !== 'create-official' && setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BadgeCheck className="w-4 h-4 text-indigo-600" />
                Lập nhóm chính thức
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateOfficial} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Học phần</label>
                <select
                  required
                  value={createForm.course_id}
                  onChange={(e) => setCreateForm({ ...createForm, course_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm focus:outline-none focus:border-[#0f6cbf]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên nhóm</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="VD: Lớp ôn tập chính thức giữa kỳ"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mục tiêu</label>
                  <select
                    value={createForm.goal}
                    onChange={(e) => setCreateForm({ ...createForm, goal: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  >
                    {GOALS.map((goal) => (
                      <option key={goal} value={goal}>{goal}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hình thức</label>
                  <select
                    value={createForm.format}
                    onChange={(e) => setCreateForm({ ...createForm, format: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  >
                    {FORMATS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sức chứa SV (2–80)</label>
                  <input
                    type="number"
                    min="2"
                    max="80"
                    value={createForm.max_members}
                    onChange={(e) => setCreateForm({ ...createForm, max_members: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Thứ</label>
                  <select
                    value={createForm.day_of_week}
                    onChange={(e) => updateCreateSchedule({ day_of_week: Number(e.target.value) })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bắt đầu</label>
                  <input
                    type="time"
                    value={createForm.start_time}
                    onChange={(e) => updateCreateSchedule({ start_time: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kết thúc</label>
                  <input
                    type="time"
                    value={createForm.end_time}
                    onChange={(e) => updateCreateSchedule({ end_time: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả lịch hiển thị</label>
                <input
                  type="text"
                  required
                  value={createForm.schedule_text}
                  onChange={(e) => setCreateForm({ ...createForm, schedule_text: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Link phòng họp / Địa điểm</label>
                <input
                  type="text"
                  value={createForm.meeting_link}
                  onChange={(e) => setCreateForm({ ...createForm, meeting_link: e.target.value })}
                  placeholder="meet.google.com/... hoặc Phòng F102"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả</label>
                <textarea
                  rows="2"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createForm.requires_member_approval}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, requires_member_approval: e.target.checked })
                    }
                    className="accent-[#0f6cbf]"
                  />
                  <span>Yêu cầu duyệt thành viên mới</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-indigo-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createForm.is_official}
                    onChange={(e) => setCreateForm({ ...createForm, is_official: e.target.checked })}
                    className="accent-indigo-600"
                  />
                  <span>Gắn nhãn Nhóm chính thức khoa/trường</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'create-official'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busyId === 'create-official' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Tạo nhóm ngay</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal xem thành viên */}
      {membersModalGroup && (
        <div
          onClick={() => setMembersModalGroup(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 max-h-[85vh] flex flex-col animate-fade-in"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{membersModalGroup.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {coursesById[membersModalGroup.course_id]?.code} · {coursesById[membersModalGroup.course_id]?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMembersModalGroup(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 divide-y divide-slate-100">
              {(membersByGroupId[membersModalGroup.id] || []).length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">Chưa có thành viên nào.</p>
              ) : (
                (membersByGroupId[membersModalGroup.id] || []).map((m) => {
                  const u = profilesById[m.user_id]
                  const isPending = m.status === 'PENDING'
                  return (
                    <div key={m.user_id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {u?.full_name || 'Sinh viên'}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {u?.mssv || 'N/A'} {u?.class_name ? `· ${u.class_name}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPending && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-semibold">
                            Chờ duyệt
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${
                            m.role === 'mentor'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : m.role === 'leader'
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                              : 'bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {m.role === 'mentor' ? 'Mentor' : m.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const c = coursesById[membersModalGroup.course_id]
                  setMembersModalGroup(null)
                  if (c) onOpenCourse?.(c)
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f6cbf] hover:underline cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở trang môn học</span>
              </button>
              <button
                type="button"
                onClick={() => setMembersModalGroup(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal tạm khóa nhóm */}
      {lockModalGroup && (
        <div
          onClick={() => !busyId && setLockModalGroup(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmLock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Tạm khóa nhóm</h3>
              <button
                type="button"
                onClick={() => setLockModalGroup(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Nhóm <strong className="text-slate-900">{lockModalGroup.name}</strong> sẽ bị khóa sửa và ngưng nhận thành viên mới.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lý do tạm khóa <span className="text-red-600">*</span>
              </label>
              <textarea
                rows="3"
                required
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                placeholder="Nhập lý do gửi đến trưởng nhóm..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockModalGroup(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyId === lockModalGroup.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === lockModalGroup.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác nhận khóa</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal đổi trưởng nhóm */}
      {leaderModalGroup && (
        <div
          onClick={() => !busyId && setLeaderModalGroup(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmChangeLeader}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Đổi trưởng nhóm</h3>
              <button
                type="button"
                onClick={() => setLeaderModalGroup(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600">
              Nhóm: <strong className="text-slate-900">{leaderModalGroup.name}</strong>
              <br />
              Hiện tại:{' '}
              <strong>{profilesById[leaderModalGroup.creator_id]?.full_name || 'Chưa rõ'}</strong>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={leaderSearch}
                onChange={(e) => setLeaderSearch(e.target.value)}
                placeholder="Tìm tên hoặc MSSV trưởng nhóm mới..."
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>

            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {leaderCandidates.inGroup.length > 0 && (
                <>
                  <div className="px-3 py-1.5 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                    Thành viên đang trong nhóm
                  </div>
                  {leaderCandidates.inGroup.map((u) => (
                    <label
                      key={u.id}
                      className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-[#f4f9ff] ${
                        newLeaderId === u.id ? 'bg-[#e8f2fc]' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="new-leader"
                        checked={newLeaderId === u.id}
                        onChange={() => setNewLeaderId(u.id)}
                        className="accent-[#0f6cbf]"
                      />
                      <span className="font-semibold text-slate-800">{u.full_name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{u.mssv}</span>
                      {u.is_senior && (
                        <span className="ml-auto px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          Mentor
                        </span>
                      )}
                    </label>
                  ))}
                </>
              )}

              {leaderCandidates.outside.length > 0 && (
                <>
                  <div className="px-3 py-1.5 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                    Người dùng khác
                  </div>
                  {leaderCandidates.outside.slice(0, 20).map((u) => (
                    <label
                      key={u.id}
                      className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-[#f4f9ff] ${
                        newLeaderId === u.id ? 'bg-[#e8f2fc]' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="new-leader"
                        checked={newLeaderId === u.id}
                        onChange={() => setNewLeaderId(u.id)}
                        className="accent-[#0f6cbf]"
                      />
                      <span className="font-medium text-slate-800">{u.full_name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{u.mssv}</span>
                      {u.is_senior && (
                        <span className="ml-auto px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          Mentor
                        </span>
                      )}
                    </label>
                  ))}
                </>
              )}

              {leaderCandidates.inGroup.length === 0 && leaderCandidates.outside.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-500">Không tìm thấy ứng viên phù hợp.</div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeaderModalGroup(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!newLeaderId || busyId === leaderModalGroup.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === leaderModalGroup.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Chuyển trưởng nhóm</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal xóa nhóm */}
      {deleteModalGroup && (
        <div
          onClick={() => !busyId && setDeleteModalGroup(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-red-700">Xóa vĩnh viễn nhóm học tập</h3>
              <button
                type="button"
                onClick={() => setDeleteModalGroup(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Xóa nhóm <strong className="text-slate-900">{deleteModalGroup.name}</strong>? Toàn bộ thành viên, tin nhắn, điểm danh và lịch nhóm sẽ bị xóa. Không thể hoàn tác.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lý do xóa (tùy chọn)
              </label>
              <textarea
                rows="2"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Thông báo tới trưởng nhóm..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalGroup(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyId === deleteModalGroup.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === deleteModalGroup.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xóa nhóm</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
