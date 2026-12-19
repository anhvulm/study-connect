import { useState } from 'react'
import { supabase } from '../supabaseClient'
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
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Hash,
  Sparkles,
  Layers,
} from 'lucide-react'

const SUGGESTED_MAJORS = [
  'Khoa học Máy tính',
  'Công nghệ Thông tin',
  'Trí tuệ Nhân tạo',
  'Khoa học Dữ liệu',
  'Kỹ thuật Phần mềm',
  'Hệ thống Thông tin',
  'Mạng máy tính & Viễn thông',
]

const DEMO_ACCOUNTS = [
  {
    label: 'Mentor K24',
    name: 'Nguyễn Minh Anh',
    mssv: '240101',
    detail: 'Nhóm G001 · Vi tích phân 1B',
    isMentor: true,
  },
  {
    label: 'SV K26 · CNTT01',
    name: 'Nguyễn Gia Hân',
    mssv: '260201',
    detail: '3 môn · 3 nhóm ôn tập',
    isMentor: false,
  },
  {
    label: 'SV K26 · CNTT02',
    name: 'Phạm Khánh Linh',
    mssv: '260203',
    detail: '2 nhóm · 1 môn chờ lập nhóm',
    isMentor: false,
  },
]

// Nếu người dùng nhập thuần 6–10 chữ số (MSSV hoặc MSSV+2CCCD) -> tự nối đuôi @student.hcmus.edu.vn
function normalizeIdentifierToEmail(raw = '') {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (!trimmed.includes('@') && /^\d{6,10}$/.test(trimmed)) {
    return `${trimmed}@student.hcmus.edu.vn`
  }
  return trimmed.toLowerCase()
}

