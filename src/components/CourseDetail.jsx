import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { isAdminProfile, isModeratorOrAdminProfile } from '../constants/academic'
import {
  canStudentJoinGroup,
  countGroupStudents,
  validateGroupCapacity,
  validateGroupProposal,
} from '../utils/domainValidation'
import { checkScheduleConflicts } from '../utils/scheduleConflict'
import ConfirmModal from './ConfirmModal'
import CourseGroupModal from './CourseGroupModal'
import ReportModal from './ReportModal'
import {
  ACCEPTED_RESOURCE_TYPES,
  formatFileSize,
  uploadStudyResourceFile,
  removeStudyResourceFile,
} from '../utils/resourceStorage'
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
  CheckCircle2,
  Compass,
  Search,
  SlidersHorizontal,
  Info,
  UserCheck,
  BookmarkPlus,
  BookmarkCheck,
  Lock,
  ShieldCheck,
  Building2,
  AlertTriangle,
  UploadCloud,
  Link2,
  Flag,
  Clock,
  XCircle,
  BadgeCheck,
} from 'lucide-react'

const GOALS = ['Ôn tập định kỳ', 'Qua môn', 'Săn điểm cao', 'Ôn gấp trước thi']
const FORMATS = ['Online', 'Offline', 'Kết hợp']
const RESOURCE_TAGS = ['Đề thi các năm', 'Slide bài giảng', 'Note tóm tắt', 'Bài tập mẫu', 'Tài liệu']

