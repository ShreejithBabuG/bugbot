import { useState } from 'react'
import { useBugs } from '../hooks/useData'
import { updateBug } from '../services/api'

const PRIORITY_META = {
  P0: { text: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/25',    dot: 'bg-red-400' },
  P1: { text: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/25', dot: 'bg-orange-400' },
  P2: { text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/25', dot: 'bg-yellow-400' },
  P3: { text: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/25',  dot: 'bg-green-400' },
}
const STATUS_META = {
  open:        { text: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/25' },
  in_progress: { text: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/25' },
  resolved:    { text: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/25' },
  closed:      { text: 'text-slate-400',  bg: 'bg-slate-500/10',  border: 'border-slate-500/25' },
}

function BugDetailDrawer({ bug, onClose, onUpdate }) {
  const [status, setStatus] = useState(bug.status)
  const [saving, setSaving] = useState(false)
  const pm = PRIORITY_META[bug.priority] || PRIORITY_META.P3
  const sm = STATUS_META[status] || STATUS_META.open

  const handleStatusChange = async (newStatus) => {
    setStatus(newStatus)
    setSaving(true)
    try {
      await updateBug(bug.id, { status: newStatus })
      onUpdate()
    } catch {} finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/50" />
      <div className="w-[480px] bg-surface-1 border-l border-surface-3 h-full overflow-y-auto animate-slide-up" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-surface-1 border-b border-surface-3 px-6 py-4 flex items-center justify-between">
          <div>
            <span className="font-mono text-xs text-slate-500">{bug.id}</span>
            <h2 className="text-sm font-semibold text-slate-200 mt-0.5">{bug.title}</h2>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Badges */}
          <div className="flex gap-2 flex-wrap">
            {bug.priority && (
              <span className={`badge ${pm.bg} ${pm.text} ${pm.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${pm.dot}`}/>{bug.priority}
              </span>
            )}
            <span className={`badge ${sm.bg} ${sm.text} ${sm.border}`}>{status}</span>
            {bug.impact_score && (
              <span className="badge bg-surface-3 text-slate-400 border border-surface-4">Impact {bug.impact_score}/10</span>
            )}
          </div>

          {/* Description */}
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Description</div>
            <p className="text-sm text-slate-300 leading-relaxed">{bug.description}</p>
          </div>

          {/* Location */}
          {bug.filename && (
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Location</div>
              <span className="font-mono text-sm text-blue-300">{bug.filename}{bug.line_number ? `:${bug.line_number}` : ''}</span>
            </div>
          )}

          {/* Error logs */}
          {bug.error_logs && (
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Error Logs</div>
              <pre className="text-xs font-mono text-red-300 bg-surface overflow-x-auto p-3 rounded-lg border border-surface-3 leading-relaxed">{bug.error_logs}</pre>
            </div>
          )}

          {/* Resolution */}
          {bug.resolution && (
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Resolution</div>
              <p className="text-sm text-green-300 leading-relaxed">{bug.resolution}</p>
            </div>
          )}
          {bug.resolution_code && (
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Resolution Code</div>
              <pre className="text-xs font-mono text-green-300 bg-surface overflow-x-auto p-3 rounded-lg border border-surface-3">{bug.resolution_code}</pre>
            </div>
          )}

          {/* Tags */}
          {bug.tags?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Tags</div>
              <div className="flex flex-wrap gap-1.5">
                {bug.tags.map(t => (
                  <span key={t} className="px-2 py-0.5 rounded text-[11px] font-mono bg-surface-3 text-slate-400">{t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Status changer */}
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Update Status</div>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(STATUS_META).map(s => {
                const sm2 = STATUS_META[s]
                return (
                  <button
                    key={s}
                    onClick={() => handleStatusChange(s)}
                    disabled={saving || status === s}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all
                      ${status === s ? `${sm2.bg} ${sm2.text} ${sm2.border}` : 'bg-surface-2 text-slate-500 border-surface-3 hover:bg-surface-3'}`}
                  >
                    {s.replace('_', ' ')}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Dates */}
          <div className="text-xs text-slate-600 font-mono space-y-1">
            {bug.created_at && <div>Created: {new Date(bug.created_at).toLocaleString()}</div>}
            {bug.resolved_at && <div>Resolved: {new Date(bug.resolved_at).toLocaleString()}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BugRegistry() {
  const [filters, setFilters] = useState({ status: '', priority: '' })
  const [selected, setSelected] = useState(null)
  const { bugs, loading, refresh } = useBugs({ ...filters, limit: 100 })
  const [search, setSearch] = useState('')

  const filtered = bugs.filter(b =>
    !search || b.title.toLowerCase().includes(search.toLowerCase()) || b.id.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Bug Registry</h1>
          <p className="text-sm text-slate-500 mt-0.5">{bugs.length} total bugs</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          className="input-field w-64 text-sm"
          placeholder="Search by title or ID…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="input-field w-36 text-sm"
          value={filters.status}
          onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
        >
          <option value="">All Status</option>
          {Object.keys(STATUS_META).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
        <select
          className="input-field w-36 text-sm"
          value={filters.priority}
          onChange={e => setFilters(f => ({ ...f, priority: e.target.value }))}
        >
          <option value="">All Priority</option>
          {['P0','P1','P2','P3'].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        {(filters.status || filters.priority || search) && (
          <button onClick={() => { setFilters({ status: '', priority: '' }); setSearch('') }} className="btn-ghost text-sm">
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-slate-600">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-slate-600">No bugs match your filters</div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-surface-3">
                  {['ID','Title','Priority','Status','Impact','Created'].map(h => (
                    <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(bug => {
                  const pm = PRIORITY_META[bug.priority] || PRIORITY_META.P3
                  const sm = STATUS_META[bug.status] || STATUS_META.open
                  return (
                    <tr
                      key={bug.id}
                      onClick={() => setSelected(bug)}
                      className="border-b border-surface-3 hover:bg-surface-2/50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{bug.id}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-sm text-slate-200 font-medium truncate">{bug.title}</div>
                        {bug.filename && <div className="text-[10px] text-slate-600 font-mono mt-0.5">{bug.filename}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {bug.priority ? (
                          <span className={`badge ${pm.bg} ${pm.text} ${pm.border}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${pm.dot}`}/>{bug.priority}
                          </span>
                        ) : <span className="text-slate-600 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${sm.bg} ${sm.text} ${sm.border}`}>{bug.status.replace('_',' ')}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">
                        {bug.impact_score ? `${bug.impact_score}/10` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">
                        {bug.created_at ? new Date(bug.created_at).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selected && (
        <BugDetailDrawer
          bug={selected}
          onClose={() => setSelected(null)}
          onUpdate={() => { refresh(); setSelected(null) }}
        />
      )}
    </div>
  )
}
