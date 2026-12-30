export const MIN_GROUPS_PER_STUDENT = 1
export const MAX_GROUPS_PER_STUDENT = 20

export const REPORT_TARGET_LABELS = {
  group: 'Nhóm học',
  message: 'Tin nhắn',
  resource: 'Tài liệu',
  tip: 'Bài chia sẻ',
}

export const AUDIT_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'approval', label: 'Xét duyệt nhóm' },
  { id: 'group', label: 'Quản lý nhóm' },
  { id: 'user', label: 'Phân quyền & Hạn chế' },
  { id: 'report', label: 'Báo cáo vi phạm' },
  { id: 'settings', label: 'Cài đặt' },
]

export const AUDIT_ACTION_META = {
  APPROVE_GROUP: { label: 'Duyệt nhóm', category: 'approval', tone: 'emerald' },
  REJECT_GROUP: { label: 'Từ chối nhóm', category: 'approval', tone: 'red' },
  LOCK_GROUP: { label: 'Tạm khóa nhóm', category: 'group', tone: 'red' },
  UNLOCK_GROUP: { label: 'Mở khóa nhóm', category: 'group', tone: 'emerald' },
  CHANGE_GROUP_LEADER: { label: 'Đổi trưởng nhóm', category: 'group', tone: 'indigo' },
  CREATE_OFFICIAL_GROUP: { label: 'Lập nhóm chính thức', category: 'group', tone: 'indigo' },
  SET_OFFICIAL_GROUP: { label: 'Gắn chính thức', category: 'group', tone: 'indigo' },
  UNSET_OFFICIAL_GROUP: { label: 'Gỡ chính thức', category: 'group', tone: 'slate' },
  DELETE_GROUP: { label: 'Xóa nhóm', category: 'group', tone: 'red' },
  CLOSE_GROUP: { label: 'Đóng nhóm', category: 'group', tone: 'amber' },
  GRANT_ROLE: { label: 'Cấp quyền', category: 'user', tone: 'indigo' },
  REVOKE_ROLE: { label: 'Thu hồi quyền', category: 'user', tone: 'amber' },
  RESTRICT_USER: { label: 'Khóa tạo nhóm', category: 'user', tone: 'red' },
  UNRESTRICT_USER: { label: 'Mở tạo nhóm', category: 'user', tone: 'emerald' },
  RESOLVE_REPORT: { label: 'Xử lý báo cáo', category: 'report', tone: 'emerald' },
  DISMISS_REPORT: { label: 'Bỏ qua báo cáo', category: 'report', tone: 'slate' },
  WARN_USER: { label: 'Gửi cảnh cáo', category: 'report', tone: 'amber' },
  DELETE_REPORTED_CONTENT: { label: 'Xóa nội dung vi phạm', category: 'report', tone: 'red' },
  UPDATE_SETTINGS: { label: 'Cập nhật quy tắc', category: 'settings', tone: 'blue' },
}

function pad2(num) {
  return String(num).padStart(2, '0')
}

