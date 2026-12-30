import { useEffect, useState } from 'react'
import { isModeratorOrAdminProfile } from '../constants/academic'
import {
  BookmarkCheck,
  Users,
  Calendar,
  FileText,
  X,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react'

const STEPS = [
  {
    icon: BookmarkCheck,
    iconBg: 'bg-[#e8f1fb] text-[#004494] border-[#cfe2f7]',
    title: 'Đăng ký học phần',
    description:
      'Vào mục Khóa học của tôi, lọc theo khoa/đơn vị và bấm Đăng ký môn cho các học phần đang học.',
    chips: ['20 học phần HCMUS', 'Đề cương 5 chương', 'Danh sách giảng viên'],
  },
  {
    icon: Users,
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    title: 'Tham gia hoặc tạo nhóm ôn tập',
    description:
      'Mở môn học để xem Góc Khóa trên, tham gia nhóm ôn tập (1 chạm) hoặc gửi đề xuất lập nhóm mới.',
    chips: ['Tối đa 80 SV/nhóm', 'Mentor khóa trên', 'Kiểm duyệt minh bạch'],
  },
  {
    icon: Calendar,
    iconBg: 'bg-amber-50 text-amber-700 border-amber-200',
    title: 'Quản lý lịch bận & Mốc thời gian',
    description:
      'Đánh dấu khung giờ bận tại Trang tổng quan để hệ thống tự cảnh báo trùng giờ, hoặc dùng mục "Đề xuất khoảng thời gian rảnh" trong phòng nhóm.',
    chips: ['Cảnh báo trùng lịch', 'Đề xuất lịch rảnh', 'Lịch tháng tự động'],
  },
  {
    icon: FileText,
    iconBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    title: 'Học nhóm, điểm danh & Tài liệu',
    description:
      'Thảo luận trực tuyến, theo dõi điểm danh, chia sẻ tài liệu (≥ 60% đồng ý tự Public) và dùng nút Báo cáo vi phạm nếu gặp nội dung không phù hợp.',
    chips: ['Chat Realtime', 'Xuất CSV điểm danh', 'Báo cáo vi phạm'],
    note: 'Mở lại hướng dẫn bất cứ lúc nào qua nút ? ở góc dưới phải.',
  },
]

export default function OnboardingModal({ profile = null, onClose }) {
  const [step, setStep] = useState(0)
  const isModOrAdmin = isModeratorOrAdminProfile(profile)
  const totalSteps = STEPS.length
  const current = STEPS[step]
  const StepIcon = current.icon
  const isFirst = step === 0
  const isLast = step === totalSteps - 1

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose(false)
      } else if (e.key === 'ArrowRight' && step < totalSteps - 1) {
        setStep((prev) => prev + 1)
      } else if (e.key === 'ArrowLeft' && step > 0) {
        setStep((prev) => prev - 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, step, totalSteps])

  return (
    <div
      onClick={() => onClose(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#cfe0f0] rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
      >
        {/* Header xanh đồng bộ thương hiệu Study Connect */}
        <div className="bg-[#004494] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200">
              Hướng dẫn nhanh · Bước {step + 1} / {totalSteps}
            </div>
            <div className="text-base font-bold tracking-tight mt-0.5">
              Chào mừng đến Study Connect
            </div>
          </div>
          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="Đóng hướng dẫn"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung từng bước */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${current.iconBg}`}
            >
              <StepIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2
                id="onboarding-title"
                className="text-lg font-bold text-[#1d2125] tracking-tight"
              >
                {current.title}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {current.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {current.chips.map((chip) => (
              <span
                key={chip}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f5f9fe] border border-[#cfe2f7] text-[#004494] text-xs font-medium"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0f6cbf] shrink-0" />
                {chip}
              </span>
            ))}
          </div>

          {current.note && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div>{current.note}</div>
              {isModOrAdmin && (
                <div className="text-indigo-700 font-medium">
                  Bạn có quyền mở mục Quản trị / Kiểm duyệt (/admin) trên thanh điều hướng để duyệt đề xuất nhóm và xử lý báo cáo.
                </div>
              )}
            </div>
          )}

          {/* Thanh tiến trình 4 chấm */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {STEPS.map((item, idx) => (
              <button
                key={item.title}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Chuyển đến bước ${idx + 1}: ${item.title}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-7 bg-[#004494]'
                    : idx < step
                    ? 'w-2 bg-[#0f6cbf]/50 hover:bg-[#0f6cbf]'
                    : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Thanh điều hướng dưới cùng */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onClose(true)}
            title="Tắt tự động hiển thị hướng dẫn cho tài khoản này trên trình duyệt hiện tại"
            className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            Không hiện nữa
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStep((prev) => prev - 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại</span>
              </button>
            )}

            <button
              type="button"
              onClick={isLast ? () => onClose(false) : () => setStep((prev) => prev + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold transition cursor-pointer shadow-xs"
            >
              <span>{isLast ? 'Bắt đầu sử dụng' : 'Tiếp theo'}</span>
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
