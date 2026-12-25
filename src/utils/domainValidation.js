export const MIN_GROUP_MEMBERS = 2
export const MAX_GROUP_MEMBERS = 80
export const MAX_ALLOWED_ABSENT = 2
export const PUBLIC_VOTE_THRESHOLD = 0.6
export const MAX_RESOURCE_FILE_BYTES = 15 * 1024 * 1024

export const STUDENT_EMAIL_REGEX = /^(\d{8})(\d{2})@student\.hcmus\.edu\.vn$/i
export const DEMO_EMAIL_REGEX = /^(\d{6})@student\.hcmus\.edu\.vn$/i

export const VALID_GROUP_STATUSES = ['Đang mở', 'Tạm đóng tuyển', 'Đã kết thúc']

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
 * Kiểm tra một sinh viên mới có thể tham gia nhóm hay không.
 */
export function canStudentJoinGroup({
  members = [],
  maxMembers = 8,
  status = 'Đang mở',
  isEnrolled = false,
  alreadyMember = false,
  isMentorJoining = false,
}) {
  if (alreadyMember) {
    return { allowed: false, reason: 'Bạn đã là thành viên của nhóm này.' }
  }
  if (!isEnrolled) {
    return { allowed: false, reason: 'Cần đăng ký học phần trước khi tham gia nhóm.' }
  }
  if (!isMentorJoining && status !== 'Đang mở') {
    return { allowed: false, reason: `Nhóm đang ở trạng thái "${status}", không nhận thêm sinh viên.` }
  }
  if (!isMentorJoining && countGroupStudents(members) >= maxMembers) {
    return { allowed: false, reason: 'Nhóm đã đạt sức chứa sinh viên tối đa.' }
  }
  return { allowed: true, reason: '' }
}

/**
 * Kiểm tra email đăng ký chuẩn sinh viên FIT · HCMUS (8 số MSSV + 2 số cuối CCCD).
 */
export function parseHcmusStudentEmail(email = '') {
  const trimmed = String(email).trim().toLowerCase()
  const match = trimmed.match(STUDENT_EMAIL_REGEX)
  if (!match) {
    return { valid: false, mssv: '', cccdTail: '' }
  }
  return { valid: true, mssv: match[1], cccdTail: match[2] }
}

/**
 * Kiểm tra định danh đăng nhập hợp lệ (email 10 số mới hoặc tài khoản Demo 6 số).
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
