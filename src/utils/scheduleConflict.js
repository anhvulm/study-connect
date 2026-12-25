export const WEEKDAYS = [
  { value: 2, short: 'T2', label: 'Thứ 2' },
  { value: 3, short: 'T3', label: 'Thứ 3' },
  { value: 4, short: 'T4', label: 'Thứ 4' },
  { value: 5, short: 'T5', label: 'Thứ 5' },
  { value: 6, short: 'T6', label: 'Thứ 6' },
  { value: 7, short: 'T7', label: 'Thứ 7' },
  { value: 8, short: 'CN', label: 'Chủ nhật' },
]

export const SESSION_PERIODS = [
  { key: 'Sáng', label: 'Sáng', rangeLabel: '07:30 – 11:30', defaultStart: '07:30', defaultEnd: '11:30', minStart: 360, minEnd: 720 },
  { key: 'Chiều', label: 'Chiều', rangeLabel: '13:00 – 17:00', defaultStart: '13:00', defaultEnd: '17:00', minStart: 720, minEnd: 1080 },
  { key: 'Tối', label: 'Tối', rangeLabel: '18:30 – 21:30', defaultStart: '18:30', defaultEnd: '21:30', minStart: 1080, minEnd: 1439 },
]

export function getWeekdayLabel(dow) {
  return WEEKDAYS.find((d) => d.value === Number(dow))?.label || `Thứ ${dow}`
}

export function getPeriodMeta(periodKey) {
  return SESSION_PERIODS.find((p) => p.key === periodKey) || SESSION_PERIODS[0]
}

export function timeToMinutes(timeStr) {
  if (!timeStr) return null
  const match = String(timeStr).trim().match(/^(\d{1,2})\s*[:h]\s*(\d{2})?$/i)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2] || 0)
  if (h < 0 || h > 23 || m < 0 || m > 59) return null
  return h * 60 + m
}

export function minutesToTime(totalMin) {
  if (totalMin == null) return ''
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)))
  const h = String(Math.floor(clamped / 60)).padStart(2, '0')
  const m = String(clamped % 60).padStart(2, '0')
  return `${h}:${m}`
}

export function rangesOverlap(startA, endA, startB, endB) {
  if (startA == null || endA == null || startB == null || endB == null) return false
  return startA < endB && startB < endA
}

export function detectPeriodsForRange(startMin, endMin) {
  if (startMin == null || endMin == null) return []
  return SESSION_PERIODS.filter((p) => rangesOverlap(startMin, endMin, p.minStart, p.minEnd)).map((p) => p.key)
}

export function extractDaysFromText(text) {
  if (!text) return []
  const lower = String(text).toLowerCase()
  const days = []
  if (/(thứ\s*2|\bt2\b)/i.test(lower)) days.push(2)
  if (/(thứ\s*3|\bt3\b)/i.test(lower)) days.push(3)
  if (/(thứ\s*4|\bt4\b)/i.test(lower)) days.push(4)
  if (/(thứ\s*5|\bt5\b)/i.test(lower)) days.push(5)
  if (/(thứ\s*6|\bt6\b)/i.test(lower)) days.push(6)
  if (/(thứ\s*7|\bt7\b)/i.test(lower)) days.push(7)
  if (/(chủ\s*nhật|\bcn\b)/i.test(lower)) days.push(8)
  return days
}

// Chuyển đối tượng study_group hoặc chuỗi lịch ("Thứ 2, 19:00 - 21:00") thành danh sách khung giờ chuẩn
export function parseScheduleSlots(target) {
  if (!target) return []

  const isString = typeof target === 'string'
  const text = isString ? target : target.schedule_text || ''
  const textDays = extractDaysFromText(text)
  const explicitDow = !isString && target.day_of_week ? Number(target.day_of_week) : null

  const days = textDays.length > 0 ? textDays : explicitDow ? [explicitDow] : []
  if (days.length === 0) return []

  let startMin = !isString ? timeToMinutes(target.start_time) : null
  let endMin = !isString ? timeToMinutes(target.end_time) : null

  if (startMin == null || endMin == null) {
    const rangeMatch = text.match(/(\d{1,2})\s*[:h]\s*(\d{2})?\s*[-–đến]+\s*(\d{1,2})\s*[:h]\s*(\d{2})?/i)
    if (rangeMatch) {
      startMin = Number(rangeMatch[1]) * 60 + Number(rangeMatch[2] || 0)
      endMin = Number(rangeMatch[3]) * 60 + Number(rangeMatch[4] || 0)
    } else {
      const lower = text.toLowerCase()
      if (lower.includes('sáng')) {
        startMin = timeToMinutes('07:30')
        endMin = timeToMinutes('11:30')
      } else if (lower.includes('chiều')) {
        startMin = timeToMinutes('13:00')
        endMin = timeToMinutes('17:00')
      } else if (lower.includes('tối')) {
        startMin = timeToMinutes('18:30')
        endMin = timeToMinutes('21:30')
      }
    }
  }

  // Fallback hợp lý nếu có giờ bắt đầu nhưng thiếu giờ kết thúc
  if (startMin != null && (endMin == null || endMin <= startMin)) {
    endMin = Math.min(23 * 60 + 59, startMin + 120)
  }

  const periods = detectPeriodsForRange(startMin, endMin)

  return days.map((dow) => ({
    day_of_week: dow,
    startMin,
    endMin,
    startTime: startMin != null ? minutesToTime(startMin) : '',
    endTime: endMin != null ? minutesToTime(endMin) : '',
    periods,
  }))
}

