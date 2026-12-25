import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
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
    badgeClass: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    btnActive: 'bg-emerald-600 border-emerald-600 text-white',
    icon: CheckCircle2,
  },
  ABSENT: {
    label: 'Vắng',
    badgeClass: 'bg-red-50 border-red-300 text-red-700',
    btnActive: 'bg-red-600 border-red-600 text-white',
    icon: XCircle,
  },
  EXCUSED: {
    label: 'Có phép',
    badgeClass: 'bg-amber-50 border-amber-300 text-amber-800',
    btnActive: 'bg-amber-500 border-amber-500 text-white',
    icon: Clock,
  },
}

export default function GroupAttendanceTab({
  groupId,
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
  const [selectedSessionId, setSelectedSessionId] = useState(sessions[0]?.id || null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [savingCell, setSavingCell] = useState(null) // `${sessionId}-${userId}` | 'bulk'
  const [formError, setFormError] = useState('')

  const [sessionForm, setSessionForm] = useState({
    title: '',
    session_date: new Date().toISOString().slice(0, 10),
  })

  // Đồng bộ buổi đang chọn khi danh sách buổi thay đổi
  useEffect(() => {
    if (sessions.length === 0) {
      setSelectedSessionId(null)
    } else if (!selectedSessionId || !sessions.some((s) => s.id === selectedSessionId)) {
      setSelectedSessionId(sessions[0].id)
    }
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

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) || null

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

  const handleDeleteSession = async (sessionObj) => {
    if (!window.confirm(`Xóa buổi điểm danh "${sessionObj.title}" và toàn bộ dữ liệu chấm công buổi này?`)) return
    const { error } = await supabase.from('attendance_sessions').delete().eq('id', sessionObj.id)
    if (error) {
      onToast?.('Không thể xóa buổi điểm danh: ' + error.message)
      return
    }
    onToast?.('Đã xóa buổi điểm danh.')
    await onRefresh?.()
  }

  const handleMarkStatus = async (targetUserId, status) => {
    if (!selectedSession || !isLeader) return
    const key = `${selectedSession.id}-${targetUserId}`
    setSavingCell(key)

    const { error } = await supabase.from('attendance_records').upsert(
      {
        session_id: selectedSession.id,
        user_id: targetUserId,
        status,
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

  const handleMarkAllPresent = async () => {
    if (!selectedSession || !isLeader || studentMembers.length === 0) return
    setSavingCell('bulk')

    const payload = studentMembers.map((m) => ({
      session_id: selectedSession.id,
      user_id: m.user_id,
      status: 'PRESENT',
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
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer shrink-0 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Tạo buổi điểm danh
          </button>
        )}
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
      ) : (
        <div className="space-y-4">
          {/* Thanh chọn buổi học */}
          <div className="flex flex-wrap gap-2">
            {sessions.map((s) => {
              const active = s.id === selectedSessionId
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

                                  {isOverLimit && (
                                    <button
                                      type="button"
                                      onClick={() => onKickMember?.(m.user_id, mp?.full_name)}
                                      title="Mời rời nhóm do vắng quá 2 buổi"
                                      className="ml-1 p-1.5 rounded-md border border-red-300 bg-red-50 hover:bg-red-600 text-red-700 hover:text-white transition cursor-pointer"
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
    </div>
  )
}