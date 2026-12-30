import { useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import ConfirmModal from './ConfirmModal'
import {
  ACCEPTED_RESOURCE_TYPES,
  formatFileSize,
  uploadStudyResourceFile,
  removeStudyResourceFile,
} from '../utils/resourceStorage'
import {
  FileText,
  Plus,
  ExternalLink,
  Trash2,
  Globe,
  Lock,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  X,
  Loader2,
  UploadCloud,
  Link2,
  Flag,
} from 'lucide-react'

const RESOURCE_TAGS = ['Đề thi các năm', 'Slide bài giảng', 'Note tóm tắt', 'Bài tập mẫu', 'Tài liệu']

function formatShortDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function GroupResourcesTab({
  courseId,
  groupId,
  userId,
  members = [],
  profilesMap = {},
  resources = [],
  resourceVotes = [],
  onRefresh,
  onToast,
  onReportResource,
}) {
  const [showModal, setShowModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [votingId, setVotingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [uploadMode, setUploadMode] = useState('link') // 'link' | 'file'
  const [selectedFile, setSelectedFile] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    tag: 'Note tóm tắt',
    semester: 'HK1 2026-2027',
    votePublicNow: true,
  })

  // Tập thành viên hợp lệ để khớp chính xác 100% phép tính >= 60% của Trigger trong Database
  const acceptedMemberIds = useMemo(
    () => new Set(members.filter((m) => (m.status || 'ACCEPTED') === 'ACCEPTED').map((m) => m.user_id)),
    [members]
  )
  const totalMembers = acceptedMemberIds.size
  const neededVotes = totalMembers > 0 ? Math.ceil(totalMembers * 0.6) : 1

  const handleAddGroupResource = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    let uploadedMeta = null
    let finalUrl = ''

    try {
      if (uploadMode === 'file') {
        uploadedMeta = await uploadStudyResourceFile(selectedFile, userId)
        finalUrl = uploadedMeta.url
      } else {
        const raw = resourceForm.url.trim()
        if (!raw) throw new Error('Vui lòng nhập đường dẫn tài liệu.')
        finalUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
      }
    } catch (err) {
      setSubmitting(false)
      setFormError(err.message || 'Không thể tải tài liệu lên.')
      return
    }

    // Tài liệu của nhóm mặc định is_public = false (nội bộ), chỉ public khi đạt >= 60% đồng ý
    const { data: created, error } = await supabase
      .from('resources')
      .insert([
        {
          course_id: courseId,
          group_id: groupId,
          uploader_id: userId,
          title: resourceForm.title.trim(),
          url: finalUrl,
          tag: resourceForm.tag,
          semester: resourceForm.semester.trim() || 'HK1 2026-2027',
          is_public: false,
          ...(uploadedMeta
            ? {
                storage_path: uploadedMeta.storage_path,
                file_name: uploadedMeta.file_name,
                file_size: uploadedMeta.file_size,
                mime_type: uploadedMeta.mime_type,
              }
            : {}),
        },
      ])
      .select()
      .single()

    if (error || !created) {
      if (uploadedMeta?.storage_path) {
        await removeStudyResourceFile(uploadedMeta.storage_path)
      }
      setSubmitting(false)
      setFormError('Không thể thêm tài liệu: ' + (error?.message || 'Lỗi không xác định'))
      return
    }

    // Nếu người tải tick sẵn đồng ý công khai -> bỏ phiếu đồng ý đầu tiên
    if (resourceForm.votePublicNow) {
      await supabase.from('resource_public_votes').upsert(
        {
          resource_id: created.id,
          user_id: userId,
          approved: true,
          voted_at: new Date().toISOString(),
        },
        { onConflict: 'resource_id,user_id' }
      )
    }

    setSubmitting(false)
    setSelectedFile(null)
    setUploadMode('link')
    setResourceForm({
      title: '',
      url: '',
      tag: 'Note tóm tắt',
      semester: 'HK1 2026-2027',
      votePublicNow: true,
    })
    setShowModal(false)
    onToast?.('Đã thêm tài liệu nội bộ nhóm. Thành viên có thể bình chọn duyệt Public (≥ 60%).')
    await onRefresh?.()
  }

  const handleVote = async (resourceId, approvedValue) => {
    setVotingId(resourceId)
    const existing = resourceVotes.find((v) => v.resource_id === resourceId && v.user_id === userId)

    let err = null
    if (existing && existing.approved === approvedValue) {
      // Bấm lại cùng lựa chọn -> rút phiếu
      const { error } = await supabase
        .from('resource_public_votes')
        .delete()
        .eq('resource_id', resourceId)
        .eq('user_id', userId)
      err = error
    } else {
      const { error } = await supabase.from('resource_public_votes').upsert(
        {
          resource_id: resourceId,
          user_id: userId,
          approved: approvedValue,
          voted_at: new Date().toISOString(),
        },
        { onConflict: 'resource_id,user_id' }
      )
      err = error
    }

    setVotingId(null)
    if (!err) {
      await onRefresh?.()
      onToast?.(
        existing && existing.approved === approvedValue
          ? 'Đã rút phiếu bình chọn.'
          : approvedValue
          ? 'Đã bỏ phiếu Đồng ý công khai tài liệu.'
          : 'Đã bỏ phiếu Giữ tài liệu nội bộ.'
      )
    }
  }

  const handleDeleteResource = (resObj) => {
    setConfirmState({
      title: 'Xóa tài liệu nhóm?',
      description: `Bạn có chắc muốn xóa tài liệu "${resObj.title}" khỏi nhóm? Hành động này không thể hoàn tác.`,
      confirmText: 'Xóa tài liệu',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('resources').delete().eq('id', resObj.id)
        if (error) {
          onToast?.('Không thể xóa tài liệu: ' + error.message)
          return
        }
        if (resObj.storage_path) {
          await removeStudyResourceFile(resObj.storage_path)
        }
        onToast?.('Đã xóa tài liệu nhóm.')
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

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Banner giải thích quy tắc duyệt Public >= 60% */}
      <div className="p-3.5 rounded-xl border border-[#cce0f5] bg-[#f5f9fe] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#0f6cbf] shrink-0 mt-0.5" />
          <div>
            Tự động Public ra kho môn khi đạt ≥ 60% (<strong>{neededVotes}/{totalMembers}</strong> thành viên đồng ý).
          </div>
        </div>

        <button
          onClick={() => {
            setFormError('')
            setShowModal(true)
          }}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0 transition"
        >
          <Plus className="w-3.5 h-3.5" /> Thêm tài liệu nhóm
        </button>
      </div>

      {resources.length === 0 ? (
        <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <FileText className="w-7 h-7 text-emerald-600 mx-auto mb-2 opacity-75" />
          <p className="text-sm font-medium text-slate-700">Nhóm chưa có tài liệu chung nào.</p>
          <p className="text-xs text-slate-500 mt-1">
            Dán link Google Drive, Notion ghi chú hoặc GitHub bài tập để nhóm cùng học và bình chọn duyệt Public.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {resources.map((res) => {
            const uploader = profilesMap[res.uploader_id]
            const resVotes = resourceVotes.filter(
              (v) => v.resource_id === res.id && acceptedMemberIds.has(v.user_id)
            )
            const yesVotes = resVotes.filter((v) => v.approved)
            const noVotes = resVotes.filter((v) => !v.approved)
            const myVote = resVotes.find((v) => v.user_id === userId)

            const percent = totalMembers > 0 ? Math.round((yesVotes.length / totalMembers) * 100) : 0
            const isPublic = Boolean(res.is_public)
            const remaining = Math.max(0, neededVotes - yesVotes.length)
            const isBusyVoting = votingId === res.id

            return (
              <div
                key={res.id}
                className={`rounded-xl border p-4 transition ${
                  isPublic
                    ? 'border-emerald-300 bg-emerald-50/30'
                    : 'border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        isPublic
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                          : 'bg-[#eef5fc] border-[#d1e3f8] text-[#0f6cbf]'
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[14px] font-semibold text-[#0f6cbf] hover:underline inline-flex items-center gap-1.5 break-all"
                      >
                        <span>{res.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      </a>

                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11.5px] text-slate-500">
                        {isPublic ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 font-semibold">
                            <Globe className="w-3 h-3" /> Đã Public ra kho môn
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 font-semibold">
                            <Lock className="w-3 h-3" /> Nội bộ nhóm (chờ ≥ 60%)
                          </span>
                        )}

                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                          {res.tag}
                        </span>
                        {res.file_size > 0 && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-[10.5px]">
                            {formatFileSize(res.file_size)}
                          </span>
                        )}
                        <span>{uploader?.full_name || 'Sinh viên'}</span>
                        <span>· {formatShortDate(res.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {res.uploader_id === userId ? (
                    <button
                      onClick={() => handleDeleteResource(res)}
                      title="Xóa tài liệu"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    onReportResource && (
                      <button
                        type="button"
                        onClick={() => onReportResource(res)}
                        title="Báo cáo vi phạm"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>

                {/* Thanh tiến độ đồng thuận Public với vạch mốc 60% */}
                <div className="mt-3.5 pt-3 border-t border-slate-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 tabular-nums">
                      Đồng ý công khai:{' '}
                      <strong className={isPublic ? 'text-emerald-700' : 'text-[#004494]'}>
                        {yesVotes.length}/{totalMembers} ({percent}%)
                      </strong>
                      {noVotes.length > 0 && (
                        <span className="text-slate-400 ml-2">· Giữ nội bộ: {noVotes.length}</span>
                      )}
                    </span>

                    <span className="text-[11px] font-medium text-slate-500">
                      {isPublic
                        ? 'Đã đạt ngưỡng ≥ 60% — tự động hiển thị ở Kho tài liệu môn'
                        : `Cần thêm ${remaining} phiếu đồng ý để đạt 60%`}
                    </span>
                  </div>

                  {/* Thanh progress có vạch đánh dấu vị trí 60% */}
                  <div className="relative h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isPublic ? 'bg-emerald-500' : 'bg-[#0f6cbf]'
                      }`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                    <div
                      title="Ngưỡng tối thiểu 60%"
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                      style={{ left: '60%' }}
                    />
                  </div>

                  {/* Nút bỏ phiếu & danh sách người đồng ý */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusyVoting}
                        onClick={() => handleVote(res.id, true)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                          myVote?.approved === true
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
                        }`}
                      >
                        {isBusyVoting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ThumbsUp className="w-3.5 h-3.5" />
                        )}
                        <span>{myVote?.approved === true ? 'Đã đồng ý Public' : 'Đồng ý Public'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusyVoting}
                        onClick={() => handleVote(res.id, false)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                          myVote?.approved === false
                            ? 'bg-slate-700 border-slate-700 text-white'
                            : 'bg-white border-slate-300 text-slate-600 hover:border-slate-500'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>{myVote?.approved === false ? 'Đã chọn giữ nội bộ' : 'Giữ nội bộ'}</span>
                      </button>
                    </div>

                    {yesVotes.length > 0 && (
                      <div className="text-[11px] text-slate-500 truncate max-w-full sm:max-w-[260px]">
                        Đã đồng ý:{' '}
                        <span className="text-slate-700 font-medium">
                          {yesVotes
                            .slice(0, 3)
                            .map((v) => profilesMap[v.user_id]?.full_name || 'SV')
                            .join(', ')}
                          {yesVotes.length > 3 ? ` +${yesVotes.length - 3}` : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal thêm tài liệu nhóm */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Thêm tài liệu nội bộ nhóm</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chỉ tự động công khai ra môn học khi ≥ 60% thành viên nhóm đồng ý
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddGroupResource} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên tài liệu</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Đề cương giải bài tập Chương 3 nhóm mình"
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              {/* Chọn chế độ: Tải tệp lên hoặc Dán link */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setUploadMode('file')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    uploadMode === 'file' ? 'bg-white text-[#0f6cbf] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Tải tệp lên
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('link')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    uploadMode === 'link' ? 'bg-white text-[#0f6cbf] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" /> Dán đường dẫn
                </button>
              </div>

              {uploadMode === 'file' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chọn tệp (PDF, DOCX, PPTX, XLSX, ZIP, ảnh · ≤ 15 MB)
                  </label>
                  <input
                    type="file"
                    required
                    accept={ACCEPTED_RESOURCE_TYPES}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      setSelectedFile(file)
                      if (file && !resourceForm.title.trim()) {
                        const baseName = file.name.replace(/\.[^.]+$/, '')
                        setResourceForm((prev) => ({ ...prev, title: baseName }))
                      }
                    }}
                    className="w-full px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs bg-slate-50 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#eef5fc] file:text-[#0f6cbf] file:font-semibold file:cursor-pointer"
                  />
                  {selectedFile && (
                    <div className="mt-1 text-[11px] text-emerald-700 font-medium">
                      Đã chọn: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Đường dẫn (Drive / GitHub / Notion)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="https://drive.google.com/..."
                    value={resourceForm.url}
                    onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phân loại</label>
                  <select
                    value={resourceForm.tag}
                    onChange={(e) => setResourceForm({ ...resourceForm, tag: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {RESOURCE_TAGS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Học kỳ</label>
                  <input
                    type="text"
                    value={resourceForm.semester}
                    onChange={(e) => setResourceForm({ ...resourceForm, semester: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={resourceForm.votePublicNow}
                  onChange={(e) => setResourceForm({ ...resourceForm, votePublicNow: e.target.checked })}
                  className="rounded border-slate-300 accent-emerald-600"
                />
                <span>Bỏ phiếu đầu tiên đồng ý công khai tài liệu này ngay</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu tài liệu'}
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