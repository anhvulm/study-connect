import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildGroupGrowthSeries,
  buildUserGroupStats,
  validateSystemSettings,
} from './adminStats.js'

describe('buildGroupGrowthSeries', () => {
  const now = new Date('2026-12-30T10:00:00+07:00')

  const sampleGroups = [
    { id: 'old', created_at: '2026-12-01T08:00:00+07:00', approval_status: 'APPROVED' },
    { id: 'd1', created_at: '2026-12-19T09:00:00+07:00', approval_status: 'APPROVED' },
    { id: 'd2', created_at: '2026-12-19T15:00:00+07:00', approval_status: 'PENDING' },
    { id: 'd3', created_at: '2026-12-26T20:00:00+07:00', approval_status: 'APPROVED' },
    { id: 'rej', created_at: '2026-12-26T21:00:00+07:00', approval_status: 'REJECTED' },
    { id: 'today', created_at: '2026-12-30T08:30:00+07:00', approval_status: 'APPROVED' },
  ]

  it('computes 14-day series, excludes REJECTED, and preserves cumulative count', () => {
    const res = buildGroupGrowthSeries(sampleGroups, 'day', now)
    assert.equal(res.buckets.length, 14)
    assert.equal(res.totalBeforeWindow, 1)
    assert.equal(res.maxCreated, 2)
    assert.equal(res.maxCumulative, 5)

    const b19 = res.buckets.find((b) => b.key === '2026-12-19')
    assert.equal(b19.created, 2)
    assert.equal(b19.cumulative, 3)

    const b26 = res.buckets.find((b) => b.key === '2026-12-26')
    assert.equal(b26.created, 1)
    assert.equal(b26.cumulative, 4)

    const b30 = res.buckets.find((b) => b.key === '2026-12-30')
    assert.equal(b30.created, 1)
    assert.equal(b30.cumulative, 5)
  })

  it('computes 8-week series starting on Monday', () => {
    const res = buildGroupGrowthSeries(sampleGroups, 'week', now)
    assert.equal(res.buckets.length, 8)
    assert.equal(res.totalBeforeWindow, 0)
    assert.equal(res.maxCumulative, 5)
    const lastBucket = res.buckets[res.buckets.length - 1]
    assert.equal(lastBucket.key, '2026-12-28')
    assert.equal(lastBucket.created, 1)
  })

  it('computes 6-month series accurately', () => {
    const olderGroups = [
      { id: 'very-old', created_at: '2026-05-10T10:00:00+07:00', approval_status: 'APPROVED' },
      ...sampleGroups,
    ]
    const res = buildGroupGrowthSeries(olderGroups, 'month', now)
    assert.equal(res.buckets.length, 6)
    assert.equal(res.totalBeforeWindow, 1)
    const dec = res.buckets.find((b) => b.key === '2026-12')
    assert.equal(dec.created, 5)
    assert.equal(dec.cumulative, 6)
  })
})

describe('buildUserGroupStats', () => {
  it('groups led, rejected, accepted, pending, and enrolled counts per user', () => {
    const profiles = [{ id: 'u1' }, { id: 'u2' }]
    const groups = [
      { id: 'g1', creator_id: 'u1', approval_status: 'APPROVED' },
      { id: 'g2', creator_id: 'u1', approval_status: 'PENDING' },
      { id: 'g3', creator_id: 'u1', approval_status: 'REJECTED' },
    ]
    const members = [
      { user_id: 'u1', group_id: 'g1', role: 'leader', status: 'ACCEPTED' },
      { user_id: 'u2', group_id: 'g1', role: 'member', status: 'ACCEPTED' },
      { user_id: 'u2', group_id: 'g2', role: 'member', status: 'PENDING' },
    ]
    const enrollments = [
      { user_id: 'u1', course_id: 'c1' },
      { user_id: 'u1', course_id: 'c2' },
      { user_id: 'u2', course_id: 'c1' },
    ]

    const stats = buildUserGroupStats(profiles, groups, members, enrollments)
    assert.equal(stats.u1.ledGroups.length, 2)
    assert.equal(stats.u1.rejectedGroups.length, 1)
    assert.equal(stats.u1.joinedMemberships.length, 1)
    assert.equal(stats.u1.pendingMemberships.length, 0)
    assert.equal(stats.u1.enrolledCount, 2)

    assert.equal(stats.u2.ledGroups.length, 0)
    assert.equal(stats.u2.joinedMemberships.length, 1)
    assert.equal(stats.u2.pendingMemberships.length, 1)
    assert.equal(stats.u2.enrolledCount, 1)
  })
})

describe('validateSystemSettings', () => {
  it('enforces integer boundary 1..20 for maxGroupsPerStudent', () => {
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 0 }).valid, false)
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 21 }).valid, false)
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 2.5 }).valid, false)
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 'abc' }).valid, false)
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 1 }).valid, true)
    assert.equal(validateSystemSettings({ maxGroupsPerStudent: 20 }).valid, true)
  })

  it('trims, removes blanks, and deduplicates banned keywords case-insensitively', () => {
    const result = validateSystemSettings({
      maxGroupsPerStudent: 3,
      bannedKeywords: ['  thi hộ ', '', 'THI HỘ', 'học thuê', '   ', 'cá độ'],
    })
    assert.equal(result.valid, true)
    assert.deepEqual(result.value, {
      max_groups_per_student: 3,
      banned_keywords: ['thi hộ', 'học thuê', 'cá độ'],
    })
  })
})
