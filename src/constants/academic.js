export const COHORTS = ['K26', 'K25', 'K24', 'K23', 'K22']
export const SENIOR_COHORTS = ['K24', 'K23', 'K22']

export const SYSTEM_ROLES = {
  STUDENT: 'student',
  MODERATOR: 'moderator',
  ADMIN: 'admin',
}

export const HCMUS_FACULTIES = [
  {
    faculty: 'Khoa Công nghệ Thông tin',
    majors: [
      'Nhóm ngành Máy tính và Công nghệ thông tin',
      'Công nghệ thông tin',
      'Khoa học máy tính',
      'Trí tuệ nhân tạo',
    ],
  },
  {
    faculty: 'Khoa Toán - Tin học',
    majors: ['Toán học', 'Toán - Tin', 'Toán ứng dụng', 'Khoa học dữ liệu'],
  },
  {
    faculty: 'Khoa Vật lý - Vật lý Kỹ thuật',
    majors: ['Vật lý học', 'Vật lý kỹ thuật', 'Công nghệ bán dẫn', 'Hải dương học'],
  },
  {
    faculty: 'Khoa Điện tử - Viễn thông',
    majors: ['Kỹ thuật điện tử - viễn thông', 'Thiết kế vi mạch'],
  },
  {
    faculty: 'Khoa Hóa học',
    majors: ['Hóa học', 'Công nghệ kỹ thuật hóa học'],
  },
  {
    faculty: 'Khoa Sinh học - Công nghệ Sinh học',
    majors: ['Sinh học', 'Công nghệ sinh học'],
  },
  {
    faculty: 'Khoa Môi trường',
    majors: ['Khoa học môi trường', 'Công nghệ kỹ thuật môi trường', 'Quản lý tài nguyên và môi trường'],
  },
  {
    faculty: 'Khoa Địa chất',
    majors: ['Địa chất học'],
  },
  {
    faculty: 'Khoa Khoa học và Công nghệ Vật liệu',
    majors: ['Khoa học vật liệu', 'Công nghệ vật liệu'],
  },
]

export const HCMUS_MAJORS = HCMUS_FACULTIES.flatMap((group) => group.majors)

// Giữ alias tương thích ngược với các component hiện tại
export const FIT_MAJORS = HCMUS_MAJORS

export const HCMUS_SPECIALIZATIONS = [
  'Công nghệ Phần mềm',
  'Hệ thống Thông tin',
  'Khoa học Máy tính',
  'Công nghệ Tri thức',
  'Thị giác Máy tính',
  'Mạng máy tính & Viễn thông',
  'An toàn Thông tin',
  'Khoa học Dữ liệu',
  'Giải tích',
  'Đại số',
  'Tối ưu và Hệ thống',
  'Vật lý Hạt nhân',
  'Vật lý Điện tử',
  'Hóa Hữu cơ',
  'Hóa Phân tích',
  'Hóa Dược',
  'Di truyền',
  'Vi sinh - Sinh hóa',
]

export const FIT_SPECIALIZATIONS = HCMUS_SPECIALIZATIONS

export function isAdminProfile(profile) {
  return profile?.system_role === SYSTEM_ROLES.ADMIN
}

export function isModeratorOrAdminProfile(profile) {
  return (
    profile?.system_role === SYSTEM_ROLES.ADMIN ||
    profile?.system_role === SYSTEM_ROLES.MODERATOR
  )
}

export function getSystemRoleLabel(profile) {
  if (profile?.system_role === SYSTEM_ROLES.ADMIN) return 'Quản trị viên'
  if (profile?.system_role === SYSTEM_ROLES.MODERATOR) {
    return profile?.is_senior ? 'Kiểm duyệt · Mentor' : 'Người kiểm duyệt'
  }
  if (profile?.is_senior) return 'Mentor'
  return 'Sinh viên'
}

export function splitMajorAndSpec(rawMajor = '') {
  const str = String(rawMajor || '').trim()
  const marker = ' · CN: '
  const idx = str.indexOf(marker)
  if (idx === -1) {
    return { major: str || HCMUS_MAJORS[0], specialization: '' }
  }
  return {
    major: str.slice(0, idx).trim() || HCMUS_MAJORS[0],
    specialization: str.slice(idx + marker.length).trim(),
  }
}

export function combineMajorAndSpec(major, specialization, cohort) {
  const cleanMajor = (major || HCMUS_MAJORS[0]).trim()
  const cleanSpec = (specialization || '').trim()
  if (SENIOR_COHORTS.includes(cohort) && cleanSpec) {
    return `${cleanMajor} · CN: ${cleanSpec}`
  }
  return cleanMajor
}
