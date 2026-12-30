import { useMemo, useState } from 'react'
import { AUDIT_ACTION_META, AUDIT_CATEGORIES } from '../../utils/adminStats'
import { Search, History } from 'lucide-react'

const TONE_CLASS = {
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  red: 'bg-red-50 border-red-200 text-red-700',
  indigo: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  blue: 'bg-blue-50 border-blue-200 text-[#0f6cbf]',
  slate: 'bg-slate-100 border-slate-200 text-slate-700',
}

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

export default function AdminAuditTab({ auditLogs = [], profilesById = {} }) {
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return auditLogs.filter((log) => {
      const meta = AUDIT_ACTION_META[log.action] || { label: log.action, category: 'other' }
      if (category !== 'all' && meta.category !== category) return false
      if (!q) return true
      const actor = profilesById[log.actor_id]
      return (
        (meta.label || '').toLowerCase().includes(q) ||
        (log.action || '').toLowerCase().includes(q) ||
        (log.target_name || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q) ||
        (actor?.full_name || '').toLowerCase().includes(q) ||
        (actor?.mssv || '').toLowerCase().includes(q)
      )
    })
  }, [auditLogs, category, search, profilesById])

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {AUDIT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                category === cat.id
                  ? 'bg-[#004494] text-white border-[#004494]'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm người thao tác, đối tượng..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[740px]">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Thời gian</th>
              <th className="py-3 px-3 font-semibold">Người thực hiện</th>
              <th className="py-3 px-3 font-semibold">Hành động</th>
              <th className="py-3 px-3 font-semibold">Đối tượng</th>
              <th className="py-3 px-4 font-semibold">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500">
                  <div className="inline-flex flex-col items-center gap-2">
                    <History className="w-5 h-5 text-slate-300" />
                    <span>Chưa có nhật ký nào phù hợp.</span>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((log) => {
                const meta = AUDIT_ACTION_META[log.action] || {
                  label: log.action,
                  tone: 'slate',
                }
                const actor = profilesById[log.actor_id]
                const badgeCls = TONE_CLASS[meta.tone] || TONE_CLASS.slate
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">
                        {actor?.full_name || 'Hệ thống'}
                      </div>
                      {actor?.mssv && (
                        <div className="text-[11px] font-mono text-slate-500">{actor.mssv}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${badgeCls}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-800 max-w-[200px] truncate" title={log.target_name}>
                      {log.target_name || log.target_type}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[280px] break-words">
                      {log.details || '—'}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