function normalizeUrl(rawUrl) {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

// Giữ nguyên địa điểm text khi học Offline, chỉ gắn https:// khi là đường dẫn web
function normalizeMeetingLink(raw, format) {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (format === 'Offline' && !/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (!trimmed.includes(' ') && trimmed.includes('.')) {
    return `https://${trimmed}`
  }
  return trimmed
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

export default function CourseDetail({
  course,
  session,
  profile,
  isEnrolled = false,
  enrollment = null,
  busySchedules = [],
  allMyGroups = [],
  onToggleEnroll,
  onDataChanged,
  onBack,
  onSelectGroup,
}) {
  const [loading, setLoading] = useState(true)
  const [profilesMap, setProfilesMap] = useState({})
  const [tips, setTips] = useState([])
  const [upvotes, setUpvotes] = useState([])
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [resources, setResources] = useState([])
  const [courseEnrollments, setCourseEnrollments] = useState([])
  const [systemSettings, setSystemSettings] = useState(null)
  const [myLedGroupCount, setMyLedGroupCount] = useState(0)
  const [reportTarget, setReportTarget] = useState(null)

  // Chọn giảng viên lớp đang học của sinh viên (ưu tiên giá trị vừa chọn, fallback enrollment -> GV đầu)
  const [lecturerOverride, setLecturerOverride] = useState(null)
  const [savingLecturer, setSavingLecturer] = useState(false)
  const [actionMsg, setActionMsg] = useState(null) // { type: 'info' | 'warn', text: string }

  // 5 Tab ngang chuẩn Moodle 4.x
  const [activeTab, setActiveTab] = useState('course')

  // Đóng/mở từng phân khu trong tab "Khóa học"
  const [openSections, setOpenSections] = useState({
    overview: true,
    syllabus: true,
    tips: true,
    groups: true,
    resources: true,
  })

  // Bộ lọc & tìm kiếm chuyên sâu
  const [tipSort, setTipSort] = useState('popular')
  const [goalFilter, setGoalFilter] = useState('Tất cả')
  const [formatFilter, setFormatFilter] = useState('Tất cả')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [onlyNoConflict, setOnlyNoConflict] = useState(false)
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

  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    tag: 'Đề thi các năm',
    semester: 'HK1 2026-2027',
  })
  const [resourceUploadMode, setResourceUploadMode] = useState('link') // 'link' | 'file'
  const [selectedResourceFile, setSelectedResourceFile] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const runConfirm = async () => {
    if (!confirmState?.action) return
    setConfirmBusy(true)
    await confirmState.action()
    setConfirmBusy(false)
    setConfirmState(null)
  }

  const userId = session.user.id
  const lecturers = Array.isArray(course.lecturers) ? course.lecturers : []
  const chapters = Array.isArray(course.chapters) ? course.chapters : []
  const selectedLecturer = lecturerOverride ?? enrollment?.selected_lecturer ?? lecturers[0] ?? ''

  useEffect(() => {
    if (!actionMsg) return
    const timer = setTimeout(() => setActionMsg(null), 3500)
    return () => clearTimeout(timer)
  }, [actionMsg])

  // Hỗ trợ phím Esc để đóng nhanh hộp thoại
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowTipModal(false)
        setShowResourceModal(false)
        setReportTarget(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchCourseData = useCallback(async () => {
    // Đợt 1: chỉ lấy dữ liệu thuộc học phần hiện tại + cấu hình kiểm duyệt & số nhóm đang phụ trách
    const [
      { data: tipsData },
      { data: groupsData },
      { data: resourcesData },
      { data: enrollmentsData },
      { data: settingsData },
      ledCountRes,
    ] = await Promise.all([
      supabase.from('senior_tips').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
      supabase.from('study_groups').select('*').eq('course_id', course.id).order('created_at', { ascending: false }),
      supabase
        .from('resources')
        .select('*')
        .eq('course_id', course.id)
        .eq('is_public', true)
        .order('created_at', { ascending: false }),
      supabase.from('course_enrollments').select('*').eq('course_id', course.id),
      supabase.from('system_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('study_groups')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', userId)
        .in('approval_status', ['PENDING', 'APPROVED'])
        .neq('status', 'Đã kết thúc'),
    ])

    const safeTips = tipsData || []
    const safeGroups = (groupsData || []).filter(
      (g) => (g.approval_status || 'APPROVED') === 'APPROVED' || g.creator_id === userId
    )
    const safeResources = resourcesData || []
    const safeEnrollments = enrollmentsData || []

    const tipIds = safeTips.map((t) => t.id)
    const groupIds = safeGroups.map((g) => g.id)

    // Đợt 2: lọc upvotes và members theo đúng tipIds / groupIds của môn này
    const [upvotesRes, membersRes] = await Promise.all([
      tipIds.length > 0
        ? supabase.from('tip_upvotes').select('*').in('tip_id', tipIds)
        : Promise.resolve({ data: [] }),
      groupIds.length > 0
        ? supabase.from('group_members').select('*').in('group_id', groupIds)
        : Promise.resolve({ data: [] }),
    ])

    const safeUpvotes = upvotesRes.data || []
    const safeMembers = membersRes.data || []

    // Đợt 3: chỉ lấy profile của những người dùng thật sự xuất hiện trong môn
    const neededUserIds = Array.from(
      new Set(
        [
          userId,
          ...safeEnrollments.map((e) => e.user_id),
          ...safeMembers.map((m) => m.user_id),
          ...safeTips.map((t) => t.author_id),
          ...safeResources.map((r) => r.uploader_id),
          ...safeGroups.map((g) => g.creator_id),
        ].filter(Boolean)
      )
    )

    const { data: profilesData } =
      neededUserIds.length > 0
        ? await supabase
            .from('profiles')
            .select('id, full_name, cohort, is_senior, system_role, major, mssv, class_name, support_course_code')
            .in('id', neededUserIds)
        : { data: [] }

    const map = {}
    ;(profilesData || []).forEach((p) => {
      map[p.id] = p
    })

    setProfilesMap(map)
    setTips(safeTips)
    setUpvotes(safeUpvotes)
    setGroups(safeGroups)
    setMembers(safeMembers)
    setResources(safeResources)
    setCourseEnrollments(safeEnrollments)
    if (settingsData) setSystemSettings(settingsData)
    setMyLedGroupCount(ledCountRes.count || 0)
    setLoading(false)
  }, [course.id, userId])

  useEffect(() => {
    const loadCourse = async () => {
      await fetchCourseData()
    }
    void loadCourse()
  }, [fetchCourseData])

  const allExpanded = Object.values(openSections).every(Boolean)
  const handleToggleAll = () => {
    const next = !allExpanded
    setOpenSections({
      overview: next,
      syllabus: next,
      tips: next,
      groups: next,
      resources: next,
    })
  }

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Cập nhật Giảng viên lớp đang học trong course_enrollments
  const handleChangeLecturer = async (lecturerName) => {
    setLecturerOverride(lecturerName)
    if (!isEnrolled) return
    setSavingLecturer(true)
    const { error } = await supabase
      .from('course_enrollments')
      .update({ selected_lecturer: lecturerName })
      .eq('user_id', userId)
      .eq('course_id', course.id)

    setSavingLecturer(false)
    if (error) {
      setActionMsg({ type: 'warn', text: 'Không thể cập nhật giảng viên: ' + error.message })
      return
    }
    setActionMsg({ type: 'info', text: `Đã cập nhật giảng viên lớp bạn theo học: ${lecturerName}` })
    await fetchCourseData()
    onDataChanged?.()
  }

  const ensureCourseEnrolled = async () => {
    if (isEnrolled || isAdminProfile(profile)) return true
    const { error } = await supabase.from('course_enrollments').insert([
      {
        user_id: userId,
        course_id: course.id,
        selected_lecturer: lecturers[0] || null,
      },
    ])
    if (error && error.code !== '23505') {
      setActionMsg({ type: 'warn', text: 'Không thể đăng ký học phần: ' + error.message })
      return false
    }
    return true
  }

  const openCreateGroupModal = () => {
    if (!isEnrolled && !isAdminProfile(profile)) {
      setConfirmState({
        title: 'Đăng ký học phần để tạo nhóm?',
        description: `Bạn chưa đăng ký môn ${course.code} — ${course.name}. Đăng ký môn này ngay để tiếp tục tạo nhóm?`,
        confirmText: 'Đăng ký môn & Tạo nhóm',
        tone: 'primary',
        action: async () => {
          const ok = await ensureCourseEnrolled()
          if (!ok) return
          await fetchCourseData()
          onDataChanged?.()
          setFormError('')
          setShowGroupModal(true)
        },
      })
      return
    }
    setFormError('')
    setShowGroupModal(true)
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
    await fetchCourseData()
    onDataChanged?.()
  }

  const handleToggleUpvote = async (tipId) => {
    const alreadyUpvoted = upvotes.some((u) => u.tip_id === tipId && u.user_id === userId)
    const { error } = alreadyUpvoted
      ? await supabase.from('tip_upvotes').delete().eq('tip_id', tipId).eq('user_id', userId)
      : await supabase.from('tip_upvotes').insert([{ tip_id: tipId, user_id: userId }])

    if (error) {
      setActionMsg({ type: 'warn', text: 'Không thể cập nhật lượt hữu ích: ' + error.message })
      return
    }
    await fetchCourseData()
  }

  const handleDeleteTip = (tipId) => {
    setConfirmState({
      title: 'Xóa bài chia sẻ?',
      description: 'Bạn chắc chắn muốn xóa bài chia sẻ kinh nghiệm này? Không thể hoàn tác.',
      confirmText: 'Xóa bài',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('senior_tips').delete().eq('id', tipId)
        if (error) {
          setActionMsg({ type: 'warn', text: 'Không thể xóa bài chia sẻ: ' + error.message })
          return
        }
        await fetchCourseData()
        onDataChanged?.()
      },
    })
  }

  const executeCreateGroup = async (formValues) => {
    setFormError('')

    const capCheck = validateGroupCapacity(formValues.max_members)
    if (!capCheck.valid) {
      setFormError(capCheck.error)
      return
    }

    const isAdmin = isAdminProfile(profile)
    const isPrivileged = isModeratorOrAdminProfile(profile)
    const proposalCheck = validateGroupProposal({
      name: formValues.name,
      description: formValues.description,
      currentLedCount: myLedGroupCount,
      maxGroupsPerStudent: systemSettings?.max_groups_per_student ?? 3,
      bannedKeywords: systemSettings?.banned_keywords || [],
      canCreateGroup: profile?.can_create_group !== false,
      createBanReason: profile?.create_ban_reason || '',
      isPrivileged,
      isAdmin,
    })
    if (!proposalCheck.valid) {
      setFormError(proposalCheck.error)
      return
    }

    setSubmitting(true)
    const { data: createdGroup, error } = await supabase
      .from('study_groups')
      .insert([
        {
          course_id: course.id,
          creator_id: userId,
          name: formValues.name.trim(),
          description: formValues.description.trim(),
          goal: formValues.goal,
          format: formValues.format,
          day_of_week: Number(formValues.day_of_week) || 2,
          start_time: formValues.start_time,
          end_time: formValues.end_time,
          schedule_text: formValues.schedule_text.trim(),
          meeting_link: normalizeMeetingLink(formValues.meeting_link, formValues.format),
          max_members: capCheck.value,
          requires_member_approval: Boolean(formValues.requires_member_approval),
          ...(isAdminProfile(profile) ? { is_official: Boolean(formValues.is_official) } : {}),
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

    const { error: memberError } = await supabase.from('group_members').insert([
      {
        group_id: createdGroup.id,
        user_id: userId,
        role: profile?.is_senior ? 'mentor' : 'leader',
        status: 'ACCEPTED',
      },
    ])

    setSubmitting(false)
    if (memberError) {
      setFormError('Đã tạo nhóm nhưng không thể thêm bạn vào nhóm: ' + memberError.message)
      await fetchCourseData()
      onDataChanged?.()
      return
    }

    setShowGroupModal(false)
    setActionMsg({
      type: 'info',
      text:
        createdGroup.approval_status === 'PENDING'
          ? 'Đã gửi đề xuất tạo nhóm! Nhóm sẽ mở sau khi Mentor / Kiểm duyệt hoặc Quản trị viên duyệt.'
          : 'Đã tạo nhóm ôn tập mới thành công!',
    })
    await fetchCourseData()
    onDataChanged?.()
  }

  const handleCreateGroupSubmit = async (formValues, conflict) => {
    if (conflict?.hasConflict) {
      const details = [
        ...conflict.busyConflicts.map((c) => `Lịch bận cá nhân: ${c.message}`),
        ...conflict.groupConflicts.map((c) => `Trùng nhóm đang học: ${c.message}`),
      ]
      setConfirmState({
        title: 'Khung giờ tạo nhóm bị trùng lịch',
        description: 'Khung giờ bạn chọn đang trùng với lịch hiện tại. Bạn vẫn muốn tiếp tục chứ?',
        details,
        confirmText: 'Vẫn tạo nhóm',
        tone: 'warn',
        action: () => executeCreateGroup(formValues),
      })
      return
    }

    await executeCreateGroup(formValues)
  }

  const handleJoinGroup = async (group) => {
    const groupMembers = members.filter((m) => m.group_id === group.id)
    const myMembership = groupMembers.find((m) => m.user_id === userId)
    const isMentorJoining = Boolean(profile?.is_senior)

    const joinCheck = canStudentJoinGroup({
      members: groupMembers,
      maxMembers: group.max_members,
      status: group.status || 'Đang mở',
      approvalStatus: group.approval_status || 'APPROVED',
      isLocked: Boolean(group.is_locked),
      requiresMemberApproval: Boolean(group.requires_member_approval),
      isEnrolled: true,
      alreadyMember: Boolean(myMembership),
      isMentorJoining,
    })

    if (!joinCheck.allowed) {
      setActionMsg({ type: 'warn', text: joinCheck.reason })
      return
    }

    const willAutoEnroll = !isEnrolled && !isAdminProfile(profile)

    const doEnrollAndJoin = async () => {
      if (willAutoEnroll) {
        const enrolledOk = await ensureCourseEnrolled()
        if (!enrolledOk) return
      }

      const { error } = await supabase.from('group_members').insert([
        {
          group_id: group.id,
          user_id: userId,
          role: isMentorJoining ? 'mentor' : 'member',
          status: joinCheck.pendingApproval ? 'PENDING' : 'ACCEPTED',
        },
      ])

      if (error) {
        setActionMsg({ type: 'warn', text: 'Không thể tham gia nhóm: ' + error.message })
        await fetchCourseData()
        onDataChanged?.()
        return
      }

      const successText = willAutoEnroll
        ? joinCheck.pendingApproval
          ? `Đã đăng ký môn ${course.code} và gửi yêu cầu xin vào nhóm "${group.name}". Chờ Trưởng nhóm/Mentor duyệt.`
          : `Đã đăng ký môn ${course.code} và tham gia nhóm "${group.name}".`
        : joinCheck.pendingApproval
        ? `Đã gửi yêu cầu xin vào nhóm "${group.name}". Chờ Trưởng nhóm/Mentor duyệt.`
        : `Bạn đã tham gia nhóm "${group.name}".`

      setActionMsg({ type: 'info', text: successText })
      await fetchCourseData()
      onDataChanged?.()
    }

    const conflict = checkScheduleConflicts(group, busySchedules, allMyGroups, group.id)
    const conflictDetails = conflict.hasConflict
      ? [
          ...conflict.busyConflicts.map((c) => `Trùng lịch bận cá nhân: ${c.message}`),
          ...conflict.groupConflicts.map((c) => `Trùng nhóm đang tham gia: ${c.message}`),
        ]
      : []

    if (willAutoEnroll) {
      setConfirmState({
        title: joinCheck.pendingApproval ? 'Đăng ký môn & Xin vào nhóm?' : 'Đăng ký môn & Tham gia nhóm?',
        description: `Hệ thống sẽ tự động đăng ký học phần ${course.code} — ${course.name} và ${
          joinCheck.pendingApproval ? 'gửi yêu cầu xin vào' : 'đưa bạn vào'
        } nhóm "${group.name}".`,
        details: conflictDetails,
        confirmText: joinCheck.pendingApproval ? 'Đăng ký môn & Xin vào' : 'Đăng ký môn & Vào nhóm',
        tone: conflict.hasConflict ? 'warn' : 'primary',
        action: doEnrollAndJoin,
      })
      return
    }

    if (conflict.hasConflict) {
      setConfirmState({
        title: `Cảnh báo xung đột lịch — ${group.name}`,
        description: 'Khung giờ học của nhóm này bị trùng với lịch hiện tại của bạn. Bạn vẫn muốn tiếp tục chứ?',
        details: conflictDetails,
        confirmText: joinCheck.pendingApproval ? 'Vẫn xin vào nhóm' : 'Vẫn tham gia nhóm',
        tone: 'warn',
        action: doEnrollAndJoin,
      })
      return
    }

    await doEnrollAndJoin()
  }

  const handleCancelJoinRequest = async (group) => {
    const { error } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', group.id)
      .eq('user_id', userId)
    if (error) {
      setActionMsg({ type: 'warn', text: 'Không thể hủy yêu cầu: ' + error.message })
      return
    }
    setActionMsg({ type: 'info', text: `Đã hủy yêu cầu xin vào nhóm "${group.name}".` })
    await fetchCourseData()
    onDataChanged?.()
  }

  const handleLeaveGroup = (groupId) => {
    setConfirmState({
      title: 'Rời khỏi nhóm ôn tập?',
      description: 'Bạn chắc chắn muốn rời khỏi nhóm ôn tập này?',
      confirmText: 'Rời nhóm',
      tone: 'warn',
      action: async () => {
        const { error } = await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId)
        if (error) {
          setActionMsg({ type: 'warn', text: 'Không thể rời nhóm: ' + error.message })
          return
        }
        setActionMsg({ type: 'info', text: 'Bạn đã rời khỏi nhóm ôn tập.' })
        await fetchCourseData()
        onDataChanged?.()
      },
    })
  }

  const handleDeleteGroup = (groupId) => {
    setConfirmState({
      title: 'Xóa nhóm ôn tập?',
      description: 'Xóa nhóm sẽ xóa toàn bộ lịch học, điểm danh và thảo luận của nhóm. Không thể hoàn tác.',
      confirmText: 'Xóa nhóm',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('study_groups').delete().eq('id', groupId)
        if (error) {
          setActionMsg({ type: 'warn', text: 'Không thể xóa nhóm: ' + error.message })
          return
        }
        setActionMsg({ type: 'info', text: 'Đã xóa nhóm ôn tập.' })
        await fetchCourseData()
        onDataChanged?.()
      },
    })
  }

  const handleAddResource = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmitting(true)

    let uploadedMeta = null
    let finalUrl = ''
    try {
      if (resourceUploadMode === 'file') {
        uploadedMeta = await uploadStudyResourceFile(selectedResourceFile, userId)
        finalUrl = uploadedMeta.url
      } else {
        finalUrl = normalizeUrl(resourceForm.url)
        if (!finalUrl) throw new Error('Vui lòng nhập đường dẫn tài liệu.')
      }
    } catch (err) {
      setSubmitting(false)
      setFormError(err.message || 'Không thể tải tài liệu lên.')
      return
    }

    const { error } = await supabase.from('resources').insert([
      {
        course_id: course.id,
        uploader_id: userId,
        title: resourceForm.title.trim(),
        url: finalUrl,
        tag: resourceForm.tag,
        semester: resourceForm.semester.trim() || 'HK1 2026-2027',
        is_public: true,
        ...(uploadedMeta
          ? {
              storage_path: uploadedMeta.storage_path,
              file_name: uploadedMeta.file_name,
              file_size: uploadedMeta.file_size,
              mime_type: uploadedMeta.mime_type,
            }
          : {}),
      },
    ])

    setSubmitting(false)
    if (error) {
      if (uploadedMeta?.storage_path) {
        await removeStudyResourceFile(uploadedMeta.storage_path)
      }
      setFormError('Không thể thêm tài liệu: ' + error.message)
      return
    }

    setSelectedResourceFile(null)
    setResourceUploadMode('link')
    setResourceForm({ title: '', url: '', tag: 'Đề thi các năm', semester: 'HK1 2026-2027' })
    setShowResourceModal(false)
    await fetchCourseData()
    onDataChanged?.()
  }

  const handleDeleteResource = (resObj) => {
    setConfirmState({
      title: 'Xóa tài liệu công khai?',
      description: `Bạn có chắc muốn xóa tài liệu "${resObj.title}" khỏi kho tài liệu môn học?`,
      confirmText: 'Xóa tài liệu',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('resources').delete().eq('id', resObj.id)
        if (error) {
          setActionMsg({ type: 'warn', text: 'Không thể xóa tài liệu: ' + error.message })
          return
        }
        if (resObj.storage_path) {
          await removeStudyResourceFile(resObj.storage_path)
        }
        await fetchCourseData()
        onDataChanged?.()
      },
    })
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
    const studentCount = countGroupStudents(groupMembers)
    const isFull = studentCount >= g.max_members
    const isClosed = (g.status || 'Đang mở') !== 'Đang mở'
    const isNotApproved = (g.approval_status || 'APPROVED') !== 'APPROVED'

    if (goalFilter !== 'Tất cả' && g.goal !== goalFilter) return false
    if (formatFilter !== 'Tất cả' && g.format !== formatFilter) return false
    if (onlyAvailable && (isFull || isClosed || Boolean(g.is_locked) || isNotApproved)) return false
    if (onlyNoConflict) {
      const conflict = checkScheduleConflicts(g, busySchedules, allMyGroups, g.id)
      if (conflict.hasConflict) return false
    }
    if (groupSearch.trim()) {
      const q = groupSearch.toLowerCase()
      const match =
        g.name.toLowerCase().includes(q) ||
        (g.group_code || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        g.schedule_text.toLowerCase().includes(q)
      if (!match) return false
    }
    return true
  })

  const myGroups = groups.filter(
    (g) =>
      (g.approval_status || 'APPROVED') === 'APPROVED' &&
      members.some(
        (m) => m.group_id === g.id && m.user_id === userId && (m.status || 'ACCEPTED') === 'ACCEPTED'
      )
  )

  const filteredResources = resources.filter((r) => {
    if (tagFilter !== 'Tất cả' && r.tag !== tagFilter) return false
    if (resourceSearch.trim()) {
      const q = resourceSearch.toLowerCase()
      return r.title.toLowerCase().includes(q) || (r.semester || '').toLowerCase().includes(q)
    }
    return true
  })

  const enrolledByUserId = {}
  courseEnrollments.forEach((e) => {
    enrolledByUserId[e.user_id] = e
  })

  const participantIds = new Set([userId])
  courseEnrollments.forEach((e) => participantIds.add(e.user_id))
  members.forEach((m) => {
    if (courseGroupIds.has(m.group_id)) participantIds.add(m.user_id)
  })
  tips.forEach((t) => participantIds.add(t.author_id))
  resources.forEach((r) => participantIds.add(r.uploader_id))

  const participants = Array.from(participantIds)
    .map((id) => profilesMap[id])
    .filter(Boolean)
    .sort((a, b) => {
      if (Number(b.is_senior) !== Number(a.is_senior)) return Number(b.is_senior) - Number(a.is_senior)
      return (a.mssv || a.full_name || '').localeCompare(b.mssv || b.full_name || '', 'vi')
    })

  // --- CÁC KHỐI HIỂN THỊ DÙNG CHUNG ---
  const renderTipList = (list) => {
    if (list.length === 0) {
      return (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
          <Award className="w-7 h-7 text-amber-500 mx-auto mb-2 opacity-80" />
          <p className="text-sm font-medium text-slate-700">Chưa có bài chia sẻ kinh nghiệm nào cho môn này.</p>
          <p className="text-xs text-slate-500 mt-1">
            {profile?.is_senior
              ? 'Bạn là Mentor/Khóa trên — hãy chia sẻ cách học và vai trò môn này cho các năm tiếp theo nhé.'
              : 'Mời anh/chị Mentor hoặc chia sẻ góc nhìn ôn tập đầu tiên cho lớp.'}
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
                          Mentor · {author.cohort}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium text-[11px]">
                          {author?.cohort || 'Sinh viên'}
                        </span>
                      )}
                      <span className="font-medium text-slate-700">{author?.full_name || 'Sinh viên'}</span>
                      {author?.mssv && <span className="font-mono text-slate-400">· {author.mssv}</span>}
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

                  {tip.author_id === userId ? (
                    <button
                      onClick={() => handleDeleteTip(tip.id)}
                      title="Xóa bài chia sẻ"
                      className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        setReportTarget({
                          target_type: 'tip',
                          target_id: tip.id,
                          group_id: null,
                          label: `Bài chia sẻ: ${tip.title}`,
                          evidence_snapshot: `[${course.code}] Bài chia sẻ: ${tip.title} | ${tip.study_experience}`,
                        })
                      }
                      title="Báo cáo vi phạm"
                      className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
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
            Bấm &quot;Tạo nhóm mới&quot; hoặc nới lỏng bộ lọc để xem thêm nhóm khác.
          </p>
        </div>
      )
    }

    return (
      <div className="divide-y divide-[#eaedf0] border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
        {list.map((group) => {
          const groupMembers = members.filter((m) => m.group_id === group.id)
          const acceptedMembers = groupMembers.filter((m) => (m.status || 'ACCEPTED') === 'ACCEPTED')
          const mentorMembers = acceptedMembers.filter((m) => m.role === 'mentor')
          const studentCount = countGroupStudents(groupMembers)
          const ratio = Math.min(100, Math.round((studentCount / Math.max(1, group.max_members)) * 100))

          const myMembership = groupMembers.find((m) => m.user_id === userId)
          const isAcceptedMember = Boolean(myMembership && (myMembership.status || 'ACCEPTED') === 'ACCEPTED')
          const isPendingMember = Boolean(myMembership && myMembership.status === 'PENDING')
          const isCreator = group.creator_id === userId
          const isMentorJoining = Boolean(profile?.is_senior)

          const approvalStatus = group.approval_status || 'APPROVED'
          const isLocked = Boolean(group.is_locked)
          const isFull = !isMentorJoining && studentCount >= group.max_members
          const canOpenRoom = isAcceptedMember && approvalStatus === 'APPROVED'

          const joinCheck = canStudentJoinGroup({
            members: groupMembers,
            maxMembers: group.max_members,
            status: group.status || 'Đang mở',
            approvalStatus,
            isLocked,
            requiresMemberApproval: Boolean(group.requires_member_approval),
            isEnrolled: true,
            alreadyMember: Boolean(myMembership),
            isMentorJoining,
          })

          const creatorProfile = profilesMap[group.creator_id]
          const conflict = checkScheduleConflicts(group, busySchedules, allMyGroups, group.id)

          const disabledLabel =
            approvalStatus === 'PENDING'
              ? 'Chờ duyệt'
              : approvalStatus === 'REJECTED'
              ? 'Bị từ chối'
              : isLocked
              ? 'Tạm khóa'
              : !isMentorJoining && (group.status || 'Đang mở') !== 'Đang mở'
              ? group.status
              : isFull
              ? 'Nhóm đã đầy'
              : 'Không khả dụng'

          return (
            <div
              key={group.id}
              className={`p-4 sm:p-5 transition ${
                isLocked || approvalStatus === 'REJECTED'
                  ? 'bg-red-50/25'
                  : approvalStatus === 'PENDING'
                  ? 'bg-amber-50/35'
                  : conflict.hasConflict
                  ? 'bg-red-50/35 hover:bg-red-50/55'
                  : isAcceptedMember
                  ? 'bg-[#f6faff]'
                  : 'bg-white hover:bg-[#fafcfe]'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                      isLocked
                        ? 'bg-red-100 border-red-300 text-red-700'
                        : conflict.hasConflict
                        ? 'bg-red-100 border-red-300 text-red-700'
                        : canOpenRoom
                        ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                        : 'bg-[#eef5fc] border-[#cfe2f7] text-[#0f6cbf]'
                    }`}
                  >
                    {isLocked ? (
                      <Lock className="w-5 h-5" />
                    ) : conflict.hasConflict ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : (
                      <Users className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {group.group_code && (
                        <span className="px-2 py-0.5 rounded bg-[#004494] text-white text-[10.5px] font-mono font-bold">
                          {group.group_code}
                        </span>
                      )}

                      <button
                        onClick={() => canOpenRoom && onSelectGroup(group)}
                        className={`text-[15px] font-semibold text-left leading-snug ${
                          canOpenRoom ? 'text-[#0f6cbf] hover:underline cursor-pointer' : 'text-[#1d2125]'
                        }`}
                      >
                        {group.name}
                      </button>

                      {group.is_official && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-300 text-indigo-800 text-[11px] font-semibold">
                          <BadgeCheck className="w-3 h-3" /> Nhóm chính thức
                        </span>
                      )}

                      {isLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[11px] font-bold">
                          <Lock className="w-3 h-3" /> Tạm khóa
                        </span>
                      )}

                      {approvalStatus === 'PENDING' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                          <Clock className="w-3 h-3" /> Chờ duyệt
                        </span>
                      )}

                      {approvalStatus === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[11px] font-semibold">
                          <XCircle className="w-3 h-3" /> Bị từ chối
                        </span>
                      )}

                      {group.requires_member_approval && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-medium">
                          <UserCheck className="w-3 h-3" /> Duyệt thành viên
                        </span>
                      )}

                      {isAcceptedMember && approvalStatus === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Đã tham gia
                        </span>
                      )}

                      {isPendingMember && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                          <Clock className="w-3 h-3" /> Chờ duyệt vào nhóm
                        </span>
                      )}

                      {conflict.hasConflict && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Trùng lịch
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium">
                        {group.goal}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50/70 border border-indigo-200/80 text-indigo-700 text-[11px] font-medium">
                        {group.format === 'Offline' ? <MapPin className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                        {group.format}
                      </span>

                      {(group.status || 'Đang mở') !== 'Đang mở' && (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                            group.status === 'Đã kết thúc'
                              ? 'bg-slate-100 border-slate-300 text-slate-600'
                              : 'bg-amber-50 border-amber-300 text-amber-800'
                          }`}
                        >
                          {group.status}
                        </span>
                      )}
                    </div>

                    {group.description && (
                      <p className="text-[13px] text-slate-600 mt-1.5 leading-relaxed">{group.description}</p>
                    )}

                    {isLocked && group.locked_reason && (
                      <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11.5px] text-red-800">
                        <strong>Lý do tạm khóa:</strong> {group.locked_reason}
                      </div>
                    )}

                    {approvalStatus === 'REJECTED' && group.rejection_reason && (
                      <div className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11.5px] text-red-800">
                        <strong>Lý do từ chối:</strong> {group.rejection_reason}
                      </div>
                    )}

                    {/* Khung chi tiết cảnh báo xung đột lịch */}
                    {conflict.hasConflict && (
                      <div className="mt-2.5 p-2.5 rounded-lg bg-red-50 border border-red-300 text-[11.5px] text-red-800 space-y-0.5">
                        {conflict.busyConflicts.map((c, idx) => (
                          <div key={`b-${idx}`} className="flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                            <span>
                              Trùng <strong>lịch bận cá nhân</strong>: {c.message}
                            </span>
                          </div>
                        ))}
                        {conflict.groupConflicts.map((c, idx) => (
                          <div key={`g-${idx}`} className="flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                            <span>
                              Trùng <strong>nhóm bạn đang học</strong>: {c.message}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          conflict.hasConflict ? 'text-red-700' : 'text-[#0f6cbf]'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        Lịch học: <strong className="font-semibold">{group.schedule_text}</strong>
                      </span>

                      <span className="inline-flex items-center gap-1 text-slate-600">
                        {creatorProfile?.is_senior ? (
                          <Award className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {creatorProfile?.is_senior ? 'Mentor:' : 'Trưởng nhóm:'}{' '}
                        <strong className="text-slate-800 font-medium">
                          {creatorProfile?.full_name || 'Sinh viên'}
                        </strong>
                        {creatorProfile?.mssv && (
                          <span className="text-slate-400 font-mono">({creatorProfile.mssv})</span>
                        )}
                      </span>
                    </div>

                    {/* Thanh sĩ số sinh viên (không tính Mentor) + avatar thành viên */}
                    <div className="flex flex-wrap items-center gap-4 mt-3">
                      <div className="w-48">
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                          <span className={isFull ? 'text-red-600 font-semibold' : 'text-slate-600 font-medium'}>
                            {isFull ? 'Đã đủ sinh viên' : 'Sức chứa sinh viên'}
                          </span>
                          <span className="font-semibold text-slate-700">
                            {studentCount}/{group.max_members} SV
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
                        {mentorMembers.length > 0 && (
                          <div className="text-[10.5px] text-amber-700 mt-1">
                            +{mentorMembers.length} Mentor hỗ trợ (không tính vào sức chứa)
                          </div>
                        )}
                      </div>

                      <div className="flex items-center -space-x-1.5">
                        {acceptedMembers.slice(0, 6).map((m) => {
                          const mp = profilesMap[m.user_id]
                          return (
                            <div
                              key={m.user_id}
                              title={`${mp?.full_name || 'Sinh viên'}${m.role === 'mentor' ? ' (Mentor)' : ''}`}
                              className={`w-7 h-7 rounded-full border-2 border-white text-[10px] font-bold flex items-center justify-center ${
                                m.role === 'mentor' || mp?.is_senior
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#e8f1fb] text-[#0f6cbf]'
                              }`}
                            >
                              {getInitials(mp?.full_name)}
                            </div>
                          )
                        })}
                        {acceptedMembers.length > 6 && (
                          <div className="w-7 h-7 rounded-full border-2 border-white bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center">
                            +{acceptedMembers.length - 6}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cột nút hành động bên phải */}
                <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0 pt-1">
                  {isAcceptedMember ? (
                    <>
                      {canOpenRoom ? (
                        <button
                          onClick={() => onSelectGroup(group)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold transition cursor-pointer"
                        >
                          <span>Vào phòng nhóm</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium">
                          {approvalStatus === 'PENDING' ? 'Đang chờ kiểm duyệt' : 'Đã bị từ chối'}
                        </span>
                      )}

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
                          <Trash2 className="w-3 h-3" /> {approvalStatus === 'APPROVED' ? 'Xóa nhóm' : 'Xóa đề xuất'}
                        </button>
                      )}
                    </>
                  ) : isPendingMember ? (
                    <>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold">
                        <Clock className="w-3.5 h-3.5" /> Đang chờ duyệt
                      </span>
                      <button
                        onClick={() => handleCancelJoinRequest(group)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-[11px] font-medium text-slate-600 transition cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Hủy yêu cầu
                      </button>
                    </>
                  ) : !joinCheck.allowed ? (
                    <button
                      disabled
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{disabledLabel}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleJoinGroup(group)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-semibold transition cursor-pointer ${
                        conflict.hasConflict
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : joinCheck.pendingApproval
                          ? 'bg-[#0f6cbf] hover:bg-[#0b5aa0]'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {conflict.hasConflict ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : joinCheck.pendingApproval ? (
                        <UserCheck className="w-3.5 h-3.5" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {joinCheck.pendingApproval
                          ? conflict.hasConflict
                            ? 'Xin vào (Trùng lịch)'
                            : 'Xin vào nhóm'
                          : conflict.hasConflict
                          ? 'Tham gia (Trùng lịch)'
                          : 'Tham gia nhóm'}
                      </span>
                    </button>
                  )}

                  {approvalStatus === 'APPROVED' && group.creator_id !== userId && (
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          target_type: 'group',
                          target_id: group.id,
                          group_id: group.id,
                          label: `Nhóm ${group.name}`,
                          evidence_snapshot: `[${course.code}] Nhóm: ${group.name} | Lịch: ${group.schedule_text}${
                            group.description ? ' | ' + group.description : ''
                          }`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    >
                      <Flag className="w-3 h-3" /> Báo cáo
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
          <p className="text-sm font-medium text-slate-700">Chưa có tài liệu công khai nào phù hợp.</p>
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
          const fromGroupApproved = Boolean(res.group_id && res.is_public)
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
                    {res.file_size > 0 && (
                      <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-[10.5px]">
                        {formatFileSize(res.file_size)}
                      </span>
                    )}
                    {fromGroupApproved && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                        <ShieldCheck className="w-3 h-3" /> Nhóm duyệt Public ≥ 60%
                      </span>
                    )}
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
                  {res.storage_path ? 'Tải / Mở file' : 'Mở link'}
                </a>
                {res.uploader_id === userId ? (
                  <button
                    onClick={() => handleDeleteResource(res)}
                    title="Xóa tài liệu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      setReportTarget({
                        target_type: 'resource',
                        target_id: res.id,
                        group_id: res.group_id || null,
                        label: `Tài liệu: ${res.title}`,
                        evidence_snapshot: `[${course.code}] Tài liệu: ${res.title} | URL: ${res.url}`,
                      })
                    }
                    title="Báo cáo vi phạm"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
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
      {/* 1. BREADCRUMB IN HOA MẢNH CHUẨN MOODLE HCMUS */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium tracking-wide uppercase text-slate-500 mb-2">
        <button onClick={onBack} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          Đơn vị {course.department || 'HCMUS'}
        </button>
        <span className="text-slate-400">/</span>
        <button onClick={onBack} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          26-27/HK1
        </button>
        <span className="text-slate-400">/</span>
        <span className="text-slate-700">{course.code}</span>
      </nav>

      {/* 2. TIÊU ĐỀ MÔN HỌC + NÚT ĐĂNG KÝ HỌC PHẦN */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#1d2125] tracking-tight uppercase leading-tight">
            {course.name} - {course.code}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
              <Building2 className="w-3 h-3 text-[#0f6cbf]" />
              {course.department || 'HCMUS'}
            </span>
            <span>· {course.credits} tín chỉ</span>
            <span>· {courseEnrollments.length} sinh viên đăng ký học phần</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
          {onToggleEnroll && (
            <button
              onClick={onToggleEnroll}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                isEnrolled
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-[#004494] border-[#004494] text-white hover:bg-[#003575]'
              }`}
            >
              {isEnrolled ? (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  <span>Đã đăng ký học phần</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4" />
                  <span>Đăng ký học phần</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={onBack}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer transition"
          >
            ← Khóa học của tôi
          </button>
        </div>
      </div>

      {/* Thanh thông báo trạng thái nhanh trong môn */}
      {actionMsg && (
        <div
          className={`mb-4 p-3 rounded-xl border text-xs sm:text-[13px] font-medium flex items-center justify-between gap-3 animate-fade-in ${
            actionMsg.type === 'warn'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-[#eef5fc] border-[#bfd9f5] text-[#004494]'
          }`}
        >
          <span>{actionMsg.text}</span>
          <button onClick={() => setActionMsg(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. THANH 5 TAB NGANG GẠCH CHÂN XANH #0F6CBF */}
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
        /* ==================== TAB 1: KHÓA HỌC ==================== */
        <div className="animate-fade-in">
          <div className="flex items-center justify-between gap-4 pb-3 mb-2">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>{chapters.length} chương đề cương</span>
              <span>·</span>
              <span>{lecturers.length} giảng viên</span>
              <span>·</span>
              <span>{groups.length} nhóm ôn tập</span>
              <span>·</span>
              <span>{resources.length} tài liệu công khai</span>
            </div>
            <button
              onClick={handleToggleAll}
              className="text-[13px] font-medium text-[#0f6cbf] hover:underline cursor-pointer shrink-0"
            >
              {allExpanded ? 'Thu gọn toàn bộ' : 'Mở rộng toàn bộ'}
            </button>
          </div>

          <div className="divide-y divide-[#dee2e6]">
            {/* PHÂN KHU 0: TỔNG QUAN & GIẢNG VIÊN PHỤ TRÁCH */}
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
                  <h2 className="text-[19px] font-semibold text-[#1d2125]">Tổng quan &amp; Giảng viên</h2>
                </button>
              </div>

              {openSections.overview && (
                <div className="mt-4 sm:pl-11 space-y-3.5">
                  <div className="p-4 rounded-xl border border-[#dce3ea] bg-[#fafcfe] flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#e8f2fc] text-[#0f6cbf] flex items-center justify-center shrink-0 mt-0.5">
                        <Info className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-[#0f6cbf]">
                          Thông tin học phần
                        </div>
                        <p className="text-[13.5px] text-slate-700 mt-0.5 leading-relaxed">
                          {course.description ||
                            'Không gian tự đăng ký nhóm ôn tập, theo dõi đề cương và nhận định hướng từ khóa trên.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={openCreateGroupModal}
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

                  {lecturers.length > 0 && (
                    <div className="p-4 rounded-xl border border-[#dce3ea] bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 text-[#0f6cbf]" />
                          Giảng viên phụ trách học phần ({lecturers.length})
                        </div>
                        {isEnrolled ? (
                          <span className="text-[11px] text-slate-500">
                            {savingLecturer
                              ? 'Đang lưu giảng viên...'
                              : 'Bấm chọn giảng viên lớp bạn đang theo học'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Đăng ký môn để đánh dấu giảng viên lớp bạn
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {lecturers.map((lect) => {
                          const isMine = isEnrolled && selectedLecturer === lect
                          return (
                            <button
                              key={lect}
                              type="button"
                              disabled={!isEnrolled || savingLecturer}
                              onClick={() => handleChangeLecturer(lect)}
                              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition ${
                                isMine
                                  ? 'bg-[#eef5fc] border-[#0f6cbf] text-[#004494] ring-1 ring-[#0f6cbf]/30'
                                  : isEnrolled
                                  ? 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-[#0f6cbf] cursor-pointer'
                                  : 'bg-slate-50/50 border-slate-200 text-slate-700 cursor-default'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-7 h-7 rounded-full text-[10.5px] font-bold flex items-center justify-center shrink-0 ${
                                    isMine
                                      ? 'bg-[#0f6cbf] text-white'
                                      : 'bg-white border border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {getInitials(lect)}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[13px] font-semibold truncate">{lect}</div>
                                  <div className="text-[10.5px] text-slate-500">Giảng viên HCMUS</div>
                                </div>
                              </div>
                              {isMine && <CheckCircle2 className="w-4 h-4 text-[#0f6cbf] shrink-0" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {!isEnrolled ? (
                    <div className="p-3.5 rounded-xl border border-[#cfe2f7] bg-[#f4f9ff] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#004494]">
                        <Info className="w-4 h-4 text-[#0f6cbf] shrink-0" />
                        <span>
                          Chưa đăng ký học phần <strong>{course.code}</strong>. Khi tham gia hoặc tạo nhóm, hệ thống sẽ tự đăng ký môn này cho bạn.
                        </span>
                      </div>
                      {onToggleEnroll && (
                        <button
                          onClick={onToggleEnroll}
                          className="px-3 py-1.5 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
                        >
                          Đăng ký môn
                        </button>
                      )}
                    </div>
                  ) : myGroups.length > 0 ? (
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
                  ) : null}
                </div>
              )}
            </section>

            {/* PHÂN KHU 1: ĐỀ CƯƠNG 5 CHƯƠNG */}
            {chapters.length > 0 && (
              <section className="py-5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    onClick={() => toggleSection('syllabus')}
                    className="flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#e8f2fc] group-hover:bg-[#d7e9fb] text-[#0f6cbf] flex items-center justify-center transition shrink-0">
                      {openSections.syllabus ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <h2 className="text-[19px] font-semibold text-[#1d2125]">
                        Đề cương nội dung học phần
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold tabular-nums">
                        {chapters.length} chương
                      </span>
                    </div>
                  </button>
                </div>

                {openSections.syllabus && (
                  <div className="mt-4 sm:pl-11">
                    <div className="border border-[#dce3ea] rounded-xl overflow-hidden divide-y divide-[#eaedf0] bg-white">
                      {chapters.map((chapterTitle, index) => (
                        <div
                          key={index}
                          className="px-4 py-3 flex items-start sm:items-center gap-3.5 hover:bg-[#f8fbff] transition"
                        >
                          <div className="px-2.5 py-1 rounded-lg bg-[#eef5fc] border border-[#cfe2f7] text-[#004494] text-xs font-bold shrink-0 tabular-nums">
                            Chương {index + 1}
                          </div>
                          <div className="text-[13.5px] font-medium text-slate-800 leading-snug">
                            {chapterTitle}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* PHÂN KHU 2: GÓC CỐ VẤN KHÓA TRÊN */}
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

            {/* PHÂN KHU 3: TỰ ĐĂNG KÝ NHÓM ÔN TẬP & LỊCH HỌC */}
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
                  onClick={openCreateGroupModal}
                  className="text-xs font-semibold text-[#0f6cbf] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Tạo nhóm
                </button>
              </div>

              {openSections.groups && (
                <div className="mt-4 sm:pl-11 space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-[#e2e8f0]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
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

                    <div className="flex flex-wrap items-center gap-3 ml-auto">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyNoConflict}
                          onChange={(e) => setOnlyNoConflict(e.target.checked)}
                          className="rounded border-slate-300 accent-[#0f6cbf]"
                        />
                        Không trùng lịch
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyAvailable}
                          onChange={(e) => setOnlyAvailable(e.target.checked)}
                          className="rounded border-slate-300 accent-[#0f6cbf]"
                        />
                        Còn chỗ
                      </label>
                    </div>
                  </div>

                  {renderGroupList(filteredGroups)}
                </div>
              )}
            </section>

            {/* PHÂN KHU 4: KHO TÀI LIỆU HỌC TẬP CÔNG KHAI */}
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


          </div>
        </div>
      ) : activeTab === 'tips' ? (
        /* ==================== TAB 2: GÓC KHÓA TRÊN ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Góc Cố vấn Khóa trên</h2>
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
        /* ==================== TAB 3: NHÓM ÔN TẬP ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Tự đăng ký Nhóm ôn tập</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Đối chiếu <strong>{busySchedules.length}</strong> khung lịch bận
              </p>
            </div>
            <button
              onClick={openCreateGroupModal}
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
                placeholder="Tìm theo mã nhóm (G001...), tên nhóm, lịch học..."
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
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer px-1">
              <input
                type="checkbox"
                checked={onlyNoConflict}
                onChange={(e) => setOnlyNoConflict(e.target.checked)}
                className="rounded border-slate-300 accent-[#0f6cbf]"
              />
              Không trùng lịch
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer px-1">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded border-slate-300 accent-[#0f6cbf]"
              />
              Còn chỗ
            </label>
          </div>

          {renderGroupList(filteredGroups)}
        </div>
      ) : activeTab === 'resources' ? (
        /* ==================== TAB 4: KHO TÀI LIỆU ==================== */
        <div className="animate-fade-in space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-[#1d2125]">Kho Tài liệu công khai môn {course.name}</h2>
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
        /* ==================== TAB 5: THÀNH VIÊN MÔN HỌC ==================== */
        <div className="animate-fade-in space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-lg font-bold text-[#1d2125]">Thành viên học phần ({participants.length})</h2>
          </div>

          <div className="border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#dce3ea] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Họ và tên</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4 hidden sm:table-cell">MSSV · Lớp / Khóa</th>
                  <th className="py-3 px-4 text-right">Hoạt động trong môn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaedf0]">
                {participants.map((p) => {
                  const pTips = tips.filter((t) => t.author_id === p.id).length
                  const pGroups = members.filter((m) => courseGroupIds.has(m.group_id) && m.user_id === p.id).length
                  const pRes = resources.filter((r) => r.uploader_id === p.id).length
                  const pEnroll = enrolledByUserId[p.id]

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
                          <div>
                            <div className="font-medium text-slate-900">
                              {p.full_name}{' '}
                              {p.id === userId && <span className="text-xs text-slate-400">(Bạn)</span>}
                            </div>
                            {pEnroll?.selected_lecturer && (
                              <div className="text-[11px] text-slate-400">
                                Lớp GV: {pEnroll.selected_lecturer}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {p.is_senior ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold">
                            <Award className="w-3 h-3" /> Mentor
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-xs font-medium">
                            <GraduationCap className="w-3 h-3" /> Sinh viên
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 hidden sm:table-cell">
                        <span className="font-mono text-slate-800">{p.mssv || '—'}</span>
                        {' · '}
                        <span>{p.cohort}</span>
                        {p.class_name ? ` · ${p.class_name}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {pEnroll && (
                          <span className="mr-2 text-[#0f6cbf] font-medium">Đã đăng ký môn</span>
                        )}
                        {pGroups > 0 && <span className="mr-2">{pGroups} nhóm</span>}
                        {pTips > 0 && <span className="mr-2 text-amber-700 font-medium">{pTips} chia sẻ</span>}
                        {pRes > 0 && <span className="text-emerald-700 font-medium">{pRes} tài liệu</span>}
                        {!pEnroll && pGroups === 0 && pTips === 0 && pRes === 0 && <span>Đang xem môn</span>}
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
              <h2 className="text-base font-bold text-slate-900">Chia sẻ kinh nghiệm môn {course.name}</h2>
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
                  placeholder="VD: Kiến thức đồ thị và quy nạp là nền tảng trực tiếp cho CTDL & Giải thuật, AI..."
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
        <CourseGroupModal
          course={course}
          profile={profile}
          systemSettings={systemSettings}
          myLedGroupCount={myLedGroupCount}
          busySchedules={busySchedules}
          allMyGroups={allMyGroups}
          submitting={submitting}
          formError={formError}
          onClose={() => setShowGroupModal(false)}
          onSubmit={handleCreateGroupSubmit}
        />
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
              <h2 className="text-base font-bold text-slate-900">Đóng góp tài liệu công khai</h2>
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

              {/* Chọn chế độ: Tải tệp lên hoặc Dán link */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setResourceUploadMode('file')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    resourceUploadMode === 'file' ? 'bg-white text-[#0f6cbf] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Tải tệp lên
                </button>
                <button
                  type="button"
                  onClick={() => setResourceUploadMode('link')}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    resourceUploadMode === 'link' ? 'bg-white text-[#0f6cbf] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" /> Dán đường dẫn
                </button>
              </div>

              {resourceUploadMode === 'file' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chọn tệp (PDF, DOCX, PPTX, XLSX, ZIP, ảnh · ≤ 15 MB)
                  </label>
                  <input
                    type="file"
                    required
                    accept={ACCEPTED_RESOURCE_TYPES}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      setSelectedResourceFile(file)
                      if (file && !resourceForm.title.trim()) {
                        const baseName = file.name.replace(/\.[^.]+$/, '')
                        setResourceForm((prev) => ({ ...prev, title: baseName }))
                      }
                    }}
                    className="w-full px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs bg-slate-50 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#eef5fc] file:text-[#0f6cbf] file:font-semibold file:cursor-pointer"
                  />
                  {selectedResourceFile && (
                    <div className="mt-1 text-[11px] text-emerald-700 font-medium">
                      Đã chọn: {selectedResourceFile.name} ({formatFileSize(selectedResourceFile.size)})
                    </div>
                  )}
                </div>
              ) : (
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
              )}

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

      {reportTarget && (
        <ReportModal
          target={reportTarget}
          userId={userId}
          onClose={() => setReportTarget(null)}
          onSubmitted={() =>
            setActionMsg({
              type: 'info',
              text: 'Đã gửi báo cáo vi phạm đến bộ phận Kiểm duyệt / Quản trị viên.',
            })
          }
        />
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        details={confirmState?.details}
        confirmText={confirmState?.confirmText}
        tone={confirmState?.tone}
        loading={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}