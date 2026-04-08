import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBugStats, useBugs } from '../hooks/useData'
import { rebuildIndex, getIndexStats } from '../services/api'

const PRIORITY_META = {
  P0: { label: 'P0 Critical', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/25', dot: 'bg-red-400' },
  P1: { label: 'P1 High',     color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/25', dot: 'bg-orange-400' },
  P2: { label: 'P2 Medium',   color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/25', dot: 'bg-yellow-400' },
  P3: { label: 'P3 Low',      color: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/25',  dot: 'bg-green-400' },
}
const STATUS_META = {
  open:        { label: 'Open',        color: 'text-blue-400',   bg: 'bg-blue-500/10', border: 'border-blue-500/25' },
  in_progress: { label: 'In Progress', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/25' },
  resolved:    { label: 'Resolved',    color: 'text-green-400',  bg: 'bg-green-500/10', border: 'border-green-500/25' },
  closed:      { label: 'Closed',      color: 'text-slate-400',  bg: 'bg-slate-500/10', border: 'border-slate-500/25' },
}

function StatCard({ label, value, sub, color = 'text-accent-cyan' }) {
  return (
    <div className="card p-5 animate-fade-in">
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{label}</div>
      <div className={`text-3xl font-bold font-mono ${color}`}>{value ?? '—'}</div>
      {sub && <div className="text-xs text-slate-600 mt-1">{sub}</div>}
    </div>
  )
}

function PriorityBar({ byPriority = {} }) {
  const total = Object.values(byPriority).reduce((a, b) => a + b, 0)
  if (!total) return null
  return (
    <div className="flex h-2 rounded-full overflow-hidden gap-px">
      {['P0','P1','P2','P3'].map(p => {
        const count = byPriority[p] || 0
        const pct = total ? (count / total) * 100 : 0
        const colors = { P0:'bg-red-500', P1:'bg-orange-500', P2:'bg-yellow-500', P3:'bg-green-500' }
        return pct > 0 ? <div key={p} style={{ width: `${pct}%` }} className={`${colors[p]} transition-all`}/> : null
      })}
    </div>
  )
}

function BugRow({ bug, onClick }) {
  const pm = PRIORITY_META[bug.priority] || PRIORITY_META.P3
  const sm = STATUS_META[bug.status] || STATUS_META.open
  return (
    <tr onClick={onClick} className="border-b border-surface-3 hover:bg-surface-2/50 cursor-pointer transition-colors">
      <td className="px-4 py-3">
        <span className="font-mono text-xs text-slate-500">{bug.id}</span>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-slate-200 font-medium truncate max-w-xs">{bug.title}</div>
        {bug.filename && <div className="text-xs text-slate-600 font-mono mt-0.5">{bug.filename}{bug.line_number ? `:${bug.line_number}` : ''}</div>}
      </td>
      <td className="px-4 py-3">
        <span className={`badge ${pm.bg} ${pm.color} ${pm.border}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${pm.dot}`}/>
          {pm.label}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className={`badge ${sm.bg} ${sm.color} ${sm.border}`}>{sm.label}</span>
      </td>
      <td className="px-4 py-3 text-xs text-slate-600 font-mono">
        {bug.created_at ? new Date(bug.created_at).toLocaleDateString() : '—'}
      </td>
    </tr>
  )
}

export default function Dashboard() {
  const nav = useNavigate()
  const { stats, loading: statsLoading, refresh: refreshStats } = useBugStats()
  const { bugs, loading: bugsLoading } = useBugs({ limit: 8 })
  const [indexInfo, setIndexInfo] = useState(null)
  const [rebuilding, setRebuilding] = useState(false)
  const [rebuildMsg, setRebuildMsg] = useState('')

  useEffect(() => {
    getIndexStats().then(setIndexInfo).catch(() => {})
  }, [])

  const handleRebuild = async () => {
    setRebuilding(true)
    setRebuildMsg('')
    try {
      const res = await rebuildIndex()
      setRebuildMsg(`✓ ${res.message} (${res.vectors_indexed} vectors)`)
      const info = await getIndexStats()
      setIndexInfo(info)
    } catch (e) {
      setRebuildMsg(`✗ ${e.message}`)
    } finally {
      setRebuilding(false)
    }
  }

  const total = stats?.total ?? 0
  const resolved = stats?.resolved ?? 0
  const open = stats?.open ?? 0
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0

  return (
    <div className="p-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">BugBot system overview</p>
        </div>
        <button onClick={() => nav('/analyze')} className="btn-primary flex items-center gap-2 text-sm">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>
          </svg>
          Analyze Bug
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Bugs" value={statsLoading ? '…' : total} sub="in registry" />
        <StatCard label="Open" value={statsLoading ? '…' : open} color="text-blue-400" sub="awaiting fix" />
        <StatCard label="Resolved" value={statsLoading ? '…' : resolved} color="text-green-400" sub="knowledge indexed" />
        <StatCard label="Resolution Rate" value={statsLoading ? '…' : `${resolutionRate}%`} color="text-purple-400" sub="of all bugs" />
      </div>

      {/* Priority Breakdown + FAISS Index */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Priority breakdown */}
        <div className="card">
          <div className="card-header">
            <svg className="w-4 h-4 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
            </svg>
            <span className="font-semibold text-slate-200 text-sm">Priority Distribution</span>
          </div>
          <div className="p-5 space-y-4">
            <PriorityBar byPriority={stats?.by_priority} />
            <div className="grid grid-cols-2 gap-3">
              {['P0','P1','P2','P3'].map(p => {
                const m = PRIORITY_META[p]
                const count = stats?.by_priority?.[p] ?? 0
                return (
                  <div key={p} className={`flex items-center justify-between px-3 py-2 rounded-lg border ${m.bg} ${m.border}`}>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${m.dot}`}/>
                      <span className={`text-xs font-semibold ${m.color}`}>{m.label}</span>
                    </div>
                    <span className={`font-mono text-sm font-bold ${m.color}`}>{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* FAISS Index status */}
        <div className="card">
          <div className="card-header">
            <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"/>
            </svg>
            <span className="font-semibold text-slate-200 text-sm">Knowledge Index (FAISS)</span>
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-2 rounded-lg p-3 border border-surface-3">
                <div className="text-xs text-slate-500 mb-1">Vectors</div>
                <div className="text-2xl font-bold font-mono text-purple-400">
                  {indexInfo?.total_vectors ?? '—'}
                </div>
              </div>
              <div className="bg-surface-2 rounded-lg p-3 border border-surface-3">
                <div className="text-xs text-slate-500 mb-1">Status</div>
                <div className={`text-sm font-semibold mt-1 ${indexInfo?.index_exists ? 'text-green-400' : 'text-red-400'}`}>
                  {indexInfo?.index_exists ? '✓ Ready' : '✗ Not built'}
                </div>
              </div>
            </div>
            <button
              onClick={handleRebuild}
              disabled={rebuilding}
              className="btn-ghost w-full text-sm flex items-center justify-center gap-2"
            >
              {rebuilding ? (
                <svg className="w-4 h-4 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                </svg>
              )}
              {rebuilding ? 'Rebuilding…' : 'Rebuild Index'}
            </button>
            {rebuildMsg && <p className="text-xs text-slate-500 text-center">{rebuildMsg}</p>}
          </div>
        </div>
      </div>

      {/* Recent Bugs Table */}
      <div className="card">
        <div className="card-header justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
            </svg>
            <span className="font-semibold text-slate-200 text-sm">Recent Bugs</span>
          </div>
          <button onClick={() => nav('/bugs')} className="text-xs text-accent-cyan hover:underline">View all →</button>
        </div>
        <div className="overflow-x-auto">
          {bugsLoading ? (
            <div className="p-8 text-center text-slate-600 text-sm">Loading…</div>
          ) : bugs.length === 0 ? (
            <div className="p-8 text-center text-slate-600 text-sm">No bugs found</div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-surface-3">
                  {['ID','Title','Priority','Status','Created'].map(h => (
                    <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bugs.slice(0, 8).map(bug => (
                  <BugRow key={bug.id} bug={bug} onClick={() => nav(`/bugs`)} />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
