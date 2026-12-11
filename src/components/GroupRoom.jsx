import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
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
  RefreshCw,
  Sparkles,
  Link2,
} from 'lucide-react'

const RESOURCE_TAGS = ['Đề thi các năm', 'Slide bài giảng', 'Note tóm tắt', 'Bài tập mẫu', 'Tài liệu']

const QUICK_SLOTS = [
  'Thứ 2 & Thứ 4, 20:00 - 21:30',
  'Thứ 3 & Thứ 5, 20:00 - 21:30',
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
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

function formatShortDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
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

  // 3 Tab trong phòng nhóm: 'poll' | 'chat' | 'resources'
  const [activeTab, setActiveTab] = useState('poll')
  const [toast, setToast] = useState('')

  // Form thêm khung giờ bình chọn
  const [newSlot, setNewSlot] = useState('')
  const [submittingSlot, setSubmittingSlot] = useState(false)

  // Form gửi tin nhắn thảo luận
  const [newMessage, setNewMessage] = useState('')
  const [sendingMsg, setSendingMsg] = useState(false)
  const messagesEndRef = useRef(null)

  // Modal thêm tài liệu nhóm
  const [showResourceModal, setShowResourceModal] = useState(false)
  const [resourceForm, setResourceForm] = useState({
    title: '',
    url: '',
    tag: 'Note tóm tắt',
    semester: 'HK1 2026-2027',
  })
  const [submittingRes, setSubmittingRes] = useState(false)

  // Modal chỉnh sửa lịch / link họp (Trưởng nhóm)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState({
    schedule_text: group.schedule_text || '',
    meeting_link: group.meeting_link || '',
    format: group.format || 'Online',
    description: group.description || '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [formError, setFormError] = useState('')

  const isLeader = groupData.creator_id === userId

  const showToastMsg = (msg) => {
    setToast(msg)
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev))
    }, 2800)
  }

  // Đóng nhanh modal bằng phím Esc
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowResourceModal(false)
        setShowEditModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const fetchRoomData = async (silent = false) => {
    if (!silent) setLoading(true)

    const [
      { data: freshGroup },
      { data: profilesData },
      { data: membersData },
      { data: optionsData },
      { data: messagesData },
      { data: resourcesData },
    ] = await Promise.all([
      supabase.from('study_groups').select('*').eq('id', group.id).single(),
      supabase.from('profiles').select('id, full_name, cohort, is_senior, major'),
      supabase.from('group_members').select('*').eq('group_id', group.id).order('joined_at', { ascending: true }),
      supabase.from('schedule_options').select('*').eq('group_id', group.id).order('created_at', { ascending: true }),
      supabase.from('group_messages').select('*').eq('group_id', group.id).order('created_at', { ascending: true }),
      supabase.from('resources').select('*').eq('group_id', group.id).order('created_at', { ascending: false }),
    ])

    const optionIds = (optionsData || []).map((o) => o.id)
    let votesData = []
    if (optionIds.length > 0) {
      const { data: vData } = await supabase.from('schedule_votes').select('*').in('option_id', optionIds)
      votesData = vData || []
    }

    const map = {}
    ;(profilesData || []).forEach((p) => {
      map[p.id] = p
    })

    if (freshGroup) {
      setGroupData(freshGroup)
      setEditForm({
        schedule_text: freshGroup.schedule_text || '',
        meeting_link: freshGroup.meeting_link || '',
        format: freshGroup.format || 'Online',
        description: freshGroup.description || '',
      })
    }
    setProfilesMap(map)
    setMembers(membersData || [])
    setOptions(optionsData || [])
    setVotes(votesData)
    setMessages(messagesData || [])
    setResources(resourcesData || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchRoomData(false)
  }, [group.id])

  // Tự động làm mới nhẹ mỗi 5 giây khi đang ở tab Thảo luận (hữu ích khi demo 2 tài khoản)
  useEffect(() => {
    if (activeTab !== 'chat') return
    const timer = setInterval(() => {
      fetchRoomData(true)
    }, 5000)
    return () => clearInterval(timer)
  }, [activeTab, group.id])

  // Cuộn xuống cuối khi có tin nhắn mới ở tab Thảo luận
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, activeTab])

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

    if (!error && createdOpt) {
      // Tự động tích chọn luôn cho người đề xuất
      await supabase.from('schedule_votes').insert([{ option_id: createdOpt.id, user_id: userId }])
      setNewSlot('')
      showToastMsg('Đã thêm khung giờ đề xuất vào danh sách bình chọn.')
      await fetchRoomData(true)
    }
    setSubmittingSlot(false)
  }

  const handleToggleVote = async (optionId) => {
    const hasVoted = votes.some((v) => v.option_id === optionId && v.user_id === userId)
    if (hasVoted) {
      await supabase.from('schedule_votes').delete().eq('option_id', optionId).eq('user_id', userId)
    } else {
      await supabase.from('schedule_votes').insert([{ option_id: optionId, user_id: userId }])
    }
    await fetchRoomData(true)
  }

  const handleDeleteSlot = async (optionId) => {
    await supabase.from('schedule_options').delete().eq('id', optionId)
    await fetchRoomData(true)
  }

  const handleFinalizeSchedule = async (timeSlot) => {
    const { data: updated, error } = await supabase
      .from('study_groups')
      .update({ schedule_text: timeSlot })
      .eq('id', groupData.id)
      .select()
      .single()

    if (!error && updated) {
      setGroupData(updated)
      onGroupUpdated?.(updated)
      showToastMsg(`Đã chốt lịch chính thức: ${timeSlot}`)
    }
  }

  // --- 2. CẬP NHẬT THÔNG TIN NHÓM (TRƯỞNG NHÓM) ---
  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSavingEdit(true)

    const { data: updated, error } = await supabase
      .from('study_groups')
      .update({
        schedule_text: editForm.schedule_text.trim(),
        meeting_link: formatLinkIfUrl(editForm.meeting_link),
        format: editForm.format,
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

    const { error } = await supabase.from('group_messages').insert([
      { group_id: groupData.id, user_id: userId, content: clean },
    ])

    setSendingMsg(false)
    if (!error) {
      setNewMessage('')
      await fetchRoomData(true)
    }
  }

  const handleDeleteMessage = async (msgId) => {
    await supabase.from('group_messages').delete().eq('id', msgId)
    await fetchRoomData(true)
  }

  // --- 4. TÀI LIỆU RIÊNG CỦA NHÓM ---
  const handleAddGroupResource = async (e) => {
    e.preventDefault()
    setFormError('')
    setSubmittingRes(true)

    const raw = resourceForm.url.trim()
    const finalUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`

    const { error } = await supabase.from('resources').insert([
      {
        course_id: course.id,
        group_id: groupData.id,
        uploader_id: userId,
        title: resourceForm.title.trim(),
        url: finalUrl,
        tag: resourceForm.tag,
        semester: resourceForm.semester.trim() || 'HK1 2026-2027',
      },
    ])

    setSubmittingRes(false)
    if (error) {
      setFormError('Không thể thêm tài liệu: ' + error.message)
      return
    }

    setResourceForm({ title: '', url: '', tag: 'Note tóm tắt', semester: 'HK1 2026-2027' })
    setShowResourceModal(false)
    showToastMsg('Đã chia sẻ tài liệu vào phòng nhóm.')
    await fetchRoomData(true)
  }

  const handleDeleteResource = async (resId) => {
    if (!window.confirm('Bạn muốn xóa tài liệu này khỏi nhóm?')) return
    await supabase.from('resources').delete().eq('id', resId)
    await fetchRoomData(true)
  }

  // --- 5. RỜI NHÓM / XÓA NHÓM / TIỆN ÍCH ---
  const handleLeaveGroup = async () => {
    if (!window.confirm('Bạn chắc chắn muốn rời khỏi nhóm ôn tập này?')) return
    await supabase.from('group_members').delete().eq('group_id', groupData.id).eq('user_id', userId)
    onBackToCourse()
  }

  const handleDeleteGroup = async () => {
    if (!window.confirm('Xóa nhóm sẽ xóa toàn bộ lịch học, bình chọn và thảo luận. Tiếp tục?')) return
    await supabase.from('study_groups').delete().eq('id', groupData.id)
    onBackToCourse()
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

  // Link thêm nhanh sự kiện vào Google Calendar
  const gCalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `[Study Connect] ${groupData.name} (${course.code})`
  )}&details=${encodeURIComponent(
    `Môn học: ${course.name}\nLịch học nhóm: ${groupData.schedule_text}\nMục tiêu: ${groupData.goal}\n${
      groupData.description ? 'Mô tả: ' + groupData.description : ''
    }`
  )}&location=${encodeURIComponent(groupData.meeting_link || groupData.format)}`

  // Thống kê bình chọn
  const maxVotes = options.reduce((max, opt) => {
    const count = votes.filter((v) => v.option_id === opt.id).length
    return count > max ? count : max
  }, 0)

  const sortedOptions = [...options].sort((a, b) => {
    const countA = votes.filter((v) => v.option_id === a.id).length
    const countB = votes.filter((v) => v.option_id === b.id).length
    return countB - countA
  })

  const memberRatio = Math.min(100, Math.round((members.length / Math.max(1, groupData.max_members)) * 100))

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
        <span className="text-slate-700">Phòng học nhóm</span>
      </nav>

      {/* 2. TIÊU ĐỀ PHÒNG NHÓM + NÚT ĐIỀU HƯỚNG */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#1d2125] tracking-tight leading-snug">
              {groupData.name}
            </h1>
            {isLeader && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[11px] font-semibold">
                <Crown className="w-3 h-3" /> Trưởng nhóm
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
            <span className="text-slate-500 tabular-nums">
              · {members.length}/{groupData.max_members} thành viên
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
          {isLeader ? (
            <button
              onClick={() => {
                setFormError('')
                setShowEditModal(true)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0f6cbf] hover:bg-[#0b5aa0] text-white text-xs font-semibold cursor-pointer transition"
            >
              <Edit3 className="w-3.5 h-3.5" /> Chỉnh sửa lịch / link
            </button>
          ) : (
            <button
              onClick={handleLeaveGroup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-xs font-medium text-slate-600 cursor-pointer transition"
            >
              <UserMinus className="w-3.5 h-3.5" /> Rời nhóm
            </button>
          )}
        </div>
      </div>

      {/* 3. BANNER LỊCH HỌC CHÍNH THỨC & PHÒNG HỌP (HIỂN THỊ NỔI BẬT NGAY ĐẦU PHÒNG) */}
      <div className="rounded-xl border border-[#cce0f5] bg-[#f5f9fe] p-4 sm:p-5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0f6cbf] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0f6cbf]">
              Lịch học chính thức của nhóm
            </div>
            <div className="text-base font-bold text-[#1d2125] mt-0.5">{groupData.schedule_text}</div>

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
                {isLeader && ' Bấm "Chỉnh sửa lịch / link" để bổ sung.'}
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

      {/* 4. BỐ CỤC CHÍNH 2 CỘT: TRÁI (3 TAB HOẠT ĐỘNG) — PHẢI (THÀNH VIÊN & THÔNG TIN) */}
      {loading ? (
        <RoomSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (8 PHẦN) */}
          <div className="lg:col-span-8">
            {/* Thanh 3 Tab ngang chuẩn Moodle 4.x */}
            <div className="border-b border-[#dee2e6] mb-5 overflow-x-auto">
              <div className="flex items-center gap-1 min-w-max">
                {[
                  { id: 'poll', label: `Thống nhất lịch học (${options.length})`, icon: Clock },
                  { id: 'chat', label: `Thảo luận nhóm (${messages.length})`, icon: MessageSquare },
                  { id: 'resources', label: `Tài liệu nhóm (${resources.length})`, icon: FileText },
                ].map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative px-4 py-3 text-[13.5px] inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'text-[#0f6cbf] font-semibold'
                          : 'text-slate-600 hover:text-[#1d2125] hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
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
                    Thêm các phương án giờ học để thành viên cùng tích chọn. Khung giờ đông người trùng nhất sẽ tự động nổi bật để Trưởng nhóm chốt lịch.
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

                      return (
                        <div
                          key={opt.id}
                          className={`rounded-xl border p-4 transition ${
                            isOfficial
                              ? 'border-emerald-400 bg-emerald-50/35'
                              : isTopChoice
                              ? 'border-[#0f6cbf]/60 bg-[#f6faff]'
                              : 'border-[#dce3ea] bg-white'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              {/* Nút tick chọn khung giờ rảnh */}
                              <button
                                onClick={() => handleToggleVote(opt.id)}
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
                                </div>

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

                            {/* Nút hành động: Bình chọn / Chốt lịch (Trưởng nhóm) / Xóa */}
                            <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                              <button
                                onClick={() => handleToggleVote(opt.id)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                  hasVoted
                                    ? 'bg-[#e8f2fc] border-[#0f6cbf] text-[#0f6cbf]'
                                    : 'bg-white border-slate-300 text-slate-700 hover:border-[#0f6cbf] hover:text-[#0f6cbf]'
                                }`}
                              >
                                {hasVoted ? 'Đã chọn rảnh' : 'Tôi rảnh giờ này'}
                              </button>

                              {isLeader && !isOfficial && (
                                <button
                                  onClick={() => handleFinalizeSchedule(opt.time_slot)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-semibold transition cursor-pointer"
                                >
                                  Chốt lịch chính thức
                                </button>
                              )}

                              {opt.created_by === userId && (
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

            {/* ==================== TAB 2: THẢO LUẬN NHÓM ==================== */}
            {activeTab === 'chat' && (
              <div className="rounded-xl border border-[#dce3ea] bg-white overflow-hidden flex flex-col h-[520px] animate-fade-in">
                {/* Thanh tiêu đề khung thảo luận */}
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <div className="text-xs text-slate-600">
                    Trao đổi bài tập, chia phần ôn thi và đặt câu hỏi cho khóa trên trong nhóm.
                  </div>
                  <button
                    onClick={() => fetchRoomData(true)}
                    title="Làm mới tin nhắn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" /> Làm mới
                  </button>
                </div>

                {/* Danh sách tin nhắn */}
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
                            <div className={`flex flex-wrap items-center gap-1.5 mb-1 text-[11px] ${isMe ? 'justify-end' : ''}`}>
                              <span className="font-semibold text-slate-700">
                                {isMe ? 'Bạn' : sender?.full_name || 'Sinh viên'}
                              </span>
                              {sender?.is_senior && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-bold">
                                  Tiền bối · {sender.cohort}
                                </span>
                              )}
                              {senderIsLeader && (
                                <span className="px-1.5 py-0.2 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10px] font-semibold">
                                  Trưởng nhóm
                                </span>
                              )}
                              <span className="text-slate-400">{formatMessageTime(msg.created_at)}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isMe && (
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

                {/* Khung soạn tin nhắn */}
                <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 bg-white flex items-end gap-2">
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

            {/* ==================== TAB 3: TÀI LIỆU RIÊNG CỦA NHÓM ==================== */}
            {activeTab === 'resources' && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Lưu tập trung link Google Drive, đề cương, slide và bài giải chung của nhóm.
                  </p>
                  <button
                    onClick={() => {
                      setFormError('')
                      setShowResourceModal(true)
                    }}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm tài liệu nhóm
                  </button>
                </div>

                {resources.length === 0 ? (
                  <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center">
                    <FileText className="w-7 h-7 text-emerald-600 mx-auto mb-2 opacity-75" />
                    <p className="text-sm font-medium text-slate-700">Nhóm chưa có tài liệu chung nào.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Dán link thư mục Google Drive, Notion ghi chú hoặc GitHub bài tập để mọi người cùng học.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#eaedf0] border border-[#dce3ea] rounded-xl overflow-hidden bg-white">
                    {resources.map((res) => {
                      const uploader = profilesMap[res.uploader_id]
                      return (
                        <div
                          key={res.id}
                          className="px-4 py-3.5 hover:bg-[#f8fbff] transition flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[#eef5fc] border border-[#d1e3f8] text-[#0f6cbf] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[13.5px] font-medium text-[#0f6cbf] group-hover:underline inline-flex items-center gap-1.5 break-all"
                              >
                                <span>{res.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                              </a>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11.5px] text-slate-500">
                                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                                  {res.tag}
                                </span>
                                <span>{uploader?.full_name || 'Sinh viên'}</span>
                                <span>· {formatShortDate(res.created_at)}</span>
                              </div>
                            </div>
                          </div>

                          {res.uploader_id === userId && (
                            <button
                              onClick={() => handleDeleteResource(res.id)}
                              title="Xóa tài liệu"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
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
                  {members.length}/{groupData.max_members}
                </span>
              </div>

              <div className="px-4 pt-3 pb-1">
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      members.length >= groupData.max_members ? 'bg-red-500' : 'bg-[#0f6cbf]'
                    }`}
                    style={{ width: `${memberRatio}%` }}
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 px-4 py-2">
                {members.map((m) => {
                  const mp = profilesMap[m.user_id]
                  const memberIsLeader = m.user_id === groupData.creator_id
                  return (
                    <div key={m.user_id} className="py-2.5 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                            mp?.is_senior
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-[#e8f2fc] text-[#0f6cbf] border border-[#cfe2f7]'
                          }`}
                        >
                          {getInitials(mp?.full_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-slate-800 truncate flex items-center gap-1.5">
                            <span>{mp?.full_name || 'Sinh viên'}</span>
                            {m.user_id === userId && <span className="text-[11px] font-normal text-slate-400">(Bạn)</span>}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {mp?.cohort || 'K26'} · {mp?.major || 'CNTT'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {memberIsLeader && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0f6cbf] text-[10px] font-semibold">
                            <Crown className="w-2.5 h-2.5" /> Trưởng nhóm
                          </span>
                        )}
                        {mp?.is_senior ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-semibold">
                            <Award className="w-2.5 h-2.5" /> Khóa trên
                          </span>
                        ) : (
                          !memberIsLeader && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                              <GraduationCap className="w-3 h-3" /> Thành viên
                            </span>
                          )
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
                Thông tin hoạt động
              </div>
              <div className="p-4 space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>
                  {groupData.description || 'Nhóm cùng ôn tập kiến thức trọng tâm, giải bài tập và chia sẻ góc nhìn trước các kỳ thi.'}
                </p>

                {isLeader && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Quyền Trưởng nhóm</span>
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

      {/* MODAL 1: THÊM TÀI LIỆU RIÊNG CỦA NHÓM */}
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
              <h2 className="text-base font-bold text-slate-900">Thêm tài liệu vào nhóm</h2>
              <button onClick={() => setShowResourceModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{formError}</div>
            )}

            <form onSubmit={handleAddGroupResource} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên tài liệu</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Đề cương giải bài tập Chương 3 nhóm mình"
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Đường dẫn (Drive / GitHub / Notion)</label>
                <input
                  type="text"
                  required
                  placeholder="https://drive.google.com/..."
                  value={resourceForm.url}
                  onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phân loại</label>
                  <select
                    value={resourceForm.tag}
                    onChange={(e) => setResourceForm({ ...resourceForm, tag: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white"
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
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowResourceModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingRes}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {submittingRes ? 'Đang lưu...' : 'Lưu tài liệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TRƯỞNG NHÓM CHỈNH SỬA LỊCH & LINK PHÒNG HỌP */}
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
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{formError}</div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lịch học chính thức</label>
                <input
                  type="text"
                  required
                  value={editForm.schedule_text}
                  onChange={(e) => setEditForm({ ...editForm, schedule_text: e.target.value })}
                  placeholder="VD: Thứ 3 & Thứ 5, 20:00 - 21:30"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#0f6cbf]"
                />
              </div>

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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Link Google Meet / Discord hoặc Địa điểm</label>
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
    </div>
  )
}