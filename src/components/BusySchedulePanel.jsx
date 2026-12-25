import { useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  WEEKDAYS,
  SESSION_PERIODS,
  getWeekdayLabel,
  getPeriodMeta,
  parseScheduleSlots,
  rangesOverlap,
  checkScheduleConflicts,
} from '../utils/scheduleConflict'
import {
  Calendar,
  Clock,
  MapPin,
  AlertTriangle,
  Plus,
  X,
  Check,
  Pencil,
  Trash2,
  Users,
  Loader2,
} from 'lucide-react'

export default function BusySchedulePanel({
  userId,
  busySchedules = [],
  myGroups = [],
  coursesById = {},
  onSchedulesChange,
  onOpenGroup,
}) {
  const [savingKey, setSavingKey] = useState(null)
  const [editingCell, setEditingCell] = useState(null) // { day_of_week, session_period, id? }
  const [detailForm, setDetailForm] = useState({
    start_time: '07:30',
    end_time: '11:30',
    room: '',
    note: '',
  })
  const [errorMsg, setErrorMsg] = useState('')

  // Map nhanh theo khóa "day-period" (VD: "2-Sáng")
  const busyMap = useMemo(() => {
    const map = {}
    busySchedules.forEach((item) => {
      map[`${item.day_of_week}-${item.session_period}`] = item
    })
    return map
  }, [busySchedules])

  // Ánh xạ các nhóm ôn tập vào từng ô (day-period) để quan sát trực quan ngay trên lưới tuần
  const groupsByCell = useMemo(() => {
    const map = {}
    myGroups.forEach((g) => {
      const slots = parseScheduleSlots(g)
      slots.forEach((slot) => {
        const periods = slot.periods.length > 0 ? slot.periods : ['Tối']
        periods.forEach((period) => {
          const key = `${slot.day_of_week}-${period}`
          if (!map[key]) map[key] = []
          if (!map[key].some((x) => x.group.id === g.id)) {
            map[key].push({ group: g, slot })
          }
        })
      })
    })
    return map
  }, [myGroups])

  // Tổng hợp tất cả xung đột hiện có giữa lịch nhóm đang học và lịch bận cá nhân
  const activeConflicts = useMemo(() => {
    const list = []
    myGroups.forEach((g) => {
      const res = checkScheduleConflicts(g, busySchedules, myGroups, g.id)
      if (res.hasConflict) {
        list.push({ group: g, ...res })
      }
    })
    return list
  }, [myGroups, busySchedules])

  // Bấm vào ô trống -> đánh dấu Bận ngay bằng khung giờ mặc định của buổi
  const handleQuickAddBusy = async (dow, periodKey) => {
    setErrorMsg('')
    const cellKey = `${dow}-${periodKey}`
    const meta = getPeriodMeta(periodKey)
    setSavingKey(cellKey)

    const { error } = await supabase.from('user_busy_schedules').upsert(
      {
        user_id: userId,
        day_of_week: dow,
        session_period: periodKey,
        start_time: meta.defaultStart,
        end_time: meta.defaultEnd,
        room: '',
        note: 'Lịch bận cá nhân',
      },
      { onConflict: 'user_id,day_of_week,session_period' }
    )

    setSavingKey(null)
    if (error) {
      setErrorMsg('Không thể lưu lịch bận: ' + error.message)
      return
    }
    if (onSchedulesChange) await onSchedulesChange()
  }

  // Xóa 1 khung bận -> chuyển về trạng thái Rảnh
  const handleRemoveBusy = async (busyItem, e) => {
    if (e) e.stopPropagation()
    if (!busyItem) return
    setErrorMsg('')
    const cellKey = `${busyItem.day_of_week}-${busyItem.session_period}`
    setSavingKey(cellKey)

    const { error } = await supabase
      .from('user_busy_schedules')
      .delete()
      .eq('user_id', userId)
      .eq('day_of_week', busyItem.day_of_week)
      .eq('session_period', busyItem.session_period)

    setSavingKey(null)
    if (error) {
      setErrorMsg('Không thể xóa lịch bận: ' + error.message)
      return
    }
    if (
      editingCell &&
      editingCell.day_of_week === busyItem.day_of_week &&
      editingCell.session_period === busyItem.session_period
    ) {
      setEditingCell(null)
    }
    if (onSchedulesChange) await onSchedulesChange()
  }

  // Mở khung chỉnh chi tiết Giờ / Phòng / Ghi chú cho 1 ô bận
  const openEditBusy = (dow, periodKey, existing) => {
    setErrorMsg('')
    const meta = getPeriodMeta(periodKey)
    setEditingCell({ day_of_week: dow, session_period: periodKey, existing })
    setDetailForm({
      start_time: existing?.start_time || meta.defaultStart,
      end_time: existing?.end_time || meta.defaultEnd,
      room: existing?.room || '',
      note: existing?.note || '',
    })
  }

  const handleSaveDetail = async (e) => {
    e.preventDefault()
    if (!editingCell) return
    if (detailForm.start_time >= detailForm.end_time) {
      setErrorMsg('Giờ kết thúc phải lớn hơn giờ bắt đầu.')
      return
    }

    setErrorMsg('')
    const cellKey = `${editingCell.day_of_week}-${editingCell.session_period}`
    setSavingKey(cellKey)

    const { error } = await supabase.from('user_busy_schedules').upsert(
      {
        user_id: userId,
        day_of_week: editingCell.day_of_week,
        session_period: editingCell.session_period,
        start_time: detailForm.start_time,
        end_time: detailForm.end_time,
        room: detailForm.room.trim(),
        note: detailForm.note.trim() || 'Lịch bận cá nhân',
      },
      { onConflict: 'user_id,day_of_week,session_period' }
    )

    setSavingKey(null)
    if (error) {
      setErrorMsg('Không thể cập nhật chi tiết: ' + error.message)
      return
    }

    setEditingCell(null)
    if (onSchedulesChange) await onSchedulesChange()
  }

  return (
    <section className="border border-slate-300/90 rounded-xl p-5 sm:p-6 bg-white">
      {/* Đầu mục & trạng thái tổng hợp */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#1d2125] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0f6cbf]" />
            Lịch bận cá nhân &amp; Kiểm tra xung đột tuần
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Bấm vào ô trống để đánh dấu <strong>Bận</strong>, hoặc bấm vào ô đã đánh dấu để bổ sung{' '}
            <strong>giờ chính xác &amp; phòng học</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-semibold tabular-nums">
            {busySchedules.length} khung bận
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#eef5fc] border border-[#bfd9f5] text-[#004494] font-semibold tabular-nums">
            {myGroups.length} nhóm đang học
          </span>
          {activeConflicts.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-300 text-red-700 font-semibold tabular-nums">
              <AlertTriangle className="w-3.5 h-3.5" />
              {activeConflicts.length} nhóm trùng lịch
            </span>
          )}
        </div>
      </div>

      {/* Bảng cảnh báo nếu có nhóm đang trùng lịch bận */}
      {activeConflicts.length > 0 && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-300 text-xs text-red-800 space-y-1.5">
          <div className="font-bold flex items-center gap-1.5 text-red-900">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            Phát hiện xung đột lịch giữa nhóm ôn tập với lịch bận hoặc nhóm khác:
          </div>
          <ul className="space-y-1 pl-5 list-disc">
            {activeConflicts.map(({ group, busyConflicts, groupConflicts }) => (
              <li key={group.id}>
                <strong>
                  {group.group_code ? `[${group.group_code}] ` : ''}
                  {group.name}
                </strong>{' '}
                ({group.schedule_text}) trùng với{' '}
                {[...busyConflicts.map((c) => c.message), ...groupConflicts.map((c) => c.message)].join('; ')}.
              </li>
            ))}
          </ul>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Lưới 3 buổi × 7 ngày viền rõ nét */}
      <div className="overflow-x-auto rounded-xl border border-slate-300">
        <table className="w-full min-w-[760px] border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100/90 border-b border-slate-300 text-slate-700">
              <th className="py-2.5 px-3 text-left font-bold w-28 border-r border-slate-300">Buổi / Thứ</th>
              {WEEKDAYS.map((day) => (
                <th
                  key={day.value}
                  className="py-2.5 px-2 text-center font-bold border-r last:border-r-0 border-slate-300"
                >
                  <div>{day.short}</div>
                  <div className="text-[10px] font-normal text-slate-500">{day.label}</div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-300">
            {SESSION_PERIODS.map((period) => (
              <tr key={period.key} className="align-top">
                <td className="p-3 bg-slate-50 border-r border-slate-300">
                  <div className="font-bold text-slate-800">{period.label}</div>
                  <div className="text-[10.5px] text-slate-500 mt-0.5 font-mono">{period.rangeLabel}</div>
                </td>

                {WEEKDAYS.map((day) => {
                  const cellKey = `${day.value}-${period.key}`
                  const busy = busyMap[cellKey]
                  const cellGroups = groupsByCell[cellKey] || []
                  const isBusySaving = savingKey === cellKey
                  const isEditing =
                    editingCell?.day_of_week === day.value && editingCell?.session_period === period.key

                  // Kiểm tra ô này có trùng giờ giữa nhóm với lịch bận HOẶC giữa 2 nhóm học với nhau không
                  const hasBusyConflict =
                    Boolean(busy) &&
                    cellGroups.some(({ group }) => {
                      const res = checkScheduleConflicts(group, [busy], [], group.id)
                      return res.busyConflicts.length > 0
                    })
                  const hasGroupOverlap = cellGroups.some((itemA, i) =>
                    cellGroups.slice(i + 1).some((itemB) => {
                      if (itemA.group.id === itemB.group.id) return false
                      if (itemA.slot.day_of_week !== itemB.slot.day_of_week) return false
                      if (
                        itemA.slot.startMin != null &&
                        itemA.slot.endMin != null &&
                        itemB.slot.startMin != null &&
                        itemB.slot.endMin != null
                      ) {
                        return rangesOverlap(
                          itemA.slot.startMin,
                          itemA.slot.endMin,
                          itemB.slot.startMin,
                          itemB.slot.endMin
                        )
                      }
                      return false
                    })
                  )
                  const hasCellConflict = hasBusyConflict || hasGroupOverlap

                  return (
                    <td
                      key={cellKey}
                      className={`p-2 border-r last:border-r-0 border-slate-300 min-h-[86px] transition ${
                        hasCellConflict
                          ? 'bg-red-50/80'
                          : isEditing
                          ? 'bg-blue-50/60'
                          : busy
                          ? 'bg-amber-50/45'
                          : 'bg-white'
                      }`}
                    >
                      <div className="space-y-1.5">
                        {/* Trạng thái lịch bận của ô */}
                        {busy ? (
                          <div
                            onClick={() => openEditBusy(day.value, period.key, busy)}
                            className={`p-2 rounded-lg border text-left transition cursor-pointer group ${
                              hasCellConflict
                                ? 'bg-red-100/80 border-red-400 text-red-900'
                                : 'bg-amber-100/75 border-amber-300 text-amber-950 hover:border-amber-500'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-[11px] flex items-center gap-1">
                                {hasCellConflict && <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />}
                                Bận
                              </span>
                              <div className="flex items-center gap-0.5">
                                <span
                                  title="Sửa giờ/phòng"
                                  className="p-0.5 rounded text-slate-500 group-hover:text-slate-900"
                                >
                                  <Pencil className="w-3 h-3" />
                                </span>
                                <button
                                  type="button"
                                  disabled={isBusySaving}
                                  onClick={(e) => handleRemoveBusy(busy, e)}
                                  title="Bỏ bận (đánh dấu rảnh)"
                                  className="p-0.5 rounded text-slate-500 hover:text-red-700 hover:bg-white/70 cursor-pointer"
                                >
                                  {isBusySaving ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <X className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="text-[10.5px] font-mono mt-0.5 text-slate-700">
                              {busy.start_time || period.defaultStart}–{busy.end_time || period.defaultEnd}
                            </div>

                            {busy.room && (
                              <div className="text-[10px] text-slate-700 mt-0.5 flex items-center gap-0.5 truncate">
                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{busy.room}</span>
                              </div>
                            )}

                            {busy.note && busy.note !== 'Lịch học chính khóa (giả lập)' && (
                              <div className="text-[10px] text-slate-600 mt-0.5 truncate" title={busy.note}>
                                {busy.note}
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusySaving}
                            onClick={() => handleQuickAddBusy(day.value, period.key)}
                            className="w-full py-2 px-1.5 rounded-lg border border-dashed border-slate-300 hover:border-[#0f6cbf] hover:bg-[#f2f8fe] text-slate-400 hover:text-[#0f6cbf] text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer"
                          >
                            {isBusySaving ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>Rảnh</span>
                              </>
                            )}
                          </button>
                        )}

                        {/* Các nhóm ôn tập rơi vào khung buổi này */}
                        {cellGroups.map(({ group, slot }) => (
                          <button
                            key={group.id}
                            type="button"
                            onClick={() => onOpenGroup && onOpenGroup(group)}
                            title={`${group.name} (${coursesById[group.course_id]?.code || ''}) · ${group.schedule_text}`}
                            className={`w-full text-left px-2 py-1.5 rounded-lg border text-[10.5px] transition cursor-pointer ${
                              hasCellConflict
                                ? 'bg-white border-red-400 text-red-800 hover:bg-red-50'
                                : 'bg-[#e8f2fc] border-[#b6d4f4] text-[#004494] hover:bg-[#d8eafa]'
                            }`}
                          >
                            <div className="font-bold truncate flex items-center gap-1">
                              <Users className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                {group.group_code || coursesById[group.course_id]?.code || 'Nhóm'}
                              </span>
                            </div>
                            <div className="font-mono text-[10px] opacity-85 truncate">
                              {slot.startTime && slot.endTime
                                ? `${slot.startTime}–${slot.endTime}`
                                : group.schedule_text}
                            </div>
                          </button>
                        ))}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Khung chỉnh chi tiết Giờ / Phòng / Ghi chú ngay bên dưới lưới khi bấm vào ô Bận */}
      {editingCell && (
        <form
          onSubmit={handleSaveDetail}
          className="mt-4 p-4 rounded-xl border border-[#b6d4f4] bg-[#f5f9fe] space-y-3 animate-fade-in"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#004494] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#0f6cbf]" />
              Chi tiết lịch bận: {getWeekdayLabel(editingCell.day_of_week)} · Buổi {editingCell.session_period}
            </div>
            <button
              type="button"
              onClick={() => setEditingCell(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Bắt đầu</label>
              <input
                type="time"
                required
                value={detailForm.start_time}
                onChange={(e) => setDetailForm({ ...detailForm, start_time: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kết thúc</label>
              <input
                type="time"
                required
                value={detailForm.end_time}
                onChange={(e) => setDetailForm({ ...detailForm, end_time: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Phòng học / Địa điểm</label>
              <input
                type="text"
                placeholder="VD: C33, F204..."
                value={detailForm.room}
                onChange={(e) => setDetailForm({ ...detailForm, room: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>

            <div className="sm:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Ghi chú môn / Tiết học</label>
              <input
                type="text"
                placeholder="VD: Thực hành Cơ sở lập trình (Tiết 1–3)"
                value={detailForm.note}
                onChange={(e) => setDetailForm({ ...detailForm, note: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {editingCell.existing ? (
              <button
                type="button"
                onClick={() => handleRemoveBusy(editingCell.existing)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa lịch bận này
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={Boolean(savingKey)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Lưu chi tiết
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Chú thích màu sắc dưới lưới */}
      <div className="mt-3.5 flex flex-wrap items-center gap-4 text-[11.5px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-100 border border-amber-400" />
          Lịch bận cá nhân
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#e8f2fc] border border-[#0f6cbf]" />
          Lịch nhóm ôn tập
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-red-100 border border-red-500" />
          Xung đột trùng giờ
        </span>
      </div>
    </section>
  )
}