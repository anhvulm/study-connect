import { useState } from 'react'
import { supabase } from '../../supabaseClient'
import { validateSystemSettings } from '../../utils/adminStats'
import {
  Sliders,
  Plus,
  X,
  Save,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react'

const QUICK_LIMITS = [1, 2, 3, 5]

export default function AdminSettingsTab({
  settings,
  isAdmin = false,
  currentUserId,
  onReload,
  showToast,
}) {
  const [maxGroups, setMaxGroups] = useState(settings?.max_groups_per_student ?? 3)
  const [autoApprove, setAutoApprove] = useState(Boolean(settings?.auto_approve_groups))
  const [keywords, setKeywords] = useState(
    Array.isArray(settings?.banned_keywords) ? settings.banned_keywords : []
  )
  const [kwInput, setKwInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const addKeywordsFromInput = () => {
    const parts = kwInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) return

    const seen = new Set(keywords.map((k) => k.toLowerCase()))
    const next = [...keywords]
    for (const part of parts) {
      if (!seen.has(part.toLowerCase())) {
        seen.add(part.toLowerCase())
        next.push(part)
      }
    }
    setKeywords(next)
    setKwInput('')
  }

  const removeKeyword = (target) => {
    setKeywords((prev) => prev.filter((k) => k !== target))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!isAdmin) return
    setErrorMsg('')

    // Tự thêm nốt từ khóa đang gõ dở (nếu có)
    let finalKeywords = [...keywords]
    if (kwInput.trim()) {
      const seen = new Set(finalKeywords.map((k) => k.toLowerCase()))
      for (const part of kwInput.split(',').map((s) => s.trim()).filter(Boolean)) {
        if (!seen.has(part.toLowerCase())) {
          seen.add(part.toLowerCase())
          finalKeywords.push(part)
        }
      }
    }

    const check = validateSystemSettings({
      maxGroupsPerStudent: maxGroups,
      bannedKeywords: finalKeywords,
    })
    if (!check.valid) {
      setErrorMsg(check.error)
      return
    }

    setSaving(true)
    const { error } = await supabase
      .from('system_settings')
      .update({
        max_groups_per_student: check.value.max_groups_per_student,
        banned_keywords: check.value.banned_keywords,
        auto_approve_groups: autoApprove,
        updated_by: currentUserId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
    setSaving(false)

    if (error) {
      setErrorMsg('Không thể lưu cài đặt: ' + error.message)
      return
    }

    setKeywords(check.value.banned_keywords)
    setKwInput('')
    showToast?.('Đã lưu quy tắc hệ thống.')
    await onReload?.()
  }

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#0f6cbf]" />
          <h2 className="text-sm font-bold text-slate-900">Quy tắc tạo &amp; kiểm duyệt nhóm</h2>
        </div>
        {!isAdmin && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-semibold">
            <ShieldCheck className="w-3 h-3" /> Chỉ đọc (Cần quyền Quản trị viên)
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Giới hạn số nhóm/SV */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <label htmlFor="max-groups-input" className="block text-xs font-bold text-slate-900">
          Giới hạn số nhóm tối đa mỗi sinh viên được tạo / làm trưởng
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="max-groups-input"
            type="number"
            min="1"
            max="20"
            disabled={!isAdmin}
            value={maxGroups}
            onChange={(e) => setMaxGroups(e.target.value)}
            className="w-28 px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold tabular-nums disabled:bg-slate-50"
          />
          <div className="flex items-center gap-1.5">
            {QUICK_LIMITS.map((num) => (
              <button
                key={num}
                type="button"
                disabled={!isAdmin}
                onClick={() => setMaxGroups(num)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 transition ${
                  Number(maxGroups) === num
                    ? 'bg-[#e8f2fc] border-[#0f6cbf] text-[#004494]'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {num} nhóm
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bật/tắt tự động duyệt */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-slate-900">Tự động duyệt nhóm mới</div>
          <div className="text-[11.5px] text-slate-500 mt-0.5">
            {autoApprove ? 'Đề xuất của sinh viên mở tuyển ngay' : 'Cần Kiểm duyệt / Quản trị viên duyệt trước khi mở'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoApprove}
          disabled={!isAdmin}
          onClick={() => setAutoApprove((prev) => !prev)}
          className={`relative w-11 h-6 rounded-full transition cursor-pointer disabled:opacity-50 shrink-0 ${
            autoApprove ? 'bg-emerald-600' : 'bg-slate-300'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              autoApprove ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Danh sách từ khóa cấm */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="text-xs font-bold text-slate-900">
          Từ khóa cấm trong tên &amp; mô tả nhóm ({keywords.length})
        </div>

        <div className="flex flex-wrap gap-2">
          {keywords.length === 0 ? (
            <span className="text-xs text-slate-400">Chưa có từ khóa nào.</span>
          ) : (
            keywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
              >
                <span>{kw}</span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => removeKeyword(kw)}
                    aria-label={`Xóa từ khóa ${kw}`}
                    className="hover:text-red-950 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))
          )}
        </div>

        {isAdmin && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addKeywordsFromInput()
                }
              }}
              placeholder="Thêm từ khóa (ngăn cách bằng dấu phẩy)..."
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
            />
            <button
              type="button"
              onClick={addKeywordsFromInput}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#004494] hover:bg-[#003575] disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
          </button>
        </div>
      )}
    </form>
  )
}
