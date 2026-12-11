import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import Navbar from './components/Navbar'
import CoursePattern from './components/CoursePattern'
import CourseDetail from './components/CourseDetail'
import GroupRoom from './components/GroupRoom'
import {
  Search,
  Plus,
  ArrowRight,
  X,
  Calendar,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CheckCircle2,
  BookOpen,
  Award,
  FileText,
  MoreVertical,
  HelpCircle,
  History,
} from 'lucide-react'

function extractWeekdays(scheduleText) {
  if (!scheduleText) return []
  const text = scheduleText.toLowerCase()
  const days = []
  if (/(thứ\s*2|\bt2\b)/i.test(text)) days.push(1)
  if (/(thứ\s*3|\bt3\b)/i.test(text)) days.push(2)
  if (/(thứ\s*4|\bt4\b)/i.test(text)) days.push(3)
  if (/(thứ\s*5|\bt5\b)/i.test(text)) days.push(4)
  if (/(thứ\s*6|\bt6\b)/i.test(text)) days.push(5)
  if (/(thứ\s*7|\bt7\b)/i.test(text)) days.push(6)
  if (/(chủ\s*nhật|\bcn\b)/i.test(text)) days.push(0)
  return days
}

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
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loadingAuth, setLoadingAuth] = useState(true)
  const [loadingData, setLoadingData] = useState(true)

  const [activeNav, setActiveNav] = useState('courses') // 'home' | 'dashboard' | 'courses'
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [selectedGroup, setSelectedGroup] = useState(null)

  const [courses, setCourses] = useState([])
  const [allGroups, setAllGroups] = useState([])
  const [myMemberships, setMyMemberships] = useState([])
  const [allTips, setAllTips] = useState([])
  const [allResources, setAllResources] = useState([])

  // Ghi nhớ 3 môn truy cập gần đây theo từng tài khoản
  const [recentCourseIds, setRecentCourseIds] = useState([])

  // Lọc & chế độ hiển thị ở "Khóa học của tôi"
  const [searchQuery, setSearchQuery] = useState('')
  const [courseFilter, setCourseFilter] = useState('all')
  const [sortBy, setSortBy] = useState('name')
  const [viewMode, setViewMode] = useState('card')

  // Ngăn kéo tiện ích cạnh phải & mẹo trợ giúp
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [showHelpTip, setShowHelpTip] = useState(false)

  // Trang tổng quan: Lịch tháng & Mốc thời gian
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [timelineSearch, setTimelineSearch] = useState('')

  // Hộp thoại thêm môn học
  const [showAddCourse, setShowAddCourse] = useState(false)
  const [newCourse, setNewCourse] = useState({ code: '', name: '', description: '', credits: 4 })
  const [courseError, setCourseError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoadingAuth(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Đóng modal / ngăn kéo nhanh bằng phím Esc
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAddCourse(false)
        setDrawerOpen(false)
        setShowHelpTip(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchAllData = async (userId, silent = false) => {
    if (!silent) setLoadingData(true)

    const [
      { data: profileData },
      { data: coursesData },
      { data: groupsData },
      { data: memberData },
      { data: tipsData },
      { data: resourcesData },
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('courses').select('*').order('code', { ascending: true }),
      supabase.from('study_groups').select('*').order('created_at', { ascending: false }),
      supabase.from('group_members').select('*').eq('user_id', userId),
      supabase.from('senior_tips').select('id, title, course_id, created_at').order('created_at', { ascending: false }),
      supabase
        .from('resources')
        .select('id, title, tag, course_id, created_at')
        .order('created_at', { ascending: false }),
    ])

    if (profileData) setProfile(profileData)
    setCourses(coursesData || [])
    setAllGroups(groupsData || [])
    setMyMemberships(memberData || [])
    setAllTips(tipsData || [])
    setAllResources(resourcesData || [])
    setLoadingData(false)
  }

  useEffect(() => {
    if (session?.user) {
      fetchAllData(session.user.id, false)
      try {
        const saved = localStorage.getItem(`sc_recent_courses_${session.user.id}`)
        setRecentCourseIds(saved ? JSON.parse(saved) : [])
      } catch {
        setRecentCourseIds([])
      }
    } else {
      setProfile(null)
      setRecentCourseIds([])
    }
  }, [session])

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

  const handleOpenCourse = (course) => {
    if (!course) return
    recordRecentCourse(course.id)
    setSelectedCourse(course)
    setSelectedGroup(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNavigate = (tab) => {
    setActiveNav(tab)
    setSelectedCourse(null)
    setSelectedGroup(null)
    if (session?.user) fetchAllData(session.user.id, true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAddCourse = async (e) => {
    e.preventDefault()
    setCourseError('')
    const { error } = await supabase.from('courses').insert([
      {
        code: newCourse.code.trim().toUpperCase(),
        name: newCourse.name.trim(),
        description: newCourse.description.trim(),
        credits: Number(newCourse.credits) || 4,
      },
    ])

    if (error) {
      setCourseError('Không thể thêm môn (có thể mã môn đã tồn tại).')
      return
    }

    setNewCourse({ code: '', name: '', description: '', credits: 4 })
    setShowAddCourse(false)
    fetchAllData(session.user.id, true)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setSelectedCourse(null)
    setSelectedGroup(null)
  }

  if (loadingAuth) {
    return <AppShellSkeleton />
  }

  if (!session) {
    return <Auth />
  }

  const coursesById = {}
  const courseIndexById = {}
  courses.forEach((c, idx) => {
    coursesById[c.id] = c
    courseIndexById[c.id] = idx
  })

  const myGroupIds = new Set(myMemberships.map((m) => m.group_id))
  const myGroups = allGroups.filter((g) => myGroupIds.has(g.id))
  const myCourseIds = new Set(myGroups.map((g) => g.course_id))

  // 3 môn truy cập gần đây (nếu chưa truy cập môn nào thì lấy tối đa 3 môn đầu tiên có nhóm)
  const recentCourses = recentCourseIds.map((id) => coursesById[id]).filter(Boolean)

  // Danh sách thông báo cho chuông góc phải
  const notifications = [
    ...allTips.slice(0, 6).map((t) => ({
      id: `tip-${t.id}`,
      type: 'tip',
      title: `Kinh nghiệm khóa trên: ${t.title}`,
      sub: coursesById[t.course_id]?.code || 'Môn học',
      created_at: t.created_at,
      course: coursesById[t.course_id],
    })),
    ...allResources.slice(0, 6).map((r) => ({
      id: `res-${r.id}`,
      type: 'resource',
      title: `Tài liệu mới [${r.tag}]: ${r.title}`,
      sub: coursesById[r.course_id]?.code || 'Môn học',
      created_at: r.created_at,
      course: coursesById[r.course_id],
    })),
  ]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 8)

  const displayedCourses = courses
    .filter((c) => {
      if (courseFilter === 'joined' && !myCourseIds.has(c.id)) return false
      const q = searchQuery.toLowerCase()
      return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    })
    .sort((a, b) => (sortBy === 'code' ? a.code.localeCompare(b.code) : a.name.localeCompare(b.name, 'vi')))

  const filteredTimelineGroups = myGroups.filter((g) => {
    const q = timelineSearch.toLowerCase()
    const cName = coursesById[g.course_id]?.name?.toLowerCase() || ''
    return g.name.toLowerCase().includes(q) || g.schedule_text.toLowerCase().includes(q) || cName.includes(q)
  })

  // Dựng lịch tháng chuẩn Moodle
  const today = new Date()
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
        onSelectGroup={(g) => setSelectedGroup(g)}
        onLogout={handleLogout}
        profile={profile}
        session={session}
        courses={courses}
        myGroups={myGroups}
        coursesById={coursesById}
        notifications={notifications}
      />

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
              Bạn chưa đăng ký nhóm nào. Chọn một môn trong <strong>Khóa học của tôi</strong> để tham gia.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myGroups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    const c = coursesById[g.course_id]
                    if (c) {
                      handleOpenCourse(c)
                      setSelectedGroup(g)
                    }
                    setDrawerOpen(false)
                  }}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#0f6cbf] hover:bg-[#f5f9fe] transition cursor-pointer"
                >
                  <div className="text-[11px] font-mono font-semibold text-[#0f6cbf]">
                    {coursesById[g.course_id]?.code}
                  </div>
                  <div className="text-[13px] font-semibold text-slate-900 mt-0.5">{g.name}</div>
                  <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {g.schedule_text}
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      )}

      {/* KHUNG TRẮNG NỔI TRUNG TÂM */}
      <main className="flex-1 w-full max-w-[1260px] mx-auto px-3 sm:px-6 py-5 sm:py-6">
        <div className="bg-white border border-[#d6e4f0] rounded-2xl shadow-[0_2px_16px_rgba(0,68,148,0.06)] px-5 sm:px-9 py-6 sm:py-8 min-h-[80vh]">
          {loadingData && !selectedCourse ? (
            <ContentSkeleton />
          ) : selectedCourse ? (
            !selectedGroup ? (
              <CourseDetail
                course={selectedCourse}
                session={session}
                profile={profile}
                onBack={() => {
                  setSelectedCourse(null)
                  fetchAllData(session.user.id, true)
                }}
                onSelectGroup={(group) => setSelectedGroup(group)}
              />
            ) : (
              <GroupRoom
                course={selectedCourse}
                group={selectedGroup}
                session={session}
                profile={profile}
                onBackToCourse={() => {
                  setSelectedGroup(null)
                  fetchAllData(session.user.id, true)
                }}
                onBackToCourses={() => {
                  setSelectedGroup(null)
                  setSelectedCourse(null)
                  fetchAllData(session.user.id, true)
                }}
                onGroupUpdated={(updated) => {
                  setSelectedGroup(updated)
                  fetchAllData(session.user.id, true)
                }}
              />
            )
          ) : activeNav === 'home' ? (
            /* ==================== TRANG CHỦ ==================== */
            <div className="space-y-6 animate-fade-in">
              <div>
                <div className="text-sm font-semibold text-[#0f6cbf]">Study Connect · HCMUS</div>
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
                      Học kỳ 1 · Năm học 2026–2027
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight">
                      Không gian kết nối học nhóm &amp; cố vấn môn học từ khóa trên
                    </h2>
                    <p className="text-sm sm:text-[15px] text-sky-100/95 mt-3 leading-relaxed">
                      Tự chọn nhóm ôn tập cùng môn, thống nhất khung giờ rảnh minh bạch và học hỏi lộ trình môn học từ những anh chị đã đi qua.
                    </p>
                    <div className="flex flex-wrap gap-3 mt-6">
                      <button
                        onClick={() => handleNavigate('courses')}
                        className="px-4 py-2.5 rounded-lg bg-white text-[#004494] hover:bg-sky-50 font-semibold text-sm transition cursor-pointer inline-flex items-center gap-2 shadow-xs"
                      >
                        <span>Khám phá các môn học</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleNavigate('dashboard')}
                        className="px-4 py-2.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/30 text-white font-medium text-sm transition cursor-pointer inline-flex items-center gap-2"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>Mở lịch học tháng này</span>
                      </button>
                    </div>
                  </div>

                  <div className="self-start md:self-end px-4 py-2 rounded-xl bg-white/12 backdrop-blur-xs border border-white/20 text-sm font-bold tracking-wide">
                    We <span className="text-rose-400">♥</span> Study Connect
                  </div>
                </div>
              </div>

              {/* 3 khối chỉ số */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <button
                  onClick={() => handleNavigate('courses')}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Môn học đang hoạt động</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{courses.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#e8f1fb] text-[#0f6cbf] flex items-center justify-center group-hover:scale-105 transition">
                    <BookOpen className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={() => handleNavigate('dashboard')}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Nhóm ôn tập bạn tham gia</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{myGroups.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition">
                    <Users className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={() => handleNavigate('courses')}
                  className="text-left p-5 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white transition flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-500">Kinh nghiệm từ khóa trên</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{allTips.length}</div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition">
                    <Award className="w-5 h-5" />
                  </div>
                </button>
              </div>

              {/* Lối tắt Môn truy cập gần đây trên Trang chủ (nếu đã mở ít nhất 1 môn) */}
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
                              <div className="text-[11px] text-slate-500 mt-0.5">{groupCount} nhóm ôn tập</div>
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
            /* ==================== TRANG TỔNG QUAN (TRUY CẬP GẦN ĐÂY + MỐC THỜI GIAN + LỊCH) ==================== */
            <div className="space-y-7 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h1 className="text-[26px] font-bold text-[#1d2125] tracking-tight">Trang tổng quan</h1>
                <span className="text-xs text-slate-500">
                  Mẹo: Nhấn{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[11px] text-slate-700">
                    Ctrl + K
                  </kbd>{' '}
                  để nhảy nhanh tới bất kỳ môn học nào
                </span>
              </div>

              {/* KHỐI 1: CÁC KHÓA HỌC ĐÃ TRUY CẬP GẦN ĐÂY (ĐẶC TRƯNG MOODLE DASHBOARD) */}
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
                    Tất cả môn học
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
                                26-27/HK1 · {course.credits} tín chỉ
                              </p>
                            </div>
                          </div>
                          <div className="px-3.5 py-2 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11.5px]">
                            <span className="text-slate-500">{groupCount} nhóm</span>
                            {hasJoined ? (
                              <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Đã có nhóm
                              </span>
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

              {/* KHỐI 2: MỐC THỜI GIAN */}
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
                    Chưa có lịch học nhóm nào sắp diễn ra. Hãy đăng ký tham gia nhóm trong mục{' '}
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
                      return (
                        <div
                          key={g.id}
                          className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 px-2 rounded-lg transition"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[#e8f1fb] text-[#0f6cbf] flex items-center justify-center shrink-0 mt-0.5">
                              <Clock className="w-4 h-4" />
                            </div>
                            <div>
                              <button
                                onClick={() => {
                                  if (course) {
                                    handleOpenCourse(course)
                                    setSelectedGroup(g)
                                  }
                                }}
                                className="font-semibold text-[14px] text-[#0f6cbf] hover:underline text-left cursor-pointer"
                              >
                                {g.name}
                              </button>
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
                              if (course) {
                                handleOpenCourse(course)
                                setSelectedGroup(g)
                              }
                            }}
                            className="self-start sm:self-center px-3 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf] transition cursor-pointer shrink-0"
                          >
                            Vào phòng nhóm
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* KHỐI 3: LỊCH THÁNG */}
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
                    const dayGroups = dayNum
                      ? myGroups.filter((g) => extractWeekdays(g.schedule_text).includes(jsWeekday))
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
                                    if (c) {
                                      handleOpenCourse(c)
                                      setSelectedGroup(g)
                                    }
                                  }}
                                  className="w-full text-left px-1.5 py-0.5 rounded bg-[#e8f1fb] text-[#0f6cbf] text-[11px] font-medium truncate hover:bg-[#d5e7fa] transition cursor-pointer"
                                  title={`${g.name} — ${g.schedule_text}`}
                                >
                                  • {g.name}
                                </button>
                              ))}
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
            /* ==================== KHÓA HỌC CỦA TÔI ==================== */
            <div className="animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                <h1 className="text-[26px] font-bold text-[#1d2125] tracking-tight">Khóa học của tôi</h1>
                <button
                  onClick={() => setShowAddCourse(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-sm font-medium transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm môn học</span>
                </button>
              </div>

              <p className="text-[15px] font-medium text-slate-600 mb-5">Tổng quan về khóa học</p>

              {/* Thanh công cụ lọc / tìm kiếm / sắp xếp / dạng xem */}
              <div className="flex flex-wrap items-center gap-2.5 pb-6 mb-6 border-b border-slate-200">
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="px-3 py-2 rounded-md border border-slate-300 bg-white text-[13px] text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                >
                  <option value="all">Tất cả ({courses.length})</option>
                  <option value="joined">Đã có nhóm ({myCourseIds.size})</option>
                </select>

                <div className="relative flex-1 min-w-52">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm tên môn hoặc mã môn..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-md text-[13px] focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 rounded-md border border-slate-300 bg-white text-[13px] text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                >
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
                  Không tìm thấy môn học nào khớp với bộ lọc hiện tại.
                </div>
              ) : viewMode === 'card' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {displayedCourses.map((course) => {
                    const idx = courseIndexById[course.id] ?? 0
                    const groupCount = allGroups.filter((g) => g.course_id === course.id).length
                    const tipCount = allTips.filter((t) => t.course_id === course.id).length
                    const resCount = allResources.filter((r) => r.course_id === course.id).length
                    const hasJoined = myCourseIds.has(course.id)

                    return (
                      <article
                        key={course.id}
                        onClick={() => handleOpenCourse(course)}
                        className="bg-white border border-[#d9e2ec] hover:border-[#0f6cbf] hover:shadow-[0_6px_20px_rgba(15,108,191,0.1)] rounded-xl overflow-hidden transition duration-200 cursor-pointer flex flex-col justify-between group"
                      >
                        <div>
                          <CoursePattern index={idx} code={course.code} />

                          <div className="p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h2 className="text-[14px] font-semibold text-[#0f6cbf] group-hover:underline leading-snug uppercase">
                                {course.name} - {course.code}
                              </h2>
                              <MoreVertical className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            </div>

                            <p className="text-[12px] text-slate-500 mt-1">
                              26-27/HK1 · {course.credits} tín chỉ
                            </p>

                            <p className="text-[12.5px] text-slate-600 line-clamp-2 mt-2.5 leading-relaxed">
                              {course.description || 'Không gian ôn tập và chia sẻ kiến thức môn học.'}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/40 space-y-2">
                          {/* Chỉ số hoạt động thực tế của môn */}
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

                          {/* Thanh trạng thái tham gia kiểu Moodle Progress Bar */}
                          <div className="flex items-center justify-between pt-1 text-[11.5px]">
                            {hasJoined ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Đã tham gia nhóm
                              </span>
                            ) : (
                              <span className="text-slate-400">Chưa tham gia nhóm</span>
                            )}
                            <span className="text-[#0f6cbf] font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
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
                    const resCount = allResources.filter((r) => r.course_id === course.id).length
                    const hasJoined = myCourseIds.has(course.id)
                    return (
                      <div
                        key={course.id}
                        onClick={() => handleOpenCourse(course)}
                        className="p-4 bg-white hover:bg-[#f5f9fe] transition cursor-pointer flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#0f6cbf] hover:underline uppercase">
                              {course.name} - {course.code}
                            </span>
                            {hasJoined && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                                Đã tham gia
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            26-27/HK1 · {course.credits} tín chỉ — {course.description}
                          </p>
                        </div>
                        <div className="text-xs text-slate-500 shrink-0 flex items-center gap-3 tabular-nums">
                          <span className="hidden sm:inline">{groupCount} nhóm · {tipCount} cố vấn · {resCount} tài liệu</span>
                          <ArrowRight className="w-4 h-4 text-[#0f6cbf]" />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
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
              • <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">Ctrl + K</kbd> Mở bảng tìm nhanh môn học &amp; nhóm.
            </li>
            <li>
              • <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">Esc</kbd> Đóng nhanh hộp thoại đang mở.
            </li>
            <li>• Lịch học của nhóm sau khi chốt sẽ tự động đồng bộ vào Lịch tháng ở <strong>Trang tổng quan</strong>.</li>
          </ul>
        </div>
      )}

      {/* HỘP THOẠI THÊM MÔN HỌC */}
      {showAddCourse && (
        <div
          onClick={() => setShowAddCourse(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Thêm môn học mới</h2>
              <button onClick={() => setShowAddCourse(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {courseError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {courseError}
              </div>
            )}

            <form onSubmit={handleAddCourse} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mã môn</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: CSC10002"
                    value={newCourse.code}
                    onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tín chỉ</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newCourse.credits}
                    onChange={(e) => setNewCourse({ ...newCourse, credits: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên môn học</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Kỹ thuật lập trình"
                  value={newCourse.name}
                  onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả ngắn</label>
                <textarea
                  rows="3"
                  placeholder="Nội dung chính của môn học..."
                  value={newCourse.description}
                  onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddCourse(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer"
                >
                  Lưu môn học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}