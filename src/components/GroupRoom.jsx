import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  WEEKDAYS,
  SESSION_PERIODS,
  checkScheduleConflicts,
  parseScheduleSlots,
  buildGoogleCalendarUrl,
} from '../utils/scheduleConflict'
import GroupAttendanceTab from './GroupAttendanceTab'
import GroupResourcesTab from './GroupResourcesTab'
import ConfirmModal from './ConfirmModal'
import {
  Calendar,
  CalendarPlus,
  Clock,
  Users,
  MessageSquare,
  FileText,
  Plus,
  Check,
  CheckCircle2,
  Crown,
  Award,
  GraduationCap,
  Send,
  Trash2,
  ExternalLink,
  Copy,
  Video,
  MapPin,
  Edit3,
  X,
  UserMinus,
  UserX,
  RefreshCw,
  Sparkles,
  Link2,
  ClipboardCheck,
  AlertTriangle,
} from 'lucide-react'

const QUICK_SLOTS = [
  'Thứ 2, 19:00 - 21:00',
  'Thứ 4 & Thứ 6, 19:30 - 21:00',
  'Thứ 7, 09:00 - 11:00',
  'Chủ nhật, 19:30 - 21:30',
]

function getInitials(name) {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function isWebUrl(str) {
  if (!str) return false
  const s = str.trim()
  return /^https?:\/\//i.test(s) || (/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(s) && !s.includes(' '))
}

function formatLinkIfUrl(str) {
  const s = (str || '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (isWebUrl(s)) return `https://${s}`
  return s
}

function formatMessageTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return (
    d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
  )
}

function RoomSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse pt-2">
      <div className="lg:col-span-8 space-y-4">
        <div className="h-24 rounded-xl bg-slate-100 border border-slate-200/70" />
        <div className="h-32 rounded-xl bg-slate-100 border border-slate-200/70" />
        <div className="h-32 rounded-xl bg-slate-100 border border-slate-200/70" />
      </div>
      <div className="lg:col-span-4 space-y-4">
        <div className="h-56 rounded-xl bg-slate-100 border border-slate-200/70" />
      </div>
    </div>
  )
}

