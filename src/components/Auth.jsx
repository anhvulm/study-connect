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

function mapAuthError(rawMessage = '') {
  const msg = rawMessage.toLowerCase()
  if (msg.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu chưa chính xác. Bạn kiểm tra lại nhé.'
  }
  if (msg.includes('user already registered')) {
    return 'Email này đã được đăng ký trước đó. Hãy chuyển sang tab Đăng nhập.'
  }
  if (msg.includes('password should be at least')) {
    return 'Mật khẩu cần có tối thiểu 6 ký tự.'
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Định dạng email chưa hợp lệ. Ví dụ: mssv@student.hcmus.edu.vn'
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

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [cohort, setCohort] = useState('K26')
  const [isSenior, setIsSenior] = useState(false)
  const [major, setMajor] = useState('Khoa học Máy tính')

  const switchMode = (registerMode) => {
    setIsRegister(registerMode)
    setError('')
    setInfoMsg('')
  }

  const handleSelectRole = (senior) => {
    setIsSenior(senior)
    setCohort(senior ? 'K23' : 'K26')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfoMsg('')
    setLoading(true)

    try {
      const cleanEmail = email.trim()

      if (isRegister) {
        if (!fullName.trim()) {
          throw new Error('Vui lòng nhập họ và tên đầy đủ của bạn.')
        }
        if (password.length < 6) {
          throw new Error('Mật khẩu cần ít nhất 6 ký tự.')
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              cohort,
              is_senior: isSenior,
              major: major.trim() || 'Công nghệ Thông tin',
            },
          },
        })

        if (signUpError) throw signUpError

        if (data?.user && !data?.session) {
          setInfoMsg('Tài khoản đã tạo thành công! Vui lòng kiểm tra email xác nhận hoặc đăng nhập.')
          setIsRegister(false)
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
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
      {/* Khung thẻ chia đôi nổi trên nền xanh pastel của toàn hệ thống */}
      <div className="w-full max-w-[960px] bg-white border border-[#cfe0f0] rounded-2xl shadow-[0_14px_40px_rgba(0,68,148,0.10)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fade-in">
        {/* CỘT TRÁI: THƯƠNG HIỆU & GIÁ TRỊ HỌC THUẬT */}
        <div className="lg:col-span-5 relative bg-[#004494] text-white p-6 sm:p-8 lg:p-9 flex flex-col justify-between overflow-hidden">
          {/* Đồ họa nền đồng bộ với Hero Banner Trang chủ */}
          <svg
            viewBox="0 0 420 580"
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
            <rect width="420" height="580" fill="url(#authBg)" />
            <g stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1">
              <line x1="0" y1="96" x2="420" y2="96" />
              <line x1="0" y1="192" x2="420" y2="192" />
              <line x1="0" y1="288" x2="420" y2="288" />
              <line x1="0" y1="384" x2="420" y2="384" />
              <line x1="0" y1="480" x2="420" y2="480" />
              <line x1="105" y1="0" x2="105" y2="580" />
              <line x1="210" y1="0" x2="210" y2="580" />
              <line x1="315" y1="0" x2="315" y2="580" />
            </g>
            <circle cx="360" cy="85" r="115" fill="#38bdf8" opacity="0.14" />
            <circle cx="40" cy="520" r="130" fill="#ffffff" opacity="0.06" />
          </svg>

          <div className="relative z-10">
            {/* Logo đồng bộ Navbar */}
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
                Học kỳ 1 · 2026–2027
              </span>
              <h1 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight mt-3">
                Học cùng môn, ghép nhóm nhanh &amp; nhận cố vấn từ khóa trên
              </h1>
              <p className="text-xs sm:text-[13.5px] text-sky-100/90 mt-2.5 leading-relaxed">
                Không gian kết nối sinh viên theo từng học phần — bổ trợ trực tiếp cho việc tự học và ôn thi cuối kỳ.
              </p>
            </div>

            {/* 3 điểm nổi bật (hiển thị gọn trên desktop, ẩn bớt trên mobile nhỏ để form lên cao) */}
            <ul className="hidden lg:block space-y-3.5 mt-7 text-[13px]">
              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="w-3.5 h-3.5 text-sky-200" />
                </div>
                <div>
                  <div className="font-semibold text-white">Tự đăng ký nhóm ôn tập</div>
                  <div className="text-xs text-sky-100/80">Lọc nhanh theo mục tiêu điểm số, hình thức học và sĩ số.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Góc Cố vấn Khóa trên</div>
                  <div className="text-xs text-sky-100/80">Đọc kinh nghiệm thực chiến và vai trò môn học ở năm sau.</div>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-white/14 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                </div>
                <div>
                  <div className="font-semibold text-white">Thống nhất lịch &amp; Kho tài liệu</div>
                  <div className="text-xs text-sky-100/80">Bình chọn giờ rảnh, chốt lịch đồng bộ thẳng lên Lịch tháng.</div>
                </div>
              </li>
            </ul>
          </div>

          <div className="relative z-10 hidden lg:flex items-center justify-between pt-6 mt-6 border-t border-white/15 text-[11.5px] text-sky-100/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              Bảo mật bởi Supabase Auth
            </span>
            <span className="font-semibold text-white/95">Khoa CNTT</span>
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
                ? 'Chọn vai trò Khóa dưới hoặc Khóa trên để hệ thống gắn huy hiệu phù hợp.'
                : 'Đăng nhập bằng email đã tạo để vào không gian các môn học của bạn.'}
            </p>
          </div>

          {/* Thông báo lỗi / thành công */}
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
                {/* Họ và tên */}
                <div>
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

                {/* Chọn vai trò Khóa dưới / Khóa trên */}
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
                      <div className="text-[13px] font-bold text-slate-900">Khóa dưới</div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">Tìm nhóm &amp; ôn tập môn</div>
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
                      <div className="text-[13px] font-bold text-slate-900">Khóa trên</div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">Cố vấn &amp; chia sẻ lộ trình</div>
                    </button>
                  </div>
                </div>

                {/* Khóa học + Chuyên ngành */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-cohort" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Khóa học
                    </label>
                    <select
                      id="auth-cohort"
                      value={cohort}
                      onChange={(e) => setCohort(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                    >
                      <option value="K26">K26 (Năm 1)</option>
                      <option value="K25">K25 (Năm 2)</option>
                      <option value="K24">K24 (Năm 3)</option>
                      <option value="K23">K23 (Năm 4)</option>
                      <option value="K22">K22 (Cựu sinh viên)</option>
                    </select>
                  </div>

                  <div>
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

            {/* Email sinh viên */}
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email sinh viên
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="mssv@student.hcmus.edu.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15 transition"
                />
              </div>
            </div>

            {/* Mật khẩu có nút ẩn/hiện */}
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

            {/* Nút hành động chính */}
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

          {/* Dòng chuyển đổi nhanh dưới chân form */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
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

      {/* Ghi chú học thuật mảnh dưới chân trang */}
      <p className="mt-5 text-[11.5px] text-slate-600/90 text-center">
        Study Connect · Nền tảng hỗ trợ học nhóm &amp; cố vấn môn học dành cho sinh viên CNTT
      </p>
    </div>
  )
}