// Kiểm tra định dạng email sinh viên linh hoạt (chấp nhận 6–10 số @student.hcmus.edu.vn hoặc email chuẩn)
function isValidEmailFormat(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function mapAuthError(rawMessage = '') {
  const msg = rawMessage.toLowerCase()
  if (msg.includes('invalid login credentials')) {
    return 'MSSV/Email hoặc mật khẩu chưa chính xác. Với tài khoản demo, mật khẩu mặc định là Study@123.'
  }
  if (msg.includes('user already registered')) {
    return 'Email hoặc MSSV này đã tồn tại trên hệ thống. Hãy chuyển sang tab Đăng nhập.'
  }
  if (msg.includes('profiles_mssv_unique_idx') || msg.includes('duplicate key')) {
    return 'MSSV này đã được đăng ký bởi một tài khoản khác.'
  }
  if (msg.includes('password should be at least')) {
    return 'Mật khẩu cần có tối thiểu 6 ký tự.'
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Định dạng email chưa hợp lệ. Ví dụ: 260201@student.hcmus.edu.vn hoặc 2612002923@student.hcmus.edu.vn'
  }
  if (msg.includes('rate limit')) {
    return 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'
  }
  return rawMessage || 'Có lỗi xảy ra khi kết nối máy chủ. Vui lòng thử lại.'
}

export default function Auth() {
  const [isRegister, setIsRegister] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  // Đăng nhập chấp nhận cả MSSV (6–10 số) lẫn Email đầy đủ
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')

  // Thông tin bổ sung khi đăng ký mới
  const [fullName, setFullName] = useState('')
  const [mssv, setMssv] = useState('')
  const [className, setClassName] = useState('CNTT01')
  const [cohort, setCohort] = useState('K26')
  const [isSenior, setIsSenior] = useState(false)
  const [major, setMajor] = useState('Khoa học Máy tính')

  const isPureNumericId = !isRegister && /^\d{6,10}$/.test(identifier.trim())
  const previewLoginEmail = isPureNumericId ? `${identifier.trim()}@student.hcmus.edu.vn` : ''

  const switchMode = (registerMode) => {
    setIsRegister(registerMode)
    setError('')
    setInfoMsg('')
  }

  const handleSelectRole = (senior) => {
    setIsSenior(senior)
    setCohort(senior ? 'K24' : 'K26')
  }

  const handleFillDemo = (acc) => {
    setIsRegister(false)
    setIdentifier(acc.mssv)
    setPassword('Study@123')
    setError('')
    setInfoMsg(`Đã điền tài khoản mẫu: ${acc.name} (${acc.label}). Bấm "Đăng nhập" để vào hệ thống.`)
  }

  // Khi đăng ký, nếu gõ email sinh viên dạng 6-10 số@student... mà ô MSSV đang trống thì tự gợi ý MSSV
  const handleEmailChange = (val) => {
    setIdentifier(val)
    if (isRegister && !mssv.trim()) {
      const match = val.trim().match(/^(\d{6,10})@student\.hcmus\.edu\.vn$/i)
      if (match) {
        const digits = match[1]
        setMssv(digits.length === 10 ? digits.slice(0, 8) : digits)
      }
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfoMsg('')
    setLoading(true)

    try {
      const resolvedEmail = normalizeIdentifierToEmail(identifier)

      if (!isValidEmailFormat(resolvedEmail)) {
        throw new Error(
          isRegister
            ? 'Vui lòng nhập email hợp lệ (VD: 260201@student.hcmus.edu.vn hoặc 2612002923@student.hcmus.edu.vn).'
            : 'Vui lòng nhập MSSV (6–10 chữ số) hoặc Email hợp lệ.'
        )
      }

      if (isRegister) {
        if (!fullName.trim()) {
          throw new Error('Vui lòng nhập họ và tên đầy đủ của bạn.')
        }

        const cleanMssv = mssv.trim()
        if (cleanMssv && !/^\d{6,10}$/.test(cleanMssv)) {
          throw new Error('MSSV chỉ nên gồm 6 đến 10 chữ số (VD: 260201 hoặc 26120029).')
        }

        if (password.length < 6) {
          throw new Error('Mật khẩu cần ít nhất 6 ký tự.')
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: resolvedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              mssv: cleanMssv,
              class_name: isSenior ? '' : className.trim().toUpperCase(),
              cohort,
              is_senior: isSenior,
              major: major.trim() || 'Công nghệ Thông tin',
              status: 'ACTIVE',
            },
          },
        })

        if (signUpError) throw signUpError

        if (data?.user && !data?.session) {
          setInfoMsg('Tài khoản đã tạo thành công! Vui lòng xác nhận email hoặc chuyển sang Đăng nhập.')
          setIsRegister(false)
        }
      } else {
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
                  HCMUS Learning &amp; Mentoring Hub
                </div>
              </div>
            </div>

            <div className="mt-6 lg:mt-8">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/20 text-[11px] font-medium text-sky-100">
                20 Học phần HCMUS · HK1 2026–2027
              </span>
              <h1 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight mt-3">
                Học cùng môn, ghép nhóm chuẩn lịch &amp; cố vấn từ khóa trên
              </h1>
              <p className="text-xs sm:text-[13.5px] text-sky-100/90 mt-2.5 leading-relaxed">
                Không gian kết nối sinh viên theo từng học phần — tích hợp đề cương 5 chương, quản lý lịch bận và duyệt tài liệu minh bạch.
              </p>
            </div>

            <ul className="hidden lg:block space-y-3.5 mt-7 text-[13px]">
              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-3.5 h-3.5 text-sky-200" />
                </div>
                <div>
                  <div className="font-semibold text-white">20 môn chuẩn Khoa &amp; Đề cương 5 chương</div>
                  <div className="text-xs text-sky-100/80">Đầy đủ giảng viên phụ trách và đăng ký theo học phần đang học.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Nhóm ôn tập do Mentor đồng hành</div>
                  <div className="text-xs text-sky-100/80">Sức chứa linh hoạt đến 80 SV, điểm danh và bình chọn tài liệu ≥ 60%.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Cảnh báo trùng lịch &amp; Poll khung giờ</div>
                  <div className="text-xs text-sky-100/80">Đối chiếu lịch bận Sáng/Chiều và đồng bộ tự động vào Lịch tháng.</div>
                </div>
              </li>
            </ul>
          </div>

          <div className="relative z-10 hidden lg:flex items-center justify-between pt-6 mt-6 border-t border-white/15 text-[11.5px] text-sky-100/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              Bảo mật bởi Supabase Auth
            </span>
            <span className="font-semibold text-white/95">HCMUS · CNTT</span>
          </div>
        </div>

        {/* CỘT PHẢI: BIỂU MẪU ĐĂNG NHẬP / ĐĂNG KÝ */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          {/* Thanh chuyển Tab gạch chân xanh chuẩn Moodle 4.x */}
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

          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#1d2125] tracking-tight">
              {isRegister ? 'Tạo hồ sơ sinh viên' : 'Chào mừng bạn trở lại'}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 mt-1">
              {isRegister
                ? 'Hỗ trợ email sinh viên 6–10 số (@student.hcmus.edu.vn) hoặc email cá nhân.'
                : 'Nhập nhanh MSSV 6 số (VD: 260201) hoặc Email đầy đủ để vào hệ thống.'}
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
            {isRegister && (
              <div className="space-y-4 animate-fade-in">
                {/* Họ tên + MSSV */}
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
                      MSSV <span className="font-normal text-slate-400">(6–8 số)</span>
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-mssv"
                        type="text"
                        inputMode="numeric"
                        placeholder="VD: 26120029"
                        value={mssv}
                        onChange={(e) => setMssv(e.target.value.replace(/\s+/g, ''))}
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition font-mono"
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

                {/* Khóa học + Lớp (nếu là SV) + Chuyên ngành */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label htmlFor="auth-cohort" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Khóa học
                    </label>
                    <select
                      id="auth-cohort"
                      value={cohort}
                      onChange={(e) => setCohort(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    >
                      <option value="K27">K27 (Năm 1)</option>
                      <option value="K26">K26 (Năm 1–2)</option>
                      <option value="K25">K25 (Năm 2)</option>
                      <option value="K24">K24 (Năm 3)</option>
                      <option value="K23">K23 (Năm 4)</option>
                      <option value="K22">K22 (Cựu SV)</option>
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

                  <div className={isSenior ? 'sm:col-span-8' : 'sm:col-span-5'}>
                    <label htmlFor="auth-major" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chuyên ngành
                    </label>
                    <input
                      id="auth-major"
                      type="text"
                      list="hcmus-majors"
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      placeholder="Khoa học Máy tính..."
                      className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    />
                    <datalist id="hcmus-majors">
                      {SUGGESTED_MAJORS.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            )}

            {/* Email sinh viên hoặc MSSV */}
            <div>
              <label htmlFor="auth-identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isRegister ? 'Email sinh viên' : 'MSSV hoặc Email sinh viên'}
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
                      : 'VD: 260201 hoặc 2612002923@student.hcmus.edu.vn'
                  }
                  value={identifier}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                />
              </div>

              {previewLoginEmail && (
                <div className="mt-1.5 text-[11.5px] text-[#0f6cbf] font-medium flex items-center gap-1.5 animate-fade-in">
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span>
                    Đăng nhập tự động với: <strong className="font-mono">{previewLoginEmail}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Mật khẩu */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Mật khẩu
                </label>
                {isRegister && password.length > 0 && (
                  <span
                    className={`text-[11px] font-medium ${
                      password.length >= 6 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {password.length >= 6 ? 'Đạt yêu cầu (≥ 6 ký tự)' : `Còn thiếu ${6 - password.length} ký tự`}
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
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
                  <span>{isRegister ? 'Tạo tài khoản Study Connect' : 'Đăng nhập vào hệ thống'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Khung điền nhanh tài khoản Demo 1 chạm (chỉ hiện ở tab Đăng nhập) */}
          {!isRegister && (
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
                  Đăng ký mới trong 30 giây
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <p className="mt-5 text-[11.5px] text-slate-600/90 text-center">
        Study Connect · Nền tảng hỗ trợ học nhóm &amp; cố vấn môn học dành cho sinh viên HCMUS
      </p>
    </div>
  )
}