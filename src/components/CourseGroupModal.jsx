import { useEffect, useMemo, useState } from 'react'
import { isAdminProfile, isModeratorOrAdminProfile } from '../constants/academic'
import { validateGroupCapacity, validateGroupProposal } from '../utils/domainValidation'
import { WEEKDAYS, checkScheduleConflicts } from '../utils/scheduleConflict'
import {
  X,
  AlertTriangle,
  ShieldCheck,
  Users,
  UserCheck,
  BadgeCheck,
  Info,
  Loader2,
} from 'lucide-react'

const GOALS = ['Ôn tập định kỳ', 'Qua môn', 'Săn điểm cao', 'Ôn gấp trước thi']
const FORMATS = ['Online', 'Offline', 'Kết hợp']

export default function CourseGroupModal({
  course,
  profile,
  systemSettings,
  myLedGroupCount = 0,
  busySchedules = [],
  allMyGroups = [],
  submitting = false,
  formError = '',
  onClose,
  onSubmit,
}) {
  const [groupForm, setGroupForm] = useState({
    name: '',
    description: '',
    goal: 'Ôn tập định kỳ',
    format: 'Online',
    day_of_week: 2,
    start_time: '19:00',
    end_time: '21:00',
    schedule_text: 'Thứ 2, 19:00 - 21:00',
    meeting_link: '',
    max_members: profile?.is_senior ? 80 : 12,
    requires_member_approval: false,
    is_official: false,
  })
  const [localError, setLocalError] = useState('')

  const isAdmin = isAdminProfile(profile)
  const isPrivileged = isModeratorOrAdminProfile(profile)
  const isBanned = profile?.can_create_group === false && !isAdmin
  const maxGroupsPerStudent = systemSettings?.max_groups_per_student ?? 3
  const autoApprove = Boolean(systemSettings?.auto_approve_groups)
  const needsApproval = !isPrivileged && !autoApprove

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const newGroupConflict = useMemo(
    () => checkScheduleConflicts(groupForm, busySchedules, allMyGroups),
    [groupForm, busySchedules, allMyGroups]
  )

  const updateScheduleFields = (patch) => {
    setGroupForm((prev) => {
      const next = { ...prev, ...patch }
      const dayLabel = WEEKDAYS.find((d) => d.value === Number(next.day_of_week))?.label || 'Thứ 2'
      return {
        ...next,
        schedule_text: `${dayLabel}, ${next.start_time} - ${next.end_time}`,
      }
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setLocalError('')

    if (groupForm.start_time && groupForm.end_time && groupForm.start_time >= groupForm.end_time) {
      setLocalError('Giờ kết thúc phải lớn hơn giờ bắt đầu.')
      return
    }

    const capCheck = validateGroupCapacity(groupForm.max_members)
    if (!capCheck.valid) {
      setLocalError(capCheck.error)
      return
    }

    const proposalCheck = validateGroupProposal({
      name: groupForm.name,
      description: groupForm.description,
      currentLedCount: myLedGroupCount,
      maxGroupsPerStudent,
      bannedKeywords: systemSettings?.banned_keywords || [],
      canCreateGroup: profile?.can_create_group !== false,
      createBanReason: profile?.create_ban_reason || '',
      isPrivileged,
      isAdmin,
    })
    if (!proposalCheck.valid) {
      setLocalError(proposalCheck.error)
      return
    }

    onSubmit({ ...groupForm, max_members: capCheck.value }, newGroupConflict)
  }

  const displayError = localError || formError

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto animate-fade-in"
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {needsApproval ? 'Đề xuất tạo nhóm ôn tập' : 'Tạo nhóm ôn tập mới'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Tối đa 80 SV (không tính Mentor)</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Trạng thái khóa quyền hoặc chế độ xét duyệt */}
        {isBanned ? (
          <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <div>
              <div className="font-bold">Tài khoản đang bị tạm khóa quyền tạo nhóm.</div>
              {profile?.create_ban_reason && <div className="mt-0.5">Lý do: {profile.create_ban_reason}</div>}
            </div>
          </div>
        ) : (
          <div
            className={`mb-3 p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
              isPrivileged
                ? 'bg-indigo-50/70 border-indigo-200 text-indigo-800'
                : autoApprove
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                : 'bg-[#f4f9ff] border-[#cfe2f7] text-[#004494]'
            }`}
          >
            {isPrivileged ? (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {isPrivileged
                ? 'Nhóm sẽ được mở ngay (quyền Quản trị / Kiểm duyệt).'
                : autoApprove
                ? `Chế độ tự động duyệt đang bật · Đã tạo ${myLedGroupCount}/${maxGroupsPerStudent} nhóm.`
                : `Đề xuất sẽ gửi Mentor / Kiểm duyệt hoặc Quản trị viên phê duyệt trước khi mở tuyển · Đã tạo ${myLedGroupCount}/${maxGroupsPerStudent} nhóm.`}
            </span>
          </div>
        )}

        {displayError && (
          <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {displayError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tên nhóm</label>
            <input
              type="text"
              required
              placeholder={`VD: ${course.name} - Nhóm giải đề tối Thứ 3`}
              value={groupForm.name}
              onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mục tiêu</label>
              <select
                value={groupForm.goal}
                onChange={(e) => setGroupForm({ ...groupForm, goal: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                {GOALS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hình thức</label>
              <select
                value={groupForm.format}
                onChange={(e) => setGroupForm({ ...groupForm, format: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sức chứa SV (≤ 80)</label>
              <input
                type="number"
                min="2"
                max="80"
                value={groupForm.max_members}
                onChange={(e) => setGroupForm({ ...groupForm, max_members: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
          </div>

          {/* Chế độ tiếp nhận thành viên mới */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Chế độ tiếp nhận thành viên
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setGroupForm({ ...groupForm, requires_member_approval: false })}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  !groupForm.requires_member_approval
                    ? 'border-[#0f6cbf] bg-[#f2f8fe] ring-1 ring-[#0f6cbf]'
                    : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Users className="w-3.5 h-3.5 text-[#0f6cbf]" />
                  Cho bất kỳ ai vào
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Vào nhóm ngay khi bấm</div>
              </button>

              <button
                type="button"
                onClick={() => setGroupForm({ ...groupForm, requires_member_approval: true })}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  groupForm.requires_member_approval
                    ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                    : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <UserCheck className="w-3.5 h-3.5 text-amber-600" />
                  Duyệt thành viên mới
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Chờ Trưởng nhóm / Mentor</div>
              </button>
            </div>
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 cursor-pointer text-xs font-semibold text-indigo-900">
              <input
                type="checkbox"
                checked={groupForm.is_official}
                onChange={(e) => setGroupForm({ ...groupForm, is_official: e.target.checked })}
                className="accent-indigo-600 rounded"
              />
              <BadgeCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>Đánh dấu là Nhóm chính thức của khoa/trường</span>
            </label>
          )}

          {/* Chọn Thứ & Khung giờ chuẩn hóa + cảnh báo trùng lịch thời gian thực */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Thứ học chính</label>
              <select
                value={groupForm.day_of_week}
                onChange={(e) => updateScheduleFields({ day_of_week: Number(e.target.value) })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bắt đầu</label>
              <input
                type="time"
                value={groupForm.start_time}
                onChange={(e) => updateScheduleFields({ start_time: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kết thúc</label>
              <input
                type="time"
                value={groupForm.end_time}
                onChange={(e) => updateScheduleFields({ end_time: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
          </div>

          {newGroupConflict.hasConflict && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs text-red-800 space-y-1 animate-fade-in">
              <div className="font-bold flex items-center gap-1.5 text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                Khung giờ này đang trùng lịch của bạn:
              </div>
              {newGroupConflict.busyConflicts.map((c, idx) => (
                <div key={`nb-${idx}`} className="pl-5">• Lịch bận cá nhân: {c.message}</div>
              ))}
              {newGroupConflict.groupConflicts.map((c, idx) => (
                <div key={`ng-${idx}`} className="pl-5">• Nhóm đang học: {c.message}</div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả lịch hiển thị</label>
            <input
              type="text"
              required
              placeholder="VD: Thứ 2, 19:00 - 21:00"
              value={groupForm.schedule_text}
              onChange={(e) => setGroupForm({ ...groupForm, schedule_text: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Link phòng họp / Địa điểm (không bắt buộc)
            </label>
            <input
              type="text"
              placeholder={
                groupForm.format === 'Offline'
                  ? 'VD: Phòng tự học Thư viện HCMUS tầng 2'
                  : 'VD: meet.google.com/abc-xyz'
              }
              value={groupForm.meeting_link}
              onChange={(e) => setGroupForm({ ...groupForm, meeting_link: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Cách hoạt động của nhóm</label>
            <textarea
              rows="2"
              placeholder="Mỗi buổi ôn theo từng chương, sửa bài tập trọng tâm..."
              value={groupForm.description}
              onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || isBanned}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed ${
                newGroupConflict.hasConflict
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#0f6cbf] hover:bg-[#0b5aa0]'
              }`}
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {submitting
                  ? 'Đang gửi...'
                  : newGroupConflict.hasConflict
                  ? needsApproval
                    ? 'Vẫn gửi đề xuất'
                    : 'Vẫn tạo nhóm'
                  : needsApproval
                  ? 'Gửi đề xuất nhóm'
                  : 'Tạo nhóm ôn tập'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
