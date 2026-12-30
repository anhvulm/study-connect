import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getSystemRoleLabel,
  isAdminProfile,
  isModeratorOrAdminProfile,
} from '../constants/academic'
import {
  Search,
  Bell,
  MessageSquare,
  ChevronDown,
  LogOut,
  Award,
  GraduationCap,
  FileText,
  X,
  BookOpen,
  Users,
  CheckCheck,
  CornerDownLeft,
  Clock,
  CheckCircle2,
  Hash,
  UserCog,
  AlertTriangle,
  Calendar,
  Globe,
  HelpCircle,
  ShieldCheck,
  Flag,
  Menu,
  Home,
  LayoutDashboard,
} from 'lucide-react'

function getInitials(name) {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatRelativeTime(isoString) {
  if (!isoString) return 'vừa xong'
  const diffMs = Date.now() - new Date(isoString).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60000))
  if (mins < 60) return `cách đây ${mins} phút`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `cách đây ${hours} giờ`
  const days = Math.floor(hours / 24)
  return `cách đây ${days} ngày`
}

export default function Navbar({
  activeNav,
  selectedCourse,
  onNavigate,
  onSelectCourse,
  onSelectGroup,
  onLogout,
  profile,
  session,
  courses,
  myGroups,
  coursesById,
  notifications = [],
  onMarkNotifRead,
  onMarkAllNotifsRead,
  onOpenNotifPath,
  onOpenOnboarding,
  enrolledCourseIds = new Set(),
}) {
  const [openPanel, setOpenPanel] = useState(null) // 'mobileNav' | 'notif' | 'groups' | 'user' | null
  const [commandOpen, setCommandOpen] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const navRef = useRef(null)
  const searchInputRef = useRef(null)

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  )

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return
    onMarkAllNotifsRead?.()
  }

  const handleOpenNotification = (notif) => {
    if (!notif.is_read) {
      onMarkNotifRead?.(notif.id)
    }
    if (notif.link_path && onOpenNotifPath) {
      onOpenNotifPath(notif.link_path)
    } else if (notif.course) {
      onSelectCourse(notif.course)
    }
    setOpenPanel(null)
  }

  // Đóng dropdown khi bấm ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenPanel(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const openCommandPalette = () => {
    setOpenPanel(null)
    setQuickSearch('')
    setActiveIndex(0)
    setCommandOpen(true)
  }

  // Phím tắt toàn cục Ctrl + K (hoặc Cmd + K) để mở tìm kiếm nhanh
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpenPanel(null)
        setCommandOpen((prev) => {
          if (!prev) {
            setQuickSearch('')
            setActiveIndex(0)
          }
          return !prev
        })
      } else if (e.key === 'Escape') {
        setCommandOpen(false)
        setOpenPanel(null)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  // Tự động focus vào ô nhập khi mở Command Palette
  useEffect(() => {
    if (!commandOpen) return
    const timer = setTimeout(() => searchInputRef.current?.focus(), 30)
    return () => clearTimeout(timer)
  }, [commandOpen])

  // Tìm nhanh 20 môn theo tên, mã môn, khoa, giảng viên + nhóm đang tham gia
  const commandItems = useMemo(() => {
    const q = quickSearch.trim().toLowerCase()

    const matchedGroups = myGroups
      .filter((g) => {
        if (!q) return true
        const cName = coursesById[g.course_id]?.name?.toLowerCase() || ''
        const gCode = g.group_code?.toLowerCase() || ''
        return (
          g.name.toLowerCase().includes(q) ||
          g.schedule_text.toLowerCase().includes(q) ||
          cName.includes(q) ||
          gCode.includes(q)
        )
      })
      .slice(0, 4)
      .map((g) => ({
        key: `group-${g.id}`,
        kind: 'group',
        title: g.name,
        subtitle: `${g.group_code ? `${g.group_code} · ` : ''}${coursesById[g.course_id]?.code || ''} · ${g.schedule_text}`,
        course: coursesById[g.course_id],
        group: g,
      }))

    const matchedCourses = courses
      .filter((c) => {
        if (!q) return true
        const dept = (c.department || '').toLowerCase()
        const lecturers = Array.isArray(c.lecturers) ? c.lecturers.join(' ').toLowerCase() : ''
        return (
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          dept.includes(q) ||
          lecturers.includes(q)
        )
      })
      .sort((a, b) => {
        // Ưu tiên đẩy môn đang đăng ký học lên đầu danh sách gợi ý
        const aEnrolled = enrolledCourseIds.has(a.id) ? 0 : 1
        const bEnrolled = enrolledCourseIds.has(b.id) ? 0 : 1
        if (aEnrolled !== bEnrolled) return aEnrolled - bEnrolled
        return a.name.localeCompare(b.name, 'vi')
      })
      .slice(0, 8)
      .map((c) => ({
        key: `course-${c.id}`,
        kind: 'course',
        title: c.name,
        subtitle: `${c.code} · ${c.department || 'HCMUS'} · ${c.credits} TC`,
        enrolled: enrolledCourseIds.has(c.id),
        course: c,
      }))

    return [...matchedGroups, ...matchedCourses]
  }, [quickSearch, courses, myGroups, coursesById, enrolledCourseIds])

  const executeCommandItem = (item) => {
    if (!item) return
    if (item.kind === 'group' && item.group) {
      onSelectGroup(item.group)
    } else if (item.kind === 'course' && item.course) {
      onSelectCourse(item.course)
    }
    setCommandOpen(false)
  }

  const handlePaletteKeyDown = (e) => {
    if (commandItems.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % commandItems.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + commandItems.length) % commandItems.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      executeCommandItem(commandItems[activeIndex])
    }
  }

  const togglePanel = (name) => {
    setOpenPanel((prev) => (prev === name ? null : name))
  }

  const navItems = useMemo(
    () => [
      { id: 'home', label: 'Trang chủ', Icon: Home },
      { id: 'dashboard', label: 'Trang tổng quan', Icon: LayoutDashboard },
      { id: 'courses', label: 'Khóa học của tôi', Icon: BookOpen },
      ...(isModeratorOrAdminProfile(profile)
        ? [
            {
              id: 'admin',
              label: isAdminProfile(profile) ? 'Quản trị' : 'Kiểm duyệt',
              Icon: ShieldCheck,
            },
          ]
        : []),
    ],
    [profile]
  )

  const isNavItemActive = (itemId) =>
    selectedCourse ? itemId === 'courses' : activeNav === itemId

  return (
    <>
      <header ref={navRef} className="bg-[#004494] text-white sticky top-0 z-40 shadow-sm">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-[58px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Trái: Nút menu mobile/tablet + Biểu trưng + Điều hướng desktop */}
          <div className="flex items-center gap-2 sm:gap-3 lg:gap-6 h-full min-w-0 flex-1">
            <button
              type="button"
              onClick={() => togglePanel('mobileNav')}
              aria-label={openPanel === 'mobileNav' ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              aria-expanded={openPanel === 'mobileNav'}
              aria-controls="mobile-primary-nav"
              className={`lg:hidden p-2 -ml-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                openPanel === 'mobileNav' ? 'bg-white/20 text-white' : 'text-white/90 hover:bg-white/15 hover:text-white'
              }`}
            >
              {openPanel === 'mobileNav' ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPanel(null)
                onNavigate('home')
              }}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
              title="Study Connect — Trang chủ"
            >
              <div className="flex flex-col leading-[0.88] font-black tracking-tighter text-white text-[15px] lg:border-r lg:border-white/25 lg:pr-2.5">
                <span>STUDY</span>
                <span className="text-[11px] font-bold tracking-widest text-sky-200">CONNECT</span>
              </div>
            </button>

            <nav
              aria-label="Điều hướng chính"
              className="hidden lg:flex items-center h-full gap-1 text-[14px] min-w-0"
            >
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.id)
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      setOpenPanel(null)
                      onNavigate(item.id)
                    }}
                    className={`relative h-full px-3 flex items-center font-medium whitespace-nowrap transition cursor-pointer ${
                      isActive ? 'text-white' : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-2 right-2 h-[3px] bg-white rounded-t-xs" />
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Phải: Nút tìm kiếm + Chuông thông báo + Nhóm của tôi + Avatar */}
          <div className="flex items-center gap-1 sm:gap-2 relative shrink-0">
            {/* 1. Nút mở tìm kiếm nhanh */}
            <button
              onClick={openCommandPalette}
              title="Tìm kiếm môn học, giảng viên, nhóm"
              className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 text-xs text-blue-100 transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-sky-200" />
              <span>Tìm kiếm...</span>
            </button>

            <button
              onClick={openCommandPalette}
              title="Tìm kiếm môn học, giảng viên, nhóm"
              className="lg:hidden p-2 rounded-full hover:bg-white/15 transition cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            {/* 2. Chuông thông báo */}
            <div className="relative">
              <button
                onClick={() => togglePanel('notif')}
                title="Các thông báo"
                className={`relative p-2 rounded-full transition cursor-pointer ${
                  openPanel === 'notif' ? 'bg-white/20' : 'hover:bg-white/15'
                }`}
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#dc2626] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#004494] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {openPanel === 'notif' && (
                <div className="fixed inset-x-3 top-[66px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-[385px] bg-white text-slate-800 border border-slate-200 rounded-xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[15px] text-slate-900">Các thông báo</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#e8f2fc] text-[#0f6cbf] text-[11px] font-bold tabular-nums">
                          {unreadCount} mới
                        </span>
                      )}
                    </div>

                    <button
                      onClick={handleMarkAllRead}
                      disabled={unreadCount === 0}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0f6cbf] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-default"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{unreadCount === 0 ? 'Đã đọc hết' : 'Đánh dấu đã đọc'}</span>
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/80">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Chưa có thông báo nào.
                      </div>
                    ) : (
                      notifications.map((n) => {
                        const isUnread = !n.is_read
                        const iconMeta =
                          n.type === 'attendance_danger' ||
                          n.type === 'attendance_absent' ||
                          n.type === 'group_rejected' ||
                          n.type === 'group_locked' ||
                          n.type === 'account_restricted' ||
                          n.type === 'moderation_warning' ||
                          n.type === 'role_revoked'
                            ? { cls: 'bg-red-50 text-red-600 border border-red-200', Icon: AlertTriangle }
                            : n.type === 'report_submitted'
                            ? { cls: 'bg-orange-50 text-orange-600 border border-orange-200', Icon: Flag }
                            : n.type === 'group_proposal_pending' ||
                              n.type === 'role_granted' ||
                              n.type === 'leader_assigned'
                            ? { cls: 'bg-indigo-50 text-indigo-700 border border-indigo-200', Icon: ShieldCheck }
                            : n.type === 'group_approved' ||
                              n.type === 'group_unlocked' ||
                              n.type === 'member_join_approved' ||
                              n.type === 'account_unrestricted' ||
                              n.type === 'report_resolved'
                            ? { cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200', Icon: CheckCircle2 }
                            : n.type === 'member_joined' || n.type === 'member_join_request'
                            ? { cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200', Icon: Users }
                            : n.type === 'schedule_finalized'
                            ? { cls: 'bg-indigo-50 text-indigo-700 border border-indigo-200', Icon: Calendar }
                            : n.type === 'resource_public_approved'
                            ? { cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200', Icon: Globe }
                            : n.type === 'tip'
                            ? { cls: 'bg-amber-50 text-amber-600 border border-amber-200', Icon: Award }
                            : { cls: 'bg-blue-50 text-[#0f6cbf] border border-blue-200', Icon: FileText }
                        const NotifIcon = iconMeta.Icon

                        return (
                          <div
                            key={n.id}
                            onClick={() => handleOpenNotification(n)}
                            className={`px-4 py-3 transition cursor-pointer ${
                              isUnread ? 'bg-[#f4f9ff] hover:bg-[#eaf3fe]' : 'bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconMeta.cls}`}
                              >
                                <NotifIcon className="w-3.5 h-3.5" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`text-[13px] leading-snug line-clamp-2 ${
                                      isUnread ? 'font-semibold text-slate-900' : 'font-normal text-slate-700'
                                    }`}
                                  >
                                    {n.title}
                                  </p>
                                  {isUnread && (
                                    <span
                                      title="Chưa đọc"
                                      className="w-2 h-2 rounded-full bg-[#0f6cbf] shrink-0 mt-1.5"
                                    />
                                  )}
                                </div>

                                {(n.body || n.sub) && (
                                  <p className="text-[11.5px] text-slate-500 mt-0.5 line-clamp-2">
                                    {n.body || n.sub}
                                  </p>
                                )}

                                <div className="flex items-center justify-between gap-2 mt-1.5">
                                  <span className="text-[11px] text-slate-400">
                                    {formatRelativeTime(n.created_at)}
                                  </span>
                                  {n.link_path && (
                                    <span className="text-[11px] font-medium text-[#0f6cbf]">Xem chi tiết</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>

                  <div className="border-t border-slate-200 py-2.5 text-center bg-slate-50/70">
                    <button
                      onClick={() => {
                        setOpenPanel(null)
                        onNavigate('courses')
                      }}
                      className="text-xs font-semibold text-[#0f6cbf] hover:underline cursor-pointer"
                    >
                      Xem tất cả môn học
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Truy cập nhanh Phòng học nhóm */}
            <div className="relative">
              <button
                onClick={() => togglePanel('groups')}
                title="Phòng học nhóm của tôi"
                className={`relative p-2 rounded-full transition cursor-pointer ${
                  openPanel === 'groups' ? 'bg-white/20' : 'hover:bg-white/15'
                }`}
              >
                <MessageSquare className="w-[18px] h-[18px]" />
                {myGroups.length > 0 && (
                  <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#004494]" />
                )}
              </button>

              {openPanel === 'groups' && (
                <div className="fixed inset-x-3 top-[66px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2.5 sm:w-80 bg-white text-slate-800 border border-slate-200 rounded-xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-[15px] text-slate-900">Nhóm của tôi</span>
                    <span className="text-xs text-[#0f6cbf] font-semibold tabular-nums">
                      {myGroups.length} nhóm
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {myGroups.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500">
                        Bạn chưa tham gia nhóm ôn tập nào.
                      </div>
                    ) : (
                      myGroups.map((g) => (
                        <button
                          key={g.id}
                          onClick={() => {
                            onSelectGroup(g)
                            setOpenPanel(null)
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-[#eef5fc] transition flex items-start gap-2.5 cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#e8f1fb] text-[#0f6cbf] flex items-center justify-center shrink-0 mt-0.5">
                            <Users className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-slate-900 truncate">{g.name}</div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {g.group_code ? `${g.group_code} · ` : ''}
                              {coursesById[g.course_id]?.code} · {g.schedule_text}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Avatar tròn + Menu tài khoản (kèm MSSV, Lớp, Môn hỗ trợ) */}
            <div className="relative pl-1">
              <button
                onClick={() => togglePanel('user')}
                className="flex items-center gap-1.5 py-1 pl-1 pr-2 rounded-full hover:bg-white/15 transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-white text-[#004494] font-bold text-[12px] flex items-center justify-center shadow-xs">
                  {getInitials(profile?.full_name)}
                </div>
                {profile?.mssv && (
                  <span className="hidden xl:inline text-xs font-mono font-medium text-sky-100">
                    {profile.mssv}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-white/80" />
              </button>

              {openPanel === 'user' && (
                <div className="absolute right-0 mt-2.5 w-72 max-w-[calc(100vw-1.5rem)] bg-white text-slate-800 border border-slate-200 rounded-xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                  <div className="p-4 border-b border-slate-200 bg-slate-50/80">
                    <div className="font-semibold text-sm text-slate-900">{profile?.full_name || 'Sinh viên'}</div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">{session.user.email}</div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {isAdminProfile(profile) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                          <ShieldCheck className="w-3 h-3" /> {getSystemRoleLabel(profile)} · {profile?.cohort || 'K26'}
                        </span>
                      ) : isModeratorOrAdminProfile(profile) || profile?.is_senior ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                          <Award className="w-3 h-3" /> {getSystemRoleLabel(profile)} · {profile?.cohort || 'K24'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[11px] font-semibold">
                          <GraduationCap className="w-3 h-3" /> {getSystemRoleLabel(profile)} · {profile?.cohort || 'K26'}
                        </span>
                      )}

                      {profile?.mssv && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-mono">
                          <Hash className="w-2.5 h-2.5 text-slate-400" />
                          {profile.mssv}
                        </span>
                      )}

                      {profile?.class_name && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                          {profile.class_name}
                        </span>
                      )}
                    </div>

                    {profile?.support_course_code && (
                      <div className="mt-2 text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                        Môn phụ trách chính: <strong className="font-mono">{profile.support_course_code}</strong>
                      </div>
                    )}
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    {isModeratorOrAdminProfile(profile) && (
                      <button
                        onClick={() => {
                          setOpenPanel(null)
                          onNavigate('admin')
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold text-indigo-700 hover:bg-indigo-50 transition cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Trang Quản trị &amp; Kiểm duyệt</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setOpenPanel(null)
                        onNavigate('profile')
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-[#eef5fc] hover:text-[#0f6cbf] transition cursor-pointer"
                    >
                      <UserCog className="w-4 h-4" />
                      <span>Hồ sơ cá nhân &amp; Mật khẩu</span>
                    </button>
                    {onOpenOnboarding && (
                      <button
                        onClick={() => {
                          setOpenPanel(null)
                          onOpenOnboarding()
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-[#eef5fc] hover:text-[#0f6cbf] transition cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>Hướng dẫn sử dụng</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setOpenPanel(null)
                        onLogout()
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-red-600 hover:bg-red-50 transition cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Menu điều hướng xổ xuống cho mobile & tablet (< 1024px) */}
        {openPanel === 'mobileNav' && (
          <nav
            id="mobile-primary-nav"
            aria-label="Điều hướng di động"
            className="lg:hidden border-t border-white/15 bg-[#003a80] shadow-xl animate-fade-in"
          >
            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2.5 space-y-1">
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.id)
                const ItemIcon = item.Icon
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      setOpenPanel(null)
                      onNavigate(item.id)
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[14px] transition cursor-pointer ${
                      isActive
                        ? 'bg-white/18 text-white font-semibold'
                        : 'text-white/85 hover:bg-white/10 hover:text-white font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <ItemIcon className="w-4 h-4 shrink-0 text-sky-200" />
                      <span>{item.label}</span>
                    </span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-200 shrink-0" />
                    )}
                  </button>
                )
              })}
            </div>
          </nav>
        )}
      </header>

      {/* BẢNG TÌM KIẾM NHANH COMMAND PALETTE (CTRL + K) */}
      {commandOpen && (
        <div
          onClick={() => setCommandOpen(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
          >
            {/* Ô nhập từ khóa */}
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center gap-3">
              <Search className="w-5 h-5 text-[#0f6cbf] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickSearch}
                onChange={(e) => {
                  setQuickSearch(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={handlePaletteKeyDown}
                placeholder="Tìm tên môn, mã môn, khoa, tên giảng viên hoặc nhóm..."
                className="flex-1 text-sm text-slate-900 bg-transparent focus:outline-none placeholder:text-slate-400"
              />
              {quickSearch && (
                <button
                  onClick={() => {
                    setQuickSearch('')
                    setActiveIndex(0)
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setCommandOpen(false)}
                className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-[11px] font-mono text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                ESC
              </button>
            </div>

            {/* Danh sách kết quả */}
            <div className="max-h-80 overflow-y-auto p-2">
              {commandItems.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Không tìm thấy môn học hay nhóm nào khớp với <strong>"{quickSearch}"</strong>.
                </div>
              ) : (
                <div className="space-y-1">
                  {commandItems.map((item, idx) => {
                    const isSelected = idx === activeIndex
                    return (
                      <button
                        key={item.key}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeCommandItem(item)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition cursor-pointer ${
                          isSelected ? 'bg-[#eef5fc] text-[#004494]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              item.kind === 'group'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                            }`}
                          >
                            {item.kind === 'group' ? (
                              <Users className="w-4 h-4" />
                            ) : (
                              <BookOpen className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13.5px] font-semibold truncate">{item.title}</span>
                              {item.enrolled && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold shrink-0">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Đang học
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-slate-500 truncate flex items-center gap-1.5">
                              <span>{item.kind === 'group' ? 'Nhóm của tôi' : 'Môn học'}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 truncate">
                                {item.kind === 'group' && <Clock className="w-3 h-3 shrink-0" />}
                                {item.subtitle}
                              </span>
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0f6cbf] shrink-0">
                            Mở <CornerDownLeft className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Thanh gợi ý phím tắt */}
            <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">↑</kbd>{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">↓</kbd>{' '}
                  di chuyển
                </span>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                    Enter
                  </kbd>{' '}
                  mở nhanh
                </span>
              </div>
              <span>{commandItems.length} kết quả</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}