export default function GroupRoom({
  course,
  group,
  session,
  profile,
  busySchedules = [],
  allMyGroups = [],
  onBackToCourse,
  onBackToCourses,
  onGroupUpdated,
}) {
  const userId = session.user.id

  const [loading, setLoading] = useState(true)
  const [groupData, setGroupData] = useState(group)
  const [profilesMap, setProfilesMap] = useState({})
  const [members, setMembers] = useState([])
  const [options, setOptions] = useState([])
  const [votes, setVotes] = useState([])
  const [messages, setMessages] = useState([])
  const [resources, setResources] = useState([])
  const [resourceVotes, setResourceVotes] = useState([])
  const [attendanceSessions, setAttendanceSessions] = useState([])
  const [attendanceRecords, setAttendanceRecords] = useState([])
  const [commonAvailability, setCommonAvailability] = useState([])

  // 4 Tab trong phòng nhóm: 'poll' | 'attendance' | 'chat' | 'resources'
  const [activeTab, setActiveTab] = useState('poll')
  const [toast, setToast] = useState('')

  // Form thêm khung giờ bình chọn
  const [newSlot, setNewSlot] = useState('')
  const [submittingSlot, setSubmittingSlot] = useState(false)

  // Form gửi tin nhắn thảo luận
  const [newMessage, setNewMessage] = useState('')
  const [sendingMsg, setSendingMsg] = useState(false)
  const [realtimeStatus, setRealtimeStatus] = useState('connecting') // 'connecting' | 'live' | 'error'
  const messagesEndRef = useRef(null)
  const profilesMapRef = useRef({})

  useEffect(() => {
    profilesMapRef.current = profilesMap
  }, [profilesMap])

  // Modal chỉnh sửa lịch / link họp / trạng thái (Mentor / Trưởng nhóm)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState({
    schedule_text: group.schedule_text || '',
    meeting_link: group.meeting_link || '',
    format: group.format || 'Online',
    status: group.status || 'Đang mở',
    description: group.description || '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [formError, setFormError] = useState('')
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const runConfirm = async () => {
    if (!confirmState?.action) return
    setConfirmBusy(true)
    await confirmState.action()
    setConfirmBusy(false)
    setConfirmState(null)
  }

  // Tách rõ người tạo nhóm (có quyền Giải tán) và Mentor được mời hỗ trợ (có quyền Quản trị lịch/điểm danh/kỷ luật)
  const isCreator = groupData.creator_id === userId
  const isGroupMentor = useMemo(
    () =>
      members.some(
        (m) => m.user_id === userId && m.role === 'mentor' && (m.status || 'ACCEPTED') === 'ACCEPTED'
      ),
    [members, userId]
  )
  const canManageGroup = isCreator || isGroupMentor

  const showToastMsg = (msg) => {
    setToast(msg)
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev))
    }, 3000)
  }

  // Đóng nhanh modal bằng phím Esc
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowEditModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchRoomData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)

    const [
      { data: freshGroup },
      { data: membersData },
      { data: optionsData },
      { data: messagesData },
      { data: resourcesData },
      { data: sessionsData },
    ] = await Promise.all([
      supabase.from('study_groups').select('*').eq('id', group.id).single(),
      supabase.from('group_members').select('*').eq('group_id', group.id).order('joined_at', { ascending: true }),
      supabase.from('schedule_options').select('*').eq('group_id', group.id).order('created_at', { ascending: true }),
      supabase.from('group_messages').select('*').eq('group_id', group.id).order('created_at', { ascending: true }),
      supabase.from('resources').select('*').eq('group_id', group.id).order('created_at', { ascending: false }),
      supabase
        .from('attendance_sessions')
        .select('*')
        .eq('group_id', group.id)
        .order('session_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ])

    const safeMembers = membersData || []
    const safeOptions = optionsData || []
    const safeMessages = messagesData || []
    const safeResources = resourcesData || []
    const safeSessions = sessionsData || []

    const optionIds = safeOptions.map((o) => o.id)
    const resourceIds = safeResources.map((r) => r.id)
    const sessionIds = safeSessions.map((s) => s.id)

    const neededUserIds = Array.from(
      new Set(
        [
          userId,
          freshGroup?.creator_id || group.creator_id,
          ...safeMembers.map((m) => m.user_id),
          ...safeOptions.map((o) => o.created_by),
          ...safeMessages.map((m) => m.user_id),
          ...safeResources.map((r) => r.uploader_id),
        ].filter(Boolean)
      )
    )

    const [profilesRes, votesRes, resVotesRes, recordsRes, availRes] = await Promise.all([
      neededUserIds.length > 0
        ? supabase
            .from('profiles')
            .select('id, full_name, cohort, is_senior, major, mssv, class_name, support_course_code')
            .in('id', neededUserIds)
        : Promise.resolve({ data: [] }),
      optionIds.length > 0
        ? supabase.from('schedule_votes').select('*').in('option_id', optionIds)
        : Promise.resolve({ data: [] }),
      resourceIds.length > 0
        ? supabase.from('resource_public_votes').select('*').in('resource_id', resourceIds)
        : Promise.resolve({ data: [] }),
      sessionIds.length > 0
        ? supabase.from('attendance_records').select('*').in('session_id', sessionIds)
        : Promise.resolve({ data: [] }),
      supabase.rpc('get_group_common_availability', { p_group_id: group.id }),
    ])

    const map = {}
    ;(profilesRes.data || []).forEach((p) => {
      map[p.id] = p
    })

    if (freshGroup) {
      setGroupData(freshGroup)
    }
    setProfilesMap(map)
    setMembers(safeMembers)
    setOptions(safeOptions)
    setVotes(votesRes.data || [])
    setMessages(safeMessages)
    setResources(safeResources)
    setResourceVotes(resVotesRes.data || [])
    setAttendanceSessions(safeSessions)
    setAttendanceRecords(recordsRes.data || [])
    if (!availRes.error && Array.isArray(availRes.data)) {
      setCommonAvailability(availRes.data)
    }
    setLoading(false)
  }, [group.id, group.creator_id, userId])

  useEffect(() => {
    const loadRoom = async () => {
      await fetchRoomData(true)
    }
    void loadRoom()
  }, [fetchRoomData])

  // Lắng nghe tin nhắn Realtime qua Supabase (thay thế hoàn toàn polling 5 giây)
  useEffect(() => {
    const channel = supabase
      .channel(`group-chat-${group.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${group.id}`,
        },
        async (payload) => {
          const incoming = payload.new
          if (!incoming?.id) return
          setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]))

          if (incoming.user_id && !profilesMapRef.current[incoming.user_id]) {
            const { data: senderProfile } = await supabase
              .from('profiles')
              .select('id, full_name, cohort, is_senior, major, mssv, class_name, support_course_code')
              .eq('id', incoming.user_id)
              .single()
            if (senderProfile) {
              setProfilesMap((prev) => ({ ...prev, [senderProfile.id]: senderProfile }))
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${group.id}`,
        },
        (payload) => {
          const removedId = payload.old?.id
          if (!removedId) return
          setMessages((prev) => prev.filter((m) => m.id !== removedId))
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setRealtimeStatus('error')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [group.id])

  // Cuộn xuống cuối khi có tin nhắn mới ở tab Thảo luận
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, activeTab])

  // Kiểm tra xung đột lịch chính thức hiện tại của phòng nhóm
  const officialConflict = useMemo(
    () => checkScheduleConflicts(groupData, busySchedules, allMyGroups, groupData.id),
    [groupData, busySchedules, allMyGroups]
  )

  // Kiểm tra xung đột thời gian thực cho ô nhập phương án mới
  const newSlotConflict = useMemo(() => {
    if (!newSlot.trim()) return { hasConflict: false, busyConflicts: [], groupConflicts: [] }
    return checkScheduleConflicts(newSlot.trim(), busySchedules, allMyGroups, groupData.id)
  }, [newSlot, busySchedules, allMyGroups, groupData.id])

  // Đếm số buổi vắng không phép theo từng thành viên
  const absentCountByUser = useMemo(() => {
    const counts = {}
    attendanceRecords.forEach((r) => {
      if (r.status === 'ABSENT') {
        counts[r.user_id] = (counts[r.user_id] || 0) + 1
      }
    })
    return counts
  }, [attendanceRecords])

  // Tách sinh viên và Mentor để tính sức chứa chuẩn (Mentor không tính vào 80 SV)
  const mentorMembers = useMemo(() => members.filter((m) => m.role === 'mentor'), [members])
  const studentMembers = useMemo(() => members.filter((m) => m.role !== 'mentor'), [members])
  const flaggedCount = useMemo(
    () =>
      studentMembers.filter(
        (m) => m.user_id !== groupData.creator_id && (absentCountByUser[m.user_id] || 0) > 2
      ).length,
    [studentMembers, groupData.creator_id, absentCountByUser]
  )

  // --- 1. BÌNH CHỌN THỐNG NHẤT LỊCH HỌC ---
  const handleAddSlot = async (e) => {
    e.preventDefault()
    const clean = newSlot.trim()
    if (!clean) return
    setSubmittingSlot(true)

    const { data: createdOpt, error } = await supabase
      .from('schedule_options')
      .insert([{ group_id: groupData.id, time_slot: clean, created_by: userId }])
      .select()
      .single()

    if (error || !createdOpt) {
      showToastMsg('Không thể thêm phương án lịch: ' + (error?.message || 'Lỗi không xác định'))
      setSubmittingSlot(false)
      return
    }
    const { error: voteErr } = await supabase.from('schedule_votes').insert([{ option_id: createdOpt.id, user_id: userId }])
    if (voteErr) {
      showToastMsg('Đã thêm phương án nhưng chưa tự bỏ phiếu: ' + voteErr.message)
    } else {
      showToastMsg('Đã thêm khung giờ đề xuất vào danh sách bình chọn.')
    }
    setNewSlot('')
    await fetchRoomData(true)
    setSubmittingSlot(false)
  }

  const handleToggleVote = async (opt) => {
    const hasVoted = votes.some((v) => v.option_id === opt.id && v.user_id === userId)
    const doVote = async () => {
      const { error } = await supabase.from('schedule_votes').insert([{ option_id: opt.id, user_id: userId }])
      if (error) {
        showToastMsg('Không thể bình chọn khung giờ: ' + error.message)
        return
      }
      await fetchRoomData(true)
    }

    if (!hasVoted) {
      const conflict = checkScheduleConflicts(opt.time_slot, busySchedules, allMyGroups, groupData.id)
      if (conflict.hasConflict) {
        const details = [
          ...conflict.busyConflicts.map((c) => `Lịch bận cá nhân: ${c.message}`),
          ...conflict.groupConflicts.map((c) => `Nhóm khác đang học: ${c.message}`),
        ]
        setConfirmState({
          title: 'Khung giờ đang trùng lịch',
          description: `Khung giờ "${opt.time_slot}" bị xung đột với lịch hiện tại của bạn. Bạn vẫn muốn tích chọn rảnh chứ?`,
          details,
          confirmText: 'Vẫn chọn rảnh',
          tone: 'warn',
          action: doVote,
        })
        return
      }
      await doVote()
    } else {
      const { error } = await supabase.from('schedule_votes').delete().eq('option_id', opt.id).eq('user_id', userId)
      if (error) {
        showToastMsg('Không thể hủy bình chọn: ' + error.message)
        return
      }
      await fetchRoomData(true)
    }
  }

  const handleDeleteSlot = async (optionId) => {
    const { error } = await supabase.from('schedule_options').delete().eq('id', optionId)
    if (error) {
      showToastMsg('Không thể xóa phương án: ' + error.message)
      return
    }
    await fetchRoomData(true)
  }

  const handleFinalizeSchedule = async (timeSlot) => {
    const parsed = parseScheduleSlots(timeSlot)[0]
    const updatePayload = {
      schedule_text: timeSlot,
      ...(parsed
        ? {
            day_of_week: parsed.day_of_week,
            start_time: parsed.startTime || null,
            end_time: parsed.endTime || null,
          }
        : {}),
    }

    const { data: updated, error } = await supabase
      .from('study_groups')
      .update(updatePayload)
      .eq('id', groupData.id)
      .select()
      .single()

    if (error) {
      showToastMsg('Không thể chốt lịch: ' + error.message)
      return
    }
    if (updated) {
      setGroupData(updated)
      onGroupUpdated?.(updated)
      showToastMsg(`Đã chốt lịch chính thức: ${timeSlot}`)
    }
  }

  // --- 2. CẬP NHẬT THÔNG TIN NHÓM (MENTOR / TRƯỞNG NHÓM) ---
  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSavingEdit(true)

    const cleanSchedule = editForm.schedule_text.trim()
    const parsed = parseScheduleSlots(cleanSchedule)[0]

    const { data: updated, error } = await supabase
      .from('study_groups')
      .update({
        schedule_text: cleanSchedule,
        ...(parsed
          ? {
              day_of_week: parsed.day_of_week,
              start_time: parsed.startTime || null,
              end_time: parsed.endTime || null,
            }
          : {}),
        meeting_link: formatLinkIfUrl(editForm.meeting_link),
        format: editForm.format,
        status: editForm.status || 'Đang mở',
        description: editForm.description.trim(),
      })
      .eq('id', groupData.id)
      .select()
      .single()

    setSavingEdit(false)
    if (error) {
      setFormError('Không thể cập nhật: ' + error.message)
      return
    }

    if (updated) {
      setGroupData(updated)
      onGroupUpdated?.(updated)
      setShowEditModal(false)
      showToastMsg('Đã lưu thay đổi thông tin phòng học nhóm.')
    }
  }

  // --- 3. THẢO LUẬN NHÓM ---
  const handleSendMessage = async (e) => {
    e?.preventDefault()
    const clean = newMessage.trim()
    if (!clean || sendingMsg) return
    setSendingMsg(true)

    const { data: inserted, error } = await supabase
      .from('group_messages')
      .insert([{ group_id: groupData.id, user_id: userId, content: clean }])
      .select()
      .single()

    setSendingMsg(false)
    if (error) {
      showToastMsg('Không thể gửi tin nhắn: ' + error.message)
      return
    }
    setNewMessage('')
    if (inserted?.id) {
      setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]))
    }
  }

  const handleDeleteMessage = async (msgId) => {
    const { error } = await supabase.from('group_messages').delete().eq('id', msgId)
    if (error) {
      showToastMsg('Không thể xóa tin nhắn: ' + error.message)
      return
    }
    setMessages((prev) => prev.filter((m) => m.id !== msgId))
  }

  // --- 4. QUẢN LÝ THÀNH VIÊN (MỜI RỜI NHÓM KHI VẮNG > 2 BUỔI / RỜI NHÓM / GIẢI TÁN) ---
  const handleKickMember = (targetUserId, targetName) => {
    if (!canManageGroup || targetUserId === userId || targetUserId === groupData.creator_id) return
    const absentCount = absentCountByUser[targetUserId] || 0
    setConfirmState({
      title: 'Mời thành viên rời nhóm?',
      description: `Xác nhận mời "${targetName || 'Sinh viên'}" (hiện vắng ${absentCount} buổi) rời khỏi nhóm "${groupData.name}".`,
      confirmText: 'Mời rời nhóm',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase
          .from('group_members')
          .delete()
          .eq('group_id', groupData.id)
          .eq('user_id', targetUserId)

        if (error) {
          showToastMsg('Không thể mời rời nhóm: ' + error.message)
          return
        }

        showToastMsg(`Đã mời ${targetName || 'thành viên'} rời khỏi nhóm.`)
        await fetchRoomData(true)
      },
    })
  }

  const handleLeaveGroup = () => {
    setConfirmState({
      title: 'Rời khỏi nhóm ôn tập?',
      description: `Bạn sẽ rời khỏi nhóm "${groupData.name}". Bạn chỉ có thể vào lại nếu nhóm còn chỗ và đang mở tuyển.`,
      confirmText: 'Rời nhóm',
      tone: 'warn',
      action: async () => {
        const { error } = await supabase
          .from('group_members')
          .delete()
          .eq('group_id', groupData.id)
          .eq('user_id', userId)
        if (error) {
          showToastMsg('Không thể rời nhóm: ' + error.message)
          return
        }
        onBackToCourse()
      },
    })
  }

  const handleDeleteGroup = () => {
    if (!isCreator) return
    setConfirmState({
      title: 'Giải tán nhóm ôn tập?',
      description: `Xóa nhóm "${groupData.name}" sẽ xóa toàn bộ lịch học, điểm danh, bình chọn và thảo luận. Không thể hoàn tác.`,
      confirmText: 'Giải tán nhóm',
      tone: 'danger',
      action: async () => {
        const { error } = await supabase.from('study_groups').delete().eq('id', groupData.id)
        if (error) {
          showToastMsg('Không thể giải tán nhóm: ' + error.message)
          return
        }
        onBackToCourse()
      },
    })
  }

  const handleCopyLocation = async () => {
    if (!groupData.meeting_link) return
    try {
      await navigator.clipboard.writeText(groupData.meeting_link)
      showToastMsg('Đã sao chép địa điểm / link phòng họp.')
    } catch {
      showToastMsg('Không thể sao chép tự động, bạn bôi đen copy giúp nhé.')
    }
  }

  const gCalUrl = useMemo(() => buildGoogleCalendarUrl(groupData, course), [groupData, course])

  const availabilityMap = useMemo(() => {
    const map = {}
    commonAvailability.forEach((row) => {
      map[`${row.day_of_week}-${row.session_period}`] = row
    })
    return map
  }, [commonAvailability])

  // Thống kê bình chọn khung giờ
  const maxVotes = options.reduce((max, opt) => {
    const count = votes.filter((v) => v.option_id === opt.id).length
    return count > max ? count : max
  }, 0)

  const sortedOptions = [...options].sort((a, b) => {
    const countA = votes.filter((v) => v.option_id === a.id).length
    const countB = votes.filter((v) => v.option_id === b.id).length
    return countB - countA
  })

  const memberRatio = Math.min(100, Math.round((studentMembers.length / Math.max(1, groupData.max_members)) * 100))

  // Sắp xếp danh sách thành viên: Mentor/Trưởng nhóm trước, sau đó theo MSSV
  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      const aLead = a.user_id === groupData.creator_id || a.role === 'mentor' ? 0 : 1
      const bLead = b.user_id === groupData.creator_id || b.role === 'mentor' ? 0 : 1
      if (aLead !== bLead) return aLead - bLead
      const aKey = profilesMap[a.user_id]?.mssv || profilesMap[a.user_id]?.full_name || ''
      const bKey = profilesMap[b.user_id]?.mssv || profilesMap[b.user_id]?.full_name || ''
      return aKey.localeCompare(bKey, 'vi')
    })
  }, [members, groupData.creator_id, profilesMap])

  return (
    <div className="animate-fade-in">
      {/* Thông báo nhanh (Toast) góc dưới giữa */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1d2125] text-white text-xs font-medium shadow-xl flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. BREADCRUMB IN HOA MẢNH CHUẨN MOODLE HCMUS */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium tracking-wide uppercase text-slate-500 mb-2">
        <button onClick={onBackToCourses} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          Khóa học của tôi
        </button>
        <span className="text-slate-400">/</span>
        <button onClick={onBackToCourse} className="hover:text-[#0f6cbf] hover:underline cursor-pointer transition">
          {course.code} — {course.name}
        </button>
        <span className="text-slate-400">/</span>
        <span className="text-slate-700">
          {groupData.group_code ? `Phòng nhóm ${groupData.group_code}` : 'Phòng học nhóm'}
        </span>
      </nav>

      {/* 2. TIÊU ĐỀ PHÒNG NHÓM + NÚT ĐIỀU HƯỚNG */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {groupData.group_code && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#004494] text-white text-xs font-mono font-bold">
                {groupData.group_code}
              </span>
            )}
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#1d2125] tracking-tight leading-snug">
              {groupData.name}
            </h1>
            {canManageGroup && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                <Crown className="w-3 h-3" /> {isGroupMentor || profile?.is_senior ? 'Mentor phụ trách' : 'Trưởng nhóm'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
            <span className="px-2.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
              {groupData.goal}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-indigo-50/70 border border-indigo-200/80 text-indigo-700 font-medium">
              {groupData.format === 'Offline' ? <MapPin className="w-3 h-3" /> : <Video className="w-3 h-3" />}
              {groupData.format}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full border font-semibold ${
                groupData.status === 'Đã kết thúc'
                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                  : groupData.status === 'Tạm đóng tuyển'
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {groupData.status || 'Đang mở'}
            </span>
            <span className="text-slate-500 tabular-nums">
              · {studentMembers.length}/{groupData.max_members} SV
              {mentorMembers.length > 0 ? ` (+${mentorMembers.length} Mentor)` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onBackToCourse}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer transition"
          >
            ← Quay lại môn học
          </button>
          {canManageGroup && (
            <button
              onClick={() => {
                setFormError('')
                setEditForm({
                  schedule_text: groupData.schedule_text || '',
                  meeting_link: groupData.meeting_link || '',
                  format: groupData.format || 'Online',
                  status: groupData.status || 'Đang mở',
                  description: groupData.description || '',
                })
                setShowEditModal(true)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer transition"
            >
              <Edit3 className="w-3.5 h-3.5" /> Chỉnh sửa lịch / link
            </button>
          )}
          {!isCreator && (
            <button
              onClick={handleLeaveGroup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-xs font-medium text-slate-600 cursor-pointer transition"
            >
              <UserMinus className="w-3.5 h-3.5" /> Rời nhóm
            </button>
          )}
        </div>
      </div>

      {/* 3. BANNER LỊCH HỌC CHÍNH THỨC & PHÒNG HỌP */}
      <div
        className={`rounded-xl border p-4 sm:p-5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          officialConflict.hasConflict
            ? 'border-red-300 bg-red-50/40'
            : 'border-[#cce0f5] bg-[#f5f9fe]'
        }`}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${
              officialConflict.hasConflict ? 'bg-red-600' : 'bg-[#0f6cbf]'
            }`}
          >
            {officialConflict.hasConflict ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <Calendar className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  officialConflict.hasConflict ? 'text-red-700' : 'text-[#0f6cbf]'
                }`}
              >
                Lịch học chính thức của nhóm
              </span>
              {officialConflict.hasConflict && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[10.5px] font-bold">
                  <AlertTriangle className="w-3 h-3" /> Đang trùng lịch của bạn
                </span>
              )}
            </div>
            <div className="text-base font-bold text-[#1d2125] mt-0.5">{groupData.schedule_text}</div>

            {officialConflict.hasConflict && (
              <div className="mt-1.5 text-xs text-red-800 space-y-0.5">
                {officialConflict.busyConflicts.map((c, idx) => (
                  <div key={`ob-${idx}`}>• Trùng lịch bận cá nhân: {c.message}</div>
                ))}
                {officialConflict.groupConflicts.map((c, idx) => (
                  <div key={`og-${idx}`}>• Trùng nhóm đang học: {c.message}</div>
                ))}
              </div>
            )}

            {groupData.meeting_link ? (
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                <span className="text-slate-500">Địa điểm / Link:</span>
                {isWebUrl(groupData.meeting_link) ? (
                  <a
                    href={formatLinkIfUrl(groupData.meeting_link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0f6cbf] hover:underline inline-flex items-center gap-1 break-all"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{groupData.meeting_link}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : (
                  <span className="font-medium text-slate-800">{groupData.meeting_link}</span>
                )}
                <button
                  onClick={handleCopyLocation}
                  title="Sao chép"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] text-slate-600 hover:border-[#0f6cbf] hover:text-[#0f6cbf] cursor-pointer transition"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-500 mt-1">
                Chưa gắn link phòng họp / địa điểm cụ thể.
                {canManageGroup && ' Bấm "Chỉnh sửa lịch / link" để bổ sung.'}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={gCalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#b9d4f2] hover:border-[#0f6cbf] text-[#0f6cbf] text-xs font-semibold transition shadow-2xs"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Thêm vào Google Calendar</span>
          </a>
        </div>
      </div>

      {/* 4. BỐ CỤC CHÍNH 2 CỘT: TRÁI (4 TAB HOẠT ĐỘNG) — PHẢI (THÀNH VIÊN & THÔNG TIN) */}
      {loading ? (
        <RoomSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (8 PHẦN) */}
          <div className="lg:col-span-8">
            {/* Thanh 4 Tab ngang chuẩn Moodle 4.x */}
            <div className="border-b border-[#dee2e6] mb-5 overflow-x-auto">
              <div className="flex items-center gap-1 min-w-max">
                {[
                  { id: 'poll', label: `Lịch học (${options.length})`, icon: Clock },
                  {
                    id: 'attendance',
                    label: `Điểm danh (${attendanceSessions.length})`,
                    icon: ClipboardCheck,
                    alertBadge: flaggedCount,
                  },
                  { id: 'chat', label: `Thảo luận (${messages.length})`, icon: MessageSquare },
                  { id: 'resources', label: `Tài liệu (${resources.length})`, icon: FileText },
                ].map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-3.5 py-3 text-[13.5px] inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'text-[#0f6cbf] font-semibold'
                          : 'text-slate-600 hover:text-[#1d2125] hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                      {tab.alertBadge > 0 && (
                        <span
                          title={`${tab.alertBadge} sinh viên vắng quá 2 buổi`}
                          className="ml-0.5 px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums"
                        >
                          {tab.alertBadge}
                        </span>
                      )}
                      {isActive && (
                        <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0f6cbf] rounded-t-xs" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ==================== TAB 1: BÌNH CHỌN THỐNG NHẤT LỊCH HỌC ==================== */}
            {activeTab === 'poll' && (
              <div className="space-y-5 animate-fade-in">
                {/* Form đề xuất khung giờ rảnh mới */}
                <div className="rounded-xl border border-[#dce3ea] bg-white p-4 sm:p-5">
                  <div className="text-sm font-semibold text-[#1d2125] mb-1">Đề xuất khung giờ rảnh mới</div>
                  <p className="text-xs text-slate-500 mb-3">
                    Thêm các phương án giờ học để thành viên cùng tích chọn. Hệ thống tự động cảnh báo nếu khung giờ trùng với lịch bận cá nhân của bạn.
                  </p>

                  <form onSubmit={handleAddSlot} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newSlot}
                      onChange={(e) => setNewSlot(e.target.value)}
                      placeholder="VD: Thứ 4 & Thứ 6, 19:30 - 21:00"
                      className="flex-1 px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                    />
                    <button
                      type="submit"
                      disabled={submittingSlot || !newSlot.trim()}
                      className="px-4 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] disabled:bg-slate-300 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm phương án</span>
                    </button>
                  </form>

                  {newSlotConflict.hasConflict && (
                    <div className="mt-2.5 p-2.5 rounded-lg bg-red-50 border border-red-300 text-[11.5px] text-red-800 space-y-0.5">
                      <div className="font-bold flex items-center gap-1.5 text-red-900">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        Lưu ý: Khung giờ bạn đang gõ trùng với lịch của bạn:
                      </div>
                      {newSlotConflict.busyConflicts.map((c, idx) => (
                        <div key={`sb-${idx}`} className="pl-5">
                          • Lịch bận cá nhân: {c.message}
                        </div>
                      ))}
                      {newSlotConflict.groupConflicts.map((c, idx) => (
                        <div key={`sg-${idx}`} className="pl-5">
                          • Nhóm khác đang học: {c.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Gợi ý nhanh 1 chạm */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    <span className="text-[11px] font-medium text-slate-400 mr-1">Gợi ý nhanh:</span>
                    {QUICK_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setNewSlot(slot)}
                        className="px-2.5 py-1 rounded-full bg-slate-50 hover:bg-[#eef5fc] border border-slate-200 hover:border-[#b9d4f2] text-[11px] text-slate-600 hover:text-[#0f6cbf] transition cursor-pointer"
                      >
                        + {slot}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gợi ý khung giờ cả nhóm cùng rảnh (ẩn danh qua RPC) */}
                {commonAvailability.length > 0 && (
                  <div className="rounded-xl border border-[#cce0f5] bg-[#f8fbff] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <div className="text-sm font-semibold text-[#004494] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#0f6cbf]" />
                          Gợi ý khung giờ cả nhóm cùng rảnh (ẩn danh)
                        </div>
                        <p className="text-[11.5px] text-slate-500 mt-0.5">
                          Tổng hợp tự động từ lịch bận cá nhân của thành viên mà không lộ thông tin riêng tư. Bấm vào ô xanh để điền nhanh khung giờ đề xuất.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[10.5px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded bg-emerald-200 border border-emerald-400" /> 100% rảnh
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded bg-sky-100 border border-sky-300" /> ≥ 60%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded bg-amber-100 border border-amber-300" /> Ít người rảnh
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full min-w-[520px] border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2 px-2.5 text-left font-semibold border-r border-slate-200 w-20">Buổi</th>
                            {WEEKDAYS.map((day) => (
                              <th key={day.value} className="py-2 px-1 text-center font-semibold border-r last:border-r-0 border-slate-100">
                                {day.short}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {SESSION_PERIODS.map((period) => (
                            <tr key={period.key}>
                              <td className="py-2 px-2.5 font-semibold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                                {period.label}
                              </td>
                              {WEEKDAYS.map((day) => {
                                const cell = availabilityMap[`${day.value}-${period.key}`]
                                const free = cell?.free_count ?? members.length
                                const total = cell?.total_members ?? members.length
                                const ratio = total > 0 ? free / total : 1
                                const toneClass =
                                  ratio === 1
                                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : ratio >= 0.6
                                    ? 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                                    : ratio >= 0.3
                                    ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : 'bg-red-50/80 text-red-700 hover:bg-red-100'
                                const suggestedText = `${day.label}, ${period.defaultStart} - ${period.defaultEnd}`

                                return (
                                  <td key={`${day.value}-${period.key}`} className="p-1 border-r last:border-r-0 border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNewSlot(suggestedText)
                                        showToastMsg(`Đã điền khung giờ gợi ý: ${suggestedText}`)
                                      }}
                                      title={`${day.label} buổi ${period.label}: ${free}/${total} thành viên rảnh — bấm để điền nhanh`}
                                      className={`w-full py-1.5 px-1 rounded-md font-semibold tabular-nums transition cursor-pointer ${toneClass}`}
                                    >
                                      {free}/{total}
                                    </button>
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Danh sách phương án bình chọn */}
                {sortedOptions.length === 0 ? (
                  <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
                    <Clock className="w-7 h-7 text-[#0f6cbf] mx-auto mb-2 opacity-75" />
                    <p className="text-sm font-medium text-slate-700">Chưa có phương án khung giờ nào để bình chọn.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Chọn một gợi ý nhanh ở trên hoặc nhập khung giờ bạn rảnh để cả nhóm cùng thống nhất.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sortedOptions.map((opt) => {
                      const optVotes = votes.filter((v) => v.option_id === opt.id)
                      const voteCount = optVotes.length
                      const hasVoted = optVotes.some((v) => v.user_id === userId)
                      const percent = members.length > 0 ? Math.round((voteCount / members.length) * 100) : 0
                      const isTopChoice = maxVotes > 0 && voteCount === maxVotes
                      const isOfficial =
                        groupData.schedule_text?.trim().toLowerCase() === opt.time_slot.trim().toLowerCase()
                      const slotConflict = checkScheduleConflicts(
                        opt.time_slot,
                        busySchedules,
                        allMyGroups,
                        groupData.id
                      )

                      return (
                        <div
                          key={opt.id}
                          className={`rounded-xl border p-4 transition ${
                            slotConflict.hasConflict
                              ? 'border-red-300 bg-red-50/35'
                              : isOfficial
                              ? 'border-emerald-400 bg-emerald-50/35'
                              : isTopChoice
                              ? 'border-[#0f6cbf]/60 bg-[#f6faff]'
                              : 'border-[#dce3ea] bg-white'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <button
                                onClick={() => handleToggleVote(opt)}
                                title={hasVoted ? 'Bỏ chọn khung giờ này' : 'Chọn rảnh khung giờ này'}
                                className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition cursor-pointer ${
                                  hasVoted
                                    ? 'bg-[#0f6cbf] border-[#0f6cbf] text-white'
                                    : 'bg-white border-slate-300 hover:border-[#0f6cbf]'
                                }`}
                              >
                                {hasVoted && <Check className="w-4 h-4 stroke-[3]" />}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[14.5px] text-[#1d2125]">
                                    {opt.time_slot}
                                  </span>
                                  {isOfficial && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-semibold">
                                      <CheckCircle2 className="w-3 h-3" /> Lịch chính thức
                                    </span>
                                  )}
                                  {isTopChoice && !isOfficial && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f2fc] border border-[#b9d4f2] text-[#0f6cbf] text-[11px] font-semibold">
                                      <Sparkles className="w-3 h-3" /> Nhiều người rảnh nhất
                                    </span>
                                  )}
                                  {slotConflict.hasConflict && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 text-[11px] font-bold">
                                      <AlertTriangle className="w-3 h-3" /> Trùng lịch bạn
                                    </span>
                                  )}
                                </div>

                                {slotConflict.hasConflict && (
                                  <div className="mt-1.5 text-[11.5px] text-red-700">
                                    {[
                                      ...slotConflict.busyConflicts.map((c) => `Trùng lịch bận: ${c.message}`),
                                      ...slotConflict.groupConflicts.map((c) => `Trùng nhóm: ${c.message}`),
                                    ].join(' · ')}
                                  </div>
                                )}

                                {/* Thanh tiến độ đồng thuận */}
                                <div className="mt-2.5">
                                  <div className="flex items-center justify-between text-[11.5px] mb-1 tabular-nums">
                                    <span className="text-slate-600">
                                      <strong>{voteCount}</strong> / {members.length} thành viên rảnh ({percent}%)
                                    </span>
                                    <span className="text-slate-400">
                                      Đề xuất bởi {profilesMap[opt.created_by]?.full_name || 'SV'}
                                    </span>
                                  </div>
                                  <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        isOfficial
                                          ? 'bg-emerald-500'
                                          : isTopChoice
                                          ? 'bg-[#0f6cbf]'
                                          : 'bg-sky-400'
                                      }`}
                                      style={{ width: `${Math.min(100, percent)}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Danh sách thành viên đã tích chọn */}
                                {optVotes.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                                    {optVotes.map((v) => {
                                      const vp = profilesMap[v.user_id]
                                      return (
                                        <span
                                          key={v.user_id}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-slate-700"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                          {vp?.full_name || 'Sinh viên'}
                                        </span>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Nút hành động */}
                            <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                              <button
                                onClick={() => handleToggleVote(opt)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                  hasVoted
                                    ? 'bg-[#e8f2fc] border-[#0f6cbf] text-[#0f6cbf]'
                                    : slotConflict.hasConflict
                                    ? 'bg-white border-red-300 text-red-700 hover:bg-red-50'
                                    : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                                }`}
                              >
                                {hasVoted ? 'Đã chọn rảnh' : 'Tôi rảnh giờ này'}
                              </button>

                              {canManageGroup && !isOfficial && (
                                <button
                                  onClick={() => handleFinalizeSchedule(opt.time_slot)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-semibold transition cursor-pointer"
                                >
                                  Chốt lịch chính thức
                                </button>
                              )}

                              {(opt.created_by === userId || canManageGroup) && (
                                <button
                                  onClick={() => handleDeleteSlot(opt.id)}
                                  title="Xóa phương án này"
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 2: ĐIỂM DANH BUỔI HỌC (VẮNG > 2 BUỔI) ==================== */}
            {activeTab === 'attendance' && (
              <GroupAttendanceTab
                groupId={groupData.id}
                groupName={groupData.name}
                creatorId={groupData.creator_id}
                userId={userId}
                isLeader={canManageGroup}
                members={members}
                profilesMap={profilesMap}
                sessions={attendanceSessions}
                records={attendanceRecords}
                onRefresh={() => fetchRoomData(true)}
                onKickMember={handleKickMember}
                onToast={showToastMsg}
              />
            )}

            {/* ==================== TAB 3: THẢO LUẬN NHÓM ==================== */}
            {activeTab === 'chat' && (
              <div className="rounded-xl border border-[#dce3ea] bg-white overflow-hidden flex flex-col h-[520px] animate-fade-in">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                    <span>Trao đổi bài tập, chia phần ôn thi và đặt câu hỏi cho Mentor trong nhóm.</span>
                    <span
                      title={
                        realtimeStatus === 'live'
                          ? 'Đang kết nối Supabase Realtime'
                          : realtimeStatus === 'error'
                          ? 'Không kết nối được Realtime — hãy dùng nút Làm mới'
                          : 'Đang kết nối...'
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                        realtimeStatus === 'live'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : realtimeStatus === 'error'
                          ? 'bg-amber-50 border-amber-200 text-amber-700'
                          : 'bg-slate-100 border-slate-200 text-slate-500'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          realtimeStatus === 'live'
                            ? 'bg-emerald-500'
                            : realtimeStatus === 'error'
                            ? 'bg-amber-500'
                            : 'bg-slate-400 animate-pulse'
                        }`}
                      />
                      {realtimeStatus === 'live'
                        ? 'Trực tiếp'
                        : realtimeStatus === 'error'
                        ? 'Ngoại tuyến'
                        : 'Đang kết nối'}
                    </span>
                  </div>
                  <button
                    onClick={() => fetchRoomData(true)}
                    title="Làm mới tin nhắn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" /> Làm mới
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#fafcfe]">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
                      <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-600">Chưa có tin nhắn nào trong nhóm.</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Gửi lời chào hoặc đề xuất nội dung ôn tập cho buổi học đầu tiên nhé!
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const sender = profilesMap[msg.user_id]
                      const isMe = msg.user_id === userId
                      const senderIsLeader = msg.user_id === groupData.creator_id

                      return (
                        <div
                          key={msg.id}
                          className={`flex items-start gap-2.5 group ${isMe ? 'flex-row-reverse' : ''}`}
                        >
                          <div
                            className={`w-8 h-8 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                              sender?.is_senior
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : isMe
                                ? 'bg-[#0f6cbf] text-white'
                                : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                            }`}
                          >
                            {getInitials(sender?.full_name)}
                          </div>

                          <div className={`max-w-[78%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                            <div
                              className={`flex flex-wrap items-center gap-1.5 mb-1 text-[11px] ${
                                isMe ? 'justify-end' : ''
                              }`}
                            >
                              <span className="font-semibold text-slate-700">
                                {isMe ? 'Bạn' : sender?.full_name || 'Sinh viên'}
                              </span>
                              {sender?.is_senior && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-bold">
                                  Mentor · {sender.cohort}
                                </span>
                              )}
                              {senderIsLeader && !sender?.is_senior && (
                                <span className="px-1.5 py-0.2 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10px] font-semibold">
                                  Trưởng nhóm
                                </span>
                              )}
                              <span className="text-slate-400">{formatMessageTime(msg.created_at)}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {(isMe || canManageGroup) && (
                                <button
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  title="Xóa tin nhắn"
                                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <div
                                className={`px-3.5 py-2.5 rounded-2xl text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                                  isMe
                                    ? 'bg-[#0f6cbf] text-white rounded-tr-xs'
                                    : 'bg-white border border-[#dce3ea] text-slate-800 rounded-tl-xs'
                                }`}
                              >
                                {msg.content}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="p-3 border-t border-slate-200 bg-white flex items-end gap-2"
                >
                  <textarea
                    rows="1"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSendMessage()
                      }
                    }}
                    placeholder="Nhập nội dung thảo luận... (Enter để gửi, Shift + Enter xuống dòng)"
                    className="flex-1 px-3.5 py-2 border border-slate-300 rounded-xl text-sm resize-none focus:outline-none focus:border-[#0f6cbf] focus:ring-2 focus:ring-[#0f6cbf]/15"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !newMessage.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#0f6cbf] hover:bg-[#0b5aa0] disabled:bg-slate-300 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Gửi</span>
                  </button>
                </form>
              </div>
            )}

            {/* ==================== TAB 4: TÀI LIỆU NHÓM & DUYỆT PUBLIC >= 60% ==================== */}
            {activeTab === 'resources' && (
              <GroupResourcesTab
                courseId={course.id}
                groupId={groupData.id}
                userId={userId}
                members={members}
                profilesMap={profilesMap}
                resources={resources}
                resourceVotes={resourceVotes}
                onRefresh={() => fetchRoomData(true)}
                onToast={showToastMsg}
              />
            )}
          </div>

          {/* CỘT PHẢI (4 PHẦN): THÀNH VIÊN NHÓM & THÔNG TIN HOẠT ĐỘNG */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Block 1: Thành viên nhóm */}
            <div className="rounded-xl border border-[#dce3ea] bg-white overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                <span className="font-semibold text-sm text-[#1d2125] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0f6cbf]" />
                  Thành viên nhóm
                </span>
                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                  {studentMembers.length}/{groupData.max_members} SV
                </span>
              </div>

              <div className="px-4 pt-3 pb-2 border-b border-slate-100">
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      studentMembers.length >= groupData.max_members ? 'bg-red-500' : 'bg-[#0f6cbf]'
                    }`}
                    style={{ width: `${memberRatio}%` }}
                  />
                </div>
                {mentorMembers.length > 0 && (
                  <div className="text-[11px] text-amber-700 mt-1.5">
                    +{mentorMembers.length} Mentor hỗ trợ (không tính vào sức chứa)
                  </div>
                )}
              </div>

              <div className="divide-y divide-slate-100 px-4 py-1 max-h-[420px] overflow-y-auto">
                {sortedMembers.map((m) => {
                  const mp = profilesMap[m.user_id]
                  const memberIsLeader = m.user_id === groupData.creator_id
                  const memberIsMentor = m.role === 'mentor' || Boolean(mp?.is_senior)
                  const absents = absentCountByUser[m.user_id] || 0
                  const isFlagged = !memberIsLeader && !memberIsMentor && absents > 2

                  return (
                    <div
                      key={m.user_id}
                      className={`py-2.5 flex items-center justify-between gap-2 ${
                        isFlagged ? 'bg-red-50/50 -mx-4 px-4' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                            isFlagged
                              ? 'bg-red-100 text-red-800 border border-red-300'
                              : memberIsMentor
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                          }`}
                        >
                          {getInitials(mp?.full_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-slate-800 truncate flex items-center gap-1.5">
                            <span className="truncate">{mp?.full_name || 'Sinh viên'}</span>
                            {m.user_id === userId && (
                              <span className="text-[11px] font-normal text-slate-400 shrink-0">(Bạn)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {mp?.mssv ? <span className="font-mono">{mp.mssv} · </span> : null}
                            {mp?.cohort || 'K26'}
                            {mp?.class_name ? ` · ${mp.class_name}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {memberIsMentor ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-semibold">
                            <Award className="w-2.5 h-2.5" /> Mentor
                          </span>
                        ) : memberIsLeader ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10px] font-semibold">
                            <Crown className="w-2.5 h-2.5" /> Trưởng nhóm
                          </span>
                        ) : isFlagged ? (
                          <div className="flex items-center gap-1">
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-100 border border-red-300 text-red-700 text-[10px] font-bold">
                              <AlertTriangle className="w-2.5 h-2.5" /> Vắng {absents}
                            </span>
                            {canManageGroup && (
                              <button
                                onClick={() => handleKickMember(m.user_id, mp?.full_name)}
                                title="Mời rời nhóm (vắng > 2 buổi)"
                                className="p-1 rounded bg-red-600 hover:bg-red-700 text-white cursor-pointer transition"
                              >
                                <UserX className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <GraduationCap className="w-3 h-3" /> Thành viên
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Block 2: Mô tả cách học & Quản trị nhóm */}
            <div className="rounded-xl border border-[#dce3ea] bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 font-semibold text-sm text-[#1d2125]">
                Thông tin &amp; Quy tắc nhóm
              </div>
              <div className="p-4 space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>
                  {groupData.description ||
                    'Nhóm cùng ôn tập kiến thức trọng tâm, giải bài tập và chia sẻ góc nhìn trước các kỳ thi.'}
                </p>

                <ul className="space-y-1 text-[11.5px] text-slate-500 pt-2 border-t border-slate-100">
                  <li>• Sức chứa tối đa {groupData.max_members} SV (không tính Mentor).</li>
                  <li>• Vắng không phép quá 2 buổi sẽ bị cảnh báo / mời rời nhóm.</li>
                  <li>• Tài liệu nhóm tự động Public khi ≥ 60% thành viên đồng ý.</li>
                </ul>

                {isCreator && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Quyền quản lý nhóm</span>
                    <button
                      onClick={handleDeleteGroup}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Giải tán nhóm
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* MODAL CHỈNH SỬA LỊCH & LINK PHÒNG HỌP (MENTOR / TRƯỞNG NHÓM) */}
      {showEditModal && (
        <div
          onClick={() => setShowEditModal(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-fade-in"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Cập nhật lịch học &amp; phòng họp</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lịch học chính thức</label>
                <input
                  type="text"
                  required
                  value={editForm.schedule_text}
                  onChange={(e) => setEditForm({ ...editForm, schedule_text: e.target.value })}
                  placeholder="VD: Thứ 2, 19:00 - 21:00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hình thức</label>
                  <select
                    value={editForm.format}
                    onChange={(e) => setEditForm({ ...editForm, format: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                    <option value="Kết hợp">Kết hợp</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái tuyển SV</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Đang mở">Đang mở</option>
                    <option value="Tạm đóng tuyển">Tạm đóng tuyển</option>
                    <option value="Đã kết thúc">Đã kết thúc</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Google Meet / Discord hoặc Địa điểm
                </label>
                <input
                  type="text"
                  value={editForm.meeting_link}
                  onChange={(e) => setEditForm({ ...editForm, meeting_link: e.target.value })}
                  placeholder="VD: meet.google.com/abc-xyz hoặc Thư viện tầng 2"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả cách hoạt động</label>
                <textarea
                  rows="3"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer"
                >
                  {savingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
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