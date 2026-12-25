import { useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  COHORTS,
  SENIOR_COHORTS,
  FIT_MAJORS,
  FIT_SPECIALIZATIONS,
  combineMajorAndSpec,
} from '../constants/academic'
import {
  GraduationCap,
  Award,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Users,
  Calendar,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Hash,
  Sparkles,
  Layers,
  KeyRound,
} from 'lucide-react'

const DEMO_ACCOUNTS = [
  {
    label: 'Mentor · K24',
    name: 'Nguyễn Minh Anh',
    mssv: '240101',
    detail: 'Nhóm G001 · Vi tích phân 1B',
    isMentor: true,
  },
  {
    label: 'SV · K26 · CNTT01',
    name: 'Nguyễn Gia Hân',
    mssv: '260201',
    detail: '3 môn · 3 nhóm ôn tập',
    isMentor: false,
  },
  {
    label: 'SV · K26 · CNTT02',
    name: 'Phạm Khánh Linh',
    mssv: '260203',
    detail: '2 nhóm · 1 môn chờ lập nhóm',
    isMentor: false,
  },
]

// Chuẩn email sinh viên HCMUS: đúng 8 số MSSV + 2 số cuối CCCD = 10 chữ số
const STUDENT_EMAIL_REGEX = /^(\d{8})(\d{2})@student\.hcmus\.edu\.vn$/i
// Bộ 20 tài khoản demo hiện tại (6 chữ số) — chỉ cho phép ở bước Đăng nhập
const DEMO_EMAIL_REGEX = /^(\d{6})@student\.hcmus\.edu\.vn$/i

function normalizeLoginIdentifier(raw = '') {
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed) return ''
  if (!trimmed.includes('@') && (/^\d{10}$/.test(trimmed) || /^\d{6}$/.test(trimmed))) {
    return `${trimmed}@student.hcmus.edu.vn`
  }
  return trimmed
}

function mapAuthError(rawMessage = '') {
  const msg = rawMessage.toLowerCase()
  if (msg.includes('invalid login credentials')) {
    return 'Email sinh viên hoặc mật khẩu chưa chính xác. Với tài khoản demo, mật khẩu mặc định là Study@123.'
  }
  if (msg.includes('user already registered')) {
    return 'Email sinh viên này đã tồn tại trên hệ thống. Hãy chuyển sang tab Đăng nhập.'
  }
  if (
    msg.includes('profiles_mssv_unique_idx') ||
    msg.includes('duplicate key') ||
    msg.includes('database error saving new user')
  ) {
    return 'MSSV 8 số này đã được đăng ký trước đó (mỗi sinh viên chỉ được tạo duy nhất 1 tài khoản).'
  }
  if (msg.includes('password should be at least')) {
    return 'Mật khẩu cần có tối thiểu 6 ký tự.'
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Email chưa đúng chuẩn sinh viên HCMUS: 8 số MSSV + 2 số cuối CCCD + @student.hcmus.edu.vn.'
  }
  if (msg.includes('rate limit')) {
    return 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'
  }
  return rawMessage || 'Có lỗi xảy ra khi kết nối máy chủ. Vui lòng thử lại.'
}

