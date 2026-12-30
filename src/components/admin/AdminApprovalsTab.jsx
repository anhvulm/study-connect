import { useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import {
  CheckCircle2,
  XCircle,
  Search,
  Clock,
  Calendar,
  Users,
  UserCheck,
  Loader2,
  X,
} from 'lucide-react'

const REJECT_SUGGESTIONS = [
  'Tên hoặc mô tả nhóm chưa rõ ràng',
  'Trùng lặp với nhóm đang hoạt động cùng môn',
  'Khung giờ hoặc hình thức chưa hợp lệ',
  'Có dấu hiệu vi phạm quy định học thuật',
]

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminApprovalsTab({
  groups = [],
  profilesById = {},
  coursesById = {},
  userStats = {},
  onReload,
  showToast,
}) {
  const [statusFilter, setStatusFilter] = useState('PENDING') // 'PENDING' | 'REJECTED' | 'APPROVED' | 'ALL'
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const counts = useMemo(() => {
    const res = { PENDING: 0, REJECTED: 0, APPROVED: 0, ALL: groups.length }
    for (const g of groups) {
      const s = g.approval_status || 'APPROVED'
      if (s === 'PENDING') res.PENDING += 1
      else if (s === 'REJECTED') res.REJECTED += 1
      else res.APPROVED += 1
    }
    return res
  }, [groups])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return groups.filter((g) => {
      const s = g.approval_status || 'APPROVED'
      if (statusFilter !== 'ALL' && s !== statusFilter) return false
      if (!q) return true
      const course = coursesById[g.course_id]
      const creator = profilesById[g.creator_id]
      return (
        (g.name || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        (course?.code || '').toLowerCase().includes(q) ||
        (course?.name || '').toLowerCase().includes(q) ||
        (creator?.full_name || '').toLowerCase().includes(q) ||
        (creator?.mssv || '').toLowerCase().includes(q)
      )
    })
  }, [groups, statusFilter, search, coursesById, profilesById])

  const handleApprove = async (group) => {
    setBusyId(group.id)
    const { error } = await supabase
      .from('study_groups')
      .update({ approval_status: 'APPROVED', rejection_reason: null })
      .eq('id', group.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể duyệt nhóm: ' + error.message, 'warn')
      return
    }
    showToast?.(`Đã duyệt nhóm "${group.name}".`)
    await onReload?.()
  }

  const handleConfirmReject = async (e) => {
    e.preventDefault()
    if (!rejectTarget) return
    const reason = rejectReason.trim()
    if (!reason) {
      showToast?.('Vui lòng nhập lý do từ chối.', 'warn')
      return
    }

    setBusyId(rejectTarget.id)
    const { error } = await supabase
      .from('study_groups')
      .update({ approval_status: 'REJECTED', rejection_reason: reason })
      .eq('id', rejectTarget.id)
    setBusyId(null)

    if (error) {
      showToast?.('Không thể từ chối đề xuất: ' + error.message, 'warn')
      return
    }
    const name = rejectTarget.name
    setRejectTarget(null)
    setRejectReason('')
    showToast?.(`Đã từ chối đề xuất "${name}".`)
    await onReload?.()
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Thanh lọc trạng thái & tìm kiếm */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'PENDING', label: 'Chờ duyệt', count: counts.PENDING },
            { id: 'REJECTED', label: 'Đã từ chối', count: counts.REJECTED },
            { id: 'APPROVED', label: 'Đã duyệt', count: counts.APPROVED },
            { id: 'ALL', label: 'Tất cả', count: counts.ALL },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                statusFilter === item.id
                  ? 'bg-[#004494] text-white border-[#004494]'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10.5px] tabular-nums ${
                  statusFilter === item.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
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
            placeholder="Tìm tên nhóm, mã môn, SV..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
          />
        </div>
      </div>

      {/* Danh sách đề xuất */}
      {filtered.length === 0 ? (
        <div className="py-12 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
          Không có đề xuất nhóm nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((g) => {
            const status = g.approval_status || 'APPROVED'
            const course = coursesById[g.course_id]
            const creator = profilesById[g.creator_id]
            const creatorStat = userStats[g.creator_id]
            const isBusy = busyId === g.id

            return (
              <article
                key={g.id}
                className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{g.name}</h3>
                    {status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[10.5px] font-semibold">
                        <Clock className="w-3 h-3" /> Chờ duyệt
                      </span>
                    )}
                    {status === 'APPROVED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" /> Đã duyệt
                      </span>
                    )}
                    {status === 'REJECTED' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                        <XCircle className="w-3 h-3" /> Từ chối
                      </span>
                    )}
                    {g.requires_member_approval && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10.5px] font-semibold">
                        <UserCheck className="w-3 h-3" /> Duyệt TV mới
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-[#0f6cbf]">
                      {course?.code || 'N/A'}
                    </span>
                    <span>{course?.name}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {g.schedule_text}
                    </span>
                    <span>·</span>
                    <span>{g.format}</span>
                    <span>·</span>
                    <span>{g.goal}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      Tối đa {g.max_members} SV
                    </span>
                  </div>

                  {g.description && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                      {g.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500">
                    <span>
                      Đề xuất bởi:{' '}
                      <strong className="text-slate-700">{creator?.full_name || 'Sinh viên'}</strong>
                      {creator?.mssv ? ` (${creator.mssv})` : ''}
                    </span>
                    {creatorStat && (
                      <span>
                        · Đang phụ trách <strong className="text-slate-700">{creatorStat.ledGroups.length}</strong> nhóm
                        · Tham gia <strong className="text-slate-700">{creatorStat.joinedMemberships.length}</strong> nhóm
                      </span>
                    )}
                    <span>· {formatDateTime(g.created_at)}</span>
                  </div>

                  {status === 'REJECTED' && g.rejection_reason && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                      Lý do từ chối: <strong>{g.rejection_reason}</strong>
                    </div>
                  )}
                </div>

                {/* Hành động xét duyệt */}
                <div className="flex items-center gap-2 shrink-0">
                  {status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(g)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-semibold cursor-pointer transition"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>Duyệt nhóm</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(g)
                          setRejectReason('')
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </>
                  )}
                  {status === 'REJECTED' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(g)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer transition"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Duyệt lại</span>
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal nhập lý do từ chối */}
      {rejectTarget && (
        <div
          onClick={() => !busyId && setRejectTarget(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Từ chối đề xuất nhóm</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600">
              Nhóm: <strong className="text-slate-900">{rejectTarget.name}</strong>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {REJECT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRejectReason(s)}
                  className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 text-[11px] text-slate-700 cursor-pointer transition"
                >
                  {s}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lý do từ chối <span className="text-red-600">*</span>
              </label>
              <textarea
                rows="3"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do gửi đến sinh viên đề xuất..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white text-xs font-semibold cursor-pointer"
              >
                {busyId === rejectTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác nhận từ chối</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
