export const COHORTS = ['K26', 'K25', 'K24', 'K23', 'K22']
export const SENIOR_COHORTS = ['K24', 'K23', 'K22']

export const FIT_MAJORS = [
  'Nhóm ngành Máy tính và Công nghệ thông tin',
  'Công nghệ thông tin',
  'Khoa học máy tính',
  'Trí tuệ nhân tạo',
]

export const FIT_SPECIALIZATIONS = [
  'Công nghệ Phần mềm',
  'Hệ thống Thông tin',
  'Khoa học Máy tính',
  'Công nghệ Tri thức',
  'Thị giác Máy tính',
  'Mạng máy tính & Viễn thông',
  'An toàn Thông tin',
  'Khoa học Dữ liệu',
]

export function splitMajorAndSpec(rawMajor = '') {
  const str = String(rawMajor || '').trim()
  const marker = ' · CN: '
  const idx = str.indexOf(marker)
  if (idx === -1) {
    return { major: str || FIT_MAJORS[0], specialization: '' }
  }
  return {
    major: str.slice(0, idx).trim() || FIT_MAJORS[0],
    specialization: str.slice(idx + marker.length).trim(),
  }
}

export function combineMajorAndSpec(major, specialization, cohort) {
  const cleanMajor = (major || FIT_MAJORS[0]).trim()
  const cleanSpec = (specialization || '').trim()
  if (SENIOR_COHORTS.includes(cohort) && cleanSpec) {
    return `${cleanMajor} · CN: ${cleanSpec}`
  }
  return cleanMajor
}
