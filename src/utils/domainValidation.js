export const MIN_GROUP_MEMBERS = 2
export const MAX_GROUP_MEMBERS = 80
export const MAX_ALLOWED_ABSENT = 2
export const PUBLIC_VOTE_THRESHOLD = 0.6
export const MAX_RESOURCE_FILE_BYTES = 15 * 1024 * 1024

// Chấp nhận cả chuẩn email 8 số (khóa cũ / 20 tài khoản Demo 26000001..26000020)
// lẫn 10 số (8 số MSSV + 2 số cuối CCCD cho khóa mới)
export const STUDENT_EMAIL_REGEX = /^(\d{8})(\d{2})?@student\.hcmus\.edu\.vn$/i
// Giữ tương thích ngược cho tài khoản Demo 6 số cũ (chỉ cho phép ở bước Đăng nhập)
export const DEMO_EMAIL_REGEX = /^(\d{6})@student\.hcmus\.edu\.vn$/i

export const VALID_GROUP_STATUSES = ['Đang mở', 'Tạm đóng tuyển', 'Đã kết thúc']
export const VALID_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED']

/**
 * Kiểm tra giá trị biên sức chứa sinh viên của nhóm ôn tập (2..80 SV, không tính Mentor).
 */
export function validateGroupCapacity(rawValue) {
  const num = Number(rawValue)
  if (!Number.isInteger(num)) {
    return { valid: false, error: 'Sức chứa nhóm phải là một số nguyên.' }
  }
  if (num < MIN_GROUP_MEMBERS || num > MAX_GROUP_MEMBERS) {
    return {
      valid: false,
      error: `Sức chứa sinh viên phải nằm trong khoảng từ ${MIN_GROUP_MEMBERS} đến ${MAX_GROUP_MEMBERS}.`,
    }
  }
  return { valid: true, value: num }
}

/**
 * Đếm số sinh viên hợp lệ trong nhóm (tách riêng Mentor khỏi sức chứa).
 */
export function countGroupStudents(members = []) {
  return members.filter(
    (m) => m && m.role !== 'mentor' && (m.status || 'ACCEPTED') === 'ACCEPTED'
  ).length
}

/**
 * Kiểm tra một sinh viên mới có thể tham gia (hoặc gửi yêu cầu vào) nhóm hay không.
 */
export function canStudentJoinGroup({
  members = [],
  maxMembers = 8,
  status = 'Đang mở',
  approvalStatus = 'APPROVED',
  isLocked = false,
  requiresMemberApproval = false,
  isEnrolled = false,
  alreadyMember = false,
  isMentorJoining = false,
}) {
  if (alreadyMember) {
    return { allowed: false, pendingApproval: false, reason: 'Bạn đã là thành viên của nhóm này.' }
  }
  if (approvalStatus !== 'APPROVED') {
    return {
      allowed: false,
      pendingApproval: false,
      reason: 'Nhóm đang chờ xét duyệt, chưa thể tiếp nhận thành viên mới.',
    }
  }
  if (isLocked) {
    return {
      allowed: false,
      pendingApproval: false,
      reason: 'Nhóm hiện đang bị tạm khóa bởi Quản trị viên.',
    }
  }
  if (!isEnrolled) {
    return {
      allowed: false,
      pendingApproval: false,
      reason: 'Cần đăng ký học phần trước khi tham gia nhóm.',
    }
  }
  if (!isMentorJoining && status !== 'Đang mở') {
    return {
      allowed: false,
      pendingApproval: false,
      reason: `Nhóm đang ở trạng thái "${status}", không nhận thêm sinh viên.`,
    }
  }
  if (!isMentorJoining && countGroupStudents(members) >= maxMembers) {
    return {
      allowed: false,
      pendingApproval: false,
      reason: 'Nhóm đã đạt sức chứa sinh viên tối đa.',
    }
  }
  return {
    allowed: true,
    pendingApproval: Boolean(!isMentorJoining && requiresMemberApproval),
    reason: '',
  }
}

