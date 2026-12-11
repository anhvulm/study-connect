import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  Award,
  GraduationCap,
  ChevronDown,
  ChevronRight,
  ThumbsUp,
  Users,
  Calendar,
  FileText,
  ExternalLink,
  Plus,
  X,
  Trash2,
  MapPin,
  Video,
  UserPlus,
  UserMinus,
  ArrowRight,
  Clock,
  CheckCircle2,
  Compass,
  Sparkles,
  Search,
  SlidersHorizontal,
  Info,
} from 'lucide-react'

const GOALS = ['Ôn tập định kỳ', 'Qua môn', 'Săn điểm cao', 'Ôn gấp trước thi']
const FORMATS = ['Online', 'Offline', 'Kết hợp']
const RESOURCE_TAGS = ['Đề thi các năm', 'Slide bài giảng', 'Note tóm tắt', 'Bài tập mẫu', 'Tài liệu']

function normalizeUrl(rawUrl) {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function getInitials(name) {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatShortDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Khung xương tải mượt chuẩn Moodle 4.x
function CourseSkeleton() {
  return (
    <div className="space-y-6 animate-pulse pt-2">
      {[1, 2, 3].map((block) => (
        <div key={block} className="border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-slate-200" />
            <div className="h-5 w-52 bg-slate-200 rounded" />
          </div>
          <div className="pl-11 space-y-3">
            <div className="h-14 w-full bg-slate-100 rounded-xl border border-slate-200/60" />
            <div className="h-14 w-full bg-slate-100 rounded-xl border border-slate-200/60" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function CourseDetail({ course, session, profile, onBack, onSelectGroup }) {
  const [loading, setLoading] = useState(true)
  const [profilesMap, setProfilesMap] = useState({})
  const [tips, setTips] = useState([])
  const [upvotes, setUpvotes] = useState([])
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [resources, setResources] = useState([])

  // 5 Tab ngang chuẩn Moodle 4.x: 'course' | 'tips' | 'groups' | 'resources' | 'participants'
  const [activeTab, setActiveTab] = useState('course')

  // Đóng/mở từng phân khu trong tab "Khóa học"
  const [openSections, setOpenSections] = useState({
    overview: true,
    tips: true,
    groups: true,
    resources: true,
  })

  // Bộ lọc & tìm kiếm chuyên sâu
  const [tipSort, setTipSort] = useState('popular') // 'popular' | 'newest'
  const [goalFilter, setGoalFilter] = useState('Tất cả')
  const [formatFilter, setFormatFilter] = useState('Tất cả')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [groupSearch, setGroupSearch] = useState('')
  const [tagFilter, setTagFilter] = useState('Tất cả')
  const [resourceSearch, setResourceSearch] = useState('')

  // Hộp thoại tạo mới
  const [showTipModal, setShowTipModal] = useState(false)
  const [showGroupModal, setShowGroupModal] = useState(false)
  const [showResourceModal, setShowResourceModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const [tipForm, setTipForm] = useState({
    title: '',
    study_experience: '',
    future_benefits: '',
  })

  const [groupForm, setGroupForm] = useState({
    name: '',
    description: '',
    goal: 'Ôn tập định kỳ',
    format: 'Online',
    schedule_text: '',
    meeting_link: '',
    max_members: 6,
  })

  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    tag: 'Đề thi các năm',
    semester: 'HK1 2026-2027',
  })

  const userId = session.user.id

  // Hỗ trợ phím Esc để đóng nhanh hộp thoại
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowTipModal(false)
        setShowGroupModal(false)
        setShowResourceModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchCourseData = async () => {
    const [
      { data: profilesData },
      { data: tipsData },
      { data: upvotesData },
      { data: groupsData },
      { data: membersData },
      { data: resourcesData },
    ] = await Promise.all([
      supabase.from('profiles').select('id, full_name, cohort, is_senior, major'),
      supabase.from('senior_tips').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
      supabase.from('tip_upvotes').select('*'),
      supabase.from('study_groups').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
      supabase.from('group_members').select('*'),
      supabase.from('resources').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
    ])

    const map = {}
    ;(profilesData || []).forEach((p) => {
      map[p.id] = p
    })

    setProfilesMap(map)
    setTips(tipsData || [])
    setUpvotes(upvotesData || [])
    setGroups(groupsData || [])
    setMembers(membersData || [])
    setResources(resourcesData || [])
    setLoading(false)
  }

  useEffect(() => {
    setLoading(true)
    setActiveTab('course')
    fetchCourseData()
  }, [course.id])

  const allExpanded = Object.values(openSections).every(Boolean)
  const handleToggleAll = () => {
    const next = !allExpanded
    setOpenSections({ overview: next, tips: next, groups: next, resources: next })
  }

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // --- HÀNH ĐỘNG DỮ LIỆU ---
  const handleCreateTip = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    const { error } = await supabase.from('senior_tips').insert([
      {
        course_id: course.id,
        author_id: userId,
        title: tipForm.title.trim(),
        study_experience: tipForm.study_experience.trim(),
        future_benefits: tipForm.future_benefits.trim(),
      },
    ])

    setSubmitting(false)
    if (error) {
      setFormError('Không thể đăng bài chia sẻ: ' + error.message)
      return
    }

    setTipForm({ title: '', study_experience: '', future_benefits: '' })
    setShowTipModal(false)
    fetchCourseData()
  }

  const handleToggleUpvote = async (tipId) => {
    const alreadyUpvoted = upvotes.some((u) => u.tip_id === tipId && u.user_id === userId)
    if (alreadyUpvoted) {
      await supabase.from('tip_upvotes').delete().eq('tip_id', tipId).eq('user_id', userId)
    } else {
      await supabase.from('tip_upvotes').insert([{ tip_id: tipId, user_id: userId }])
    }
    fetchCourseData()
  }

  const handleDeleteTip = async (tipId) => {
    if (!window.confirm('Bạn chắc chắn muốn xóa bài chia sẻ này?')) return
    await supabase.from('senior_tips').delete().eq('id', tipId)
    fetchCourseData()
  }

  const handleCreateGroup = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    const { data: createdGroup, error } = await supabase
      .from('study_groups')
      .insert([
        {
          course_id: course.id,
          creator_id: userId,
          name: groupForm.name.trim(),
          description: groupForm.description.trim(),
          goal: groupForm.goal,
          format: groupForm.format,
          schedule_text: groupForm.schedule_text.trim(),
          meeting_link: normalizeUrl(groupForm.meeting_link),
          max_members: Number(groupForm.max_members) || 6,
          status: 'Đang mở',
        },
      ])
      .select()
      .single()

    if (error || !createdGroup) {
      setSubmitting(false)
      setFormError('Không thể tạo nhóm: ' + (error?.message || 'Lỗi không xác định'))
      return
    }

    await supabase.from('group_members').insert([
      { group_id: createdGroup.id, user_id: userId, role: 'leader' },
    ])

    setSubmitting(false)
    setGroupForm({
      name: '',
      description: '',
      goal: 'Ôn tập định kỳ',
      format: 'Online',
      schedule_text: '',
      meeting_link: '',
      max_members: 6,
    })
    setShowGroupModal(false)
    fetchCourseData()
  }

  const handleJoinGroup = async (group) => {
    const currentCount = members.filter((m) => m.group_id === group.id).length
    if (currentCount >= group.max_members) return
    const { error } = await supabase.from('group_members').insert([
      { group_id: group.id, user_id: userId, role: 'member' },
    ])
    if (!error) fetchCourseData()
  }

  const handleLeaveGroup = async (groupId) => {
    if (!window.confirm('Bạn muốn rời khỏi nhóm ôn tập này?')) return
    await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId)
    fetchCourseData()
  }

  const handleDeleteGroup = async (groupId) => {
    if (!window.confirm('Xóa nhóm sẽ xóa toàn bộ lịch học và thảo luận của nhóm. Tiếp tục?')) return
    await supabase.from('study_groups').delete().eq('id', groupId)
    fetchCourseData()
  }

  const handleAddResource = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    const { error } = await supabase.from('resources').insert([
      {
        course_id: course.id,
        uploader_id: userId,
        title: resourceForm.title.trim(),
        url: normalizeUrl(resourceForm.url),
        tag: resourceForm.tag,
        semester: resourceForm.semester.trim() || 'HK1 2026-2027',
      },
    ])

    setSubmitting(false)
    if (error) {
      setFormError('Không thể thêm tài liệu: ' + error.message)
      return
    }

    setResourceForm({ title: '', url: '', tag: 'Đề thi các năm', semester: 'HK1 2026-2027' })
    setShowResourceModal(false)
    fetchCourseData()
  }

  const handleDeleteResource = async (resourceId) => {
    if (!window.confirm('Bạn muốn xóa tài liệu này?')) return
    await supabase.from('resources').delete().eq('id', resourceId)
    fetchCourseData()
  }

  // --- DỮ LIỆU ĐÃ LỌC & TỔNG HỢP ---
  const sortedTips = [...tips].sort((a, b) => {
    if (tipSort === 'newest') return new Date(b.created_at) - new Date(a.created_at)
    const countA = upvotes.filter((u) => u.tip_id === a.id).length
    const countB = upvotes.filter((u) => u.tip_id === b.id).length
    return countB - countA
  })

  const courseGroupIds = new Set(groups.map((g) => g.id))

  const filteredGroups = groups.filter((g) => {
    const groupMembers = members.filter((m) => m.group_id === g.id)
    const isFull = groupMembers.length >= g.max_members
    if (goalFilter !== 'Tất cả' && g.goal !== goalFilter) return false
    if (formatFilter !== 'Tất cả' && g.format !== formatFilter) return false
    if (onlyAvailable && isFull) return false
    if (groupSearch.trim()) {
      const q = groupSearch.toLowerCase()
      const match =
        g.name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        g.schedule_text.toLowerCase().includes(q)
      if (!match) return false
    }
    return true
  })

  const myGroups = groups.filter((g) => members.some((m) => m.group_id === g.id && m.user_id === userId))

  const filteredResources = resources.filter((r) => {
    if (tagFilter !== 'Tất cả' && r.tag !== tagFilter) return false
    if (resourceSearch.trim()) {
      const q = resourceSearch.toLowerCase()
      return r.title.toLowerCase().includes(q) || (r.semester || '').toLowerCase().includes(q)
    }
    return true
  })

  // Danh sách thành viên tích cực trong môn học (cho tab "Thành viên")
  const participantIds = new Set([userId])
  members.forEach((m) => {
    if (courseGroupIds.has(m.group_id)) participantIds.add(m.user_id)
  })
  tips.forEach((t) => participantIds.add(t.author_id))
  resources.forEach((r) => participantIds.add(r.uploader_id))

  const participants = Array.from(participantIds)
    .map((id) => profilesMap[id])
    .filter(Boolean)
    .sort((a, b) => Number(b.is_senior) - Number(a.is_senior))

  // --- CÁC KHỐI HIỂN THỊ DÙNG CHUNG (TÁI SỬ DỤNG GIỮA TAB "KHÓA HỌC" VÀ CÁC TAB CHUYÊN SÂU) ---
  const renderTipList = (list) => {
    if (list.length === 0) {
      return (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <Award className="w-7 h-7 text-amber-500 mx-auto mb-2 opacity-80" />
          <p className="text-sm font-medium text-slate-700">Chưa có bài chia sẻ kinh nghiệm nào cho môn này.</p>
          <p className="text-xs text-slate-500 mt-1">
            {profile?.is_senior
              ? 'Bạn là khóa trên — hãy chia sẻ cách học và vai trò môn này cho các năm tiếp theo nhé.'
              : 'Mời anh/chị khóa trên hoặc chia sẻ góc nhìn ôn tập đầu tiên cho lớp.'}
          </p>
        </div>
      )
    }

    return (
      <div className="space-y-3.5">
        {list.map((tip) => {
          const author = profilesMap[tip.author_id]
          const tipUpvotes = upvotes.filter((u) => u.tip_id === tip.id)
          const hasUpvoted = tipUpvotes.some((u) => u.user_id === userId)

          return (
            <article
              key={tip.id}
              className="rounded-xl border border-[#dce3ea] bg-white hover:border-[#0f6cbf]/50 transition p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                      author?.is_senior
                        ? 'bg-amber-50 border-amber-200 text-amber-700'
                        : 'bg-[#eef5fc] border-[#cfe2f7] text-[#0f6cbf]'
                    }`}
                  >
                    {author?.is_senior ? <Award className="w-4 h-4" /> : <GraduationCap className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-[#1d2125] leading-snug">{tip.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs">
                      {author?.is_senior ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 font-semibold text-[11px]">
                          Tiền bối · {author.cohort}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium text-[11px]">
                          {author?.cohort || 'Sinh viên'}
                        </span>
                      )}
                      <span className="font-medium text-slate-700">{author?.full_name || 'Sinh viên'}</span>
                      {author?.major && <span className="text-slate-400">· {author.major}</span>}
                      <span className="text-slate-400">· {formatShortDate(tip.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleToggleUpvote(tip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer tabular-nums ${
                      hasUpvoted
                        ? 'bg-[#e8f2fc] border-[#0f6cbf] text-[#0f6cbf]'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50 hover:border-slate-400'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Hữu ích</span>
                    <span className="font-semibold">({tipUpvotes.length})</span>
                  </button>

                  {tip.author_id === userId && (
                    <button
                      onClick={() => handleDeleteTip(tip.id)}
                      title="Xóa bài chia sẻ"
                      className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-[13.5px] leading-relaxed">
                <div className="p-3.5 rounded-lg bg-[#f8fafc] border border-[#e5ebf1]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Kinh nghiệm học &amp; ôn tập
                  </div>
                  <p className="text-slate-700 whitespace-pre-line">{tip.study_experience}</p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#fffbf2] border border-[#f5dfa6]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1.5 flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" />
                    Ứng dụng cho các năm tiếp theo
                  </div>
                  <p className="text-slate-800 whitespace-pre-line">{tip.future_benefits}</p>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    )
  }

  const renderGroupList = (list) => {
    if (list.length === 0) {
      return (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <Users className="w-7 h-7 text-[#0f6cbf] mx-auto mb-2 opacity-75" />
          <p className="text-sm font-medium text-slate-700">Chưa có nhóm ôn tập nào khớp với bộ lọc.</p>
          <p className="text-xs text-slate-500 mt-1">
            Bấm <strong>Tạo nhóm mới</strong> để khởi xướng nhóm ôn tập đầu tiên cho môn này.
          </p>
        </div>
      )
    }

    return (
      <div className="divide-y divide-[#eaedf0] border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
        {list.map((group) => {
          const groupMembers = members.filter((m) => m.group_id === group.id)
          const count = groupMembers.length
          const ratio = Math.min(100, Math.round((count / Math.max(1, group.max_members)) * 100))
          const isMember = groupMembers.some((m) => m.user_id === userId)
          const isCreator = group.creator_id === userId
          const isFull = count >= group.max_members
          const creatorProfile = profilesMap[group.creator_id]

          return (
            <div
              key={group.id}
              className={`p-4 sm:p-5 transition ${
                isMember ? 'bg-[#f6faff]' : 'bg-white hover:bg-[#fafcfe]'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* Biểu tượng module chuẩn Moodle */}
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                      isMember
                        ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                        : 'bg-[#eef5fc] border-[#cfe2f7] text-[#0f6cbf]'
                    }`}
                  >
                    <Users className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => isMember && onSelectGroup(group)}
                        className={`text-[15px] font-semibold text-left leading-snug ${
                          isMember ? 'text-[#0f6cbf] hover:underline cursor-pointer' : 'text-[#1d2125]'
                        }`}
                      >
                        {group.name}
                      </button>

                      {isMember && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Đã đăng ký
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium">
                        {group.goal}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50/70 border border-indigo-200/80 text-indigo-700 text-[11px] font-medium">
                        {group.format === 'Offline' ? <MapPin className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                        {group.format}
                      </span>
                    </div>

                    {group.description && (
                      <p className="text-[13px] text-slate-600 mt-1.5 leading-relaxed">{group.description}</p>
                    )}

                    {/* Dòng lịch học + trưởng nhóm rõ ràng */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#0f6cbf] font-medium">
                        <Calendar className="w-3.5 h-3.5" />
                        Lịch học: <strong className="font-semibold">{group.schedule_text}</strong>
                      </span>
                      <span className="text-slate-500">
                        Trưởng nhóm: <span className="text-slate-700 font-medium">{creatorProfile?.full_name || 'Sinh viên'}</span>
                      </span>
                    </div>

                    {/* Thanh sĩ số trực quan + avatar thành viên */}
                    <div className="flex flex-wrap items-center gap-4 mt-3">
                      <div className="w-40">
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                          <span className={isFull ? 'text-red-600 font-semibold' : 'text-slate-600 font-medium'}>
                            {isFull ? 'Đã đủ chỗ' : 'Đang mở đăng ký'}
                          </span>
                          <span className="font-semibold text-slate-700">
                            {count}/{group.max_members}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isFull ? 'bg-red-500' : 'bg-[#0f6cbf]'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center -space-x-1.5">
                        {groupMembers.slice(0, 5).map((m) => {
                          const mp = profilesMap[m.user_id]
                          return (
                            <div
                              key={m.user_id}
                              title={`${mp?.full_name || 'Sinh viên'}${mp?.is_senior ? ' (Khóa trên)' : ''}`}
                              className={`w-7 h-7 rounded-full border-2 border-white text-[10px] font-bold flex items-center justify-center ${
                                mp?.is_senior
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#e8f1fb] text-[#0f6cbf]'
                              }`}
                            >
                              {getInitials(mp?.full_name)}
                            </div>
                          )
                        })}
                        {count > 5 && (
                          <div className="w-7 h-7 rounded-full border-2 border-white bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center">
                            +{count - 5}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cột nút hành động bên phải */}
                <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0 pt-1">
                  {isMember ? (
                    <>
                      <button
                        onClick={() => onSelectGroup(group)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        <span>Vào phòng nhóm</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      {!isCreator ? (
                        <button
                          onClick={() => handleLeaveGroup(group.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-[11px] font-medium text-slate-600 transition cursor-pointer"
                        >
                          <UserMinus className="w-3 h-3" /> Rời nhóm
                        </button>
                      ) : (
                        <button
                          onClick={() => handleDeleteGroup(group.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[11px] font-medium transition cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Xóa nhóm
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      disabled={isFull}
                      onClick={() => handleJoinGroup(group)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{isFull ? 'Nhóm đã đầy' : 'Đăng ký vào nhóm'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderResourceList = (list) => {
    if (list.length === 0) {
      return (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <FileText className="w-7 h-7 text-emerald-600 mx-auto mb-2 opacity-75" />
          <p className="text-sm font-medium text-slate-700">Chưa có tài liệu nào phù hợp.</p>
          <p className="text-xs text-slate-500 mt-1">
            Chia sẻ link Google Drive, GitHub hoặc PDF để cả lớp cùng ôn tập nhanh hơn.
          </p>
        </div>
      )
    }

    return (
      <div className="divide-y divide-[#eaedf0] border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
        {list.map((res) => {
          const uploader = profilesMap[res.uploader_id]
          return (
            <div
              key={res.id}
              className="px-4 py-3.5 hover:bg-[#f8fbff] transition flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#eef5fc] border border-[#d1e3f8] text-[#0f6cbf] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13.5px] font-medium text-[#0f6cbf] group-hover:underline inline-flex items-center gap-1.5 uppercase tracking-[0.01em] break-all"
                  >
                    <span>{res.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  </a>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11.5px] text-slate-500">
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                      {res.tag}
                    </span>
                    <span>{res.semester}</span>
                    <span>· {uploader?.full_name || 'Sinh viên'}</span>
                    <span>· {formatShortDate(res.created_at)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:border-[#0f6cbf] hover:text-[#0f6cbf] text-xs font-medium text-slate-600 transition"
                >
                  Mở link
                </a>
                {res.uploader_id === userId && (
                  <button
                    onClick={() => handleDeleteResource(res.id)}
                    title="Xóa tài liệu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      {/* 1. BREADCRUMB IN HOA MẢNH CHUẨN MOODLE HCMUS (giây 00:18 - 00:22) */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium tracking-wide uppercase text-slate-500 mb-2">
        <button onClick={onBack} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          Khoa Công nghệ Thông tin
        </button>
        <span className="text-slate-400">/</span>
        <button onClick={onBack} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          26-27/HK1
        </button>
        <span className="text-slate-400">/</span>
        <span className="text-slate-700">{course.code}</span>
      </nav>

      {/* 2. TIÊU ĐỀ MÔN HỌC CỠ LỚN CHUẨN MOODLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl sm:text-[28px] font-bold text-[#1d2125] tracking-tight uppercase leading-tight">
          {course.name} - {course.code}
        </h1>

        <button
          onClick={onBack}
          className="self-start sm:self-center px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer shrink-0 transition"
        >
          ← Khóa học của tôi
        </button>
      </div>

      {/* 3. THANH 5 TAB NGANG GẠCH CHÂN XANH #0F6CBF (CHUẨN MOODLE 4.x) */}
      <div className="border-b border-[#dee2e6] mb-6 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {[
            { id: 'course', label: 'Khóa học' },
            { id: 'tips', label: `Góc Khóa trên (${tips.length})` },
            { id: 'groups', label: `Nhóm ôn tập (${groups.length})` },
            { id: 'resources', label: `Kho tài liệu (${resources.length})` },
            { id: 'participants', label: `Thành viên (${participants.length})` },
          ].map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-4 py-3 text-[14px] transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-[#0f6cbf] font-semibold'
                    : 'text-slate-600 hover:text-[#1d2125] hover:bg-slate-50 font-medium'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0f6cbf] rounded-t-xs" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* 4. NỘI DUNG TỪNG TAB */}
      {loading ? (
        <CourseSkeleton />
      ) : activeTab === 'course' ? (
        /* ==================== TAB 1: KHÓA HỌC (PHÂN KHU ĐÓNG/MỞ CHUẨN MOODLE) ==================== */
        <div className="animate-fade-in">
          {/* Thanh điều khiển Thu gọn / Mở rộng toàn bộ góc phải */}
          <div className="flex items-center justify-between gap-4 pb-3 mb-2">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>{course.credits} tín chỉ</span>
              <span>·</span>
              <span>{tips.length} cố vấn khóa trên</span>
              <span>·</span>
              <span>{groups.length} nhóm ôn tập</span>
              <span>·</span>
              <span>{resources.length} tài liệu</span>
            </div>
            <button
              onClick={handleToggleAll}
              className="text-[13px] font-medium text-[#0f6cbf] hover:underline cursor-pointer shrink-0"
            >
              {allExpanded ? 'Thu gọn toàn bộ' : 'Mở rộng toàn bộ'}
            </button>
          </div>

          <div className="divide-y divide-[#dee2e6]">
            {/* PHÂN KHU 0: TỔNG QUAN (GIỐNG MỤC "TỔNG QUAN" ĐẦU TIÊN TRONG VIDEO) */}
            <section className="py-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => toggleSection('overview')}
                  className="flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e8f2fc] group-hover:bg-[#d7e9fb] text-[#0f6cbf] flex items-center justify-center transition shrink-0">
                    {openSections.overview ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <h2 className="text-[19px] font-semibold text-[#1d2125]">Tổng quan</h2>
                </button>
              </div>

              {openSections.overview && (
                <div className="mt-4 sm:pl-11 space-y-3">
                  {/* Mô tả môn học + Nhóm tôi đã tham gia */}
                  <div className="p-4 rounded-xl border border-[#dce3ea] bg-[#fafcfe] flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#e8f2fc] text-[#0f6cbf] flex items-center justify-center shrink-0 mt-0.5">
                        <Info className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-[#0f6cbf]">
                          Giới thiệu môn học
                        </div>
                        <p className="text-[13.5px] text-slate-700 mt-0.5 leading-relaxed">
                          {course.description || 'Không gian tự đăng ký nhóm ôn tập, chia sẻ tài liệu và nhận định hướng từ khóa trên.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setFormError('')
                          setShowGroupModal(true)
                        }}
                        className="px-3 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tạo nhóm mới
                      </button>
                      <button
                        onClick={() => {
                          setFormError('')
                          setShowTipModal(true)
                        }}
                        className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Award className="w-3.5 h-3.5" /> Chia sẻ kinh nghiệm
                      </button>
                    </div>
                  </div>

                  {/* Thanh nhắc nhanh nhóm bạn đã tham gia trong môn này */}
                  {myGroups.length > 0 && (
                    <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-sm text-emerald-900">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          Bạn đang ở trong <strong>{myGroups[0].name}</strong> · Lịch học:{' '}
                          <strong>{myGroups[0].schedule_text}</strong>
                          {myGroups.length > 1 ? ` (+${myGroups.length - 1} nhóm khác)` : ''}
                        </span>
                      </div>
                      <button
                        onClick={() => onSelectGroup(myGroups[0])}
                        className="text-xs font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        Mở phòng học nhóm <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* PHÂN KHU 1: GÓC CỐ VẤN KHÓA TRÊN & LỢI ÍCH CÁC NĂM SAU */}
            <section className="py-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => toggleSection('tips')}
                  className="flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e8f2fc] group-hover:bg-[#d7e9fb] text-[#0f6cbf] flex items-center justify-center transition shrink-0">
                    {openSections.tips ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[19px] font-semibold text-[#1d2125]">
                      Góc Cố vấn Khóa trên &amp; Ứng dụng năm sau
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold tabular-nums">
                      {tips.length}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setFormError('')
                    setShowTipModal(true)
                  }}
                  className="text-xs font-semibold text-[#0f6cbf] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Viết chia sẻ
                </button>
              </div>

              {openSections.tips && <div className="mt-4 sm:pl-11">{renderTipList(sortedTips)}</div>}
            </section>

            {/* PHÂN KHU 2: TỰ ĐĂNG KÝ NHÓM ÔN TẬP & LỊCH HỌC */}
            <section className="py-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => toggleSection('groups')}
                  className="flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e8f2fc] group-hover:bg-[#d7e9fb] text-[#0f6cbf] flex items-center justify-center transition shrink-0">
                    {openSections.groups ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[19px] font-semibold text-[#1d2125]">
                      Tự đăng ký Nhóm ôn tập &amp; Lịch học
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#e8f2fc] border border-[#c9e0f8] text-[#0f6cbf] text-xs font-semibold tabular-nums">
                      {groups.length}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setFormError('')
                    setShowGroupModal(true)
                  }}
                  className="text-xs font-semibold text-[#0f6cbf] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Tạo nhóm
                </button>
              </div>

              {openSections.groups && (
                <div className="mt-4 sm:pl-11 space-y-3.5">
                  {/* Thanh lọc gọn */}
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 border border-[#e2e8f0]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Lọc:
                    </span>
                    <select
                      value={goalFilter}
                      onChange={(e) => setGoalFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                    >
                      <option value="Tất cả">Mọi mục tiêu</option>
                      {GOALS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                    <select
                      value={formatFilter}
                      onChange={(e) => setFormatFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#0f6cbf]"
                    >
                      <option value="Tất cả">Mọi hình thức</option>
                      {FORMATS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer ml-auto">
                      <input
                        type="checkbox"
                        checked={onlyAvailable}
                        onChange={(e) => setOnlyAvailable(e.target.checked)}
                        className="rounded border-slate-300 accent-[#0f6cbf]"
                      />
                      Chỉ hiện còn chỗ
                    </label>
                  </div>

                  {renderGroupList(filteredGroups)}
                </div>
              )}
            </section>

            {/* PHÂN KHU 3: KHO TÀI LIỆU HỌC TẬP */}
            <section className="py-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => toggleSection('resources')}
                  className="flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#e8f2fc] group-hover:bg-[#d7e9fb] text-[#0f6cbf] flex items-center justify-center transition shrink-0">
                    {openSections.resources ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[19px] font-semibold text-[#1d2125]">Kho Tài liệu học tập</h2>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold tabular-nums">
                      {resources.length}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setFormError('')
                    setShowResourceModal(true)
                  }}
                  className="text-xs font-semibold text-[#0f6cbf] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Đóng góp tài liệu
                </button>
              </div>

              {openSections.resources && (
                <div className="mt-4 sm:pl-11 space-y-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {['Tất cả', ...RESOURCE_TAGS].map((tag) => (
                      <button
                        key={tag}
                        onClick={() => setTagFilter(tag)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                          tagFilter === tag
                            ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                            : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  {renderResourceList(filteredResources)}
                </div>
              )}
            </section>

            {/* PHÂN KHU 4: ĐỊNH HƯỚNG MỞ RỘNG AI (NHẸ NHÀNG, CHUYÊN NGHIỆP) */}
            <section className="pt-5">
              <div className="p-4 rounded-xl border border-indigo-200/80 bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-indigo-950">AI Study Advisor</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-[10px] font-bold uppercase text-indigo-700">
                        Giai đoạn 2
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Tính năng mở rộng dự kiến: tự động đề xuất nhóm phù hợp mục tiêu và gợi ý chủ đề trọng tâm cần ôn tập theo tiến độ học kỳ.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : activeTab === 'tips' ? (
        /* ==================== TAB 2: GÓC KHÓA TRÊN CHUYÊN SÂU ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Góc Cố vấn Khóa trên</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kinh nghiệm ôn thi thực chiến và giải thích vai trò môn {course.name} trong các năm tiếp theo.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={tipSort}
                onChange={(e) => setTipSort(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
              >
                <option value="popular">Nhiều lượt hữu ích nhất</option>
                <option value="newest">Mới đăng gần đây</option>
              </select>
              <button
                onClick={() => {
                  setFormError('')
                  setShowTipModal(true)
                }}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Chia sẻ kinh nghiệm
              </button>
            </div>
          </div>

          {renderTipList(sortedTips)}
        </div>
      ) : activeTab === 'groups' ? (
        /* ==================== TAB 3: NHÓM ÔN TẬP CHUYÊN SÂU ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Tự đăng ký Nhóm ôn tập</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tìm nhóm phù hợp mục tiêu và lịch học, hoặc tự tạo nhóm mới để bạn bè cùng đăng ký.
              </p>
            </div>
            <button
              onClick={() => {
                setFormError('')
                setShowGroupModal(true)
              }}
              className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Tạo nhóm mới
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-52">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                placeholder="Tìm theo tên nhóm, lịch học..."
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
            <select
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
            >
              <option value="Tất cả">Mọi mục tiêu</option>
              {GOALS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
            >
              <option value="Tất cả">Mọi hình thức</option>
              {FORMATS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded border-slate-300 accent-[#0f6cbf]"
              />
              Chỉ hiện còn chỗ
            </label>
          </div>

          {renderGroupList(filteredGroups)}
        </div>
      ) : activeTab === 'resources' ? (
        /* ==================== TAB 4: KHO TÀI LIỆU CHUYÊN SÂU ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Kho Tài liệu môn {course.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân loại theo đề thi các năm, slide, note tóm tắt và bài tập mẫu.
              </p>
            </div>
            <button
              onClick={() => {
                setFormError('')
                setShowResourceModal(true)
              }}
              className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Đóng góp tài liệu
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['Tất cả', ...RESOURCE_TAGS].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setTagFilter(tag)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    tagFilter === tag
                      ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              <input
                type="text"
                value={resourceSearch}
                onChange={(e) => setResourceSearch(e.target.value)}
                placeholder="Tìm tên tài liệu..."
                className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#0f6cbf]"
              />
            </div>
          </div>

          {renderResourceList(filteredResources)}
        </div>
      ) : (
        /* ==================== TAB 5: THÀNH VIÊN MÔN HỌC (GIỐNG TAB "THÀNH VIÊN" TRÊN MOODLE) ==================== */
        <div className="animate-fade-in space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-lg font-bold text-[#1d2125]">Thành viên đang hoạt động trong môn</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bao gồm các anh/chị khóa trên đã chia sẻ kinh nghiệm và các sinh viên đang tham gia nhóm ôn tập.
            </p>
          </div>

          <div className="border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#dce3ea] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Họ và tên</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Khóa / Chuyên ngành</th>
                  <th className="py-3 px-4 text-right">Đóng góp trong môn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaedf0]">
                {participants.map((p) => {
                  const pTips = tips.filter((t) => t.author_id === p.id).length
                  const pGroups = members.filter((m) => courseGroupIds.has(m.group_id) && m.user_id === p.id).length
                  const pRes = resources.filter((r) => r.uploader_id === p.id).length

                  return (
                    <tr key={p.id} className="hover:bg-[#f8fbff] transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                              p.is_senior
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                            }`}
                          >
                            {getInitials(p.full_name)}
                          </div>
                          <span className="font-medium text-slate-900">
                            {p.full_name} {p.id === userId && <span className="text-xs text-slate-400">(Bạn)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {p.is_senior ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold">
                            <Award className="w-3 h-3" /> Khóa trên
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-xs font-medium">
                            <GraduationCap className="w-3 h-3" /> Sinh viên
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 hidden sm:table-cell">
                        {p.cohort} · {p.major}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {pGroups > 0 && <span className="mr-2">{pGroups} nhóm</span>}
                        {pTips > 0 && <span className="mr-2 text-amber-700 font-medium">{pTips} chia sẻ</span>}
                        {pRes > 0 && <span className="text-emerald-700 font-medium">{pRes} tài liệu</span>}
                        {pGroups === 0 && pTips === 0 && pRes === 0 && <span>Đang xem môn</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== CÁC HỘP THOẠI TẠO MỚI ==================== */}
      {showTipModal && (
        <div
          onClick={() => setShowTipModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Chia sẻ kinh nghiệm môn {course.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">Nhấn Esc để đóng nhanh hộp thoại</p>
              </div>
              <button onClick={() => setShowTipModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{formError}</div>
            )}

            <form onSubmit={handleCreateTip} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tiêu đề ngắn gọn</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Lộ trình ôn đạt 9+ và các dạng bài hay ra thi cuối kỳ"
                  value={tipForm.title}
                  onChange={(e) => setTipForm({ ...tipForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kinh nghiệm học &amp; phương pháp ôn tập
                </label>
                <textarea
                  rows="3"
                  required
                  placeholder="Nên tập trung chương nào, làm bài tập từ nguồn nào, lưu ý khi học trên lớp..."
                  value={tipForm.study_experience}
                  onChange={(e) => setTipForm({ ...tipForm, study_experience: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lợi ích của môn này trong các năm tiếp theo
                </label>
                <textarea
                  rows="3"
                  required
                  placeholder="VD: Kiến thức đồ thị và quy nạp là nền tảng trực tiếp cho CTDL & Giải thuật, AI, Thuật toán nâng cao..."
                  value={tipForm.future_benefits}
                  onChange={(e) => setTipForm({ ...tipForm, future_benefits: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowTipModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Đang đăng...' : 'Đăng chia sẻ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGroupModal && (
        <div
          onClick={() => setShowGroupModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Tạo nhóm ôn tập mới</h2>
                <p className="text-xs text-slate-500 mt-0.5">Bạn sẽ tự động trở thành Trưởng nhóm và có thể chốt lịch học</p>
              </div>
              <button onClick={() => setShowGroupModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{formError}</div>
            )}

            <form onSubmit={handleCreateGroup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên nhóm</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Nhóm giải đề giữa kỳ tối Thứ 3 & Thứ 5"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sĩ số tối đa</label>
                  <input
                    type="number"
                    min="2"
                    max="30"
                    value={groupForm.max_members}
                    onChange={(e) => setGroupForm({ ...groupForm, max_members: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lịch học dự kiến</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Thứ 3 & Thứ 5, 20:00 - 21:30 (tự hiện trên Lịch tháng)"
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
                  placeholder="VD: meet.google.com/abc-xyz hoặc Thư viện tầng 2"
                  value={groupForm.meeting_link}
                  onChange={(e) => setGroupForm({ ...groupForm, meeting_link: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cách hoạt động của nhóm</label>
                <textarea
                  rows="2"
                  placeholder="Mỗi buổi chia nhau sửa 5 bài tập, thảo luận các câu hỏi khó..."
                  value={groupForm.description}
                  onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGroupModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Đang tạo...' : 'Tạo nhóm ôn tập'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showResourceModal && (
        <div
          onClick={() => setShowResourceModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Đóng góp tài liệu môn học</h2>
              <button onClick={() => setShowResourceModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{formError}</div>
            )}

            <form onSubmit={handleAddResource} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên tài liệu</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Tổng hợp đề thi cuối kỳ 2022-2025 có lời giải"
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Đường dẫn (Google Drive, GitHub, Notion...)
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://drive.google.com/..."
                  value={resourceForm.url}
                  onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phân loại thẻ</label>
                  <select
                    value={resourceForm.tag}
                    onChange={(e) => setResourceForm({ ...resourceForm, tag: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-[#0f6cbf]"
                  >
                    {RESOURCE_TAGS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Học kỳ</label>
                  <input
                    type="text"
                    value={resourceForm.semester}
                    onChange={(e) => setResourceForm({ ...resourceForm, semester: e.target.value })}
                    placeholder="HK1 2026-2027"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowResourceModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : 'Chia sẻ tài liệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}