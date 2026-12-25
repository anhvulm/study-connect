import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  timeToMinutes,
  minutesToTime,
  rangesOverlap,
  extractDaysFromText,
  parseScheduleSlots,
  checkScheduleConflicts,
  buildGoogleCalendarUrl,
} from './scheduleConflict.js'
import {
  splitMajorAndSpec,
  combineMajorAndSpec,
} from '../constants/academic.js'

describe('scheduleConflict utilities', () => {
  it('converts time strings to minutes and back accurately', () => {
    assert.equal(timeToMinutes('07:30'), 450)
    assert.equal(timeToMinutes('19h00'), 1140)
    assert.equal(timeToMinutes('21h'), 1260)
    assert.equal(timeToMinutes('25:00'), null)
    assert.equal(timeToMinutes(''), null)
    assert.equal(minutesToTime(450), '07:30')
    assert.equal(minutesToTime(1260), '21:00')
  })

  it('checks half-open interval overlaps without false positives on touching boundaries', () => {
    assert.equal(rangesOverlap(450, 570, 570, 690), false)
    assert.equal(rangesOverlap(450, 570, 569, 690), true)
    assert.equal(rangesOverlap(1140, 1260, 1170, 1230), true)
  })

  it('extracts Vietnamese weekdays including multi-day strings and Sunday', () => {
    assert.deepEqual(extractDaysFromText('Thứ 2, 19:00 - 21:00'), [2])
    assert.deepEqual(extractDaysFromText('Thứ 4 & Thứ 6, 19:30 - 21:00'), [4, 6])
    assert.deepEqual(extractDaysFromText('T3, T5 và CN buổi tối'), [3, 5, 8])
    assert.deepEqual(extractDaysFromText('Chủ nhật, 09:00 - 11:00'), [8])
  })

  it('parses schedule slots from structured group fields and fallback text periods', () => {
    const structured = parseScheduleSlots({
      day_of_week: 3,
      start_time: '18:30',
      end_time: '20:30',
      schedule_text: 'Ôn thi giữa kỳ',
    })
    assert.equal(structured.length, 1)
    assert.equal(structured[0].day_of_week, 3)
    assert.equal(structured[0].startMin, 1110)
    assert.equal(structured[0].endMin, 1230)
    assert.deepEqual(structured[0].periods, ['Tối'])

    const textOnly = parseScheduleSlots('Thứ 5 & Thứ 7, buổi sáng')
    assert.equal(textOnly.length, 2)
    assert.deepEqual(
      textOnly.map((s) => s.day_of_week),
      [5, 7]
    )
    assert.equal(textOnly[0].startTime, '07:30')
    assert.equal(textOnly[0].endTime, '11:30')
  })

  it('detects conflicts against both personal busy schedules and other joined groups', () => {
    const busySchedules = [
      {
        id: 'busy-1',
        day_of_week: 2,
        session_period: 'Tối',
        start_time: '18:30',
        end_time: '20:30',
        room: 'C33',
      },
    ]
    const myGroups = [
      {
        id: 'grp-1',
        group_code: 'G001',
        name: 'Nhóm Vi tích phân',
        day_of_week: 4,
        start_time: '19:00',
        end_time: '21:00',
        schedule_text: 'Thứ 4, 19:00 - 21:00',
      },
    ]

    const busyHit = checkScheduleConflicts('Thứ 2, 19:00 - 21:00', busySchedules, myGroups)
    assert.equal(busyHit.hasConflict, true)
    assert.equal(busyHit.busyConflicts.length, 1)
    assert.equal(busyHit.groupConflicts.length, 0)

    const groupHit = checkScheduleConflicts('Thứ 4, 20:00 - 22:00', busySchedules, myGroups)
    assert.equal(groupHit.hasConflict, true)
    assert.equal(groupHit.busyConflicts.length, 0)
    assert.equal(groupHit.groupConflicts.length, 1)

    // Excluding own group id prevents self-conflict
    const selfExcluded = checkScheduleConflicts(myGroups[0], busySchedules, myGroups, 'grp-1')
    assert.equal(selfExcluded.hasConflict, false)

    const freeSlot = checkScheduleConflicts('Thứ 6, 19:00 - 21:00', busySchedules, myGroups)
    assert.equal(freeSlot.hasConflict, false)
  })

  it('builds Google Calendar URL with Vietnam timezone, dates, and weekly RRULE', () => {
    const url = buildGoogleCalendarUrl(
      {
        name: 'Nhóm Giải thuật',
        schedule_text: 'Thứ 4 & Thứ 6, 19:30 - 21:00',
        goal: 'Săn điểm cao',
        format: 'Online',
        meeting_link: 'https://meet.google.com/abc-defg-hij',
      },
      { code: 'CSC10004', name: 'Cấu trúc dữ liệu và giải thuật' }
    )
    const parsed = new URL(url)
    assert.equal(parsed.origin, 'https://calendar.google.com')
    assert.equal(parsed.searchParams.get('ctz'), 'Asia/Ho_Chi_Minh')
    assert.equal(parsed.searchParams.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=WE,FR')
    assert.match(parsed.searchParams.get('dates') || '', /^\d{8}T193000\/\d{8}T210000$/)
  })
})

describe('academic major/specialization helpers', () => {
  it('splits and combines major with specialization only for senior cohorts', () => {
    assert.equal(
      combineMajorAndSpec('Khoa học máy tính', 'Thị giác Máy tính', 'K24'),
      'Khoa học máy tính · CN: Thị giác Máy tính'
    )
    assert.equal(
      combineMajorAndSpec('Khoa học máy tính', 'Thị giác Máy tính', 'K26'),
      'Khoa học máy tính'
    )
    assert.deepEqual(splitMajorAndSpec('Khoa học máy tính · CN: An toàn Thông tin'), {
      major: 'Khoa học máy tính',
      specialization: 'An toàn Thông tin',
    })
    assert.deepEqual(splitMajorAndSpec('Công nghệ thông tin'), {
      major: 'Công nghệ thông tin',
      specialization: '',
    })
  })
})
