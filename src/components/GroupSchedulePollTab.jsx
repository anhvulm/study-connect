import { useMemo, useState } from 'react'
import {
  WEEKDAYS,
  SESSION_PERIODS,
  checkScheduleConflicts,
} from '../utils/scheduleConflict'
import {
  Clock,
  Check,
  CheckCircle2,
  Trash2,
  Sparkles,
  AlertTriangle,
  Send,
  Calendar,
  Loader2,
  BarChart3,
} from 'lucide-react'

const QUICK_SLOTS = [
  'Thứ 2, 19:00 - 21:00',
  'Thứ 4 & Thứ 6, 19:30 - 21:00',
  'Thứ 7, 09:00 - 11:00',
  'Chủ nhật, 19:30 - 21:30',
]

export default function GroupSchedulePollTab({
  groupData,
  acceptedMembers = [],
  profilesMap = {},
  options = [],
  votes = [],
  commonAvailability = [],
  busySchedules = [],
  allMyGroups = [],
  userId,
  canManageGroup = false,
  isLockedForUser = false,
  onProposeSlot,
  onToggleVote,
  onFinalizeSchedule,
  onDeleteSlot,
}) {
  const [selectedCell, setSelectedCell] = useState(null) // { day_of_week, session_period }
  const [draftDay, setDraftDay] = useState(2)
  const [draftStart, setDraftStart] = useState('19:00')
  const [draftEnd, setDraftEnd] = useState('21:00')
  const [customMode, setCustomMode] = useState(false)
  const [customSlotText, setCustomSlotText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [draftError, setDraftError] = useState('')

  const totalAccepted = acceptedMembers.length

  const acceptedMemberIds = useMemo(
    () => new Set(acceptedMembers.map((m) => m.user_id)),
    [acceptedMembers]
  )
  const validVotes = useMemo(
    () => votes.filter((v) => acceptedMemberIds.has(v.user_id)),
    [votes, acceptedMemberIds]
  )
  const uniqueVoterCount = useMemo(
    () => new Set(validVotes.map((v) => v.user_id)).size,
    [validVotes]
  )

  const availabilityMap = useMemo(() => {
    const map = {}
    commonAvailability.forEach((row) => {
      map[`${row.day_of_week}-${row.session_period}`] = row
    })
    return map
  }, [commonAvailability])

  const dayLabel = WEEKDAYS.find((d) => d.value === Number(draftDay))?.label || 'Thứ 2'
  const effectiveSlot = customMode
    ? customSlotText.trim()
    : `${dayLabel}, ${draftStart} - ${draftEnd}`

  const draftConflict = useMemo(() => {
    if (!effectiveSlot || (!selectedCell && !customMode)) {
      return { hasConflict: false, busyConflicts: [], groupConflicts: [] }
    }
    return checkScheduleConflicts(effectiveSlot, busySchedules, allMyGroups, groupData.id)
  }, [effectiveSlot, selectedCell, customMode, busySchedules, allMyGroups, groupData.id])

  const existingDuplicate = useMemo(() => {
    if (!effectiveSlot) return null
    const lower = effectiveSlot.toLowerCase()
    return options.find((o) => (o.time_slot || '').trim().toLowerCase() === lower) || null
  }, [options, effectiveSlot])

  const sortedOptions = useMemo(() => {
    return [...options].sort((a, b) => {
      const countA = validVotes.filter((v) => v.option_id === a.id).length
      const countB = validVotes.filter((v) => v.option_id === b.id).length
      return countB - countA
    })
  }, [options, validVotes])

  const maxVotes = sortedOptions.length > 0
    ? validVotes.filter((v) => v.option_id === sortedOptions[0].id).length
    : 0
  const topOption = sortedOptions[0] || null
  const topPercent = totalAccepted > 0 && topOption ? Math.round((maxVotes / totalAccepted) * 100) : 0
  const topIsOfficial = Boolean(
    topOption && groupData.schedule_text?.trim().toLowerCase() === topOption.time_slot.trim().toLowerCase()
  )

  const handleSelectCell = (day, period) => {
    setDraftError('')
    setCustomMode(false)
    setSelectedCell({ day_of_week: day.value, session_period: period.key })
    setDraftDay(day.value)
    setDraftStart(period.defaultStart)
    setDraftEnd(period.defaultEnd)
  }

  const handleCancelDraft = () => {
    setSelectedCell(null)
    setCustomMode(false)
    setCustomSlotText('')
    setDraftError('')
  }

  const handleSubmitProposal = async (e) => {
    e.preventDefault()
    setDraftError('')

    if (customMode) {
      if (!customSlotText.trim()) {
        setDraftError('Vui lòng nhập khung giờ đề xuất.')
        return
      }
    } else if (!draftStart || !draftEnd || draftStart >= draftEnd) {
      setDraftError('Giờ kết thúc phải lớn hơn giờ bắt đầu.')
      return
    }

    setSubmitting(true)
    const ok = await onProposeSlot(effectiveSlot)
    setSubmitting(false)
    if (ok) {
      handleCancelDraft()
    }
  }

  const selectedCellInfo = selectedCell
    ? availabilityMap[`${selectedCell.day_of_week}-${selectedCell.session_period}`]
    : null
  const selectedFree = selectedCellInfo?.free_count ?? totalAccepted
  const selectedTotal = selectedCellInfo?.total_members ?? totalAccepted

  return (
    <div className="space-y-5 animate-fade-in">
      {/* PHẦN 1: BẢNG "ĐỀ XUẤT KHOẢNG THỜI GIAN RẢNH" (CHỌN Ô -> CHỈNH GIỜ -> SUBMIT) */}
      <div className="rounded-xl border border-[#cce0f5] bg-[#f8fbff] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-[#004494] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#0f6cbf]" />
            Đề xuất khoảng thời gian rảnh
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-emerald-200 border border-emerald-400" /> 100% rảnh
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-sky-100 border border-sky-300" /> ≥ 60%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-amber-100 border border-amber-300" /> Ít người rảnh
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[520px] border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2 px-2.5 text-left font-semibold border-r border-slate-200 w-20">Buổi</th>
                {WEEKDAYS.map((day) => (
                  <th
                    key={day.value}
                    className="py-2 px-1 text-center font-semibold border-r last:border-r-0 border-slate-100"
                  >
                    {day.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {SESSION_PERIODS.map((period) => (
                <tr key={period.key}>
                  <td className="py-2 px-2.5 font-semibold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    {period.label}
                  </td>
                  {WEEKDAYS.map((day) => {
                    const cell = availabilityMap[`${day.value}-${period.key}`]
                    const free = cell?.free_count ?? totalAccepted
                    const total = cell?.total_members ?? totalAccepted
                    const ratio = total > 0 ? free / total : 1
                    const isSelected =
                      !customMode &&
                      selectedCell?.day_of_week === day.value &&
                      selectedCell?.session_period === period.key

                    const toneClass = isSelected
                      ? 'bg-[#004494] text-white ring-2 ring-[#004494]/40'
                      : ratio === 1
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : ratio >= 0.6
                      ? 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                      : ratio >= 0.3
                      ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'bg-red-50/80 text-red-700 hover:bg-red-100'

                    return (
                      <td
                        key={`${day.value}-${period.key}`}
                        className="p-1 border-r last:border-r-0 border-slate-100"
                      >
                        <button
                          type="button"
                          disabled={isLockedForUser}
                          onClick={() => handleSelectCell(day, period)}
                          title={`${day.label} · ${period.label}: ${free}/${total} thành viên rảnh`}
                          className={`w-full py-2 px-1 rounded-md font-semibold tabular-nums transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${toneClass}`}
                        >
                          {free}/{total}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Khung chỉnh giờ & Submit ngay bên dưới bảng */}
        {!selectedCell && !customMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-dashed border-[#b9d4f2] text-xs text-slate-600">
            <span>Bấm chọn một ô trên bảng để chỉnh giờ và gửi đề xuất.</span>
            <button
              type="button"
              disabled={isLockedForUser}
              onClick={() => {
                setCustomMode(true)
                setDraftError('')
              }}
              className="font-semibold text-[#0f6cbf] hover:underline cursor-pointer disabled:text-slate-400"
            >
              Nhập khung giờ tùy chỉnh
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitProposal}
            className="p-4 rounded-xl bg-white border border-[#b9d4f2] space-y-3 animate-fade-in"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#004494] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {customMode ? (
                  <span>Nhập khung giờ tùy chỉnh</span>
                ) : (
                  <span>
                    {WEEKDAYS.find((d) => d.value === selectedCell.day_of_week)?.label} · Buổi{' '}
                    {selectedCell.session_period} ({selectedFree}/{selectedTotal} thành viên rảnh)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraftError('')
                  if (customMode) {
                    setCustomMode(false)
                    if (!selectedCell) {
                      setSelectedCell({ day_of_week: 2, session_period: 'Tối' })
                      setDraftDay(2)
                      setDraftStart('19:00')
                      setDraftEnd('21:00')
                    }
                  } else {
                    setCustomSlotText(effectiveSlot)
                    setCustomMode(true)
                  }
                }}
                className="text-[11px] font-semibold text-[#0f6cbf] hover:underline cursor-pointer"
              >
                {customMode ? '← Chọn theo bảng giờ' : 'Nhập tự do (nhiều ngày)'}
              </button>
            </div>

            {customMode ? (
              <div className="space-y-2">
                <input
                  type="text"
                  required
                  value={customSlotText}
                  onChange={(e) => setCustomSlotText(e.target.value)}
                  placeholder="VD: Thứ 4 & Thứ 6, 19:30 - 21:00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setCustomSlotText(slot)}
                      className="px-2 py-0.5 rounded-full bg-slate-50 hover:bg-[#eef5fc] border border-slate-200 text-[11px] text-slate-600 hover:text-[#0f6cbf] cursor-pointer"
                    >
                      + {slot}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Thứ</label>
                  <select
                    value={draftDay}
                    onChange={(e) => setDraftDay(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-[#0f6cbf]"
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Bắt đầu</label>
                  <input
                    type="time"
                    required
                    value={draftStart}
                    onChange={(e) => setDraftStart(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kết thúc</label>
                  <input
                    type="time"
                    required
                    value={draftEnd}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
              </div>
            )}

            {draftError && (
              <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {draftError}
              </div>
            )}

            {draftConflict.hasConflict && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-[11.5px] text-red-800 space-y-0.5">
                <div className="font-bold flex items-center gap-1.5 text-red-900">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  Khung giờ này trùng lịch của bạn:
                </div>
                {draftConflict.busyConflicts.map((c, idx) => (
                  <div key={`db-${idx}`} className="pl-5">• Lịch bận cá nhân: {c.message}</div>
                ))}
                {draftConflict.groupConflicts.map((c, idx) => (
                  <div key={`dg-${idx}`} className="pl-5">• Nhóm khác đang học: {c.message}</div>
                ))}
              </div>
            )}

            {existingDuplicate && (
              <div className="p-2 rounded-lg bg-[#eef5fc] border border-[#b9d4f2] text-[11.5px] text-[#004494]">
                Khung giờ này đã có trong danh sách bình chọn — bấm Gửi sẽ cộng thêm phiếu rảnh của bạn.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11.5px] text-slate-600">
                Sẽ gửi: <strong className="text-slate-900">{effectiveSlot || '—'}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelDraft}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Hủy chọn
                </button>
                <button
                  type="submit"
                  disabled={submitting || isLockedForUser || !effectiveSlot}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#004494] hover:bg-[#003575] disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Gửi đề xuất lịch rảnh</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* PHẦN 2: THỐNG KÊ ĐỀ XUẤT CHO MENTOR / TRƯỞNG NHÓM */}
      {canManageGroup && topOption && (
        <div className="rounded-xl border border-[#b9d4f2] bg-[#f4f9ff] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#004494] text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[#004494]">
                Thống kê đề xuất ({sortedOptions.length} phương án · {uniqueVoterCount}/{totalAccepted} thành viên đã chọn)
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                Phù hợp nhất: <span className="text-[#0f6cbf]">{topOption.time_slot}</span>
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {maxVotes}/{totalAccepted} thành viên rảnh ({topPercent}%)
                {topIsOfficial ? ' · Đang là lịch chính thức' : ''}
              </div>
            </div>
          </div>

          {!topIsOfficial && !isLockedForUser && (
            <button
              type="button"
              onClick={() => onFinalizeSchedule(topOption.time_slot)}
              className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              Chốt lịch phù hợp nhất
            </button>
          )}
        </div>
      )}

      {/* PHẦN 3: DANH SÁCH PHƯƠNG ÁN BÌNH CHỌN */}
      {sortedOptions.length === 0 ? (
        <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <Clock className="w-7 h-7 text-[#0f6cbf] mx-auto mb-2 opacity-75" />
          <p className="text-sm font-medium text-slate-700">Chưa có phương án khung giờ nào.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedOptions.map((opt) => {
            const optVotes = validVotes.filter((v) => v.option_id === opt.id)
            const voteCount = optVotes.length
            const hasVoted = optVotes.some((v) => v.user_id === userId)
            const percent = totalAccepted > 0 ? Math.round((voteCount / totalAccepted) * 100) : 0
            const isTopChoice = maxVotes > 0 && voteCount === maxVotes
            const isOfficial =
              groupData.schedule_text?.trim().toLowerCase() === opt.time_slot.trim().toLowerCase()
            const slotConflict = checkScheduleConflicts(
              opt.time_slot,
              busySchedules,
              allMyGroups,
              groupData.id
            )

            return (
              <div
                key={opt.id}
                className={`rounded-xl border p-4 transition ${
                  slotConflict.hasConflict
                    ? 'border-red-300 bg-red-50/35'
                    : isOfficial
                    ? 'border-emerald-400 bg-emerald-50/35'
                    : isTopChoice
                    ? 'border-[#0f6cbf]/60 bg-[#f6faff]'
                    : 'border-[#dce3ea] bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={isLockedForUser}
                      onClick={() => onToggleVote(opt)}
                      title={hasVoted ? 'Bỏ chọn khung giờ này' : 'Chọn rảnh khung giờ này'}
                      className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        hasVoted
                          ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                          : 'bg-white border-slate-300 hover:border-[#0f6cbf]'
                      }`}
                    >
                      {hasVoted && <Check className="w-4 h-4 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[14.5px] text-[#1d2125]">
                          {opt.time_slot}
                        </span>
                        {isOfficial && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Lịch chính thức
                          </span>
                        )}
                        {isTopChoice && !isOfficial && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f2fc] border border-[#b9d4f2] text-[#0f6cbf] text-[11px] font-semibold">
                            <Sparkles className="w-3 h-3" /> Nhiều người rảnh nhất
                          </span>
                        )}
                        {slotConflict.hasConflict && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Trùng lịch bạn
                          </span>
                        )}
                      </div>

                      {slotConflict.hasConflict && (
                        <div className="mt-1.5 text-[11.5px] text-red-700">
                          {[
                            ...slotConflict.busyConflicts.map((c) => `Trùng lịch bận: ${c.message}`),
                            ...slotConflict.groupConflicts.map((c) => `Trùng nhóm: ${c.message}`),
                          ].join(' · ')}
                        </div>
                      )}

                      <div className="mt-2.5">
                        <div className="flex items-center justify-between text-[11.5px] mb-1 tabular-nums">
                          <span className="text-slate-600">
                            <strong>{voteCount}</strong> / {totalAccepted} thành viên rảnh ({percent}%)
                          </span>
                          <span className="text-slate-400">
                            Đề xuất bởi {profilesMap[opt.created_by]?.full_name || 'SV'}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isOfficial
                                ? 'bg-emerald-500'
                                : isTopChoice
                                ? 'bg-[#0f6cbf]'
                                : 'bg-sky-400'
                            }`}
                            style={{ width: `${Math.min(100, percent)}%` }}
                          />
                        </div>
                      </div>

                      {optVotes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                          {optVotes.map((v) => {
                            const vp = profilesMap[v.user_id]
                            return (
                              <span
                                key={v.user_id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-slate-700"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                {vp?.full_name || 'Sinh viên'}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isLockedForUser}
                      onClick={() => onToggleVote(opt)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        hasVoted
                          ? 'bg-[#e8f2fc] border-[#0f6cbf] text-[#0f6cbf]'
                          : slotConflict.hasConflict
                          ? 'bg-white border-red-300 text-red-700 hover:bg-red-50'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                      }`}
                    >
                      {hasVoted ? 'Đã chọn rảnh' : 'Tôi rảnh giờ này'}
                    </button>

                    {canManageGroup && !isOfficial && !isLockedForUser && (
                      <button
                        type="button"
                        onClick={() => onFinalizeSchedule(opt.time_slot)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-semibold transition cursor-pointer"
                      >
                        Chốt lịch chính thức
                      </button>
                    )}

                    {(opt.created_by === userId || canManageGroup) && !isLockedForUser && (
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(opt.id)}
                        title="Xóa phương án này"
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
