import { useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import ConfirmModal from './ConfirmModal'
import {
  ClipboardCheck,
  Plus,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  UserX,
  Trash2,
  Loader2,
  X,
  ShieldAlert,
  Check,
  Download,
  Table2,
  ListChecks,
  MessageSquareText,
} from 'lucide-react'

function getInitials(name) {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDateVN(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = String(dateStr).split('-')
  if (y && m && d) return `${d}/${m}/${y}`
  return new Date(dateStr).toLocaleDateString('vi-VN')
}

const STATUS_META = {
  PRESENT: {
    label: 'Có mặt',
    short: 'CM',
    badgeClass: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    btnActive: 'bg-emerald-600 border-emerald-600 text-white',
    icon: CheckCircle2,
  },
  ABSENT: {
    label: 'Vắng',
    short: 'V',
    badgeClass: 'bg-red-50 border-red-300 text-red-700',
    btnActive: 'bg-red-600 border-red-600 text-white',
    icon: XCircle,
  },
  EXCUSED: {
    label: 'Có phép',
    short: 'CP',
    badgeClass: 'bg-amber-50 border-amber-300 text-amber-800',
    btnActive: 'bg-amber-500 border-amber-500 text-white',
    icon: Clock,
  },
}

function escapeCsvCell(value) {
  const str = String(value ?? '')
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export default function GroupAttendanceTab({
  groupId,
  groupName = '',
  creatorId,
  userId,
  isLeader,
  members = [],
  profilesMap = {},
  sessions = [],
  records = [],
  onRefresh,
  onKickMember,
  onToast,
}) {
  const [viewMode, setViewMode] = useState('session') // 'session' | 'matrix'
  const [selectedSessionId, setSelectedSessionId] = useState(sessions[0]?.id || null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [savingCell, setSavingCell] = useState(null) // `${sessionId}-${userId}` | 'bulk'
  const [editingNoteUserId, setEditingNoteUserId] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [formError, setFormError] = useState('')
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const [sessionForm, setSessionForm] = useState(() => ({
    title: '',
    session_date: new Date().toISOString().slice(0, 10),
  }))

  // Tự động chọn buổi hợp lệ trong render thay vì gọi setState đồng bộ trong useEffect
  const effectiveSessionId = useMemo(() => {
    if (sessions.length === 0) return null
    if (selectedSessionId && sessions.some((s) => s.id === selectedSessionId)) {
      return selectedSessionId
    }
    return sessions[0].id
  }, [sessions, selectedSessionId])

  // Danh sách sinh viên cần điểm danh (loại trừ Mentor / Trưởng nhóm phụ trách)
  const studentMembers = useMemo(
    () => members.filter((m) => m.role !== 'mentor' && m.user_id !== creatorId),
    [members, creatorId]
  )

  // Map nhanh trạng thái điểm danh theo `${session_id}-${user_id}`
  const recordMap = useMemo(() => {
    const map = {}
    records.forEach((r) => {
      map[`${r.session_id}-${r.user_id}`] = r
    })
    return map
  }, [records])

  // Thống kê tổng hợp số buổi có mặt / vắng / có phép của từng sinh viên
  const statsByUserId = useMemo(() => {
    const stats = {}
    studentMembers.forEach((m) => {
      stats[m.user_id] = { present: 0, absent: 0, excused: 0 }
    })
    records.forEach((r) => {
      if (!stats[r.user_id]) stats[r.user_id] = { present: 0, absent: 0, excused: 0 }
      if (r.status === 'PRESENT') stats[r.user_id].present += 1
      else if (r.status === 'ABSENT') stats[r.user_id].absent += 1
      else if (r.status === 'EXCUSED') stats[r.user_id].excused += 1
    })
    return stats
  }, [studentMembers, records])

  // Danh sách sinh viên đang vượt ngưỡng vắng > 2 buổi
  const flaggedStudents = useMemo(
    () => studentMembers.filter((m) => (statsByUserId[m.user_id]?.absent || 0) > 2),
    [studentMembers, statsByUserId]
  )

  const selectedSession = sessions.find((s) => s.id === effectiveSessionId) || null

  const handleCreateSession = async (e) => {
    e.preventDefault()
    if (!sessionForm.title.trim()) return
    setFormError('')
    setCreating(true)

    const { data: created, error } = await supabase
      .from('attendance_sessions')
      .insert([
        {
          group_id: groupId,
          title: sessionForm.title.trim(),
          session_date: sessionForm.session_date,
          created_by: userId,
        },
      ])
      .select()
      .single()

    setCreating(false)
    if (error || !created) {
      setFormError('Không thể tạo buổi điểm danh: ' + (error?.message || 'Lỗi không xác định'))
      return
    }

    setSessionForm({
      title: '',
      session_date: new Date().toISOString().slice(0, 10),
    })
    setShowCreateModal(false)
    setSelectedSessionId(created.id)
    onToast?.(`Đã mở buổi điểm danh: ${created.title}`)
    await onRefresh?.()
  }

  const handleDeleteSession = (sessionObj) => {
    setConfirmState({
      title: 'Xóa buổi điểm danh?',
      description: `Xóa buổi "${sessionObj.title}" sẽ xóa toàn bộ dữ liệu chấm công của buổi học này.`,
      confirmText: 'Xóa buổi học',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('attendance_sessions').delete().eq('id', sessionObj.id)
        if (error) {
          onToast?.('Không thể xóa buổi điểm danh: ' + error.message)
          return
        }
        onToast?.('Đã xóa buổi điểm danh.')
        await onRefresh?.()
      },
    })
  }

  const runConfirm = async () => {
    if (!confirmState?.action) return
    setConfirmBusy(true)
    await confirmState.action()
    setConfirmBusy(false)
    setConfirmState(null)
  }

  const handleMarkStatus = async (targetUserId, status) => {
    if (!selectedSession || !isLeader) return
    const key = `${selectedSession.id}-${targetUserId}`
    const existingNote = recordMap[key]?.note || null
    setSavingCell(key)

    const { error } = await supabase.from('attendance_records').upsert(
      {
        session_id: selectedSession.id,
        user_id: targetUserId,
        status,
        note: existingNote,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id,user_id' }
    )

    setSavingCell(null)
    if (error) {
      onToast?.('Không thể lưu điểm danh: ' + error.message)
      return
    }
    await onRefresh?.()
  }

  const handleSaveNote = async (targetUserId) => {
    if (!selectedSession || !isLeader) return
    const key = `${selectedSession.id}-${targetUserId}`
    const existing = recordMap[key]
    const nextStatus = existing?.status || 'EXCUSED'
    setSavingCell(key)

    const { error } = await supabase.from('attendance_records').upsert(
      {
        session_id: selectedSession.id,
        user_id: targetUserId,
        status: nextStatus,
        note: noteDraft.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'session_id,user_id' }
    )

    setSavingCell(null)
    if (error) {
      onToast?.('Không thể lưu ghi chú: ' + error.message)
      return
    }
    setEditingNoteUserId(null)
    setNoteDraft('')
    onToast?.('Đã lưu ghi chú điểm danh.')
    await onRefresh?.()
  }

  const handleMarkAllPresent = async () => {
    if (!selectedSession || !isLeader || studentMembers.length === 0) return
    setSavingCell('bulk')

    const payload = studentMembers.map((m) => ({
      session_id: selectedSession.id,
      user_id: m.user_id,
      status: 'PRESENT',
      note: recordMap[`${selectedSession.id}-${m.user_id}`]?.note || null,
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase
      .from('attendance_records')
      .upsert(payload, { onConflict: 'session_id,user_id' })

    setSavingCell(null)
    if (error) {
      onToast?.('Không thể chấm hàng loạt: ' + error.message)
      return
    }
    onToast?.(`Đã chấm Có mặt cho toàn bộ ${studentMembers.length} sinh viên.`)
    await onRefresh?.()
  }

  // Sắp xếp buổi theo thời gian tăng dần cho Ma trận tổng hợp & Xuất CSV
  const orderedSessions = useMemo(
    () =>
      [...sessions].sort((a, b) => {
        const dateCmp = String(a.session_date || '').localeCompare(String(b.session_date || ''))
        if (dateCmp !== 0) return dateCmp
        return String(a.created_at || '').localeCompare(String(b.created_at || ''))
      }),
    [sessions]
  )

  const handleExportCsv = () => {
    if (studentMembers.length === 0 || orderedSessions.length === 0) {
      onToast?.('Chưa có đủ dữ liệu điểm danh để xuất CSV.')
      return
    }

    const headers = [
      'MSSV',
      'Họ và tên',
      'Lớp',
      'Có mặt',
      'Có phép',
      'Vắng',
      'Cảnh báo (>2)',
      ...orderedSessions.map((s) => `${s.title} (${formatDateVN(s.session_date)})`),
    ]

    const rows = studentMembers.map((m) => {
      const mp = profilesMap[m.user_id]
      const st = statsByUserId[m.user_id] || { present: 0, absent: 0, excused: 0 }
      const sessionCells = orderedSessions.map((s) => {
        const rec = recordMap[`${s.id}-${m.user_id}`]
        if (!rec?.status) return 'Chưa chấm'
        const label = STATUS_META[rec.status]?.label || rec.status
        return rec.note ? `${label} (${rec.note})` : label
      })
      return [
        mp?.mssv || '',
        mp?.full_name || 'Sinh viên',
        mp?.class_name || '',
        st.present,
        st.excused,
        st.absent,
        st.absent > 2 ? 'Cảnh báo đỏ' : 'Bình thường',
        ...sessionCells,
      ]
    })

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug = (groupName || groupId || 'nhom')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32)
    link.href = url
    link.download = `diem-danh-${slug || 'nhom'}-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    onToast?.('Đã xuất file CSV điểm danh (mở tốt bằng Excel tiếng Việt).')
  }

  const myStats = statsByUserId[userId]

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Thanh tiêu đề & nút mở buổi điểm danh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#1d2125]">
            Quản lý điểm danh buổi học ({sessions.length} buổi)
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Quy tắc nhóm: Thành viên vắng không phép <strong>quá 2 buổi</strong> sẽ bị gắn cảnh báo đỏ và Mentor/Trưởng nhóm có quyền mời rời nhóm.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          {sessions.length > 0 && (
            <>
              <div className="inline-flex rounded-lg border border-slate-300 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode('session')}
                  className={`px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition ${
                    viewMode === 'session'
                      ? 'bg-[#eef5fc] text-[#0f6cbf] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span>Theo buổi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className={`px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 border-l border-slate-300 cursor-pointer transition ${
                    viewMode === 'matrix'
                      ? 'bg-[#eef5fc] text-[#0f6cbf] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Ma trận</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                title="Xuất bảng điểm danh CSV (mở bằng Excel)"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-[#0f6cbf] hover:text-[#0f6cbf] text-xs font-semibold text-slate-700 cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất CSV</span>
              </button>
            </>
          )}

          {isLeader && (
            <button
              onClick={() => {
                setFormError('')
                setSessionForm({
                  title: `Buổi ${sessions.length + 1}: `,
                  session_date: new Date().toISOString().slice(0, 10),
                })
                setShowCreateModal(true)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer shrink-0 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Tạo buổi điểm danh
            </button>
          )}
        </div>
      </div>

      {/* Nhắc riêng cho bản thân sinh viên nếu chính mình đang có số buổi vắng */}
      {!isLeader && myStats && myStats.absent > 0 && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            myStats.absent > 2
              ? 'bg-red-50 border-red-300 text-red-800'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 ${myStats.absent > 2 ? 'text-red-600' : 'text-amber-600'}`}
          />
          <span>
            Bạn hiện đã vắng <strong>{myStats.absent} buổi</strong> (Có mặt: {myStats.present}, Có phép:{' '}
            {myStats.excused}).{' '}
            {myStats.absent > 2
              ? 'Bạn đã vượt quá giới hạn 2 buổi vắng — hãy liên hệ Mentor/Trưởng nhóm ngay.'
              : 'Lưu ý không vượt quá 2 buổi vắng không phép.'}
          </span>
        </div>
      )}

      {/* Bảng cảnh báo tập trung các thành viên vắng > 2 buổi */}
      {flaggedStudents.length > 0 && (
        <div className="p-4 rounded-xl border border-red-300 bg-red-50/75 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-red-900">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
            Cảnh báo kỷ luật: {flaggedStudents.length} thành viên vắng quá 2 buổi
          </div>

          <div className="space-y-2">
            {flaggedStudents.map((m) => {
              const mp = profilesMap[m.user_id]
              const st = statsByUserId[m.user_id]
              return (
                <div
                  key={m.user_id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-red-200 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-slate-900">{mp?.full_name || 'Sinh viên'}</span>
                    {mp?.mssv && <span className="font-mono text-slate-500">({mp.mssv})</span>}
                    <span className="px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 font-bold tabular-nums">
                      Vắng {st.absent} buổi
                    </span>
                  </div>

                  {isLeader && (
                    <button
                      onClick={() => onKickMember?.(m.user_id, mp?.full_name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" /> Mời rời nhóm
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Nội dung điểm danh chính */}
      {sessions.length === 0 ? (
        <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <ClipboardCheck className="w-8 h-8 text-[#0f6cbf] mx-auto mb-2 opacity-75" />
          <p className="text-sm font-medium text-slate-700">Chưa có buổi điểm danh nào được tạo.</p>
          <p className="text-xs text-slate-500 mt-1">
            {isLeader
              ? 'Bấm "Tạo buổi điểm danh" để bắt đầu theo dõi chuyên cần cho từng buổi học nhóm.'
              : 'Khi Mentor hoặc Trưởng nhóm mở buổi điểm danh, lịch sử chuyên cần sẽ hiển thị tại đây.'}
          </p>
        </div>
      ) : viewMode === 'matrix' ? (
        /* ==================== CHẾ ĐỘ XEM MA TRẬN TỔNG HỢP ==================== */
        <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Ma trận chuyên cần tổng hợp ({orderedSessions.length} buổi × {studentMembers.length} SV)
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Rê chuột vào từng ô để xem ghi chú / lý do. CM = Có mặt · CP = Có phép · V = Vắng không phép.
              </div>
            </div>
          </div>

          {studentMembers.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Nhóm hiện chưa có sinh viên nào khác ngoài Trưởng nhóm/Mentor để hiển thị.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-3.5 sticky left-0 bg-slate-50 z-10 min-w-[180px] border-r border-slate-200">
                      Sinh viên
                    </th>
                    {orderedSessions.map((s, idx) => (
                      <th
                        key={s.id}
                        title={`${s.title} (${formatDateVN(s.session_date)})`}
                        className="py-2 px-2 text-center min-w-[68px] border-r border-slate-100"
                      >
                        <div className="font-bold text-slate-700">B{idx + 1}</div>
                        <div className="text-[10px] font-normal text-slate-400">
                          {formatDateVN(s.session_date).slice(0, 5)}
                        </div>
                      </th>
                    ))}
                    <th className="py-2 px-2.5 text-center text-emerald-700">CM</th>
                    <th className="py-2 px-2.5 text-center text-amber-700">CP</th>
                    <th className="py-2 px-2.5 text-center text-red-700">Vắng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {studentMembers.map((m) => {
                    const mp = profilesMap[m.user_id]
                    const st = statsByUserId[m.user_id] || { present: 0, absent: 0, excused: 0 }
                    const isOverLimit = st.absent > 2
                    return (
                      <tr key={m.user_id} className={isOverLimit ? 'bg-red-50/45' : 'hover:bg-[#f8fbff]'}>
                        <td
                          className={`py-2.5 px-3.5 sticky left-0 z-10 border-r border-slate-200 ${
                            isOverLimit ? 'bg-red-50/90' : 'bg-white'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                            {mp?.full_name || 'Sinh viên'}
                          </div>
                          <div className="text-[10.5px] text-slate-500 font-mono">
                            {mp?.mssv || '—'}
                            {mp?.class_name ? ` · ${mp.class_name}` : ''}
                          </div>
                        </td>
                        {orderedSessions.map((s) => {
                          const rec = recordMap[`${s.id}-${m.user_id}`]
                          const meta = rec?.status ? STATUS_META[rec.status] : null
                          const tooltip = meta
                            ? `${meta.label}${rec?.note ? ` — Lý do: ${rec.note}` : ''}`
                            : 'Chưa chấm'
                          return (
                            <td key={s.id} className="py-2 px-1.5 text-center border-r border-slate-100" title={tooltip}>
                              {meta ? (
                                <span
                                  className={`inline-flex items-center justify-center w-8 py-0.5 rounded border text-[10.5px] font-bold ${meta.badgeClass}`}
                                >
                                  {meta.short}
                                  {rec?.note ? '*' : ''}
                                </span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="py-2 px-2.5 text-center font-semibold text-emerald-700 tabular-nums">
                          {st.present}
                        </td>
                        <td className="py-2 px-2.5 text-center font-semibold text-amber-700 tabular-nums">
                          {st.excused}
                        </td>
                        <td
                          className={`py-2 px-2.5 text-center font-bold tabular-nums ${
                            isOverLimit ? 'text-red-700 bg-red-100/70' : st.absent > 0 ? 'text-amber-800' : 'text-slate-500'
                          }`}
                        >
                          {st.absent}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Thanh chọn buổi học */}
          <div className="flex flex-wrap gap-2">
            {sessions.map((s) => {
              const active = s.id === effectiveSessionId
              const sessionRecs = records.filter((r) => r.session_id === s.id)
              const presentCount = sessionRecs.filter((r) => r.status === 'PRESENT').length
              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#eef5fc] border-[#0f6cbf] text-[#004494] ring-1 ring-[#0f6cbf]/30'
                      : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf]'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{s.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {formatDateVN(s.session_date)}
                    </span>
                    <span>·</span>
                    <span>
                      {presentCount}/{studentMembers.length} có mặt
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Bảng chấm công chi tiết của buổi đang chọn */}
          {selectedSession && (
            <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">{selectedSession.title}</div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5">
                    Ngày học: {formatDateVN(selectedSession.session_date)} · {studentMembers.length} sinh viên
                  </div>
                </div>

                {isLeader && (
                  <div className="flex items-center gap-2">
                    <button
                      disabled={savingCell === 'bulk' || studentMembers.length === 0}
                      onClick={handleMarkAllPresent}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      {savingCell === 'bulk' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Chấm tất cả Có mặt</span>
                    </button>
                    <button
                      onClick={() => handleDeleteSession(selectedSession)}
                      title="Xóa buổi điểm danh này"
                      className="p-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {studentMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Nhóm hiện chưa có sinh viên nào khác ngoài Trưởng nhóm/Mentor để điểm danh.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="py-2.5 px-4">Sinh viên</th>
                        <th className="py-2.5 px-3 text-center">Tổng vắng</th>
                        <th className="py-2.5 px-4 text-right">
                          {isLeader ? 'Chấm điểm danh buổi này' : 'Trạng thái buổi này'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {studentMembers.map((m) => {
                        const mp = profilesMap[m.user_id]
                        const rec = recordMap[`${selectedSession.id}-${m.user_id}`]
                        const currentStatus = rec?.status || null
                        const st = statsByUserId[m.user_id] || { present: 0, absent: 0, excused: 0 }
                        const isOverLimit = st.absent > 2
                        const isSavingThis = savingCell === `${selectedSession.id}-${m.user_id}`

                        return (
                          <tr
                            key={m.user_id}
                            className={`transition ${
                              isOverLimit ? 'bg-red-50/45 hover:bg-red-50/70' : 'hover:bg-[#f8fbff]'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-8 h-8 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                    isOverLimit
                                      ? 'bg-red-100 text-red-800 border border-red-300'
                                      : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                                  }`}
                                >
                                  {getInitials(mp?.full_name)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                                    <span>{mp?.full_name || 'Sinh viên'}</span>
                                    {m.user_id === userId && (
                                      <span className="text-[10.5px] font-normal text-slate-400">(Bạn)</span>
                                    )}
                                    {isOverLimit && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-red-100 border border-red-300 text-red-700 text-[10px] font-bold">
                                        <AlertTriangle className="w-2.5 h-2.5" /> Vắng &gt; 2
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {mp?.mssv || '—'}
                                    {mp?.class_name ? ` · ${mp.class_name}` : ''}
                                  </div>
                                  {rec?.note && editingNoteUserId !== m.user_id && (
                                    <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10.5px] text-slate-600 max-w-xs">
                                      <MessageSquareText className="w-3 h-3 text-slate-400 shrink-0" />
                                      <span className="truncate" title={rec.note}>
                                        {rec.note}
                                      </span>
                                    </div>
                                  )}
                                  {isLeader && editingNoteUserId === m.user_id && (
                                    <div className="mt-1.5 flex items-center gap-1.5 max-w-xs">
                                      <input
                                        type="text"
                                        autoFocus
                                        value={noteDraft}
                                        onChange={(e) => setNoteDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault()
                                            handleSaveNote(m.user_id)
                                          } else if (e.key === 'Escape') {
                                            setEditingNoteUserId(null)
                                          }
                                        }}
                                        placeholder="Ghi chú lý do vắng / có phép..."
                                        className="flex-1 px-2 py-1 rounded border border-[#0f6cbf] text-[11px] bg-white focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => handleSaveNote(m.user_id)}
                                        className="px-2 py-1 rounded bg-[#0f6cbf] text-white text-[10.5px] font-semibold cursor-pointer"
                                      >
                                        Lưu
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingNoteUserId(null)}
                                        className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-center tabular-nums">
                              <span
                                className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full border font-bold ${
                                  isOverLimit
                                    ? 'bg-red-100 border-red-300 text-red-700'
                                    : st.absent > 0
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-slate-100 border-slate-200 text-slate-600'
                                }`}
                              >
                                {st.absent} buổi
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              {isLeader ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {['PRESENT', 'ABSENT', 'EXCUSED'].map((code) => {
                                    const meta = STATUS_META[code]
                                    const active = currentStatus === code
                                    return (
                                      <button
                                        key={code}
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => handleMarkStatus(m.user_id, code)}
                                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                                          active
                                            ? meta.btnActive
                                            : 'bg-white border-slate-300 text-slate-600 hover:border-slate-500'
                                        }`}
                                      >
                                        {meta.label}
                                      </button>
                                    )
                                  })}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNoteUserId(editingNoteUserId === m.user_id ? null : m.user_id)
                                      setNoteDraft(rec?.note || '')
                                    }}
                                    title={rec?.note ? 'Sửa ghi chú / lý do' : 'Thêm ghi chú / lý do'}
                                    className={`p-1.5 rounded-md border transition cursor-pointer ${
                                      rec?.note
                                        ? 'border-[#0f6cbf] bg-[#eef5fc] text-[#0f6cbf]'
                                        : 'border-slate-300 bg-white text-slate-500 hover:border-slate-500 hover:text-slate-800'
                                    }`}
                                  >
                                    <MessageSquareText className="w-3.5 h-3.5" />
                                  </button>

                                  {isOverLimit && (
                                    <button
                                      type="button"
                                      onClick={() => onKickMember?.(m.user_id, mp?.full_name)}
                                      title="Mời rời nhóm do vắng quá 2 buổi"
                                      className="ml-0.5 p-1.5 rounded-md border border-red-300 bg-red-50 hover:bg-red-600 text-red-700 hover:text-white transition cursor-pointer"
                                    >
                                      <UserX className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ) : currentStatus ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${STATUS_META[currentStatus].badgeClass}`}
                                >
                                  {STATUS_META[currentStatus].label}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Chưa chấm</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal tạo buổi điểm danh mới (Mentor / Trưởng nhóm) */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Tạo buổi điểm danh mới</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSession} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên / Nội dung buổi học</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Buổi 4: Luyện bài tập Tích phân"
                  value={sessionForm.title}
                  onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày học</label>
                <input
                  type="date"
                  required
                  value={sessionForm.session_date}
                  onChange={(e) => setSessionForm({ ...sessionForm, session_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer"
                >
                  {creating ? 'Đang tạo...' : 'Mở điểm danh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmText={confirmState?.confirmText}
        tone={confirmState?.tone}
        loading={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}