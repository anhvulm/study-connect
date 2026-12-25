import { useEffect } from 'react'
import { AlertTriangle, HelpCircle, Trash2, X } from 'lucide-react'

const TONE_META = {
  danger: {
    iconWrap: 'bg-red-50 border-red-200 text-red-600',
    btn: 'bg-red-600 hover:bg-red-700 text-white',
    Icon: Trash2,
  },
  warn: {
    iconWrap: 'bg-amber-50 border-amber-200 text-amber-600',
    btn: 'bg-amber-600 hover:bg-amber-700 text-white',
    Icon: AlertTriangle,
  },
  primary: {
    iconWrap: 'bg-[#eef5fc] border-[#bfd9f5] text-[#0f6cbf]',
    btn: 'bg-[#004494] hover:bg-[#003575] text-white',
    Icon: HelpCircle,
  },
}

export default function ConfirmModal({
  open,
  title = 'Xác nhận thao tác',
  description = '',
  details = [],
  confirmText = 'Xác nhận',
  cancelText = 'Hủy',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) {
        e.stopPropagation()
        onCancel?.()
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [open, loading, onCancel])

  if (!open) return null

  const meta = TONE_META[tone] || TONE_META.danger
  const Icon = meta.Icon

  return (
    <div
      onClick={() => !loading && onCancel?.()}
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-[60]"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 sm:p-6 animate-fade-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconWrap}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 leading-snug">{title}</h3>
              {description && (
                <p className="text-xs sm:text-[13px] text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => onCancel?.()}
            className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {Array.isArray(details) && details.length > 0 && (
          <ul className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs text-slate-700">
            {details.map((line, idx) => (
              <li key={idx} className="leading-relaxed">
                • {line}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => onCancel?.()}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm?.()}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition disabled:opacity-60 ${meta.btn}`}
          >
            {loading ? 'Đang xử lý...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
