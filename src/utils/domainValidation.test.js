import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_RESOURCE_FILE_BYTES,
  validateGroupCapacity,
  countGroupStudents,
  canStudentJoinGroup,
  validateGroupProposal,
  parseHcmusStudentEmail,
  isAllowedLoginEmail,
  shouldResourceBePublic,
  isAbsentDanger,
  validateResourceFileSize,
} from './domainValidation.js'

describe('group capacity boundary value analysis (2..80)', () => {
  it('rejects boundary values below 2 and above 80', () => {
    assert.equal(validateGroupCapacity(1).valid, false)
    assert.equal(validateGroupCapacity(0).valid, false)
    assert.equal(validateGroupCapacity(-5).valid, false)
    assert.equal(validateGroupCapacity(81).valid, false)
    assert.equal(validateGroupCapacity(80.5).valid, false)
    assert.equal(validateGroupCapacity('abc').valid, false)
  })

  it('accepts valid boundary values 2, 80, and interior values', () => {
    assert.deepEqual(validateGroupCapacity(2), { valid: true, value: 2 })
    assert.deepEqual(validateGroupCapacity(8), { valid: true, value: 8 })
    assert.deepEqual(validateGroupCapacity(80), { valid: true, value: 80 })
  })

  it('excludes mentors from student capacity count', () => {
    const members = [
      { user_id: 'u1', role: 'leader', status: 'ACCEPTED' },
      { user_id: 'u2', role: 'member', status: 'ACCEPTED' },
      { user_id: 'm1', role: 'mentor', status: 'ACCEPTED' },
      { user_id: 'm2', role: 'mentor', status: 'ACCEPTED' },
    ]
    assert.equal(countGroupStudents(members), 2)
  })

  it('enforces enrollment, group status, approval status, lock, duplicate membership, and capacity on join', () => {
    const fullMembers = [
      { user_id: 'u1', role: 'leader' },
      { user_id: 'u2', role: 'member' },
    ]

    assert.equal(
      canStudentJoinGroup({
        members: fullMembers,
        maxMembers: 2,
        isEnrolled: true,
        alreadyMember: true,
      }).allowed,
      false
    )

    assert.equal(
      canStudentJoinGroup({
        members: [],
        maxMembers: 5,
        isEnrolled: false,
      }).allowed,
      false
    )

    assert.equal(
      canStudentJoinGroup({
        members: fullMembers,
        maxMembers: 2,
        isEnrolled: true,
      }).allowed,
      false
    )

    // Group waiting for admin/mod approval blocks joining
    assert.equal(
      canStudentJoinGroup({
        members: [{ user_id: 'u1', role: 'leader' }],
        maxMembers: 10,
        approvalStatus: 'PENDING',
        isEnrolled: true,
      }).allowed,
      false
    )

    // Locked group blocks joining
    assert.equal(
      canStudentJoinGroup({
        members: [{ user_id: 'u1', role: 'leader' }],
        maxMembers: 10,
        isLocked: true,
        isEnrolled: true,
      }).allowed,
      false
    )

    // Mentor can still support a group even when student slots are full
    assert.equal(
      canStudentJoinGroup({
        members: fullMembers,
        maxMembers: 2,
        status: 'Tạm đóng tuyển',
        isEnrolled: true,
        isMentorJoining: true,
      }).allowed,
      true
    )

    // Student blocked when group is closed
    assert.equal(
      canStudentJoinGroup({
        members: [{ user_id: 'u1', role: 'leader' }],
        maxMembers: 10,
        status: 'Tạm đóng tuyển',
        isEnrolled: true,
      }).allowed,
      false
    )

    // Group with requiresMemberApproval flags pendingApproval for students
    assert.deepEqual(
      canStudentJoinGroup({
        members: [{ user_id: 'u1', role: 'leader' }],
        maxMembers: 10,
        requiresMemberApproval: true,
        isEnrolled: true,
      }),
      { allowed: true, pendingApproval: true, reason: '' }
    )
  })
})

