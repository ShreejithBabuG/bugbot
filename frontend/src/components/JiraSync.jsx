import { useState, useEffect } from 'react'
import axios from 'axios'

const STATUS_COLORS = {
  'To Do':       'bg-slate-500/15 text-slate-400 border-slate-500/25',
  'In Progress': 'bg-blue-500/15 text-blue-400 border-blue-500/25',
  'In Review':   'bg-purple-500/15 text-purple-400 border-purple-500/25',
  'Done':        'bg-green-500/15 text-green-400 border-green-500/25',
}
const PRIORITY_COLORS = {
  P0: 'bg-red-500/15 text-red-400 border-red-500/30',
  P1: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  P2: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  P3: 'bg-green-500/15 text-green-400 border-green-500/30',
}

function JiraStatusBanner({ status }) {
  if (!status) return (
    <div className="card p-4 flex items-center gap-3 animate-pulse">
      <div className="w-3 h-3 rounded-full bg-surface-3"/>
      <span className="text-slate-600 text-sm">Checking Jira connection…</span>
    </div>
  )
  if (!status.connected) return (
    <div className="card p-4 flex items-center gap-3 bg-red-500/5 border-red-500/20">
      <span className="w-3 h-3 rounded-full bg-red-500 shrink-0"/>
      <div>
        <span className="text-red-400 text-sm font-semibold">Jira Disconnected</span>
        <p className="text-xs text-slate-500 mt-0.5">{status.error}</p>
      </div>
    </div>
  )
  return (
    <div className="card p-4 flex items-center gap-4 bg-green-500/5 border-green-500/20">
      <span className="w-3 h-3 rounded-full bg-green-400 animate-pulse-slow shrink-0"/>
      <div className="flex-1">
        <span className="text-green-400 text-sm font-semibold">Connected to Jira</span>
        <p className="text-xs text-slate-500 mt-0.5">
          {status.user} · {status.email} · Project: <span className="text-accent-cyan font-mono">{status.project_key}</span>
        </p>
      </div>
      <a href={status.base_url} target="_blank" rel="noreferrer"
        className="text-xs text-accent-cyan hover:underline font-mono">{status.base_url?.replace('https://', '')}</a>
    </div>
  )
}

function IssueRow({ issue, onAnalyze, analyzing }) {
  const sc = STATUS_COLORS[issue.status] || STATUS_COLORS['To Do']
  const pc = PRIORITY_COLORS[issue.priority] || PRIORITY_COLORS.P2
  return (
    <tr className="border-b border-surface-3 hover:bg-surface-2/50 transition-colors">
      <td className="px-4 py-3">
        <a href={issue.url} target="_blank" rel="noreferrer"
          className="font-mono text-xs text-accent-cyan hover:underline">{issue.jira_key}</a>
      </td>
      <td className="px-4 py-3 max-w-xs">
        <div className="text-sm text-slate-200 font-medium truncate">{issue.title}</div>
        {issue.issue_type && <div className="text-[10px] text-slate-600 mt-0.5">{issue.issue_type}</div>}
      </td>
      <td className="px-4 py-3">
        <span className={`badge border ${sc}`}>{issue.status}</span>
      </td>
      <td className="px-4 py-3">
        <span className={`badge border ${pc}`}>{issue.priority || '—'}</span>
      </td>
      <td className="px-4 py-3 text-xs text-slate-600 font-mono">{issue.created_at || '—'}</td>
      <td className="px-4 py-3">
        <button
          onClick={() => onAnalyze(issue)}
          disabled={analyzing === issue.jira_key}
          className="text-xs px-3 py-1.5 rounded-lg bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/25
                     hover:bg-accent-cyan/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          {analyzing === issue.jira_key ? (
            <><svg className="w-3 h-3 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>Analyzing…</>
          ) : (
            <><svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>Analyze</>
          )}
        </button>
      </td>
    </tr>
  )
}

