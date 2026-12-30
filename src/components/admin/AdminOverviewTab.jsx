import { useMemo, useState } from 'react'
import {
  AUDIT_ACTION_META,
  buildGroupGrowthSeries,
} from '../../utils/adminStats'
import { isModeratorOrAdminProfile } from '../../constants/academic'
import {
  Users,
  Clock,
  Flag,
  ShieldCheck,
  TrendingUp,
  BookOpen,
  History,
  ArrowRight,
  BadgeCheck,
  Lock,
} from 'lucide-react'

const TONE_BADGE_CLASS = {
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  red: 'bg-red-50 border-red-200 text-red-700',
  indigo: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  blue: 'bg-blue-50 border-blue-200 text-[#0f6cbf]',
  slate: 'bg-slate-100 border-slate-200 text-slate-700',
}

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminOverviewTab({
  profiles = [],
  profilesById = {},
  groups = [],
  reports = [],
  auditLogs = [],
  coursesById = {},
  onSwitchTab,
  onOpenCourse,
}) {
  const [granularity, setGranularity] = useState('day') // 'day' | 'week' | 'month'
  const [hoveredIdx, setHoveredIdx] = useState(null)

  const kpis = useMemo(() => {
    const approved = groups.filter((g) => (g.approval_status || 'APPROVED') === 'APPROVED')
    const pendingGroups = groups.filter((g) => g.approval_status === 'PENDING')
    const officialGroups = approved.filter((g) => g.is_official)
    const lockedGroups = approved.filter((g) => g.is_locked)
    const pendingReports = reports.filter((r) => r.status === 'PENDING')
    const modAndAdmin = profiles.filter((p) => isModeratorOrAdminProfile(p))
    const restricted = profiles.filter((p) => p.can_create_group === false)

    return {
      approvedCount: approved.length,
      officialCount: officialGroups.length,
      lockedCount: lockedGroups.length,
      pendingGroupsCount: pendingGroups.length,
      pendingReportsCount: pendingReports.length,
      totalUsers: profiles.length,
      modAdminCount: modAndAdmin.length,
      restrictedCount: restricted.length,
    }
  }, [groups, reports, profiles])

  const series = useMemo(
    () => buildGroupGrowthSeries(groups, granularity),
    [groups, granularity]
  )

  const topCourses = useMemo(() => {
    const counts = {}
    for (const g of groups) {
      if ((g.approval_status || 'APPROVED') !== 'APPROVED') continue
      counts[g.course_id] = (counts[g.course_id] || 0) + 1
    }
    return Object.entries(counts)
      .map(([courseId, count]) => ({
        courseId,
        course: coursesById[courseId],
        count,
      }))
      .filter((item) => Boolean(item.course))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
  }, [groups, coursesById])

  const recentLogs = useMemo(() => auditLogs.slice(0, 5), [auditLogs])

  // Kích thước biểu đồ SVG thuần
  const svgW = 760
  const svgH = 240
  const padL = 38
  const padR = 38
  const padT = 20
  const padB = 34
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB

  const bucketCount = series.buckets.length || 1
  const stepW = plotW / bucketCount
  const barW = Math.min(34, stepW * 0.56)
  const yCreatedMax = Math.max(2, series.maxCreated)
  const yCumMax = Math.max(4, series.maxCumulative)

  const getX = (idx) => padL + stepW * idx + stepW / 2
  const getBarY = (val) => padT + plotH - (val / yCreatedMax) * plotH
  const getCumY = (val) => padT + plotH - (val / yCumMax) * plotH

  const linePath = series.buckets
    .map((b, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx)} ${getCumY(b.cumulative)}`)
    .join(' ')

  const areaPath =
    series.buckets.length > 0
      ? `${linePath} L ${getX(series.buckets.length - 1)} ${padT + plotH} L ${getX(0)} ${padT + plotH} Z`
      : ''

  const hoveredBucket = hoveredIdx !== null ? series.buckets[hoveredIdx] : null

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 4 thẻ KPI bấm chuyển tab nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onSwitchTab('groups')}
          className="text-left p-4 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white hover:shadow-sm transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng nhóm học tập</span>
            <span className="w-8 h-8 rounded-lg bg-[#e8f2fc] text-[#0f6cbf] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpis.approvedCount}
          </div>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
              <BadgeCheck className="w-3 h-3" /> {kpis.officialCount} chính thức
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-red-600 font-medium">
              <Lock className="w-3 h-3" /> {kpis.lockedCount} khóa
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('approvals')}
          className={`text-left p-4 rounded-xl border hover:shadow-sm transition cursor-pointer ${
            kpis.pendingGroupsCount > 0
              ? 'border-amber-300 bg-amber-50/40 hover:border-amber-500'
              : 'border-slate-200 bg-white hover:border-[#0f6cbf]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Đề xuất chờ duyệt</span>
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpis.pendingGroupsCount}
          </div>
          <div className="mt-2 text-[11px] text-[#0f6cbf] font-medium inline-flex items-center gap-1">
            Mở xét duyệt <ArrowRight className="w-3 h-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('reports')}
          className={`text-left p-4 rounded-xl border hover:shadow-sm transition cursor-pointer ${
            kpis.pendingReportsCount > 0
              ? 'border-red-300 bg-red-50/40 hover:border-red-500'
              : 'border-slate-200 bg-white hover:border-[#0f6cbf]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Báo cáo chờ xử lý</span>
            <span className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpis.pendingReportsCount}
          </div>
          <div className="mt-2 text-[11px] text-[#0f6cbf] font-medium inline-flex items-center gap-1">
            Xem báo cáo <ArrowRight className="w-3 h-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('users')}
          className="text-left p-4 rounded-xl border border-slate-200 hover:border-[#0f6cbf] bg-white hover:shadow-sm transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Thành viên hệ thống</span>
            <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpis.totalUsers}
          </div>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
            <span className="text-indigo-700 font-medium">{kpis.modAdminCount} QTV/Kiểm duyệt</span>
            <span>·</span>
            <span className={kpis.restrictedCount > 0 ? 'text-red-600 font-medium' : 'text-slate-500'}>
              {kpis.restrictedCount} bị khóa
            </span>
          </div>
        </button>
      </div>

      {/* Biểu đồ tăng trưởng nhóm theo thời gian (SVG thuần) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0f6cbf]" />
            <h2 className="text-sm font-bold text-slate-900">Tăng trưởng nhóm học tập</h2>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0f6cbf]" /> Nhóm mới
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-600 rounded-full" /> Tổng tích lũy
              </span>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {[
                { id: 'day', label: '14 ngày' },
                { id: 'week', label: '8 tuần' },
                { id: 'month', label: '6 tháng' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGranularity(opt.id)
                    setHoveredIdx(null)
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    granularity === opt.id
                      ? 'bg-white text-[#004494] shadow-2xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[540px] h-auto select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Lưới ngang */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t)
              const leftTick = Math.round(yCreatedMax * t)
              const rightTick = Math.round(yCumMax * t)
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={t === 0 ? undefined : '4 4'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {leftTick}
                  </text>
                  <text
                    x={svgW - padR + 8}
                    y={y + 4}
                    textAnchor="start"
                    fontSize="10"
                    fill="#059669"
                  >
                    {rightTick}
                  </text>
                </g>
              )
            })}

            {/* Vùng tô dưới đường tích lũy */}
            {areaPath && <path d={areaPath} fill="#059669" fillOpacity="0.08" />}

            {/* Các cột số nhóm tạo mới */}
            {series.buckets.map((b, idx) => {
              const barH = (b.created / yCreatedMax) * plotH
              const x = getX(idx) - barW / 2
              const y = getBarY(b.created)
              const isHovered = hoveredIdx === idx
              return (
                <g key={b.key}>
                  <rect
                    x={padL + stepW * idx}
                    y={padT}
                    width={stepW}
                    height={plotH}
                    fill={isHovered ? '#e8f2fc' : 'transparent'}
                    fillOpacity="0.6"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  />
                  {b.created > 0 && (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(4, barH)}
                      rx="4"
                      fill={isHovered ? '#004494' : '#0f6cbf'}
                      fillOpacity={isHovered ? 0.95 : 0.85}
                      onMouseEnter={() => setHoveredIdx(idx)}
                    />
                  )}
                  <text
                    x={getX(idx)}
                    y={svgH - 12}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isHovered ? '700' : '500'}
                    fill={isHovered ? '#004494' : '#64748b'}
                  >
                    {b.label}
                  </text>
                </g>
              )
            })}

            {/* Đường tổng tích lũy */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
                className="pointer-events-none"
              />
            )}

            {/* Điểm nút đường tích lũy */}
            {series.buckets.map((b, idx) => (
              <circle
                key={`pt-${b.key}`}
                cx={getX(idx)}
                cy={getCumY(b.cumulative)}
                r={hoveredIdx === idx ? 5 : 3}
                fill={hoveredIdx === idx ? '#059669' : '#ffffff'}
                stroke="#059669"
                strokeWidth="2"
                className="pointer-events-none"
              />
            ))}
          </svg>

          {hoveredBucket && (
            <div className="mt-2 px-3 py-2 rounded-lg bg-[#f4f9ff] border border-[#cfe2f7] text-xs flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold text-[#004494]">{hoveredBucket.fullLabel}</span>
              <div className="flex items-center gap-4 tabular-nums">
                <span className="text-slate-700">
                  Nhóm mới: <strong className="text-[#0f6cbf]">{hoveredBucket.created}</strong>
                </span>
                <span className="text-slate-700">
                  Tổng tích lũy: <strong className="text-emerald-700">{hoveredBucket.cumulative}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2 khối tóm tắt: Top môn học & 5 thao tác gần nhất */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#0f6cbf]" />
              Môn học nhiều nhóm nhất
            </h3>
            <button
              type="button"
              onClick={() => onSwitchTab('groups')}
              className="text-xs font-medium text-[#0f6cbf] hover:underline cursor-pointer"
            >
              Xem hết
            </button>
          </div>

          {topCourses.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Chưa có nhóm học nào.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topCourses.map((item) => (
                <button
                  key={item.courseId}
                  type="button"
                  onClick={() => onOpenCourse?.(item.course)}
                  className="w-full py-2.5 px-2 -mx-2 rounded-lg hover:bg-[#f5f9fe] flex items-center justify-between gap-2 text-left transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {item.course.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {item.course.code} · {item.course.department || 'HCMUS'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#e8f2fc] text-[#0f6cbf] text-[11px] font-bold tabular-nums shrink-0">
                    {item.count} nhóm
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-[#0f6cbf]" />
              Thao tác gần nhất
            </h3>
            <button
              type="button"
              onClick={() => onSwitchTab('audit')}
              className="text-xs font-medium text-[#0f6cbf] hover:underline cursor-pointer"
            >
              Xem nhật ký
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Chưa có thao tác kiểm duyệt nào.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLogs.map((log) => {
                const meta = AUDIT_ACTION_META[log.action] || {
                  label: log.action,
                  tone: 'slate',
                }
                const actor = profilesById[log.actor_id]
                const badgeCls = TONE_BADGE_CLASS[meta.tone] || TONE_BADGE_CLASS.slate
                return (
                  <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${badgeCls}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {log.target_name || log.target_type}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {actor ? `${actor.full_name}${actor.mssv ? ` (${actor.mssv})` : ''}` : 'Hệ thống'}
                        {log.details ? ` · ${log.details}` : ''}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