describe('group proposal guardrails', () => {
  it('blocks restricted accounts, banned keywords, and excessive group count for students', () => {
    assert.equal(
      validateGroupProposal({
        name: 'Nhóm ôn Giải tích',
        canCreateGroup: false,
        createBanReason: 'Spam 5 nhóm',
      }).valid,
      false
    )

    assert.equal(
      validateGroupProposal({
        name: 'Nhóm THI HỘ cuối kỳ',
        bannedKeywords: ['thi hộ', 'học thuê'],
      }).valid,
      false
    )

    assert.equal(
      validateGroupProposal({
        name: 'Nhóm ôn đại số',
        currentLedCount: 3,
        maxGroupsPerStudent: 3,
      }).valid,
      false
    )

    // Moderator bypasses group count limit, but is still blocked by banned keywords or account restriction
    assert.equal(
      validateGroupProposal({
        name: 'Nhóm ôn Giải tích',
        currentLedCount: 10,
        maxGroupsPerStudent: 3,
        canCreateGroup: true,
        isPrivileged: true,
        isAdmin: false,
      }).valid,
      true
    )

    assert.equal(
      validateGroupProposal({
        name: 'Nhóm thi hộ cuối kỳ',
        bannedKeywords: ['thi hộ'],
        currentLedCount: 10,
        maxGroupsPerStudent: 3,
        isPrivileged: true,
        isAdmin: false,
      }).valid,
      false
    )

    assert.equal(
      validateGroupProposal({
        name: 'Nhóm ôn Giải tích',
        canCreateGroup: false,
        createBanReason: 'Spam nhóm',
        isPrivileged: true,
        isAdmin: false,
      }).valid,
      false
    )

    // Admin bypasses group count limit, banned keywords, and account restriction
    assert.equal(
      validateGroupProposal({
        name: 'Nhóm chính thức Khoa',
        bannedKeywords: ['thi hộ'],
        description: 'Cảnh báo không thi hộ',
        currentLedCount: 10,
        maxGroupsPerStudent: 3,
        canCreateGroup: false,
        isPrivileged: true,
        isAdmin: true,
      }).valid,
      true
    )
  })
})

describe('HCMUS identity & email validation', () => {
  it('parses valid 8-digit and 10-digit student emails into 8-digit MSSV', () => {
    assert.deepEqual(parseHcmusStudentEmail('26000001@student.hcmus.edu.vn'), {
      valid: true,
      mssv: '26000001',
      cccdTail: '',
    })
    assert.deepEqual(parseHcmusStudentEmail('2612048099@student.hcmus.edu.vn'), {
      valid: true,
      mssv: '26120480',
      cccdTail: '99',
    })
  })

  it('rejects personal emails and malformed student emails on registration', () => {
    assert.equal(parseHcmusStudentEmail('student@gmail.com').valid, false)
    assert.equal(parseHcmusStudentEmail('2612048@student.hcmus.edu.vn').valid, false) // 7 digits
    assert.equal(parseHcmusStudentEmail('261204801@student.hcmus.edu.vn').valid, false) // 9 digits
    assert.equal(parseHcmusStudentEmail('26120480123@student.hcmus.edu.vn').valid, false) // 11 digits
    assert.equal(parseHcmusStudentEmail('240101@student.hcmus.edu.vn').valid, false) // 6 digits
  })

  it('allows 8-digit, 10-digit student emails and legacy 6-digit demo accounts on login', () => {
    assert.equal(isAllowedLoginEmail('26000001@student.hcmus.edu.vn'), true)
    assert.equal(isAllowedLoginEmail('2612048099@student.hcmus.edu.vn'), true)
    assert.equal(isAllowedLoginEmail('240101@student.hcmus.edu.vn'), true)
    assert.equal(isAllowedLoginEmail('someone@gmail.com'), false)
  })
})

describe('resource public threshold (60%), attendance danger (>2), and file size (15 MB)', () => {
  it('triggers public status at exactly 60% and above', () => {
    assert.equal(shouldResourceBePublic(2, 5), false) // 40%
    assert.equal(shouldResourceBePublic(3, 5), true) // 60%
    assert.equal(shouldResourceBePublic(1, 2), false) // 50%
    assert.equal(shouldResourceBePublic(2, 3), true) // 66.7%
    assert.equal(shouldResourceBePublic(0, 0), false)
  })

  it('flags attendance danger strictly when ABSENT > 2', () => {
    assert.equal(isAbsentDanger(0), false)
    assert.equal(isAbsentDanger(2), false)
    assert.equal(isAbsentDanger(3), true)
  })

  it('validates storage upload size boundary at 15 MB', () => {
    assert.equal(validateResourceFileSize(0).valid, false)
    assert.equal(validateResourceFileSize(1024).valid, true)
    assert.equal(validateResourceFileSize(MAX_RESOURCE_FILE_BYTES).valid, true)
    assert.equal(validateResourceFileSize(MAX_RESOURCE_FILE_BYTES + 1).valid, false)
  })
})