function AnalysisResult({ result, onClose }) {
  const { analysis, jira_key, jira_url, comment_posted, comment_error } = result
  const t = analysis.triage
  const f = analysis.fix_recommendation
  const pc = PRIORITY_COLORS[t.priority] || PRIORITY_COLORS.P2

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 overflow-y-auto pt-8 pb-8"
         onClick={onClose}>
      <div className="w-full max-w-2xl mx-4 space-y-4 animate-slide-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="card p-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-accent-cyan">{jira_key}</span>
              <a href={jira_url} target="_blank" rel="noreferrer" className="text-xs text-slate-500 hover:text-accent-cyan">↗ Open in Jira</a>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Analysis: {analysis.bug_id} · {analysis.analysis_time_ms}ms</div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Comment status */}
        {comment_posted && (
          <div className="card p-3 bg-green-500/10 border-green-500/25 flex items-center gap-2 text-sm text-green-400">
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            BugBot analysis posted to Jira · Priority updated · Label "bugbot-analyzed" added
          </div>
        )}
        {comment_error && (
          <div className="card p-3 bg-yellow-500/10 border-yellow-500/25 text-xs text-yellow-400">
            ⚠ Could not post comment to Jira: {comment_error}
          </div>
        )}

        {/* Triage */}
        <div className="card">
          <div className="card-header">
            <span className="text-sm font-semibold text-slate-200">Triage Result</span>
            <span className={`badge border ml-auto ${pc}`}>{t.priority} · {t.severity}</span>
          </div>
          <div className="p-4 space-y-3">
            <p className="text-sm text-slate-300">{t.summary}</p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Impact</span>
              <div className="flex-1 h-2 bg-surface-3 rounded-full">
                <div className="h-full bg-accent-cyan rounded-full" style={{ width: `${(t.impact_score / 10) * 100}%` }}/>
              </div>
              <span className="text-xs font-mono text-accent-cyan">{t.impact_score}/10</span>
            </div>
            {t.affected_components?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {t.affected_components.map(c => (
                  <span key={c} className="px-2 py-0.5 rounded text-[11px] font-mono bg-blue-500/10 text-blue-400">{c}</span>
                ))}
              </div>
            )}
            <p className="text-xs text-slate-500 bg-surface-2 p-2 rounded">{t.reasoning}</p>
          </div>
        </div>

        {/* Similar bugs */}
        {analysis.similar_bugs?.length > 0 && (
          <div className="card">
            <div className="card-header">
              <span className="text-sm font-semibold text-slate-200">Similar Historical Bugs</span>
              <span className="text-xs text-purple-400 ml-auto">{analysis.similar_bugs.length} found</span>
            </div>
            <div className="p-4 space-y-2">
              {analysis.similar_bugs.slice(0, 3).map(s => (
                <div key={s.id} className="flex items-start gap-3 bg-surface-2 p-2.5 rounded-lg border border-surface-3">
                  <div className="flex-1">
                    <div className="text-xs font-mono text-slate-500">{s.id}</div>
                    <div className="text-sm text-slate-300">{s.title}</div>
                    {s.resolution && <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{s.resolution}</div>}
                  </div>
                  <div className="text-xs font-bold text-purple-400 font-mono shrink-0">{Math.round(s.similarity_score * 100)}%</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fix */}
        <div className="card">
          <div className="card-header">
            <span className="text-sm font-semibold text-slate-200">Code Fix Recommendation</span>
            <span className="text-xs ml-auto text-slate-500">{f.llm_powered ? '⚡ LLM' : '📚 Pattern'} · {Math.round(f.confidence * 100)}%</span>
          </div>
          <div className="p-4 space-y-3">
            <p className="text-sm text-slate-200 bg-surface-2 p-3 rounded-lg border border-surface-3">{f.suggested_fix}</p>
            <p className="text-xs text-slate-500">{f.explanation}</p>
            {f.code_snippet && (
              <pre className="bg-surface overflow-x-auto rounded-lg p-3 text-xs font-mono text-green-300 border border-surface-3 leading-relaxed">
                {f.code_snippet}
              </pre>
            )}
            {f.steps?.length > 0 && (
              <ol className="space-y-1.5">
                {f.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                    <span className="w-4 h-4 rounded-full bg-green-500/15 text-green-400 text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i+1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function JiraSync() {
  const [jiraStatus, setJiraStatus] = useState(null)
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(null)
  const [analysisResult, setAnalysisResult] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    axios.get('/api/jira/status').then(r => setJiraStatus(r.data)).catch(() => setJiraStatus({ connected: false, error: 'Cannot reach backend' }))
  }, [])

  const fetchIssues = async () => {
    setLoading(true)
    setError(null)
    try {
      const endpoint = filter === 'bugs' ? '/api/jira/bugs' : '/api/jira/issues'
      const r = await axios.get(endpoint, { params: { max_results: 100 } })
      setIssues(r.data)
    } catch (e) {
      setError(e.response?.data?.detail || e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyze = async (issue) => {
    setAnalyzing(issue.jira_key)
    setAnalysisResult(null)
    try {
      const r = await axios.post(`/api/jira/issues/${issue.jira_key}/analyze?post_comment=true`)
      setAnalysisResult(r.data)
    } catch (e) {
      setError(e.response?.data?.detail || e.message)
    } finally {
      setAnalyzing(null)
    }
  }

  const filtered = issues.filter(i =>
    (!search || i.title?.toLowerCase().includes(search.toLowerCase()) || i.jira_key?.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Jira Integration</h1>
        <p className="text-sm text-slate-500 mt-0.5">Fetch tickets from Jira · Run BugBot analysis · Post results back automatically</p>
      </div>

      <div className="space-y-5">
        <JiraStatusBanner status={jiraStatus} />

        {/* Controls */}
        <div className="flex flex-wrap gap-3 items-center">
          <select className="input-field w-36 text-sm" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">All Issues</option>
            <option value="bugs">Bugs Only</option>
          </select>
          <input className="input-field w-56 text-sm" placeholder="Search issues…" value={search} onChange={e => setSearch(e.target.value)} />
          <button onClick={fetchIssues} disabled={loading || !jiraStatus?.connected} className="btn-primary text-sm flex items-center gap-2">
            {loading ? (
              <><svg className="w-4 h-4 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>Loading…</>
            ) : (
              <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>Fetch from Jira</>
            )}
          </button>
          {issues.length > 0 && <span className="text-xs text-slate-600">{filtered.length} issues</span>}
        </div>

        {error && (
          <div className="card p-4 bg-red-500/10 border-red-500/25 text-sm text-red-400">{error}</div>
        )}

        {/* Issues table */}
        {issues.length > 0 && (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-surface-3">
                    {['Key', 'Title', 'Status', 'Priority', 'Created', 'Action'].map(h => (
                      <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(issue => (
                    <IssueRow key={issue.jira_key} issue={issue} onAnalyze={handleAnalyze} analyzing={analyzing} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {issues.length === 0 && !loading && jiraStatus?.connected && (
          <div className="card p-12 text-center">
            <div className="text-4xl mb-3 opacity-30">🎫</div>
            <p className="text-sm text-slate-500">Click <span className="text-accent-cyan font-medium">Fetch from Jira</span> to load your tickets</p>
          </div>
        )}
      </div>

      {analysisResult && (
        <AnalysisResult result={analysisResult} onClose={() => setAnalysisResult(null)} />
      )}
    </div>
  )
}