function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function startOfWeekMonday(date) {
  const d = startOfDay(date)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

function startOfMonth(date) {
  const d = startOfDay(date)
  d.setDate(1)
  return d
}

function formatDayKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function formatMonthKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

/**
 * Xây dựng chuỗi tăng trưởng nhóm theo ngày (14 ngày), tuần (8 tuần, Thứ 2 -> CN) hoặc tháng (6 tháng).
 * Mặc định loại trừ các đề xuất đã bị từ chối (approval_status === 'REJECTED').
 */
export function buildGroupGrowthSeries(groups = [], granularity = 'day', now = new Date()) {
  const safeNow = now instanceof Date ? new Date(now) : new Date(now)
  const mode = granularity === 'week' || granularity === 'month' ? granularity : 'day'

  const validDates = (groups || [])
    .filter((g) => g && g.created_at && (g.approval_status || 'APPROVED') !== 'REJECTED')
    .map((g) => new Date(g.created_at))
    .filter((d) => !Number.isNaN(d.getTime()))

  const buckets = []
  let windowStart

  if (mode === 'day') {
    const today = startOfDay(safeNow)
    windowStart = new Date(today)
    windowStart.setDate(windowStart.getDate() - 13)
    for (let i = 0; i < 14; i++) {
      const d = new Date(windowStart)
      d.setDate(windowStart.getDate() + i)
      const label = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`
      buckets.push({
        key: formatDayKey(d),
        label,
        fullLabel: `${label}/${d.getFullYear()}`,
        created: 0,
        cumulative: 0,
      })
    }
  } else if (mode === 'week') {
    const currentWeek = startOfWeekMonday(safeNow)
    windowStart = new Date(currentWeek)
    windowStart.setDate(windowStart.getDate() - 7 * 7)
    for (let i = 0; i < 8; i++) {
      const start = new Date(windowStart)
      start.setDate(windowStart.getDate() + i * 7)
      const end = new Date(start)
      end.setDate(start.getDate() + 6)
      const startShort = `${pad2(start.getDate())}/${pad2(start.getMonth() + 1)}`
      const endShort = `${pad2(end.getDate())}/${pad2(end.getMonth() + 1)}`
      buckets.push({
        key: formatDayKey(start),
        label: startShort,
        fullLabel: `${startShort} – ${endShort}/${end.getFullYear()}`,
        created: 0,
        cumulative: 0,
      })
    }
  } else {
    const currentMonth = startOfMonth(safeNow)
    windowStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 5, 1)
    for (let i = 0; i < 6; i++) {
      const d = new Date(windowStart.getFullYear(), windowStart.getMonth() + i, 1)
      buckets.push({
        key: formatMonthKey(d),
        label: `T${d.getMonth() + 1}`,
        fullLabel: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`,
        created: 0,
        cumulative: 0,
      })
    }
  }

  const bucketByKey = Object.fromEntries(buckets.map((b) => [b.key, b]))
  let totalBeforeWindow = 0

  for (const dt of validDates) {
    if (dt < windowStart) {
      totalBeforeWindow += 1
      continue
    }

    let key
    if (mode === 'day') {
      key = formatDayKey(startOfDay(dt))
    } else if (mode === 'week') {
      key = formatDayKey(startOfWeekMonday(dt))
    } else {
      key = formatMonthKey(startOfMonth(dt))
    }

    if (bucketByKey[key]) {
      bucketByKey[key].created += 1
    }
  }

  let running = totalBeforeWindow
  let maxCreated = 0
  for (const b of buckets) {
    running += b.created
    b.cumulative = running
    if (b.created > maxCreated) maxCreated = b.created
  }

  return {
    buckets,
    maxCreated,
    maxCumulative: running,
    totalBeforeWindow,
  }
}

/**
 * Thống kê nhóm làm trưởng, đề xuất bị từ chối, nhóm tham gia, chờ duyệt và số môn đăng ký theo từng user_id.
 */
export function buildUserGroupStats(
  profiles = [],
  groups = [],
  members = [],
  enrollments = []
) {
  const stats = {}
  const ensure = (uid) => {
    if (!uid) return null
    if (!stats[uid]) {
      stats[uid] = {
        ledGroups: [],
        rejectedGroups: [],
        joinedMemberships: [],
        pendingMemberships: [],
        enrolledCount: 0,
      }
    }
    return stats[uid]
  }

  for (const p of profiles || []) {
    if (p?.id) ensure(p.id)
  }

  for (const g of groups || []) {
    if (!g?.creator_id) continue
    const entry = ensure(g.creator_id)
    if ((g.approval_status || 'APPROVED') === 'REJECTED') {
      entry.rejectedGroups.push(g)
    } else {
      entry.ledGroups.push(g)
    }
  }

  for (const m of members || []) {
    if (!m?.user_id) continue
    const entry = ensure(m.user_id)
    if ((m.status || 'ACCEPTED') === 'PENDING') {
      entry.pendingMemberships.push(m)
    } else {
      entry.joinedMemberships.push(m)
    }
  }

  for (const e of enrollments || []) {
    if (!e?.user_id) continue
    ensure(e.user_id).enrolledCount += 1
  }

  return stats
}

/**
 * Kiểm tra & chuẩn hóa cấu hình quy tắc hệ thống (khớp CHECK max_groups_per_student between 1 and 20).
 */
export function validateSystemSettings({ maxGroupsPerStudent, bannedKeywords = [] }) {
  const num = Number(maxGroupsPerStudent)
  if (!Number.isInteger(num) || num < MIN_GROUPS_PER_STUDENT || num > MAX_GROUPS_PER_STUDENT) {
    return {
      valid: false,
      error: `Giới hạn số nhóm tối đa mỗi sinh viên phải là số nguyên từ ${MIN_GROUPS_PER_STUDENT} đến ${MAX_GROUPS_PER_STUDENT}.`,
      value: null,
    }
  }

  const seen = new Set()
  const normalizedKeywords = []
  const rawList = Array.isArray(bannedKeywords) ? bannedKeywords : []
  for (const item of rawList) {
    const clean = String(item ?? '').trim()
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    normalizedKeywords.push(clean)
  }

  return {
    valid: true,
    error: '',
    value: {
      max_groups_per_student: num,
      banned_keywords: normalizedKeywords,
    },
  }
}
