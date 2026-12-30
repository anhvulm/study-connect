import { useMemo, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { REPORT_TARGET_LABELS } from '../../utils/adminStats'
import { removeStudyResourceFile } from '../../utils/resourceStorage'
import {
  Search,
  Flag,
  Eye,
  Trash2,
  Lock,
  Power,
  CheckCircle2,
  XCircle,
  Bell,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react'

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

export default function AdminReportsTab({
  reports = [],
  groupsById = {},
  profilesById = {},
  coursesById = {},
  isAdmin = false,
  currentUserId,
  writeAuditLog,
  onReload,
  showToast,
}) {
  const [statusFilter, setStatusFilter] = useState('PENDING') // 'PENDING' | 'RESOLVED' | 'DISMISSED' | 'ALL'
  const [typeFilter, setTypeFilter] = useState('all')
  const [search, setSearch] = useState('')

  const [activeReport, setActiveReport] = useState(null)
  const [loadingEvidence, setLoadingEvidence] = useState(false)
  const [evidenceState, setEvidenceState] = useState({
    exists: false,
    content: '',
    authorId: null,
    meta: '',
    storagePath: '',
  })
  const [resolutionNote, setResolutionNote] = useState('')
  const [warnMessage, setWarnMessage] = useState('')
  const [busyAction, setBusyAction] = useState('')

  const counts = useMemo(() => {
    const res = { PENDING: 0, RESOLVED: 0, DISMISSED: 0, ALL: reports.length }
    for (const r of reports) {
      if (r.status === 'PENDING') res.PENDING += 1
      else if (r.status === 'RESOLVED') res.RESOLVED += 1
      else if (r.status === 'DISMISSED') res.DISMISSED += 1
    }
    return res
  }, [reports])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return reports.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (typeFilter !== 'all' && r.target_type !== typeFilter) return false
      if (!q) return true
      const reporter = profilesById[r.reporter_id]
      const group = r.group_id ? groupsById[r.group_id] : null
      return (
        (r.reason || '').toLowerCase().includes(q) ||
        (r.details || '').toLowerCase().includes(q) ||
        (r.evidence_snapshot || '').toLowerCase().includes(q) ||
        (reporter?.full_name || '').toLowerCase().includes(q) ||
        (reporter?.mssv || '').toLowerCase().includes(q) ||
        (group?.name || '').toLowerCase().includes(q)
      )
    })
  }, [reports, statusFilter, typeFilter, search, profilesById, groupsById])

  const openReportModal = async (report) => {
    setActiveReport(report)
    setResolutionNote(report.resolution_note || '')
    setWarnMessage('')
    setLoadingEvidence(true)
    setEvidenceState({ exists: false, content: '', authorId: null, meta: '', storagePath: '' })

    try {
      if (report.target_type === 'message' && report.target_id) {
        const { data } = await supabase
          .from('group_messages')
          .select('id, content, user_id, created_at')
          .eq('id', report.target_id)
          .maybeSingle()
        if (data) {
          setEvidenceState({
            exists: true,
            content: data.content,
            authorId: data.user_id,
            meta: formatDateTime(data.created_at),
            storagePath: '',
          })
        }
      } else if (report.target_type === 'resource' && report.target_id) {
        const { data } = await supabase
          .from('resources')
          .select('id, title, url, tag, uploader_id, is_public, storage_path, created_at')
          .eq('id', report.target_id)
          .maybeSingle()
        if (data) {
          setEvidenceState({
            exists: true,
            content: `${data.title}\n${data.url}`,
            authorId: data.uploader_id,
            meta: `${data.tag} · ${data.is_public ? 'Công khai' : 'Nội bộ'}`,
            storagePath: data.storage_path || '',
          })
        }
      } else if (report.target_type === 'tip' && report.target_id) {
        const { data } = await supabase
          .from('senior_tips')
          .select('id, title, study_experience, future_benefits, author_id, created_at')
          .eq('id', report.target_id)
          .maybeSingle()
        if (data) {
          setEvidenceState({
            exists: true,
            content: `${data.title}\n${data.study_experience}`,
            authorId: data.author_id,
            meta: formatDateTime(data.created_at),
            storagePath: '',
          })
        }
      } else if (report.target_type === 'group' && (report.target_id || report.group_id)) {
        const gid = report.target_id || report.group_id
        const { data } = await supabase
          .from('study_groups')
          .select('id, name, description, creator_id, status, is_locked, schedule_text')
          .eq('id', gid)
          .maybeSingle()
        if (data) {
          setEvidenceState({
            exists: true,
            content: `${data.name}\n${data.description || '(Không có mô tả)'}`,
            authorId: data.creator_id,
            meta: `${data.status}${data.is_locked ? ' · Đang tạm khóa' : ''} · ${data.schedule_text}`,
            storagePath: '',
          })
        }
      }
    } finally {
      setLoadingEvidence(false)
    }
  }

  const targetGroupId =
    activeReport?.group_id || (activeReport?.target_type === 'group' ? activeReport?.target_id : null)
  const targetGroup = targetGroupId ? groupsById[targetGroupId] : null
  const targetCourse = targetGroup ? coursesById[targetGroup.course_id] : null
  const warnRecipientId = evidenceState.authorId || targetGroup?.creator_id || null
  const warnRecipient = warnRecipientId ? profilesById[warnRecipientId] : null

  const handleWarnLeaderOrAuthor = async () => {
    if (!activeReport || !warnRecipientId) return
    const text = warnMessage.trim() || `Cảnh cáo liên quan báo cáo: ${activeReport.reason}`
    setBusyAction('warn')
    const { error } = await supabase.rpc('admin_send_notification', {
      p_user_id: warnRecipientId,
      p_type: 'moderation_warning',
      p_title: `Cảnh cáo kiểm duyệt (${REPORT_TARGET_LABELS[activeReport.target_type] || 'Nội dung'})`,
      p_body: text,
      p_link_path: targetCourse ? `/courses/${encodeURIComponent(targetCourse.code)}` : '/profile',
    })
    if (error) {
      setBusyAction('')
      showToast?.('Không thể gửi cảnh cáo: ' + error.message, 'warn')
      return
    }
    await writeAuditLog?.({
      action: 'WARN_USER',
      targetType: 'user',
      targetId: warnRecipientId,
      targetName: warnRecipient?.full_name || 'Người dùng',
      details: text,
    })
    setBusyAction('')
    setWarnMessage('')
    showToast?.(`Đã gửi cảnh cáo tới ${warnRecipient?.full_name || 'người dùng'}.`)
    await onReload?.()
  }

  const handleDeleteReportedContent = async () => {
    if (!activeReport || !activeReport.target_id || activeReport.target_type === 'group') return
    const tableMap = {
      message: 'group_messages',
      resource: 'resources',
      tip: 'senior_tips',
    }
    const tableName = tableMap[activeReport.target_type]
    if (!tableName) return

    setBusyAction('delete-content')
    const { error } = await supabase.from(tableName).delete().eq('id', activeReport.target_id)
    if (error) {
      setBusyAction('')
      showToast?.('Không thể xóa nội dung vi phạm: ' + error.message, 'warn')
      return
    }

    if (activeReport.target_type === 'resource' && evidenceState.storagePath) {
      await removeStudyResourceFile(evidenceState.storagePath)
    }

    await writeAuditLog?.({
      action: 'DELETE_REPORTED_CONTENT',
      targetType: activeReport.target_type,
      targetId: activeReport.target_id,
      targetName: REPORT_TARGET_LABELS[activeReport.target_type],
      details: activeReport.evidence_snapshot || activeReport.reason,
    })
    setEvidenceState((prev) => ({ ...prev, exists: false, storagePath: '' }))
    setBusyAction('')
    showToast?.('Đã xóa nội dung vi phạm.')
    await onReload?.()
  }

  const handleCloseGroup = async () => {
    if (!targetGroup) return
    const reason = resolutionNote.trim() || activeReport?.reason || 'Đóng nhóm do vi phạm quy định'
    setBusyAction('close-group')
    const { error } = await supabase
      .from('study_groups')
      .update({ status: 'Đã kết thúc' })
      .eq('id', targetGroup.id)
    if (error) {
      setBusyAction('')
      showToast?.('Không thể đóng nhóm: ' + error.message, 'warn')
      return
    }

    if (targetGroup.creator_id && targetGroup.creator_id !== currentUserId) {
      await supabase.rpc('admin_send_notification', {
        p_user_id: targetGroup.creator_id,
        p_type: 'moderation_warning',
        p_title: `Nhóm "${targetGroup.name}" đã bị đóng bởi kiểm duyệt`,
        p_body: `Lý do: ${reason}`,
        p_link_path: targetCourse ? `/courses/${encodeURIComponent(targetCourse.code)}` : '/courses',
      })
    }

    await writeAuditLog?.({
      action: 'CLOSE_GROUP',
      targetType: 'group',
      targetId: targetGroup.id,
      targetName: targetGroup.name,
      details: reason,
    })
    setBusyAction('')
    showToast?.(`Đã đóng nhóm "${targetGroup.name}".`)
    await onReload?.()
  }

  const handleLockGroup = async () => {
    if (!targetGroup || !isAdmin) return
    const reason = resolutionNote.trim() || activeReport?.reason || 'Tạm khóa nhóm để kiểm tra báo cáo'
    setBusyAction('lock-group')
    const { error } = await supabase
      .from('study_groups')
      .update({ is_locked: true, locked_reason: reason })
      .eq('id', targetGroup.id)
    setBusyAction('')
    if (error) {
      showToast?.('Không thể tạm khóa nhóm: ' + error.message, 'warn')
      return
    }
    showToast?.(`Đã tạm khóa nhóm "${targetGroup.name}".`)
    await onReload?.()
  }

  const handleResolve = async (nextStatus) => {
    if (!activeReport) return
    setBusyAction(nextStatus)
    const { error } = await supabase
      .from('reports')
      .update({
        status: nextStatus,
        resolution_note: resolutionNote.trim() || null,
        resolved_by: currentUserId,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', activeReport.id)
    setBusyAction('')
    if (error) {
      showToast?.('Không thể cập nhật báo cáo: ' + error.message, 'warn')
      return
    }
    showToast?.(nextStatus === 'RESOLVED' ? 'Đã đánh dấu xử lý xong báo cáo.' : 'Đã bỏ qua báo cáo.')
    setActiveReport(null)
    await onReload?.()
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Bộ lọc */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'PENDING', label: 'Chờ xử lý', count: counts.PENDING },
            { id: 'RESOLVED', label: 'Đã xử lý', count: counts.RESOLVED },
            { id: 'DISMISSED', label: 'Đã bỏ qua', count: counts.DISMISSED },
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

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-700"
          >
            <option value="all">Mọi loại</option>
            <option value="group">Nhóm học</option>
            <option value="message">Tin nhắn</option>
            <option value="resource">Tài liệu</option>
            <option value="tip">Bài chia sẻ</option>
          </select>

          <div className="relative flex-1 min-w-52">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm lý do, bằng chứng, người gửi..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
            />
          </div>
        </div>
      </div>

      {/* Danh sách báo cáo */}
      {filtered.length === 0 ? (
        <div className="py-12 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
          Không có báo cáo nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const reporter = profilesById[r.reporter_id]
            const group = r.group_id ? groupsById[r.group_id] : null
            return (
              <article
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10.5px] font-semibold">
                      <Flag className="w-3 h-3" />
                      {REPORT_TARGET_LABELS[r.target_type] || r.target_type}
                    </span>
                    {r.status === 'PENDING' && (
                      <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                        Chờ xử lý
                      </span>
                    )}
                    {r.status === 'RESOLVED' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-semibold">
                        Đã xử lý
                      </span>
                    )}
                    {r.status === 'DISMISSED' && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-semibold">
                        Đã bỏ qua
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-900">{r.reason}</span>
                  </div>

                  {r.evidence_snapshot && (
                    <p className="text-xs text-slate-600 line-clamp-2 bg-slate-50 border border-slate-100 rounded-lg px-3 py-1.5">
                      {r.evidence_snapshot}
                    </p>
                  )}

                  <div className="text-[11.5px] text-slate-500 flex flex-wrap items-center gap-x-2">
                    <span>
                      Người báo cáo:{' '}
                      <strong className="text-slate-700">{reporter?.full_name || 'Sinh viên'}</strong>
                      {reporter?.mssv ? ` (${reporter.mssv})` : ''}
                    </span>
                    {group && <span>· Nhóm: <strong>{group.name}</strong></span>}
                    <span>· {formatDateTime(r.created_at)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openReportModal(r)}
                  className="self-start inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#0f6cbf] hover:text-[#0f6cbf] text-xs font-semibold text-slate-700 cursor-pointer shrink-0 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{r.status === 'PENDING' ? 'Xem & Xử lý' : 'Xem chi tiết'}</span>
                </button>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal xử lý vi phạm */}
      {activeReport && (
        <div
          onClick={() => !busyAction && setActiveReport(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4 animate-fade-in"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Xử lý báo cáo ({REPORT_TARGET_LABELS[activeReport.target_type]})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Người gửi: {profilesById[activeReport.reporter_id]?.full_name || 'Sinh viên'} ·{' '}
                  {formatDateTime(activeReport.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="font-semibold text-slate-700">Lý do: </span>
                <span className="text-slate-900 font-medium">{activeReport.reason}</span>
              </div>
              {activeReport.details && (
                <div>
                  <span className="font-semibold text-slate-700">Chi tiết thêm: </span>
                  <span className="text-slate-600">{activeReport.details}</span>
                </div>
              )}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold text-slate-500 mb-1">
                  Bản lưu bằng chứng lúc báo cáo
                </div>
                <p className="whitespace-pre-wrap text-slate-800">
                  {activeReport.evidence_snapshot || '(Không có bản lưu)'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#f4f9ff] border border-[#cfe2f7]">
                <div className="text-[11px] font-semibold text-[#004494] mb-1">
                  Trạng thái hiện tại trên hệ thống
                </div>
                {loadingEvidence ? (
                  <div className="text-slate-500 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tải...
                  </div>
                ) : evidenceState.exists ? (
                  <div className="space-y-1">
                    <p className="whitespace-pre-wrap text-slate-900">{evidenceState.content}</p>
                    <p className="text-[11px] text-slate-500">
                      Tác giả / Trưởng nhóm:{' '}
                      <strong>{warnRecipient?.full_name || 'Chưa rõ'}</strong>
                      {warnRecipient?.mssv ? ` (${warnRecipient.mssv})` : ''}
                      {evidenceState.meta ? ` · ${evidenceState.meta}` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Nội dung đã bị xóa hoặc không còn tồn tại.</p>
                )}
              </div>
            </div>

            {/* Công cụ xử lý nhanh */}
            {activeReport.status === 'PENDING' && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Cảnh cáo trưởng nhóm / tác giả
                    {warnRecipient ? (
                      <span className="font-normal text-slate-500">
                        {' '}
                        ({warnRecipient.full_name}
                        {warnRecipient.mssv ? ` · ${warnRecipient.mssv}` : ''})
                      </span>
                    ) : null}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={warnMessage}
                      onChange={(e) => setWarnMessage(e.target.value)}
                      placeholder={`Mặc định: Cảnh cáo liên quan báo cáo "${activeReport.reason}"`}
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      disabled={!warnRecipientId || Boolean(busyAction)}
                      onClick={handleWarnLeaderOrAuthor}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-800 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      {busyAction === 'warn' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
                      <span>Gửi cảnh cáo</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeReport.target_type !== 'group' && evidenceState.exists && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleDeleteReportedContent}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      {busyAction === 'delete-content' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Xóa nội dung vi phạm</span>
                    </button>
                  )}

                  {targetGroup && targetGroup.status !== 'Đã kết thúc' && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleCloseGroup}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold cursor-pointer"
                    >
                      {busyAction === 'close-group' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                      <span>Đóng nhóm</span>
                    </button>
                  )}

                  {isAdmin && targetGroup && !targetGroup.is_locked && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={handleLockGroup}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                    >
                      {busyAction === 'lock-group' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>Tạm khóa nhóm</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Ghi chú & chốt trạng thái báo cáo */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ghi chú xử lý
                </label>
                <textarea
                  rows="2"
                  disabled={activeReport.status !== 'PENDING'}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Ghi chú gửi người báo cáo & lưu nhật ký..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs disabled:bg-slate-50"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                {activeReport.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleResolve('DISMISSED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Bỏ qua</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleResolve('RESOLVED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {busyAction === 'RESOLVED' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Đánh dấu Đã xử lý</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
