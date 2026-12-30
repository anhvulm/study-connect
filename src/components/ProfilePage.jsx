import { useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  COHORTS,
  SENIOR_COHORTS,
  HCMUS_FACULTIES,
  HCMUS_MAJORS,
  HCMUS_SPECIALIZATIONS,
  getSystemRoleLabel,
  isAdminProfile,
  isModeratorOrAdminProfile,
  splitMajorAndSpec,
  combineMajorAndSpec,
} from '../constants/academic'
import {
  User,
  Award,
  GraduationCap,
  Hash,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Save,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  BookOpen,
  Loader2,
} from 'lucide-react'

function getInitials(name) {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function ProfilePage({
  session,
  profile,
  courses = [],
  onProfileUpdated,
  onBack,
}) {
  const parsed = splitMajorAndSpec(profile?.major)

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [cohort, setCohort] = useState(profile?.cohort || 'K26')
  const [className, setClassName] = useState(profile?.class_name || '')
  const [major, setMajor] = useState(
    HCMUS_MAJORS.includes(parsed.major) ? parsed.major : parsed.major || HCMUS_MAJORS[0]
  )
  const [specialization, setSpecialization] = useState(parsed.specialization)
  const [supportCourseCode, setSupportCourseCode] = useState(profile?.support_course_code || '')

  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState(null) // { type: 'success' | 'error', text: string }

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState(null) // { type: 'success' | 'error', text: string }

  const isSenior = Boolean(profile?.is_senior)
  const isAdmin = isAdminProfile(profile)
  const isModOrAdmin = isModeratorOrAdminProfile(profile)
  const roleLabel = getSystemRoleLabel(profile)
  const canPickSpecialization = SENIOR_COHORTS.includes(cohort)
  const hasCustomMajor = Boolean(major) && !HCMUS_MAJORS.includes(major)

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setProfileMsg(null)

    const cleanName = fullName.trim()
    if (!cleanName) {
      setProfileMsg({ type: 'error', text: 'Họ và tên không được để trống.' })
      return
    }

    setSavingProfile(true)
    const finalMajor = combineMajorAndSpec(major, specialization, cohort)
    const payload = {
      full_name: cleanName,
      cohort,
      class_name: className.trim().toUpperCase() || null,
      major: finalMajor,
      ...(isSenior ? { support_course_code: supportCourseCode || null } : {}),
    }

    const { error } = await supabase.from('profiles').update(payload).eq('id', session.user.id)

    setSavingProfile(false)
    if (error) {
      setProfileMsg({ type: 'error', text: 'Không thể cập nhật hồ sơ: ' + error.message })
      return
    }

    setProfileMsg({ type: 'success', text: 'Đã lưu thay đổi hồ sơ thành công.' })
    await onProfileUpdated?.()
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPasswordMsg(null)

    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'Mật khẩu mới cần ít nhất 6 ký tự.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' })
      return
    }

    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPassword(false)

    if (error) {
      setPasswordMsg({ type: 'error', text: 'Không thể đổi mật khẩu: ' + error.message })
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    setPasswordMsg({ type: 'success', text: 'Đã đổi mật khẩu thành công!' })
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-[26px] font-bold text-[#1d2125] tracking-tight">Hồ sơ cá nhân</h1>
        </div>

        <button
          onClick={onBack}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại khóa học</span>
        </button>
      </div>

      {/* Thẻ tóm tắt định danh (các trường bị khóa bởi DB trigger) */}
      <div className="rounded-2xl border border-[#cce0f5] bg-[#f5f9fe] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-14 h-14 rounded-2xl text-lg font-bold flex items-center justify-center shrink-0 shadow-xs ${
              isAdmin
                ? 'bg-indigo-100 text-indigo-800 border border-indigo-300'
                : isModOrAdmin || isSenior
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-[#004494] text-white'
            }`}
          >
            {getInitials(profile?.full_name)}
          </div>
          <div className="min-w-0">
            <div className="text-lg font-bold text-[#1d2125] truncate">
              {profile?.full_name || 'Sinh viên'}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-0.5 truncate">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{session.user.email}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                  <ShieldCheck className="w-3 h-3" /> {roleLabel} · {profile?.cohort || 'K26'}
                </span>
              ) : isModOrAdmin || isSenior ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                  <Award className="w-3 h-3" /> {roleLabel} · {profile?.cohort || 'K24'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[11px] font-semibold">
                  <GraduationCap className="w-3 h-3" /> {roleLabel} · {profile?.cohort || 'K26'}
                </span>
              )}
              {profile?.mssv && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[11px] font-mono font-semibold">
                  <Hash className="w-3 h-3 text-slate-400" />
                  {profile.mssv}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                <ShieldCheck className="w-3 h-3" /> {profile?.status || 'ACTIVE'}
              </span>
              {profile?.can_create_group === false && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                  <AlertCircle className="w-3 h-3" /> Hạn chế tạo nhóm
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-[11.5px] text-slate-500 max-w-xs leading-relaxed">
          MSSV, Email và Vai trò hệ thống được khóa cố định.
        </div>
      </div>

      {/* 2 cột: Thông tin học vụ & Đổi mật khẩu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form 1: Thông tin hồ sơ */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <User className="w-4 h-4 text-[#0f6cbf]" />
            <h2 className="text-base font-semibold text-[#1d2125]">Thông tin học vụ</h2>
          </div>

          {profileMsg && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 animate-fade-in ${
                profileMsg.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {profileMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-8">
              <label htmlFor="profile-fullname" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Họ và tên
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="profile-mssv" className="block text-xs font-semibold text-slate-700 mb-1.5">
                MSSV <span className="font-normal text-slate-400">(khóa)</span>
              </label>
              <input
                id="profile-mssv"
                type="text"
                readOnly
                tabIndex={-1}
                value={profile?.mssv || '—'}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm font-mono bg-slate-50 text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-3">
              <label htmlFor="profile-cohort" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Khóa
              </label>
              <select
                id="profile-cohort"
                value={cohort}
                onChange={(e) => {
                  const nextCohort = e.target.value
                  setCohort(nextCohort)
                  if (!SENIOR_COHORTS.includes(nextCohort)) {
                    setSpecialization('')
                  }
                }}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                {COHORTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="profile-class" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Lớp
              </label>
              <input
                id="profile-class"
                type="text"
                placeholder="VD: 26CTT2"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm uppercase focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="profile-major" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ngành học
              </label>
              <select
                id="profile-major"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                {hasCustomMajor && (
                  <option value={major}>{major}</option>
                )}
                {HCMUS_FACULTIES.map((group) => (
                  <optgroup key={group.faculty} label={group.faculty}>
                    {group.majors.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {canPickSpecialization && (
            <div className="animate-fade-in">
              <label htmlFor="profile-spec" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chuyên ngành <span className="font-normal text-slate-400">(không bắt buộc · dành cho {cohort})</span>
              </label>
              <input
                id="profile-spec"
                type="text"
                list="profile-specializations"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="VD: Công nghệ Phần mềm, Giải tích, Hóa Hữu cơ..."
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
              <datalist id="profile-specializations">
                {HCMUS_SPECIALIZATIONS.map((sp) => (
                  <option key={sp} value={sp} />
                ))}
              </datalist>
            </div>
          )}

          {isSenior && (
            <div className="animate-fade-in">
              <label htmlFor="profile-support" className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                Học phần phụ trách chính (Mentor)
              </label>
              <select
                id="profile-support"
                value={supportCourseCode}
                onChange={(e) => setSupportCourseCode(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
              >
                <option value="">— Chưa chọn môn phụ trách —</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#004494] hover:bg-[#003575] disabled:bg-slate-300 text-white text-xs sm:text-[13px] font-semibold cursor-pointer transition"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}</span>
            </button>
          </div>
        </form>

        {/* Form 2: Đổi mật khẩu */}
        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <KeyRound className="w-4 h-4 text-[#0f6cbf]" />
            <h2 className="text-base font-semibold text-[#1d2125]">Đổi mật khẩu</h2>
          </div>

          {passwordMsg && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 animate-fade-in ${
                passwordMsg.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {passwordMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{passwordMsg.text}</span>
            </div>
          )}

          <div>
            <label htmlFor="pwd-new" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="pwd-new"
                type={showNewPwd ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="pwd-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="pwd-confirm"
                type={showConfirmPwd ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] disabled:bg-slate-300 text-white text-xs sm:text-[13px] font-semibold cursor-pointer transition"
            >
              {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{savingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