/**
 * Đối chiếu xung đột của một nhóm / khung giờ dự kiến với:
 * 1) Lịch bận cá nhân (user_busy_schedules)
 * 2) Các nhóm ôn tập người dùng đã tham gia (myGroups)
 */
export function checkScheduleConflicts(target, busySchedules = [], myGroups = [], excludeGroupId = null) {
  const slots = parseScheduleSlots(target)
  if (slots.length === 0) {
    return { hasConflict: false, busyConflicts: [], groupConflicts: [] }
  }

  const busyConflicts = []
  const seenBusy = new Set()

  slots.forEach((slot) => {
    busySchedules.forEach((busy) => {
      if (Number(busy.day_of_week) !== slot.day_of_week) return

      const meta = getPeriodMeta(busy.session_period)
      const bStart = timeToMinutes(busy.start_time) ?? timeToMinutes(meta.defaultStart)
      const bEnd = timeToMinutes(busy.end_time) ?? timeToMinutes(meta.defaultEnd)

      const overlap =
        slot.startMin != null && slot.endMin != null
          ? rangesOverlap(slot.startMin, slot.endMin, bStart, bEnd)
          : slot.periods.includes(busy.session_period)

      if (overlap && !seenBusy.has(busy.id || `${busy.day_of_week}-${busy.session_period}`)) {
        seenBusy.add(busy.id || `${busy.day_of_week}-${busy.session_period}`)
        const timeRange = `${busy.start_time || meta.defaultStart}–${busy.end_time || meta.defaultEnd}`
        const roomPart = busy.room ? ` · Phòng ${busy.room}` : ''
        busyConflicts.push({
          busy,
          day_of_week: slot.day_of_week,
          period: busy.session_period,
          message: `${getWeekdayLabel(slot.day_of_week)} (${busy.session_period} ${timeRange}${roomPart})`,
        })
      }
    })
  })

  const groupConflicts = []
  const seenGroup = new Set()

  myGroups.forEach((grp) => {
    if (!grp || grp.id === excludeGroupId) return
    const gSlots = parseScheduleSlots(grp)
    const conflicted = slots.some((slot) =>
      gSlots.some(
        (gSlot) =>
          slot.day_of_week === gSlot.day_of_week &&
          rangesOverlap(slot.startMin, slot.endMin, gSlot.startMin, gSlot.endMin)
      )
    )
    if (conflicted && !seenGroup.has(grp.id)) {
      seenGroup.add(grp.id)
      groupConflicts.push({
        group: grp,
        message: `${grp.group_code ? `[${grp.group_code}] ` : ''}${grp.name} (${grp.schedule_text})`,
      })
    }
  })

  return {
    hasConflict: busyConflicts.length > 0 || groupConflicts.length > 0,
    busyConflicts,
    groupConflicts,
  }
}

const GCAL_DAY_MAP = {
  2: { jsDay: 1, rrule: 'MO' },
  3: { jsDay: 2, rrule: 'TU' },
  4: { jsDay: 3, rrule: 'WE' },
  5: { jsDay: 4, rrule: 'TH' },
  6: { jsDay: 5, rrule: 'FR' },
  7: { jsDay: 6, rrule: 'SA' },
  8: { jsDay: 0, rrule: 'SU' },
}

function formatGCalDateTime(dateObj, minutesOfDay) {
  const y = dateObj.getFullYear()
  const mo = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  const h = String(Math.floor(minutesOfDay / 60)).padStart(2, '0')
  const mi = String(minutesOfDay % 60).padStart(2, '0')
  return `${y}${mo}${d}T${h}${mi}00`
}

/**
 * Tạo liên kết Google Calendar đầy đủ dates (ngày học kế tiếp theo giờ VN) và recur RRULE hàng tuần
 */
export function buildGoogleCalendarUrl(group, course) {
  const slots = parseScheduleSlots(group)
  const title = `[Study Connect] ${group?.name || 'Nhóm ôn tập'}${course?.code ? ` (${course.code})` : ''}`
  const details = [
    course?.name ? `Môn học: ${course.name}` : '',
    group?.schedule_text ? `Lịch học nhóm: ${group.schedule_text}` : '',
    group?.goal ? `Mục tiêu: ${group.goal}` : '',
    group?.description ? `Mô tả: ${group.description}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    details,
    location: group?.meeting_link || group?.format || '',
    ctz: 'Asia/Ho_Chi_Minh',
  })

  if (slots.length > 0) {
    const startMin = slots[0].startMin ?? 19 * 60
    const endMin = slots[0].endMin != null && slots[0].endMin > startMin ? slots[0].endMin : startMin + 120

    const byDays = Array.from(
      new Set(slots.map((s) => GCAL_DAY_MAP[s.day_of_week]?.rrule).filter(Boolean))
    )
    const jsDays = new Set(
      slots.map((s) => GCAL_DAY_MAP[s.day_of_week]?.jsDay).filter((d) => d !== undefined)
    )

    const now = new Date()
    let targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    for (let offset = 0; offset < 7; offset += 1) {
      const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
      if (!jsDays.has(candidate.getDay())) continue
      const candidateEndMinutes = now.getHours() * 60 + now.getMinutes()
      if (offset === 0 && candidateEndMinutes >= endMin) continue
      targetDate = candidate
      break
    }

    const startStr = formatGCalDateTime(targetDate, startMin)
    const endStr = formatGCalDateTime(targetDate, endMin)
    params.set('dates', `${startStr}/${endStr}`)
    if (byDays.length > 0) {
      params.set('recur', `RRULE:FREQ=WEEKLY;BYDAY=${byDays.join(',')}`)
    }
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}