/**
 * Kiểm tra điều kiện đề xuất / tạo nhóm học tập mới (khớp DB trigger validate_study_group_insert).
 */
export function validateGroupProposal({
  name = '',
  description = '',
  currentLedCount = 0,
  maxGroupsPerStudent = 3,
  bannedKeywords = [],
  canCreateGroup = true,
  createBanReason = '',
  isPrivileged = false,
  isAdmin = false,
}) {
  if (!canCreateGroup && !isAdmin) {
    const suffix = createBanReason?.trim() ? ` Lý do: ${createBanReason.trim()}` : ''
    return {
      valid: false,
      error: `Tài khoản của bạn đang bị hạn chế quyền tạo nhóm mới.${suffix}`,
    }
  }

  const combinedText = `${name || ''} ${description || ''}`.toLowerCase()
  if (!isAdmin && Array.isArray(bannedKeywords)) {
    for (const rawKw of bannedKeywords) {
      const kw = String(rawKw || '').trim().toLowerCase()
      if (kw && combinedText.includes(kw)) {
        return {
          valid: false,
          error: `Tên hoặc mô tả nhóm chứa từ khóa bị cấm: "${rawKw.trim()}".`,
        }
      }
    }
  }

  if (!isPrivileged && !isAdmin && Number(currentLedCount) >= Number(maxGroupsPerStudent)) {
    return {
      valid: false,
      error: `Mỗi sinh viên chỉ được đề xuất / làm trưởng tối đa ${maxGroupsPerStudent} nhóm đang hoạt động.`,
    }
  }

  return { valid: true, error: '' }
}

/**
 * Kiểm tra email đăng ký chuẩn sinh viên HCMUS (8 số MSSV hoặc 8 số MSSV + 2 số cuối CCCD).
 */
export function parseHcmusStudentEmail(email = '') {
  const trimmed = String(email).trim().toLowerCase()
  const match = trimmed.match(STUDENT_EMAIL_REGEX)
  if (!match) {
    return { valid: false, mssv: '', cccdTail: '' }
  }
  return { valid: true, mssv: match[1], cccdTail: match[2] || '' }
}

/**
 * Kiểm tra định danh đăng nhập hợp lệ (email 8 số / 10 số HCMUS hoặc Demo 6 số cũ).
 */
export function isAllowedLoginEmail(email = '') {
  const trimmed = String(email).trim().toLowerCase()
  return STUDENT_EMAIL_REGEX.test(trimmed) || DEMO_EMAIL_REGEX.test(trimmed)
}

/**
 * Kiểm tra ngưỡng duyệt Public tài liệu nội bộ nhóm (>= 60% tổng thành viên hợp lệ).
 */
export function shouldResourceBePublic(yesVotes, totalAcceptedMembers) {
  if (!Number.isFinite(totalAcceptedMembers) || totalAcceptedMembers <= 0) return false
  if (!Number.isFinite(yesVotes) || yesVotes < 0) return false
  return yesVotes / totalAcceptedMembers >= PUBLIC_VOTE_THRESHOLD
}

/**
 * Cảnh báo đỏ và cho phép mời rời nhóm khi số buổi vắng không phép > 2.
 */
export function isAbsentDanger(absentCount) {
  return Number(absentCount) > MAX_ALLOWED_ABSENT
}

/**
 * Kiểm tra dung lượng tệp tài liệu tải lên Supabase Storage (<= 15 MB).
 */
export function validateResourceFileSize(bytes) {
  const size = Number(bytes)
  if (!Number.isFinite(size) || size <= 0) {
    return { valid: false, error: 'Tệp rỗng hoặc không hợp lệ.' }
  }
  if (size > MAX_RESOURCE_FILE_BYTES) {
    return { valid: false, error: 'Dung lượng tệp vượt quá giới hạn 15 MB.' }
  }
  return { valid: true, error: '' }
}
