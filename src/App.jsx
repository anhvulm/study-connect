import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import Navbar from './components/Navbar'
import CoursePattern from './components/CoursePattern'
import { checkScheduleConflicts, parseScheduleSlots } from './utils/scheduleConflict'

const CourseDetail = lazy(() => import('./components/CourseDetail'))
const GroupRoom = lazy(() => import('./components/GroupRoom'))
const BusySchedulePanel = lazy(() => import('./components/BusySchedulePanel'))
const ProfilePage = lazy(() => import('./components/ProfilePage'))
import {
  Search,
  ArrowRight,
  X,
  Calendar,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CheckCircle2,
  Award,
  FileText,
  HelpCircle,
  History,
  Building2,
  UserCheck,
  BookmarkPlus,
  BookmarkCheck,
  ListChecks,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react'

const DEPARTMENTS_ORDER = [
  'CNTT',
  'Toán - Tin học',
  'Vật lý - VLKT',
  'Hóa học',
  'Sinh học',
  'Thỉnh giảng PLĐC',
]

// Khung xương tải toàn trang (giữ thanh xanh + khung trắng nên không bị giật bố cục)
function AppShellSkeleton() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="bg-[#004494] h-[58px] w-full shadow-sm" />
      <main className="flex-1 w-full max-w-[1260px] mx-auto px-3 sm:px-6 py-5 sm:py-6">
        <div className="bg-white border border-[#d6e4f0] rounded-2xl px-5 sm:px-9 py-6 sm:py-8 min-h-[80vh] animate-pulse space-y-6">
          <div className="h-8 w-56 bg-slate-200 rounded-lg" />
          <div className="h-10 w-full bg-slate-100 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="h-36 bg-slate-200/80" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 w-3/4 bg-slate-200 rounded" />
                  <div className="h-3 w-1/3 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}

function ContentSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-center justify-between">
        <div className="h-8 w-52 bg-slate-200 rounded-lg" />
        <div className="h-9 w-32 bg-slate-200 rounded-lg" />
      </div>
      <div className="h-11 w-full bg-slate-100 rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="h-36 bg-slate-200/75" />
            <div className="p-4 space-y-2.5">
              <div className="h-4 w-4/5 bg-slate-200 rounded" />
              <div className="h-3 w-1/3 bg-slate-100 rounded" />
              <div className="h-3 w-full bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [loadingData, setLoadingData] = useState(true)
  const [recoveryMode, setRecoveryMode] = useState(false)

  const [courses, setCourses] = useState([])
  const [allGroups, setAllGroups] = useState([])
  const [myMemberships, setMyMemberships] = useState([])
  const [myEnrollments, setMyEnrollments] = useState([])
  const [busySchedules, setBusySchedules] = useState([])
  const [allTips, setAllTips] = useState([])
  const [allResources, setAllResources] = useState([])
  const [personalNotifications, setPersonalNotifications] = useState([])

  // Ghi nhớ 3 môn truy cập gần đây theo từng tài khoản
  const [recentCourseIds, setRecentCourseIds] = useState([])

  // Lọc & chế độ hiển thị ở "Khóa học của tôi"
  const [searchQuery, setSearchQuery] = useState('')
  const [courseFilter, setCourseFilter] = useState('all') // 'all' | 'enrolled' | 'joined'
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [sortBy, setSortBy] = useState('enrolled') // 'enrolled' | 'name' | 'code'
  const [viewMode, setViewMode] = useState('card')

  // Trạng thái nút đăng ký môn & thông báo nổi (Toast)
  const [enrollingId, setEnrollingId] = useState(null)
  const [toast, setToast] = useState(null) // { type: 'success' | 'warn', text: string }

  // Ngăn kéo tiện ích cạnh phải & mẹo trợ giúp
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [showHelpTip, setShowHelpTip] = useState(false)

  // Trang tổng quan: Lịch tháng & Mốc thời gian
  const [today] = useState(() => new Date())
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [timelineSearch, setTimelineSearch] = useState('')

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoadingAuth(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
        navigate('/reset-password', { replace: true })
      }
    })

    return () => subscription.unsubscribe()
  }, [navigate])

  // Đóng modal / ngăn kéo nhanh bằng phím Esc
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false)
        setShowHelpTip(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchAllData = useCallback(async (userId, silent = false) => {
    if (!silent) setLoadingData(true)

    const [
      { data: profileData },
      { data: coursesData },
      { data: groupsData },
      { data: memberData },
      { data: enrollData },
      { data: busyData },
      { data: tipsData },
      { data: resourcesData },
      { data: notifData },
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('courses').select('*').order('code', { ascending: true }),
      supabase.from('study_groups').select('*').order('created_at', { ascending: false }),
      supabase.from('group_members').select('*').eq('user_id', userId),
      supabase.from('course_enrollments').select('*').eq('user_id', userId),
      supabase
        .from('user_busy_schedules')
        .select('*')
        .eq('user_id', userId)
        .order('day_of_week', { ascending: true }),
      supabase
        .from('senior_tips')
        .select('id, title, course_id, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('resources')
        .select('id, title, tag, course_id, is_public, created_at')
        .eq('is_public', true)
        .order('created_at', { ascending: false }),
      supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30),
    ])

    if (profileData) setProfile(profileData)
    setCourses(coursesData || [])
    setAllGroups(groupsData || [])
    setMyMemberships(memberData || [])
    setMyEnrollments(enrollData || [])
    setBusySchedules(busyData || [])
    setAllTips(tipsData || [])
    setAllResources(resourcesData || [])
    setPersonalNotifications(notifData || [])
    setLoadingData(false)
  }, [])

  useEffect(() => {
    const uid = session?.user?.id
    if (!uid) return
    let cancelled = false
    const loadSession = async () => {
      await fetchAllData(uid, true)
      if (cancelled) return
      try {
        const saved = localStorage.getItem(`sc_recent_courses_${uid}`)
        setRecentCourseIds(saved ? JSON.parse(saved) : [])
      } catch {
        setRecentCourseIds([])
      }
    }
    void loadSession()
    return () => {
      cancelled = true
    }
  }, [session?.user?.id, fetchAllData])

  // Nhận thông báo cá nhân Realtime từ Supabase
  useEffect(() => {
    const uid = session?.user?.id
    if (!uid) return
    const channel = supabase
      .channel(`user-notifications-${uid}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const incoming = payload.new
          if (!incoming?.id) return
          setPersonalNotifications((prev) =>
            prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev].slice(0, 30)
          )
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const updated = payload.new
          if (!updated?.id) return
          setPersonalNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const removedId = payload.old?.id
          if (!removedId) return
          setPersonalNotifications((prev) => prev.filter((n) => n.id !== removedId))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [session?.user?.id])

  const handleMarkNotifRead = async (notifId) => {
    if (!session?.user?.id || !notifId) return
    setPersonalNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n))
    )
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notifId)
      .eq('user_id', session.user.id)
  }

  const handleMarkAllNotifsRead = async () => {
    if (!session?.user?.id) return
    setPersonalNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', session.user.id)
      .eq('is_read', false)
  }

  const handleOpenNotifPath = (linkPath) => {
    if (!linkPath) return
    navigate(linkPath)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const recordRecentCourse = (courseId) => {
    if (!session?.user || !courseId) return
    setRecentCourseIds((prev) => {
      const next = [courseId, ...prev.filter((id) => id !== courseId)].slice(0, 3)
      try {
        localStorage.setItem(`sc_recent_courses_${session.user.id}`, JSON.stringify(next))
      } catch {
        // Bỏ qua nếu không ghi được localStorage
      }
      return next
    })
  }

  const coursesById = useMemo(() => {
    const map = {}
    courses.forEach((c) => {
      map[c.id] = c
    })
    return map
  }, [courses])

  const courseIndexById = useMemo(() => {
    const map = {}
    courses.forEach((c, idx) => {
      map[c.id] = idx
    })
    return map
  }, [courses])

  // Điều hướng đồng bộ theo URL (F5 / Share link / Back-Forward trình duyệt)
  const groupMatch = matchPath('/courses/:courseCode/groups/:groupId', location.pathname)
  const courseMatch = matchPath('/courses/:courseCode', location.pathname)
  const isProfilePage = location.pathname === '/profile'
  const isResetPage = location.pathname === '/reset-password'

  const activeNav =
    location.pathname === '/'
      ? 'home'
      : location.pathname.startsWith('/dashboard')
      ? 'dashboard'
      : isProfilePage
      ? 'profile'
      : 'courses'

  const activeCourseCode = groupMatch?.params?.courseCode || courseMatch?.params?.courseCode || null
  const activeGroupId = groupMatch?.params?.groupId || null

  const selectedCourse = useMemo(
    () =>
      activeCourseCode
        ? courses.find((c) => c.code.toUpperCase() === decodeURIComponent(activeCourseCode).toUpperCase()) || null
        : null,
    [activeCourseCode, courses]
  )

  const selectedGroup = useMemo(
    () => (activeGroupId ? allGroups.find((g) => g.id === activeGroupId) || null : null),
    [activeGroupId, allGroups]
  )

  const handleOpenCourse = (course) => {
    if (!course) return
    recordRecentCourse(course.id)
    navigate(`/courses/${encodeURIComponent(course.code)}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenGroup = (group, courseOverride = null) => {
    if (!group) return
    const targetCourse = courseOverride || coursesById[group.course_id] || selectedCourse
    if (!targetCourse) return
    recordRecentCourse(targetCourse.id)
    navigate(`/courses/${encodeURIComponent(targetCourse.code)}/groups/${group.id}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNavigate = (tab) => {
    const routeMap = {
      home: '/',
      dashboard: '/dashboard',
      courses: '/courses',
      profile: '/profile',
    }
    navigate(routeMap[tab] || '/courses')
    if (session?.user) fetchAllData(session.user.id, true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleLogout = async () => {
    setRecoveryMode(false)
    await supabase.auth.signOut()
    setProfile(null)
    setRecentCourseIds([])
    setMyEnrollments([])
    setBusySchedules([])
    setPersonalNotifications([])
    setLoadingData(true)
    navigate('/courses', { replace: true })
  }

  const myGroupIds = useMemo(() => new Set(myMemberships.map((m) => m.group_id)), [myMemberships])

  // Bảo vệ URL trực tiếp: nếu URL trỏ tới môn không tồn tại hoặc nhóm chưa tham gia
  useEffect(() => {
    if (!session || loadingData || isResetPage) return
    let warnText = ''
    if (activeCourseCode && !selectedCourse) {
      navigate('/courses', { replace: true })
      warnText = `Không tìm thấy học phần "${decodeURIComponent(activeCourseCode)}".`
    } else if (activeGroupId && selectedCourse) {
      if (!selectedGroup) {
        navigate(`/courses/${encodeURIComponent(selectedCourse.code)}`, { replace: true })
        warnText = 'Nhóm ôn tập không tồn tại hoặc đã bị xóa.'
      } else if (!myGroupIds.has(selectedGroup.id)) {
        navigate(`/courses/${encodeURIComponent(selectedCourse.code)}`, { replace: true })
        warnText = 'Bạn cần tham gia nhóm trước khi mở phòng học nhóm.'
      }
    }
    if (!warnText) return
    const timer = setTimeout(() => showToast(warnText, 'warn'), 0)
    return () => clearTimeout(timer)
  }, [
    session,
    loadingData,
    isResetPage,
    activeCourseCode,
    activeGroupId,
    selectedCourse,
    selectedGroup,
    myGroupIds,
    navigate,
    showToast,
  ])
  const myGroups = useMemo(() => allGroups.filter((g) => myGroupIds.has(g.id)), [allGroups, myGroupIds])
  const myCourseIds = useMemo(() => new Set(myGroups.map((g) => g.course_id)), [myGroups])

  const enrolledCourseIds = useMemo(
    () => new Set(myEnrollments.map((e) => e.course_id)),
    [myEnrollments]
  )
  const enrollmentsByCourseId = useMemo(() => {
    const map = {}
    myEnrollments.forEach((e) => {
      map[e.course_id] = e
    })
    return map
  }, [myEnrollments])

  // Danh sách các đơn vị/khoa kèm số môn để hiển thị thanh lọc nhanh
  const departmentStats = useMemo(() => {
    const counts = {}
    courses.forEach((c) => {
      const dept = c.department || 'Khác'
      counts[dept] = (counts[dept] || 0) + 1
    })
    const keys = Object.keys(counts).sort((a, b) => {
      const ia = DEPARTMENTS_ORDER.indexOf(a)
      const ib = DEPARTMENTS_ORDER.indexOf(b)
      if (ia !== -1 && ib !== -1) return ia - ib
      if (ia !== -1) return -1
      if (ib !== -1) return 1
      return a.localeCompare(b, 'vi')
    })
    return keys.map((name) => ({ name, count: counts[name] }))
  }, [courses])

  const handleToggleEnroll = async (course, e) => {
    if (e) e.stopPropagation()
    if (!session?.user || !course) return

    const alreadyEnrolled = enrolledCourseIds.has(course.id)

    // Chặn hủy đăng ký môn nếu tài khoản đang là thành viên/mentor nhóm của môn này
    if (alreadyEnrolled && myCourseIds.has(course.id)) {
      showToast(
        `Bạn đang tham gia nhóm của môn ${course.code}. Hãy rời nhóm trước khi hủy đăng ký môn.`,
        'warn'
      )
      return
    }

    setEnrollingId(course.id)
    try {
      if (alreadyEnrolled) {
        const { error } = await supabase
          .from('course_enrollments')
          .delete()
          .eq('user_id', session.user.id)
          .eq('course_id', course.id)
        if (error) throw error
        showToast(`Đã hủy đăng ký học phần ${course.code} — ${course.name}.`)
      } else {
        const defaultLecturer =
          Array.isArray(course.lecturers) && course.lecturers.length > 0 ? course.lecturers[0] : null
        const { error } = await supabase.from('course_enrollments').insert([
          {
            user_id: session.user.id,
            course_id: course.id,
            selected_lecturer: defaultLecturer,
          },
        ])
        if (error) throw error
        showToast(`Đã đăng ký môn ${course.code} — ${course.name}. Bạn có thể tham gia nhóm của môn này!`)
      }
      await fetchAllData(session.user.id, true)
    } catch (err) {
      console.error('Lỗi cập nhật đăng ký học phần:', err)
      const detail = err?.message || err?.error_description
      showToast(
        detail
          ? `Không thể cập nhật đăng ký môn: ${detail}`
          : 'Không thể cập nhật trạng thái đăng ký môn. Vui lòng thử lại.',
        'warn'
      )
    } finally {
      setEnrollingId(null)
    }
  }

  if (loadingAuth) {
    return <AppShellSkeleton />
  }

  const showRecovery = recoveryMode || (isResetPage && Boolean(session))
  if (!session || showRecovery) {
    return (
      <Auth
        recoveryMode={showRecovery}
        onRecoveryComplete={() => {
          setRecoveryMode(false)
          navigate(session ? '/courses' : '/', { replace: true })
          if (session) showToast('Đã đặt lại mật khẩu thành công!')
        }}
      />
    )
  }

  // Chỉ tính tài liệu công khai (is_public !== false) cho chỉ số toàn môn & chuông thông báo
  const publicResources = allResources.filter((r) => r.is_public !== false)

  // 3 môn truy cập gần đây
  const recentCourses = recentCourseIds.map((id) => coursesById[id]).filter(Boolean)

  // Thông báo cá nhân hóa từ bảng public.notifications (đồng bộ Realtime)
  const notifications = personalNotifications

  const displayedCourses = courses
    .filter((c) => {
      if (courseFilter === 'enrolled' && !enrolledCourseIds.has(c.id)) return false
      if (courseFilter === 'joined' && !myCourseIds.has(c.id)) return false
      if (departmentFilter !== 'all' && (c.department || 'Khác') !== departmentFilter) return false

      const q = searchQuery.trim().toLowerCase()
      if (!q) return true
      const lecturersStr = Array.isArray(c.lecturers) ? c.lecturers.join(' ').toLowerCase() : ''
      const deptStr = (c.department || '').toLowerCase()
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        deptStr.includes(q) ||
        lecturersStr.includes(q)
      )
    })
    .sort((a, b) => {
      if (sortBy === 'enrolled') {
        const aEn = enrolledCourseIds.has(a.id) ? 0 : 1
        const bEn = enrolledCourseIds.has(b.id) ? 0 : 1
        if (aEn !== bEn) return aEn - bEn
        return a.name.localeCompare(b.name, 'vi')
      }
      return sortBy === 'code' ? a.code.localeCompare(b.code) : a.name.localeCompare(b.name, 'vi')
    })

  const filteredTimelineGroups = myGroups.filter((g) => {
    const q = timelineSearch.toLowerCase()
    const cName = coursesById[g.course_id]?.name?.toLowerCase() || ''
    return g.name.toLowerCase().includes(q) || g.schedule_text.toLowerCase().includes(q) || cName.includes(q)
  })

  // Dựng lịch tháng chuẩn Moodle
  const year = calendarMonth.getFullYear()
  const month = calendarMonth.getMonth()
  const firstDayJs = new Date(year, month, 1).getDay()
  const startOffset = firstDayJs === 0 ? 6 : firstDayJs - 1
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const calendarCells = []
  for (let i = 0; i < startOffset; i++) calendarCells.push(null)
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d)

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeNav={activeNav}
        selectedCourse={selectedCourse}
        onNavigate={handleNavigate}
        onSelectCourse={handleOpenCourse}
        onSelectGroup={(g) => handleOpenGroup(g)}
        onLogout={handleLogout}
        profile={profile}
        session={session}
        courses={courses}
        myGroups={myGroups}
        coursesById={coursesById}
        notifications={notifications}
        onMarkNotifRead={handleMarkNotifRead}
        onMarkAllNotifsRead={handleMarkAllNotifsRead}
        onOpenNotifPath={handleOpenNotifPath}
        enrolledCourseIds={enrolledCourseIds}
      />

      {/* Thông báo nổi (Toast) khi đăng ký/hủy môn */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-xl border text-xs sm:text-[13px] font-medium flex items-center gap-2 ${
              toast.type === 'warn'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#003575] border-[#0f6cbf] text-white'
            }`}
          >
            {toast.type === 'warn' ? (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Nút cạnh phải mở nhanh ngăn kéo giống Moodle HCMUS */}
      <button
        onClick={() => setDrawerOpen((prev) => !prev)}
        title="Mở bảng nhóm & lịch nhanh"
        className="fixed right-0 top-[74px] z-30 w-9 h-9 bg-white/95 border border-r-0 border-slate-300 rounded-l-full shadow-xs hover:bg-[#e8f1fb] text-[#0f6cbf] cursor-pointer hidden xl:flex items-center justify-center transition"
      >
        {drawerOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {drawerOpen && (
        <aside className="fixed right-0 top-[58px] bottom-0 w-80 bg-white border-l border-slate-200 shadow-xl z-30 p-5 overflow-y-auto hidden xl:block animate-fade-in">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <span className="font-semibold text-sm text-slate-900">Nhóm đang tham gia ({myGroups.length})</span>
            <button onClick={() => setDrawerOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          {myGroups.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Bạn chưa đăng ký nhóm nào. Đăng ký học phần và chọn một môn trong <strong>Khóa học của tôi</strong> để tham gia.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myGroups.map((g) => {
                const conflict = checkScheduleConflicts(g, busySchedules, myGroups, g.id)
                return (
                  <button
                    key={g.id}
                    onClick={() => {
                      const c = coursesById[g.course_id]
                      if (c) handleOpenGroup(g, c)
                      setDrawerOpen(false)
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      conflict.hasConflict
                        ? 'border-red-300 bg-red-50/40 hover:border-red-500'
                        : 'border-slate-200 hover:border-[#0f6cbf] hover:bg-[#f5f9fe]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-semibold text-[#0f6cbf]">
                      <span>{coursesById[g.course_id]?.code}</span>
                      {conflict.hasConflict ? (
                        <span className="inline-flex items-center gap-0.5 text-red-600 font-sans">
                          <AlertTriangle className="w-3 h-3" /> Trùng lịch
                        </span>
                      ) : (
                        g.group_code && <span className="text-slate-400">{g.group_code}</span>
                      )}
                    </div>
                    <div className="text-[13px] font-semibold text-slate-900 mt-0.5">{g.name}</div>
                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {g.schedule_text}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </aside>
      )}

      {/* KHUNG TRẮNG NỔI TRUNG TÂM */}
      <main className="flex-1 w-full max-w-[1260px] mx-auto px-3 sm:px-6 py-5 sm:py-6">
        <div className="bg-white border border-[#d6e4f0] rounded-2xl shadow-[0_2px_16px_rgba(0,68,148,0.06)] px-5 sm:px-9 py-6 sm:py-8 min-h-[80vh]">
          <Suspense fallback={<ContentSkeleton />}>
          {loadingData && !selectedCourse && !isProfilePage ? (
            <ContentSkeleton />
          ) : isProfilePage ? (
            <ProfilePage
              key={
                profile
                  ? `${profile.id}-${profile.full_name}-${profile.cohort}-${profile.major}-${profile.class_name || ''}-${profile.support_course_code || ''}`
                  : 'empty'
              }
              session={session}
              profile={profile}
              courses={courses}
              onProfileUpdated={() => fetchAllData(session.user.id, true)}
              onBack={() => handleNavigate('courses')}
            />
          ) : selectedCourse ? (
            !selectedGroup ? (
              <CourseDetail
                key={selectedCourse.id}
                course={selectedCourse}
                session={session}
                profile={profile}
                isEnrolled={enrolledCourseIds.has(selectedCourse.id)}
                enrollment={enrollmentsByCourseId[selectedCourse.id] || null}
                busySchedules={busySchedules}
                allMyGroups={myGroups}
                onToggleEnroll={() => handleToggleEnroll(selectedCourse)}
                onDataChanged={() => fetchAllData(session.user.id, true)}
                onBack={() => {
                  navigate('/courses')
                  fetchAllData(session.user.id, true)
                }}
                onSelectGroup={(group) => handleOpenGroup(group, selectedCourse)}
              />
            ) : (
              <GroupRoom
                key={selectedGroup.id}
                course={selectedCourse}
                group={selectedGroup}
                session={session}
                profile={profile}
                busySchedules={busySchedules}
                allMyGroups={myGroups}
                onBackToCourse={() => {
                  navigate(`/courses/${encodeURIComponent(selectedCourse.code)}`)
                  fetchAllData(session.user.id, true)
                }}
                onBackToCourses={() => {
                  navigate('/courses')
                  fetchAllData(session.user.id, true)
                }}
                onGroupUpdated={() => {
                  fetchAllData(session.user.id, true)
                }}
              />
            )
          ) : activeNav === 'home' ? (
            /* ==================== TRANG CHỦ ==================== */
            <div className="space-y-6 animate-fade-in">
              <div>
                <div className="text-sm font-semibold text-[#0f6cbf]">
                  Study Connect · HCMUS{profile?.mssv ? ` · MSSV ${profile.mssv}` : ''}
                  {profile?.class_name ? ` · ${profile.class_name}` : ''}
                </div>
                <h1 className="text-2xl sm:text-[28px] font-bold text-[#1d2125] mt-0.5 tracking-tight">
                  Chào mừng quay trở lại, {(profile?.full_name || 'SINH VIÊN').toUpperCase()}!
                </h1>
              </div>

              {/* Hero banner học thuật */}
              <div className="relative rounded-2xl overflow-hidden border border-[#cce0f5] bg-[#0a3c78] text-white">
                <svg
                  viewBox="0 0 1120 320"
                  preserveAspectRatio="xMidYMid slice"
                  className="absolute inset-0 w-full h-full opacity-90"
                >
                  <defs>
                    <linearGradient id="scHero" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#003878" />
                      <stop offset="55%" stopColor="#0052a5" />
                      <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>
                  </defs>
                  <rect width="1120" height="320" fill="url(#scHero)" />
                  <g stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1">
                    <line x1="0" y1="80" x2="1120" y2="80" />
                    <line x1="0" y1="160" x2="1120" y2="160" />
                    <line x1="0" y1="240" x2="1120" y2="240" />
                    <line x1="220" y1="0" x2="220" y2="320" />
                    <line x1="440" y1="0" x2="440" y2="320" />
                    <line x1="660" y1="0" x2="660" y2="320" />
                    <line x1="880" y1="0" x2="880" y2="320" />
                  </g>
                  <circle cx="940" cy="110" r="150" fill="#38bdf8" opacity="0.14" />
                  <circle cx="1010" cy="240" r="110" fill="#ffffff" opacity="0.07" />
                  <path d="M620,320 L780,140 L940,320 Z" fill="#ffffff" opacity="0.05" />
                  <path d="M770,320 L920,165 L1080,320 Z" fill="#38bdf8" opacity="0.08" />
                </svg>

                <div className="relative z-10 px-6 sm:px-10 py-10 sm:py-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 border border-white/20 text-xs font-medium text-sky-100 mb-4">
                      20 Học phần chuẩn HCMUS · HK1 2026–2027
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight">
                      Không gian kết nối học nhóm &amp; cố vấn môn học từ khóa trên
                    </h2>
                    <p className="text-sm sm:text-[15px] text-sky-100/95 mt-3 leading-relaxed">
                      Đăng ký các học phần đang học, theo dõi đề cương 5 chương, chọn nhóm ôn tập không trùng lịch và nhận kinh nghiệm thực chiến từ Mentor.
                    </p>
                    <div className="flex flex-wrap gap-3 mt-6">
                      <button
                        onClick={() => handleNavigate('courses')}
                        className="px-4 py-2.5 rounded-lg bg-white text-[#004494] hover:bg-sky-50 font-semibold text-sm transition cursor-pointer inline-flex items-center gap-2 shadow-xs"
                      >
                        <span>Khám phá {courses.length} môn học</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleNavigate('dashboard')}
                        className="px-4 py-2.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/30 text-white font-medium text-sm transition cursor-pointer inline-flex items-center gap-2"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>Quản lý lịch bận &amp; lịch nhóm</span>
                      </button>
                    </div>
                  </div>

                  <div className="self-start md:self-end px-4 py-2 rounded-xl bg-white/12 backdrop-blur-xs border border-white/20 text-sm font-bold tracking-wide">
                    We <span className="text-rose-400">♥</span> Study Connect
                  </div>
                </div>
              </div>

              {/* 4 khối chỉ số */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <button
                  onClick={() => {
                    setCourseFilter('enrolled')
                    setDepartmentFilter('all')
                    handleNavigate('courses')
                  }}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Học phần đang đăng ký</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                      {enrolledCourseIds.size}
                      <span className="text-sm font-medium text-slate-400">/{courses.length}</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#e8f1fb] text-[#0f6cbf] flex items-center justify-center group-hover:scale-105 transition">
                    <BookmarkCheck className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={() => handleNavigate('dashboard')}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Nhóm ôn tập tham gia</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{myGroups.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition">
                    <Users className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={() => {
                    setCourseFilter('all')
                    handleNavigate('courses')
                  }}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Kinh nghiệm từ Mentor</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{allTips.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition">
                    <Award className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={() => {
                    setCourseFilter('all')
                    handleNavigate('courses')
                  }}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Tài liệu công khai</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{publicResources.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition">
                    <FileText className="w-5 h-5" />
                  </div>
                </button>
              </div>

              {/* Lối tắt Môn truy cập gần đây trên Trang chủ */}
              {recentCourses.length > 0 && (
                <section className="pt-2">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                      <History className="w-4 h-4 text-[#0f6cbf]" />
                      Tiếp tục học gần đây
                    </h2>
                    <button
                      onClick={() => handleNavigate('courses')}
                      className="text-xs font-medium text-[#0f6cbf] hover:underline cursor-pointer"
                    >
                      Xem tất cả môn →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {recentCourses.map((course) => {
                      const idx = courseIndexById[course.id] ?? 0
                      const groupCount = allGroups.filter((g) => g.course_id === course.id).length
                      return (
                        <article
                          key={course.id}
                          onClick={() => handleOpenCourse(course)}
                          className="border border-[#d9e2ec] hover:border-[#0f6cbf] rounded-xl overflow-hidden bg-white hover:shadow-md transition cursor-pointer group"
                        >
                          <div className="h-20 overflow-hidden">
                            <CoursePattern index={idx} code={course.code} />
                          </div>
                          <div className="p-3.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[#0f6cbf] group-hover:underline truncate uppercase">
                                {course.name}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {course.department} · {groupCount} nhóm ôn tập
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0f6cbf] group-hover:translate-x-0.5 transition shrink-0" />
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </section>
              )}
            </div>
          ) : activeNav === 'dashboard' ? (
            /* ==================== TRANG TỔNG QUAN ==================== */
            <div className="space-y-7 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h1 className="text-[26px] font-bold text-[#1d2125] tracking-tight">Trang tổng quan</h1>
                <span className="text-xs text-slate-500">
                  Mẹo: Nhấn{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[11px] text-slate-700">
                    Ctrl + K
                  </kbd>{' '}
                  để tìm nhanh theo môn học hoặc tên giảng viên
                </span>
              </div>

              {/* KHỐI 1: LỊCH BẬN CÁ NHÂN & KIỂM TRA XUNG ĐỘT TUẦN */}
              <BusySchedulePanel
                userId={session.user.id}
                busySchedules={busySchedules}
                myGroups={myGroups}
                coursesById={coursesById}
                onSchedulesChange={() => fetchAllData(session.user.id, true)}
                onOpenGroup={(g) => {
                  const c = coursesById[g.course_id]
                  if (c) handleOpenGroup(g, c)
                }}
              />

              {/* KHỐI 2: CÁC KHÓA HỌC ĐÃ TRUY CẬP GẦN ĐÂY */}
              <section className="border border-slate-200 rounded-xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-semibold text-[#1d2125] flex items-center gap-2">
                    <History className="w-4 h-4 text-[#0f6cbf]" />
                    Các khóa học đã truy cập gần đây
                  </h2>
                  <button
                    onClick={() => handleNavigate('courses')}
                    className="text-xs font-medium text-[#0f6cbf] hover:underline cursor-pointer"
                  >
                    Tất cả {courses.length} môn học
                  </button>
                </div>

                {recentCourses.length === 0 ? (
                  <div className="py-6 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    Các môn học bạn vừa mở sẽ tự động xuất hiện tại đây để truy cập lại bằng 1 cú nhấp chuột.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {recentCourses.map((course) => {
                      const idx = courseIndexById[course.id] ?? 0
                      const groupCount = allGroups.filter((g) => g.course_id === course.id).length
                      const hasJoined = myCourseIds.has(course.id)
                      const isEnrolled = enrolledCourseIds.has(course.id)

                      return (
                        <article
                          key={course.id}
                          onClick={() => handleOpenCourse(course)}
                          className="border border-[#d9e2ec] hover:border-[#0f6cbf] hover:shadow-md rounded-xl overflow-hidden bg-white transition cursor-pointer group flex flex-col justify-between"
                        >
                          <div>
                            <div className="h-24 overflow-hidden">
                              <CoursePattern index={idx} code={course.code} />
                            </div>
                            <div className="p-3.5">
                              <h3 className="text-[13.5px] font-semibold text-[#0f6cbf] group-hover:underline line-clamp-1 uppercase">
                                {course.name} - {course.code}
                              </h3>
                              <p className="text-[11.5px] text-slate-500 mt-1">
                                {course.department || 'HCMUS'} · {course.credits} tín chỉ
                              </p>
                            </div>
                          </div>
                          <div className="px-3.5 py-2 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11.5px]">
                            <span className="text-slate-500">{groupCount} nhóm</span>
                            {hasJoined ? (
                              <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Đã có nhóm
                              </span>
                            ) : isEnrolled ? (
                              <span className="text-[#0f6cbf] font-semibold">Đã đăng ký môn</span>
                            ) : (
                              <span className="text-[#0f6cbf] font-medium">Mở lại →</span>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* KHỐI 3: MỐC THỜI GIAN */}
              <section className="border border-slate-200 rounded-xl p-5 sm:p-6">
                <h2 className="text-base font-semibold text-[#1d2125] mb-4">Mốc thời gian</h2>

                <div className="flex flex-wrap items-center gap-2.5 pb-4 mb-4 border-b border-slate-200">
                  <div className="px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700">
                    Lịch học tuần này ({myGroups.length} nhóm)
                  </div>
                  <div className="relative flex-1 min-w-56">
                    <input
                      type="text"
                      value={timelineSearch}
                      onChange={(e) => setTimelineSearch(e.target.value)}
                      placeholder="Tìm kiếm theo tên nhóm, môn học hoặc lịch học..."
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:border-[#0f6cbf]"
                    />
                  </div>
                </div>

                {filteredTimelineGroups.length === 0 ? (
                  <div className="py-8 text-center text-sm text-slate-500">
                    Chưa có lịch học nhóm nào sắp diễn ra. Hãy đăng ký môn và tham gia nhóm trong mục{' '}
                    <button
                      onClick={() => handleNavigate('courses')}
                      className="text-[#0f6cbf] font-medium hover:underline cursor-pointer"
                    >
                      Khóa học của tôi
                    </button>
                    .
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredTimelineGroups.map((g) => {
                      const course = coursesById[g.course_id]
                      const conflict = checkScheduleConflicts(g, busySchedules, myGroups, g.id)
                      return (
                        <div
                          key={g.id}
                          className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-lg transition ${
                            conflict.hasConflict ? 'bg-red-50/50 hover:bg-red-50' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                conflict.hasConflict
                                  ? 'bg-red-100 text-red-600'
                                  : 'bg-[#e8f1fb] text-[#0f6cbf]'
                              }`}
                            >
                              {conflict.hasConflict ? (
                                <AlertTriangle className="w-4 h-4" />
                              ) : (
                                <Clock className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => {
                                    if (course) handleOpenGroup(g, course)
                                  }}
                                  className="font-semibold text-[14px] text-[#0f6cbf] hover:underline text-left cursor-pointer"
                                >
                                  {g.group_code ? `[${g.group_code}] ` : ''}
                                  {g.name}
                                </button>
                                {conflict.hasConflict && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[10.5px] font-bold">
                                    <AlertTriangle className="w-3 h-3" />{' '}
                                    {conflict.busyConflicts.length > 0 && conflict.groupConflicts.length > 0
                                      ? 'Trùng lịch bận & nhóm'
                                      : conflict.busyConflicts.length > 0
                                      ? 'Trùng lịch bận'
                                      : 'Trùng lịch nhóm'}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {course?.name} — {course?.code} · {g.format}
                              </div>
                              <div className="text-xs font-medium text-slate-700 mt-1">
                                Lịch học: {g.schedule_text}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              if (course) handleOpenGroup(g, course)
                            }}
                            className="self-start sm:self-center px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf] transition cursor-pointer shrink-0"
                          >
                            Vào phòng nhóm
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* KHỐI 4: LỊCH THÁNG */}
              <section className="border border-slate-200 rounded-xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <h2 className="text-base font-semibold text-[#1d2125]">
                    Lịch · Tháng {month + 1}, {year}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                      className="p-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
                      className="px-3 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Hôm nay
                    </button>
                    <button
                      onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                      className="p-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 border-t border-l border-slate-200 text-xs">
                  {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dayLabel) => (
                    <div
                      key={dayLabel}
                      className="py-2.5 text-center font-semibold text-slate-600 bg-slate-50/70 border-r border-b border-slate-200"
                    >
                      {dayLabel}
                    </div>
                  ))}

                  {calendarCells.map((dayNum, idx) => {
                    const isToday =
                      dayNum &&
                      dayNum === today.getDate() &&
                      month === today.getMonth() &&
                      year === today.getFullYear()

                    const jsWeekday = dayNum ? new Date(year, month, dayNum).getDay() : null
                    const scWeekday = jsWeekday === null ? null : jsWeekday === 0 ? 8 : jsWeekday
                    const dayGroups = dayNum
                      ? myGroups.filter((g) => parseScheduleSlots(g).some((slot) => slot.day_of_week === scWeekday))
                      : []

                    return (
                      <div
                        key={idx}
                        className={`min-h-[96px] p-2 border-r border-b border-slate-200 ${
                          dayNum ? 'bg-white' : 'bg-slate-50/40'
                        }`}
                      >
                        {dayNum && (
                          <>
                            <div className="flex justify-center mb-1.5">
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-medium ${
                                  isToday ? 'bg-[#0f6cbf] text-white font-semibold' : 'text-slate-700'
                                }`}
                              >
                                {dayNum}
                              </span>
                            </div>
                            <div className="space-y-1">
                              {dayGroups.slice(0, 2).map((g) => (
                                <button
                                  key={g.id}
                                  onClick={() => {
                                    const c = coursesById[g.course_id]
                                    if (c) handleOpenGroup(g, c)
                                  }}
                                  className="w-full text-left px-1.5 py-0.5 rounded bg-[#e8f1fb] text-[#0f6cbf] text-[11px] font-medium truncate hover:bg-[#d5e7fa] transition cursor-pointer"
                                  title={`${g.name} — ${g.schedule_text}`}
                                >
                                  • {g.name}
                                </button>
                              ))}
                              {dayGroups.length > 2 && (
                                <div
                                  className="px-1.5 text-[10.5px] font-semibold text-slate-500"
                                  title={dayGroups
                                    .slice(2)
                                    .map((g) => `${g.name} (${g.schedule_text})`)
                                    .join('\n')}
                                >
                                  +{dayGroups.length - 2} nhóm khác
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            </div>
          ) : (
            /* ==================== KHÓA HỌC CỦA TÔI (20 MÔN + LỌC KHOA + ĐĂNG KÝ MÔN) ==================== */
            <div className="animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <div>
                  <h1 className="text-[26px] font-bold text-[#1d2125] tracking-tight">Khóa học của tôi</h1>
                  <p className="text-[13.5px] text-slate-500 mt-0.5">
                    Đang đăng ký <strong className="text-[#0f6cbf]">{enrolledCourseIds.size}</strong> / {courses.length} học phần HCMUS · Tham gia{' '}
                    <strong className="text-emerald-700">{myGroups.length}</strong> nhóm ôn tập
                  </p>
                </div>
              </div>

              {/* Thanh lọc nhanh theo 6 Đơn vị / Khoa */}
              <div className="flex flex-wrap items-center gap-2 mt-4 mb-4">
                <button
                  onClick={() => setDepartmentFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    departmentFilter === 'all'
                      ? 'bg-[#004494] text-white border-[#004494]'
                      : 'bg-white text-slate-600 border-slate-300 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Tất cả đơn vị</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10.5px] tabular-nums ${
                      departmentFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {courses.length}
                  </span>
                </button>

                {departmentStats.map((dept) => {
                  const active = departmentFilter === dept.name
                  return (
                    <button
                      key={dept.name}
                      onClick={() => setDepartmentFilter(active ? 'all' : dept.name)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#0f6cbf] text-white border-[#0f6cbf]'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                      }`}
                    >
                      <span>{dept.name}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10.5px] tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {dept.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Thanh công cụ lọc phạm vi / tìm kiếm / sắp xếp / dạng xem */}
              <div className="flex flex-wrap items-center gap-2.5 pb-6 mb-6 border-b border-slate-200">
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="px-3 py-2 rounded-md border border-slate-300 bg-white text-[13px] text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                >
                  <option value="all">Tất cả môn ({courses.length})</option>
                  <option value="enrolled">Môn đang đăng ký ({enrolledCourseIds.size})</option>
                  <option value="joined">Đã có nhóm ({myCourseIds.size})</option>
                </select>

                <div className="relative flex-1 min-w-52">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên môn, mã môn, khoa hoặc tên giảng viên..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-md text-[13px] focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 rounded-md border border-slate-300 bg-white text-[13px] text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                >
                  <option value="enrolled">Ưu tiên môn đang học</option>
                  <option value="name">Sắp xếp theo tên khóa học</option>
                  <option value="code">Sắp xếp theo mã môn</option>
                </select>

                <select
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value)}
                  className="px-3 py-2 rounded-md border border-slate-300 bg-white text-[13px] text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                >
                  <option value="card">Xem dạng thẻ</option>
                  <option value="list">Xem dạng danh sách</option>
                </select>
              </div>

              {displayedCourses.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-300 rounded-xl text-sm text-slate-500">
                  Không tìm thấy môn học nào khớp với bộ lọc hiện tại.{' '}
                  {(departmentFilter !== 'all' || courseFilter !== 'all' || searchQuery) && (
                    <button
                      onClick={() => {
                        setDepartmentFilter('all')
                        setCourseFilter('all')
                        setSearchQuery('')
                      }}
                      className="text-[#0f6cbf] font-semibold hover:underline cursor-pointer"
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                </div>
              ) : viewMode === 'card' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {displayedCourses.map((course) => {
                    const idx = courseIndexById[course.id] ?? 0
                    const groupCount = allGroups.filter((g) => g.course_id === course.id).length
                    const tipCount = allTips.filter((t) => t.course_id === course.id).length
                    const resCount = publicResources.filter((r) => r.course_id === course.id).length
                    const hasJoined = myCourseIds.has(course.id)
                    const isEnrolled = enrolledCourseIds.has(course.id)
                    const lecturers = Array.isArray(course.lecturers) ? course.lecturers : []
                    const chapters = Array.isArray(course.chapters) ? course.chapters : []

                    return (
                      <article
                        key={course.id}
                        onClick={() => handleOpenCourse(course)}
                        className={`bg-white border rounded-xl overflow-hidden transition duration-200 cursor-pointer flex flex-col justify-between group ${
                          isEnrolled
                            ? 'border-[#b8d4f0] hover:border-[#0f6cbf] hover:shadow-[0_6px_20px_rgba(15,108,191,0.12)]'
                            : 'border-[#d9e2ec] hover:border-[#0f6cbf] hover:shadow-[0_6px_20px_rgba(15,108,191,0.1)]'
                        }`}
                      >
                        <div>
                          <div className="relative">
                            <CoursePattern index={idx} code={course.code} />
                            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/90 backdrop-blur-xs border border-slate-200/80 text-[10.5px] font-semibold text-slate-700 shadow-2xs">
                              {course.department || 'HCMUS'}
                            </span>
                          </div>

                          <div className="p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h2 className="text-[14px] font-semibold text-[#0f6cbf] group-hover:underline leading-snug uppercase">
                                {course.name} - {course.code}
                              </h2>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-500 mt-1.5">
                              <span>{course.credits} tín chỉ</span>
                              {chapters.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <ListChecks className="w-3 h-3 text-slate-400" />
                                    {chapters.length} chương
                                  </span>
                                </>
                              )}
                            </div>

                            {lecturers.length > 0 ? (
                              <p className="text-[12px] text-slate-600 mt-2 line-clamp-1 flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">
                                  GV: {lecturers[0]}
                                  {lecturers.length > 1 ? ` (+${lecturers.length - 1})` : ''}
                                </span>
                              </p>
                            ) : (
                              <p className="text-[12.5px] text-slate-600 line-clamp-1 mt-2">
                                {course.description || 'Không gian ôn tập và chia sẻ kiến thức môn học.'}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/40 space-y-2.5">
                          <div className="flex items-center gap-3 text-[11.5px] text-slate-500 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-[#0f6cbf]" /> {groupCount} nhóm
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Award className="w-3.5 h-3.5 text-amber-600" /> {tipCount} cố vấn
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5 text-emerald-600" /> {resCount} tài liệu
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              disabled={enrollingId === course.id}
                              onClick={(e) => handleToggleEnroll(course, e)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] font-semibold border transition cursor-pointer ${
                                isEnrolled
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                              }`}
                            >
                              {isEnrolled ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                  <span>{hasJoined ? 'Đang học · Có nhóm' : 'Đã đăng ký môn'}</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3.5 h-3.5" />
                                  <span>Đăng ký môn</span>
                                </>
                              )}
                            </button>

                            <span className="text-[11.5px] text-[#0f6cbf] font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1 shrink-0">
                              Vào môn <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {displayedCourses.map((course) => {
                    const groupCount = allGroups.filter((g) => g.course_id === course.id).length
                    const tipCount = allTips.filter((t) => t.course_id === course.id).length
                    const resCount = publicResources.filter((r) => r.course_id === course.id).length
                    const hasJoined = myCourseIds.has(course.id)
                    const isEnrolled = enrolledCourseIds.has(course.id)
                    const lecturers = Array.isArray(course.lecturers) ? course.lecturers : []

                    return (
                      <div
                        key={course.id}
                        onClick={() => handleOpenCourse(course)}
                        className="p-4 bg-white hover:bg-[#f5f9fe] transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#0f6cbf] hover:underline uppercase">
                              {course.name} - {course.code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                              {course.department || 'HCMUS'}
                            </span>
                            {hasJoined && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                                Đã có nhóm
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {course.credits} TC
                            {lecturers.length > 0 ? ` · GV: ${lecturers.join(', ')}` : ` · ${course.description}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="hidden md:inline text-xs text-slate-500 tabular-nums">
                            {groupCount} nhóm · {tipCount} cố vấn · {resCount} tài liệu
                          </span>

                          <button
                            type="button"
                            disabled={enrollingId === course.id}
                            onClick={(e) => handleToggleEnroll(course, e)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
                              isEnrolled
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                            }`}
                          >
                            {isEnrolled ? (
                              <>
                                <BookmarkCheck className="w-3.5 h-3.5" />
                                <span>Đang học</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="w-3.5 h-3.5" />
                                <span>Đăng ký</span>
                              </>
                            )}
                          </button>

                          <ArrowRight className="w-4 h-4 text-[#0f6cbf]" />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
          </Suspense>
        </div>
      </main>

      {/* Cặp nút nổi góc dưới bên phải giống Moodle */}
      <div className="fixed right-4 bottom-4 z-30 flex flex-col gap-2">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Lên đầu trang"
          className="w-9 h-9 rounded-full bg-white border border-slate-300 shadow-sm text-slate-600 hover:text-[#0f6cbf] hover:border-[#0f6cbf] flex items-center justify-center cursor-pointer transition"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => setShowHelpTip((prev) => !prev)}
          title="Phím tắt & Hướng dẫn nhanh"
          className="w-9 h-9 rounded-full bg-white border border-slate-300 shadow-sm text-slate-600 hover:text-[#0f6cbf] hover:border-[#0f6cbf] flex items-center justify-center cursor-pointer transition"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {showHelpTip && (
        <div className="fixed right-16 bottom-4 z-40 w-76 bg-white border border-slate-200 rounded-xl shadow-xl p-4 text-xs text-slate-600 animate-fade-in">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-slate-900">Phím tắt &amp; Mẹo dùng nhanh</span>
            <button onClick={() => setShowHelpTip(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5 leading-relaxed">
            <li>
              •{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">
                Ctrl + K
              </kbd>{' '}
              Tìm nhanh môn học, giảng viên &amp; phòng nhóm.
            </li>
            <li>
              •{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">
                Esc
              </kbd>{' '}
              Đóng nhanh hộp thoại đang mở.
            </li>
            <li>• Khai báo <strong>Lịch bận cá nhân</strong> ở Trang tổng quan để hệ thống tự động cảnh báo trùng giờ khi chọn nhóm.</li>
          </ul>
        </div>
      )}
    </div>
  )
}