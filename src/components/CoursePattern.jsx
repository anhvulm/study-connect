export default function CoursePattern({ index = 0, code = '' }) {
  const variant = index % 6

  return (
    <div className="relative h-36 w-full overflow-hidden select-none border-b border-slate-200/80">
      {/* 0: Lưới ca-rô xanh dương đậm (chuẩn thẻ Toán rời rạc trên Moodle HCMUS) */}
      {variant === 0 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#1b75d0" />
          <g opacity="0.28">
            <rect x="0" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="48" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="96" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="144" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="192" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="240" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="288" y="0" width="24" height="150" fill="#0d4f96" />
            <rect x="336" y="0" width="24" height="150" fill="#0d4f96" />
          </g>
          <g opacity="0.22">
            <rect x="0" y="0" width="360" height="22" fill="#083a70" />
            <rect x="0" y="44" width="360" height="22" fill="#083a70" />
            <rect x="0" y="88" width="360" height="22" fill="#083a70" />
            <rect x="0" y="132" width="360" height="22" fill="#083a70" />
          </g>
          <g opacity="0.16" stroke="#ffffff" strokeWidth="1">
            <line x1="36" y1="0" x2="36" y2="150" />
            <line x1="132" y1="0" x2="132" y2="150" />
            <line x1="228" y1="0" x2="228" y2="150" />
            <line x1="324" y1="0" x2="324" y2="150" />
            <line x1="0" y1="33" x2="360" y2="33" />
            <line x1="0" y1="110" x2="360" y2="110" />
          </g>
        </svg>
      )}

      {/* 1: Hình thoi & khối đa giác xanh xám thanh lịch (chuẩn thẻ SHCD) */}
      {variant === 1 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#a8bbc9" />
          <polygon points="0,0 75,0 38,75" fill="#92a8b8" />
          <polygon points="75,0 150,0 112,75" fill="#bfd0dc" />
          <polygon points="150,0 225,0 188,75" fill="#8ea4b5" />
          <polygon points="225,0 300,0 262,75" fill="#c7d6e1" />
          <polygon points="300,0 360,0 338,75" fill="#97adbd" />
          <polygon points="38,75 112,75 75,150" fill="#859cae" />
          <polygon points="112,75 188,75 150,150" fill="#c2d2de" />
          <polygon points="188,75 262,75 225,150" fill="#98aebf" />
          <polygon points="262,75 338,75 300,150" fill="#b7c8d6" />
          <polygon points="0,75 38,75 0,150" fill="#b4c6d4" />
          <polygon points="338,75 360,75 360,150" fill="#879eb0" />
        </svg>
      )}

      {/* 2: Gạch lục giác xám bạc tối giản */}
      {variant === 2 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#b7bec5" />
          <polygon points="0,35 60,0 120,35 120,105 60,140 0,105" fill="#a6aeb6" />
          <polygon points="120,35 180,0 240,35 240,105 180,140 120,105" fill="#c5cbd1" />
          <polygon points="240,35 300,0 360,35 360,105 300,140 240,105" fill="#aeb6be" />
          <polygon points="60,70 120,35 180,70 180,140 120,175 60,140" fill="#9ca5ae" opacity="0.55" />
          <polygon points="180,70 240,35 300,70 300,140 240,175 180,140" fill="#cfd4d9" opacity="0.5" />
        </svg>
      )}

      {/* 3: Khối chéo xanh ngọc học thuật */}
      {variant === 3 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#0d9488" />
          <polygon points="0,0 140,0 85,150 0,150" fill="#0f766e" />
          <polygon points="140,0 255,0 200,150 85,150" fill="#14b8a6" opacity="0.65" />
          <polygon points="255,0 360,0 360,150 200,150" fill="#115e59" opacity="0.7" />
          <circle cx="305" cy="40" r="46" fill="#5eead4" opacity="0.18" />
          <circle cx="62" cy="128" r="38" fill="#99f6e4" opacity="0.14" />
        </svg>
      )}

      {/* 4: Sóng hình học xanh chàm (Indigo) */}
      {variant === 4 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#3730a3" />
          <path d="M0,95 C80,45 140,130 230,82 C295,48 330,72 360,55 L360,150 L0,150 Z" fill="#4f46e5" opacity="0.85" />
          <path d="M0,122 C95,88 180,145 270,104 C315,84 340,98 360,90 L360,150 L0,150 Z" fill="#818cf8" opacity="0.35" />
          <circle cx="72" cy="36" r="24" fill="#a5b4fc" opacity="0.2" />
          <circle cx="295" cy="32" r="14" fill="#c7d2fe" opacity="0.28" />
        </svg>
      )}

      {/* 5: Lưới khối màu hổ phách dịu */}
      {variant === 5 && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="none" className="w-full h-full">
          <rect width="360" height="150" fill="#d97706" />
          <rect x="0" y="0" width="90" height="75" fill="#b45309" opacity="0.55" />
          <rect x="90" y="75" width="90" height="75" fill="#f59e0b" opacity="0.55" />
          <rect x="180" y="0" width="90" height="75" fill="#fbbf24" opacity="0.32" />
          <rect x="270" y="75" width="90" height="75" fill="#92400e" opacity="0.45" />
          <polygon points="90,0 180,75 90,75" fill="#fef3c7" opacity="0.18" />
          <polygon points="270,0 360,75 270,75" fill="#fef3c7" opacity="0.18" />
        </svg>
      )}

      {/* Nhãn mã môn góc trên trái tinh gọn */}
      {code && (
        <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-slate-900/35 backdrop-blur-xs text-white text-[11px] font-mono font-semibold tracking-wide border border-white/25">
          {code}
        </span>
      )}
    </div>
  )
}