export default function Auth({ recoveryMode = false, onRecoveryComplete }) {
  const [isRegister, setIsRegister] = useState(false)
  const [isForgot, setIsForgot] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  // Đăng nhập: email 10 số HCMUS (hoặc 10 số), hoặc acc demo 6 số
  // Đăng ký: bắt buộc email đúng chuẩn 10 số@student.hcmus.edu.vn
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Thông tin hồ sơ sinh viên Khoa CNTT khi đăng ký mới
  const [fullName, setFullName] = useState('')
  const [className, setClassName] = useState('')
  const [cohort, setCohort] = useState('K26')
  const [cohortTouched, setCohortTouched] = useState(false)
  const [isSenior, setIsSenior] = useState(false)
  const [major, setMajor] = useState(FIT_MAJORS[0])
  const [specialization, setSpecialization] = useState('')

  // Tự động trích xuất MSSV 8 số cố định từ email 10 số khi đăng ký
  const registerMatch = identifier.trim().match(STUDENT_EMAIL_REGEX)
  const extractedMssv = registerMatch ? registerMatch[1] : ''
  const extractedCccdTail = registerMatch ? registerMatch[2] : ''

  // Hỗ trợ xem trước email tự động khi gõ 10 số hoặc 6 số ở tab Đăng nhập
  const trimmedId = identifier.trim()
  const isLoginNumericShortcut =
    !isRegister && (/^\d{10}$/.test(trimmedId) || /^\d{6}$/.test(trimmedId))
  const isTypingEightDigitsOnLogin = !isRegister && /^\d{8}$/.test(trimmedId)
  const previewLoginEmail = isLoginNumericShortcut ? `${trimmedId}@student.hcmus.edu.vn` : ''

  const canPickSpecialization = SENIOR_COHORTS.includes(cohort)

  const switchMode = (registerMode) => {
    setIsRegister(registerMode)
    setIsForgot(false)
    setError('')
    setInfoMsg('')
  }

  const openForgotMode = () => {
    setIsRegister(false)
    setIsForgot(true)
    setError('')
    setInfoMsg('')
  }

  const handleSelectRole = (senior) => {
    setIsSenior(senior)
    if (!cohortTouched) {
      setCohort(senior ? 'K24' : 'K26')
    }
  }

  const handleCohortChange = (nextCohort) => {
    setCohort(nextCohort)
    setCohortTouched(true)
    if (!SENIOR_COHORTS.includes(nextCohort)) {
      setSpecialization('')
    }
  }

  const handleIdentifierChange = (val) => {
    setIdentifier(val)
    // Khi đăng ký, tự khớp khóa K theo 2 số đầu MSSV (VD: 26... -> K26) nếu chưa tự chỉnh khóa
    if (isRegister && !cohortTouched) {
      const m = val.trim().match(STUDENT_EMAIL_REGEX)
      if (m) {
        const inferredCohort = `K${m[1].slice(0, 2)}`
        if (COHORTS.includes(inferredCohort)) {
          setCohort(inferredCohort)
        }
      }
    }
  }

  const handleFillDemo = (acc) => {
    setIsRegister(false)
    setIdentifier(acc.mssv)
    setPassword('Study@123')
    setError('')
    setInfoMsg(`Đã điền tài khoản mẫu: ${acc.name} (${acc.label}). Bấm "Đăng nhập" để vào hệ thống.`)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfoMsg('')
    setLoading(true)

    try {
      if (recoveryMode) {
        if (password.length < 6) {
          throw new Error('Mật khẩu mới cần ít nhất 6 ký tự.')
        }
        if (password !== confirmPassword) {
          throw new Error('Mật khẩu xác nhận không khớp.')
        }
        const { error: updateErr } = await supabase.auth.updateUser({ password })
        if (updateErr) throw updateErr
        setPassword('')
        setConfirmPassword('')
        setInfoMsg('Đã đặt lại mật khẩu thành công! Đang chuyển vào hệ thống...')
        onRecoveryComplete?.()
      } else if (isForgot) {
        const resolvedEmail = normalizeLoginIdentifier(identifier)
        if (!STUDENT_EMAIL_REGEX.test(resolvedEmail) && !DEMO_EMAIL_REGEX.test(resolvedEmail)) {
          throw new Error(
            'Vui lòng nhập Email sinh viên HCMUS (10 chữ số@student.hcmus.edu.vn) để nhận liên kết đặt lại mật khẩu.'
          )
        }
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(resolvedEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (resetErr) throw resetErr
        setInfoMsg(
          `Đã gửi liên kết đặt lại mật khẩu tới ${resolvedEmail}. Vui lòng kiểm tra hộp thư Outlook sinh viên (cả mục Thư rác).`
        )
      } else if (isRegister) {
        const cleanEmail = identifier.trim().toLowerCase()
        const match = cleanEmail.match(STUDENT_EMAIL_REGEX)

        if (!match) {
          throw new Error(
            'Chỉ chấp nhận email sinh viên HCMUS đúng chuẩn 10 chữ số (8 số MSSV + 2 số cuối CCCD)@student.hcmus.edu.vn (VD: 2612002923@student.hcmus.edu.vn).'
          )
        }

        if (!fullName.trim()) {
          throw new Error('Vui lòng nhập họ và tên đầy đủ của bạn.')
        }

        if (password.length < 6) {
          throw new Error('Mật khẩu cần ít nhất 6 ký tự.')
        }

        const mssv8 = match[1]
        const finalMajor = combineMajorAndSpec(major, specialization, cohort)

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              mssv: mssv8,
              class_name: isSenior ? '' : className.trim().toUpperCase(),
              cohort,
              is_senior: isSenior,
              major: finalMajor,
              status: 'ACTIVE',
            },
          },
        })

        if (signUpError) throw signUpError

        if (data?.user && !data?.session) {
          setInfoMsg('Tài khoản đã tạo thành công! Vui lòng xác nhận hộp thư Outlook sinh viên hoặc đăng nhập.')
          setIsRegister(false)
        }
      } else {
        const resolvedEmail = normalizeLoginIdentifier(identifier)

        if (!STUDENT_EMAIL_REGEX.test(resolvedEmail) && !DEMO_EMAIL_REGEX.test(resolvedEmail)) {
          throw new Error(
            'Vui lòng dùng Email sinh viên HCMUS (10 chữ số@student.hcmus.edu.vn) hoặc mã tài khoản Demo (6 số).'
          )
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: resolvedEmail,
          password,
        })
        if (signInError) throw signInError
      }
    } catch (err) {
      setError(mapAuthError(err.message))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-3 sm:px-6 py-8">
      <div className="w-full max-w-[980px] bg-white border border-[#cfe0f0] rounded-2xl shadow-[0_14px_40px_rgba(0,68,148,0.10)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fade-in">
        {/* CỘT TRÁI: THƯƠNG HIỆU & 3 GIÁ TRỊ HỌC THUẬT */}
        <div className="lg:col-span-5 relative bg-[#004494] text-white p-6 sm:p-8 lg:p-9 flex flex-col justify-between overflow-hidden">
          <svg
            viewBox="0 0 420 620"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="authBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#003575" />
                <stop offset="55%" stopColor="#004494" />
                <stop offset="100%" stopColor="#0f6cbf" />
              </linearGradient>
            </defs>
            <rect width="420" height="620" fill="url(#authBg)" />
            <g stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1">
              <line x1="0" y1="96" x2="420" y2="96" />
              <line x1="0" y1="192" x2="420" y2="192" />
              <line x1="0" y1="288" x2="420" y2="288" />
              <line x1="0" y1="384" x2="420" y2="384" />
              <line x1="0" y1="480" x2="420" y2="480" />
              <line x1="105" y1="0" x2="105" y2="620" />
              <line x1="210" y1="0" x2="210" y2="620" />
              <line x1="315" y1="0" x2="315" y2="620" />
            </g>
            <circle cx="360" cy="85" r="115" fill="#38bdf8" opacity="0.14" />
            <circle cx="40" cy="540" r="130" fill="#ffffff" opacity="0.06" />
          </svg>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 pb-5 border-b border-white/15 w-full">
              <div className="w-10 h-10 rounded-xl bg-white text-[#004494] flex items-center justify-center shadow-xs shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <div className="font-black text-base tracking-tight">STUDY CONNECT</div>
                <div className="text-[11px] font-medium text-sky-200 tracking-wide">
                  FIT · HCMUS Learning &amp; Mentoring Hub
                </div>
              </div>
            </div>

            <div className="mt-6 lg:mt-8">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/20 text-[11px] font-medium text-sky-100">
                Khoa CNTT · HCMUS · HK1 2026–2027
              </span>
              <h1 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight mt-3">
                Học cùng môn, ghép nhóm chuẩn lịch &amp; cố vấn từ khóa trên
              </h1>
              <p className="text-xs sm:text-[13.5px] text-sky-100/90 mt-2.5 leading-relaxed">
                Không gian học tập nội bộ chỉ dành cho sinh viên HCMUS — xác thực theo email trường để đảm bảo cộng đồng học thuật minh bạch.
              </p>
            </div>

            <ul className="hidden lg:block space-y-3.5 mt-7 text-[13px]">
              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-3.5 h-3.5 text-sky-200" />
                </div>
                <div>
                  <div className="font-semibold text-white">20 học phần chuẩn &amp; Đề cương 5 chương</div>
                  <div className="text-xs text-sky-100/80">Đầy đủ giảng viên phụ trách và đăng ký theo học phần đang học.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Nhóm ôn tập do Mentor đồng hành</div>
                  <div className="text-xs text-sky-100/80">Sức chứa đến 80 SV, điểm danh và bình chọn tài liệu ≥ 60%.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Cảnh báo trùng lịch &amp; Poll khung giờ</div>
                  <div className="text-xs text-sky-100/80">Đối chiếu lịch bận cá nhân và đồng bộ tự động vào Lịch tháng.</div>
                </div>
              </li>
            </ul>
          </div>

          <div className="relative z-10 hidden lg:flex items-center justify-between pt-6 mt-6 border-t border-white/15 text-[11.5px] text-sky-100/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              Chỉ dành cho @student.hcmus.edu.vn
            </span>
            <span className="font-semibold text-white/95">FIT · HCMUS</span>
          </div>
        </div>

        {/* CỘT PHẢI: BIỂU MẪU ĐĂNG NHẬP / ĐĂNG KÝ / QUÊN & ĐẶT LẠI MẬT KHẨU */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          {/* Thanh chuyển Tab gạch chân xanh chuẩn Moodle 4.x */}
          {!isForgot && !recoveryMode && (
            <div className="flex items-center border-b border-slate-200 mb-6">
              <button
                type="button"
                onClick={() => switchMode(false)}
                className={`relative flex-1 pb-3 text-sm font-semibold transition cursor-pointer ${
                  !isRegister ? 'text-[#0f6cbf]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Đăng nhập
                {!isRegister && (
                  <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0f6cbf] rounded-t-xs" />
                )}
              </button>
              <button
                type="button"
                onClick={() => switchMode(true)}
                className={`relative flex-1 pb-3 text-sm font-semibold transition cursor-pointer ${
                  isRegister ? 'text-[#0f6cbf]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Đăng ký tài khoản mới
                {isRegister && (
                  <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0f6cbf] rounded-t-xs" />
                )}
              </button>
            </div>
          )}

          {isForgot && !recoveryMode && (
            <button
              type="button"
              onClick={() => switchMode(false)}
              className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f6cbf] hover:underline mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại đăng nhập</span>
            </button>
          )}

          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#1d2125] tracking-tight flex items-center gap-2">
              {(isForgot || recoveryMode) && <KeyRound className="w-5 h-5 text-[#0f6cbf]" />}
              {recoveryMode
                ? 'Đặt lại mật khẩu mới'
                : isForgot
                ? 'Quên mật khẩu'
                : isRegister
                ? 'Tạo hồ sơ sinh viên Khoa CNTT'
                : 'Chào mừng bạn trở lại'}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 mt-1">
              {recoveryMode
                ? 'Nhập mật khẩu mới cho tài khoản Study Connect của bạn (tối thiểu 6 ký tự).'
                : isForgot
                ? 'Nhập email sinh viên HCMUS đã đăng ký để nhận liên kết khôi phục mật khẩu.'
                : isRegister
                ? 'Bắt buộc dùng Email Outlook trường (8 số MSSV + 2 số cuối CCCD)@student.hcmus.edu.vn.'
                : 'Đăng nhập bằng Email sinh viên HCMUS (10 số) hoặc chọn nhanh tài khoản Demo bên dưới.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-[13px] flex items-start gap-2.5 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-[13px] flex items-start gap-2.5 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email sinh viên HCMUS (ẩn khi đang ở màn hình đặt lại mật khẩu mới) */}
            {!recoveryMode && (
            <div>
              <label htmlFor="auth-identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isRegister ? 'Email Outlook sinh viên HCMUS' : 'Email sinh viên HCMUS (hoặc mã Demo 6 số)'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-identifier"
                  type={isRegister ? 'email' : 'text'}
                  required
                  autoComplete="username"
                  placeholder={
                    isRegister
                      ? '2612002923@student.hcmus.edu.vn'
                      : 'VD: 2612002923@student.hcmus.edu.vn hoặc 260201'
                  }
                  value={identifier}
                  onChange={(e) => handleIdentifierChange(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                />
              </div>

              {isRegister && extractedMssv && (
                <div className="mt-1.5 text-[11.5px] text-emerald-700 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5 animate-fade-in">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Email hợp lệ · MSSV (8 số): <strong className="font-mono">{extractedMssv}</strong>
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">
                    2 số cuối CCCD: <strong className="font-mono text-slate-700">{extractedCccdTail}</strong>
                  </span>
                </div>
              )}

              {isRegister && identifier.trim().length > 0 && !extractedMssv && (
                <div className="mt-1.5 text-[11px] text-slate-500">
                  Định dạng bắt buộc: <span className="font-mono text-slate-700">[8 số MSSV][2 số cuối CCCD]@student.hcmus.edu.vn</span> (không dùng email cá nhân).
                </div>
              )}

              {previewLoginEmail && (
                <div className="mt-1.5 text-[11.5px] text-[#0f6cbf] font-medium flex items-center gap-1.5 animate-fade-in">
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span>
                    Đăng nhập tự động với: <strong className="font-mono">{previewLoginEmail}</strong>
                  </span>
                </div>
              )}

              {isTypingEightDigitsOnLogin && (
                <div className="mt-1.5 text-[11.5px] text-amber-700 font-medium animate-fade-in">
                  Bạn mới nhập 8 số MSSV — vui lòng thêm <strong>2 số cuối CCCD</strong> (tổng 10 số) trước @student.hcmus.edu.vn.
                </div>
              )}
            </div>
            )}

            {isRegister && !isForgot && !recoveryMode && (
              <div className="space-y-4 animate-fade-in">
                {/* Họ tên + MSSV 8 số tự trích xuất (khóa chỉnh sửa để chống giả mạo) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <label htmlFor="auth-fullname" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Họ và tên
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-fullname"
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="VD: Nguyễn Minh Anh"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <label htmlFor="auth-mssv" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      MSSV <span className="font-normal text-slate-400">(tự động · 8 số)</span>
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-mssv"
                        type="text"
                        readOnly
                        tabIndex={-1}
                        placeholder="Tự tách từ email"
                        value={extractedMssv}
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-700 placeholder:text-slate-400 font-mono cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>

                {/* Chọn vai trò Sinh viên / Mentor */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Vai trò tham gia Study Connect
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectRole(false)}
                      className={`relative p-3 rounded-xl border text-left transition cursor-pointer ${
                        !isSenior
                          ? 'border-[#0f6cbf] bg-[#f2f8fe] ring-1 ring-[#0f6cbf]'
                          : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}
                    >
                      {!isSenior && (
                        <CheckCircle2 className="w-4 h-4 text-[#0f6cbf] absolute top-2.5 right-2.5" />
                      )}
                      <div className="w-8 h-8 rounded-lg bg-[#e3effc] text-[#0f6cbf] flex items-center justify-center mb-2">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <div className="text-[13px] font-bold text-slate-900">Sinh viên</div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">Đăng ký môn &amp; vào nhóm ôn</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectRole(true)}
                      className={`relative p-3 rounded-xl border text-left transition cursor-pointer ${
                        isSenior
                          ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                          : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}
                    >
                      {isSenior && (
                        <CheckCircle2 className="w-4 h-4 text-amber-600 absolute top-2.5 right-2.5" />
                      )}
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mb-2">
                        <Award className="w-4 h-4" />
                      </div>
                      <div className="text-[13px] font-bold text-slate-900">Mentor / Khóa trên</div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">Cố vấn &amp; dẫn dắt nhóm học</div>
                    </button>
                  </div>
                </div>

                {/* Khóa (K26–K22) + Lớp (nếu là SV) + Ngành học (Khoa CNTT) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label htmlFor="auth-cohort" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Khóa
                    </label>
                    <select
                      id="auth-cohort"
                      value={cohort}
                      onChange={(e) => handleCohortChange(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 font-medium focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    >
                      {COHORTS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!isSenior && (
                    <div className="sm:col-span-3">
                      <label htmlFor="auth-class" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Lớp
                      </label>
                      <input
                        id="auth-class"
                        type="text"
                        placeholder="26CTT2"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition uppercase"
                      />
                    </div>
                  )}

                  <div className={isSenior ? 'sm:col-span-9' : 'sm:col-span-6'}>
                    <label htmlFor="auth-major" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ngành học <span className="font-normal text-slate-400">(Khoa CNTT)</span>
                    </label>
                    <select
                      id="auth-major"
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    >
                      {FIT_MAJORS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Chuyên ngành: chỉ mở cho các khóa đã phân chuyên ngành (K24, K23, K22) */}
                {canPickSpecialization && (
                  <div className="animate-fade-in">
                    <label htmlFor="auth-spec" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chuyên ngành <span className="font-normal text-slate-400">(không bắt buộc · dành cho {cohort})</span>
                    </label>
                    <input
                      id="auth-spec"
                      type="text"
                      list="fit-specializations"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      placeholder="VD: Công nghệ Phần mềm, Thị giác Máy tính, An toàn Thông tin..."
                      className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    />
                    <datalist id="fit-specializations">
                      {FIT_SPECIALIZATIONS.map((sp) => (
                        <option key={sp} value={sp} />
                      ))}
                    </datalist>
                  </div>
                )}
              </div>
            )}

            {/* Mật khẩu (ẩn khi đang gửi email Quên mật khẩu) */}
            {!isForgot && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  {recoveryMode ? 'Mật khẩu mới' : 'Mật khẩu'}
                </label>
                {!isRegister && !recoveryMode ? (
                  <button
                    type="button"
                    onClick={openForgotMode}
                    className="text-[11.5px] font-medium text-[#0f6cbf] hover:underline cursor-pointer"
                  >
                    Quên mật khẩu?
                  </button>
                ) : (isRegister || recoveryMode) && password.length > 0 ? (
                  <span
                    className={`text-[11px] font-medium ${
                      password.length >= 6 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {password.length >= 6 ? 'Đạt yêu cầu (≥ 6 ký tự)' : `Còn thiếu ${6 - password.length} ký tự`}
                  </span>
                ) : null}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isRegister || recoveryMode ? 'new-password' : 'current-password'}
                  placeholder="Nhập ít nhất 6 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            )}

            {/* Xác nhận mật khẩu mới (chỉ hiện ở màn hình Đặt lại mật khẩu) */}
            {recoveryMode && (
              <div className="animate-fade-in">
                <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Xác nhận mật khẩu mới
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                  />
                </div>
              </div>
            )}

            {/* Nút gửi */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 bg-[#004494] hover:bg-[#003575] disabled:bg-[#004494]/60 text-white font-semibold rounded-lg text-sm transition cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang xử lý...</span>
                </>
              ) : (
                <>
                  <span>
                    {recoveryMode
                      ? 'Lưu mật khẩu mới'
                      : isForgot
                      ? 'Gửi liên kết đặt lại mật khẩu'
                      : isRegister
                      ? 'Tạo tài khoản Study Connect'
                      : 'Đăng nhập vào hệ thống'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Khung điền nhanh tài khoản Demo 1 chạm (chỉ hiện ở tab Đăng nhập) */}
          {!isRegister && !isForgot && !recoveryMode && (
            <div className="mt-5 p-3.5 rounded-xl bg-[#f5f9fe] border border-[#d6e5f5]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#004494]">
                  <Sparkles className="w-3.5 h-3.5 text-[#0f6cbf]" />
                  Điền nhanh tài khoản Demo
                </span>
                <span className="text-[11px] text-slate-500 font-mono">MK: Study@123</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.mssv}
                    type="button"
                    onClick={() => handleFillDemo(acc)}
                    className="text-left p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#0f6cbf] hover:shadow-xs transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          acc.isMentor
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-50 text-[#0f6cbf]'
                        }`}
                      >
                        {acc.label}
                      </span>
                      <span className="text-[10.5px] font-mono text-slate-400 group-hover:text-[#0f6cbf]">
                        {acc.mssv}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 mt-1.5 truncate">{acc.name}</div>
                    <div className="text-[10.5px] text-slate-500 truncate mt-0.5">{acc.detail}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dòng chuyển đổi nhanh */}
          {!isForgot && !recoveryMode && (
          <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
            {isRegister ? (
              <>
                Đã có tài khoản Study Connect?{' '}
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className="font-semibold text-[#0f6cbf] hover:underline cursor-pointer"
                >
                  Đăng nhập ngay
                </button>
              </>
            ) : (
              <>
                Chưa có tài khoản sinh viên?{' '}
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className="font-semibold text-[#0f6cbf] hover:underline cursor-pointer"
                >
                  Đăng ký bằng email trường
                </button>
              </>
            )}
          </div>
          )}
        </div>
      </div>

      <p className="mt-5 text-[11.5px] text-slate-600/90 text-center">
        Study Connect · Nền tảng học nhóm &amp; cố vấn dành riêng cho sinh viên Khoa CNTT — HCMUS
      </p>
    </div>
  )
}