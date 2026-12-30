import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { Flag, X, AlertCircle, Loader2 } from 'lucide-react'

const REPORT_REASONS = [
  'Nội dung spam / quảng cáo',
  'Ngôn từ không phù hợp / xúc phạm',
  'Vi phạm quy định học thuật (học thuê, thi hộ, mua bán điểm...)',
  'Nhóm giả mạo / hoạt động không đúng mục đích',
  'Tài liệu vi phạm hoặc đường dẫn độc hại',
  'Khác',
]

export default function ReportModal({ target, userId, onClose, onSubmitted }) {
  const [reason, setReason] = useState(REPORT_REASONS[0])
  const [details, setDetails] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!target) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    const cleanDetails = details.trim()
    if (reason === 'Khác' && !cleanDetails) {
      setErrorMsg('Vui lòng mô tả ngắn gọn lý do báo cáo.')
      return
    }

    setSubmitting(true)
    const { error } = await supabase.from('reports').insert([
      {
        reporter_id: userId,
        target_type: target.target_type,
        target_id: target.target_id,
        group_id: target.group_id || null,
        evidence_snapshot: target.evidence_snapshot,
        reason,
        details: cleanDetails || null,
      },
    ])
    setSubmitting(false)

    if (error) {
      setErrorMsg('Không thể gửi báo cáo: ' + error.message)
      return
    }

    onSubmitted?.()
    onClose()
  }

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-red-50/60">
          <div className="flex items-center gap-2 text-red-800">
            <Flag className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-bold">Báo cáo vi phạm</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Đối tượng: </span>
            <span className="break-words">{target.label}</span>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do báo cáo</label>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((item) => (
                <label
                  key={item}
                  className={`flex items-start gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                    reason === item
                      ? 'border-red-400 bg-red-50/50 text-red-900 font-medium'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="mt-0.5 accent-red-600"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="report-details" className="block text-xs font-semibold text-slate-700 mb-1">
              Chi tiết bổ sung {reason === 'Khác' ? <span className="text-red-600">*</span> : <span className="font-normal text-slate-400">(không bắt buộc)</span>}
            </label>
            <textarea
              id="report-details"
              rows="3"
              required={reason === 'Khác'}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Mô tả ngắn gọn nội dung vi phạm..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
              <span>{submitting ? 'Đang gửi...' : 'Gửi báo cáo'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
