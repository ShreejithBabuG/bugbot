import { useState } from 'react'
import { analyzeBug } from '../services/api'

const PM = {
  P0: { bg: 'bg-red-500/10',    border: 'border-red-500/30',    text: 'text-red-400',    dot: 'bg-red-400' },
  P1: { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-400', dot: 'bg-orange-400' },
  P2: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  P3: { bg: 'bg-green-500/10',  border: 'border-green-500/30',  text: 'text-green-400',  dot: 'bg-green-400' },
}
function pm(p) { return PM[p] || PM.P3 }

function SectionIcon({ children, color = 'text-accent-cyan' }) {
  return <span className={`w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center ${color} shrink-0`}>{children}</span>
}
function AgentCard({ icon, title, badge, badgeColor = 'text-accent-cyan', children, delay = 0 }) {
  return (
    <div className="card animate-slide-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="card-header">
        {icon}
        <span className="font-semibold text-slate-200 text-sm flex-1">{title}</span>
        {badge && <span className={`text-xs font-mono font-bold ${badgeColor}`}>{badge}</span>}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}
function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
      className="text-xs px-2 py-1 rounded bg-surface-3 text-slate-400 hover:text-slate-200 transition-colors">
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  )
}
function CodeBlock({ code, label }) {
  if (!code) return null
  return (
    <div className="mt-3">
      {label && <div className="text-xs text-slate-500 mb-1.5 font-semibold">{label}</div>}
      <div className="relative">
        <pre className="bg-surface overflow-x-auto rounded-lg p-4 text-xs font-mono text-green-300 leading-relaxed border border-surface-3">{code}</pre>
        <div className="absolute top-2 right-2"><CopyBtn text={code} /></div>
      </div>
    </div>
  )
}
function Pill({ text, color = 'bg-surface-3 text-slate-400' }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium ${color}`}>{text}</span>
}

// ── File Upload Zone ──────────────────────────────────────────────────────────
const ACCEPTED = ['.java','.py','.js','.ts','.txt','.log','.json','.xml','.yaml','.yml','.md']

function FileUploadZone({ onFileParsed }) {
  const [dragging, setDragging] = useState(false)
  const [files, setFiles] = useState([])
  const [err, setErr] = useState(null)

  const processFile = (file) => {
    setErr(null)
    if (file.size > 2 * 1024 * 1024) { setErr('File too large (max 2MB)'); return }
    const ext = '.' + file.name.split('.').pop().toLowerCase()
    if (!ACCEPTED.includes(ext)) { setErr(`Unsupported type. Accepted: ${ACCEPTED.join(', ')}`); return }
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target.result
      const type = ['.log','.txt'].includes(ext) ? 'log' : ['.java','.py','.js','.ts'].includes(ext) ? 'source' : 'context'
      onFileParsed({ name: file.name, content, type, ext, size: file.size })
      setFiles(prev => prev.find(f => f.name === file.name) ? prev : [...prev, { name: file.name, size: file.size, type }])
    }
    reader.readAsText(file)
  }

  const TYPE_META = {
    log:     { label: '📋 Log/Trace', color: 'text-red-400',   bg: 'bg-red-500/10' },
    source:  { label: '💻 Source',    color: 'text-blue-400',  bg: 'bg-blue-500/10' },
    context: { label: '📄 Context',   color: 'text-slate-400', bg: 'bg-surface-3' },
  }

  return (
    <div className="space-y-2">
      <label className="label">Attach Files
        <span className="text-slate-600 font-normal normal-case tracking-normal ml-1">— logs, source, stack traces</span>
      </label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); Array.from(e.dataTransfer.files).forEach(processFile) }}
        className={`relative border-2 border-dashed rounded-xl p-5 text-center transition-all cursor-pointer
          ${dragging ? 'border-accent-cyan/60 bg-accent-cyan/5' : 'border-surface-3 hover:border-surface-4 hover:bg-surface-2/50'}`}
      >
        <input type="file" multiple accept={ACCEPTED.join(',')}
          onChange={(e) => Array.from(e.target.files).forEach(processFile)}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
        <div className="pointer-events-none">
          <svg className={`w-7 h-7 mx-auto mb-2 transition-colors ${dragging ? 'text-accent-cyan' : 'text-slate-600'}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/>
          </svg>
          <p className="text-xs text-slate-500">{dragging ? 'Drop to attach' : 'Drag & drop or click to browse'}</p>
          <p className="text-[10px] text-slate-700 mt-1">.java .py .log .txt .json and more · max 2MB each</p>
        </div>
      </div>
      {err && <p className="text-xs text-red-400">{err}</p>}
      {files.length > 0 && (
        <div className="space-y-1.5">
          {files.map(f => {
            const m = TYPE_META[f.type]
            return (
              <div key={f.name} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border border-surface-3 ${m.bg}`}>
                <span className={`text-[10px] font-semibold shrink-0 ${m.color}`}>{m.label}</span>
                <span className="font-mono text-xs text-slate-300 flex-1 truncate">{f.name}</span>
                <span className="text-[10px] text-slate-600 shrink-0">{(f.size/1024).toFixed(1)}KB</span>
                <button onClick={() => setFiles(prev => prev.filter(x => x.name !== f.name))}
                  className="text-slate-600 hover:text-red-400 transition-colors text-sm leading-none shrink-0">×</button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Agent Result Cards ────────────────────────────────────────────────────────
function TriageCard({ triage }) {
  const m = pm(triage.priority)
  return (
    <AgentCard delay={0}
      icon={<SectionIcon><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></SectionIcon>}
      title="Triage & Prioritization" badge={`${triage.priority} · ${triage.severity}`} badgeColor={m.text}>
      <div className={`flex items-center gap-3 p-3 rounded-lg border mb-4 ${m.bg} ${m.border}`}>
        <span className={`w-3 h-3 rounded-full shrink-0 ${m.dot}`}/>
        <div>
          <div className={`font-bold text-sm ${m.text}`}>{triage.priority} — {triage.severity}</div>
          <div className="text-xs text-slate-400 mt-0.5">Impact Score: {triage.impact_score}/10</div>
        </div>
        <div className="ml-auto">
          <div className="text-xs text-slate-500 mb-1 text-right">Impact</div>
          <div className="w-24 h-2 bg-surface-3 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${m.dot}`} style={{ width: `${(triage.impact_score/10)*100}%` }}/>
          </div>
        </div>
      </div>
      <p className="text-sm text-slate-300 leading-relaxed mb-4">{triage.summary}</p>
      {triage.affected_components?.length > 0 && (
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Affected Components</div>
          <div className="flex flex-wrap gap-1.5">{triage.affected_components.map(c => <Pill key={c} text={c} color="bg-blue-500/10 text-blue-400"/>)}</div>
        </div>
      )}
      {triage.keywords_detected?.length > 0 && (
        <div className="mb-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Detected Keywords</div>
          <div className="flex flex-wrap gap-1.5">{triage.keywords_detected.slice(0,8).map(k => <Pill key={k} text={k}/>)}</div>
        </div>
      )}
      <div className="bg-surface-2 rounded-lg p-3 border border-surface-3">
        <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Reasoning</div>
        <p className="text-xs text-slate-400 leading-relaxed">{triage.reasoning}</p>
      </div>
    </AgentCard>
  )
}

function SimilarBugsCard({ bugs }) {
  return (
    <AgentCard delay={80}
      icon={<SectionIcon color="text-purple-400"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg></SectionIcon>}
      title="Knowledge Retrieval" badge={`${bugs.length} similar found`} badgeColor="text-purple-400">
      {bugs.length === 0
        ? <div className="text-sm text-slate-500 text-center py-4">No similar bugs found in knowledge base</div>
        : <div className="space-y-3">
            {bugs.map((bug, i) => {
              const pct = Math.round(bug.similarity_score * 100)
              return (
                <div key={bug.id} className="bg-surface-2 rounded-lg p-3 border border-surface-3 animate-slide-up" style={{ animationDelay: `${i*60}ms` }}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="font-mono text-xs text-slate-500">{bug.id}</span>
                      <div className="text-sm text-slate-200 font-medium mt-0.5">{bug.title}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-purple-400 font-mono">{pct}%</div>
                      <div className="text-[10px] text-slate-600">match</div>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-surface-3 rounded-full overflow-hidden mb-2">
                    <div className="h-full bg-purple-500 rounded-full" style={{ width: `${pct}%` }}/>
                  </div>
                  <div className="flex gap-1.5 mb-2 flex-wrap">
                    {bug.priority && <Pill text={bug.priority} color={`${pm(bug.priority).bg} ${pm(bug.priority).text}`}/>}
                    <Pill text={bug.status} color="bg-surface-3 text-slate-400"/>
                    {bug.tags?.slice(0,2).map(t => <Pill key={t} text={t}/>)}
                  </div>
                  {bug.resolution && (
                    <div className="mt-2">
                      <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Past Resolution</div>
                      <p className="text-xs text-slate-400 leading-relaxed">{bug.resolution}</p>
                    </div>
                  )}
                  {bug.resolution_code && <CodeBlock code={bug.resolution_code} label="Resolution Code"/>}
                </div>
              )
            })}
          </div>
      }
    </AgentCard>
  )
}

function CodeContextCard({ context }) {
  return (
    <AgentCard delay={160}
      icon={<SectionIcon color="text-blue-400"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"/></svg></SectionIcon>}
      title="Code & Contextual Linking" badge={`${context.affected_files.length} file(s)`} badgeColor="text-blue-400">
      <p className="text-xs text-slate-500 mb-4 leading-relaxed">{context.analysis_notes}</p>
      {context.affected_files.length === 0
        ? <div className="text-sm text-slate-500 text-center py-4">No code files matched</div>
        : <div className="space-y-3">
            {context.affected_files.map((file, i) => (
              <div key={file.filepath} className="bg-surface-2 rounded-lg p-3 border border-surface-3 animate-slide-up" style={{ animationDelay: `${i*60}ms` }}>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="font-mono text-sm text-blue-300 font-medium">{file.filename}</span>
                    <div className="text-[10px] text-slate-600 font-mono mt-0.5">{file.filepath}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-blue-400 font-mono">{Math.round(file.relevance_score*100)}%</div>
                    <div className="text-[10px] text-slate-600">relevance</div>
                  </div>
                </div>
                <div className="w-full h-1 bg-surface-3 rounded-full mb-2">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${file.relevance_score*100}%` }}/>
                </div>
                {file.relevant_functions?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {file.relevant_functions.map(fn => (
                      <span key={fn} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">{fn}()</span>
                    ))}
                  </div>
                )}
                {file.snippet && <CodeBlock code={file.snippet} label="Relevant Snippet"/>}
              </div>
            ))}
          </div>
      }
      {context.related_jira_refs?.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Related Tickets</div>
          <div className="flex flex-wrap gap-1.5">{context.related_jira_refs.map(r => <Pill key={r} text={r} color="bg-blue-500/10 text-blue-400"/>)}</div>
        </div>
      )}
    </AgentCard>
  )
}

function FixCard({ fix }) {
  const confPct = Math.round(fix.confidence * 100)
  const confColor = confPct >= 80 ? 'text-green-400' : confPct >= 60 ? 'text-yellow-400' : 'text-orange-400'
  const confBar  = confPct >= 80 ? 'bg-green-500'  : confPct >= 60 ? 'bg-yellow-500'  : 'bg-orange-500'
  const FIX_TYPE_COLORS = {
    code_change: 'bg-cyan-500/10 text-cyan-400',
    config_change: 'bg-orange-500/10 text-orange-400',
    dependency_update: 'bg-purple-500/10 text-purple-400',
    architectural_change: 'bg-red-500/10 text-red-400',
  }
  return (
    <AgentCard delay={240}
      icon={<SectionIcon color="text-green-400"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg></SectionIcon>}
      title="Code Fix Recommendation" badge={fix.llm_powered ? '⚡ LLM' : '📚 Pattern'} badgeColor={fix.llm_powered ? 'text-accent-cyan' : 'text-slate-400'}>
      <div className="flex items-center gap-4 mb-4">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-slate-500">Confidence</span>
            <span className={`text-xs font-bold font-mono ${confColor}`}>{confPct}%</span>
          </div>
          <div className="w-full h-2 bg-surface-3 rounded-full">
            <div className={`h-full ${confBar} rounded-full transition-all`} style={{ width: `${confPct}%` }}/>
          </div>
        </div>
        <Pill text={fix.fix_type} color={FIX_TYPE_COLORS[fix.fix_type] || 'bg-surface-3 text-slate-400'}/>
      </div>
      <div className="mb-4">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Suggested Fix</div>
        <p className="text-sm text-slate-200 leading-relaxed bg-surface-2 p-3 rounded-lg border border-surface-3">{fix.suggested_fix}</p>
      </div>
      <div className="mb-4">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Explanation</div>
        <p className="text-xs text-slate-400 leading-relaxed">{fix.explanation}</p>
      </div>
      {fix.code_snippet && <CodeBlock code={fix.code_snippet} label="Code Fix"/>}
      {fix.steps?.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Implementation Steps</div>
          <ol className="space-y-2">
            {fix.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-xs text-slate-400">
                <span className="w-5 h-5 rounded-full bg-green-500/15 text-green-400 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i+1}</span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </AgentCard>
  )
}

// ── Sample bugs ───────────────────────────────────────────────────────────────
const SAMPLES = [
  { label: 'NPE in UserService', data: { title: 'NullPointerException when fetching non-existent user', description: 'Application crashes with NullPointerException in the user service when a user ID is not found in the database. This breaks the login flow for deleted accounts.', error_logs: 'java.lang.NullPointerException\n\tat com.example.service.UserService.getUserById(UserService.java:45)\n\tat com.example.controller.UserController.getUser(UserController.java:23)', filename: 'UserService.java', line_number: 45 } },
  { label: 'Payment silent fail', data: { title: 'Payment transaction fails silently without user notification', description: 'When Stripe payment processing fails due to network timeout, the transaction status is not properly propagated to the UI. User believes payment succeeded.', error_logs: 'com.stripe.exception.ApiConnectionException: IOException during API request to Stripe\n\tat com.example.service.PaymentService.processPayment(PaymentService.java:156)', filename: 'PaymentService.java', line_number: 156 } },
  { label: 'JWT not invalidated', data: { title: 'JWT token remains valid after user logout — security issue', description: 'After a user logs out, their JWT token is not blacklisted and continues to work for API authentication. This is a security vulnerability.', error_logs: 'No exception thrown. Observed via security audit: POST /api/auth/logout returns 200 but token remains usable for 24 hours.', filename: 'AuthService.java', line_number: 89 } },
  { label: 'SQL Injection', data: { title: 'SQL injection vulnerability in product search endpoint', description: 'The search endpoint directly concatenates user input into SQL query string without parameterization, allowing SQL injection attacks.', error_logs: "User reported: entering '; DROP TABLE users; -- in search executes malicious SQL", filename: 'SearchRepository.java', line_number: 34 } },
]

// ── Main Page ─────────────────────────────────────────────────────────────────
const EMPTY_FORM = { title: '', description: '', error_logs: '', filename: '', line_number: '', additional_context: '' }

export default function BugAnalyzer() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [attachedFiles, setAttachedFiles] = useState([])

  const set = (k) => (e) => setForm(prev => ({ ...prev, [k]: e.target.value }))

  const loadSample = (sample) => {
    setForm({ ...EMPTY_FORM, ...sample, line_number: sample.line_number?.toString() ?? '' })
    setResult(null); setError(null); setAttachedFiles([])
  }

  const handleFileParsed = (file) => {
    setAttachedFiles(prev => prev.find(f => f.name === file.name) ? prev : [...prev, file])
    // Only auto-fill the filename field for source files as a hint
    // All file content travels as structured data in uploaded_files[] — no form pollution
    if (file.type === 'source') {
      setForm(prev => ({ ...prev, filename: prev.filename || file.name }))
    }
  }

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.description.trim()) { setError('Title and Description are required.'); return }
    setLoading(true); setError(null); setResult(null)
    try {
      const data = await analyzeBug({
        title: form.title.trim(),
        description: form.description.trim(),
        error_logs: form.error_logs.trim() || null,
        filename: form.filename.trim() || null,
        line_number: form.line_number ? parseInt(form.line_number) : null,
        additional_context: form.additional_context.trim() || null,
        uploaded_files: attachedFiles.map(f => ({
          name: f.name,
          content: f.content,
          file_type: f.type,
        })),
      })
      setResult(data)
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Analyze Bug</h1>
        <p className="text-sm text-slate-500 mt-0.5">Run all 4 BugBot agents: Triage → Knowledge → Context → Fix</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
        {/* ── Form ── */}
        <div className="xl:col-span-2 space-y-5">
          <div className="card p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Quick Fill</div>
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map(s => (
                <button key={s.label} onClick={() => loadSample(s.data)} className="text-xs px-3 py-1.5 rounded-lg bg-surface-2 border border-surface-3 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/40 transition-all font-medium">
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <div>
              <label className="label">Bug Title *</label>
              <input className="input-field" placeholder="e.g. NullPointerException in UserService.getUserById()" value={form.title} onChange={set('title')} />
            </div>
            <div>
              <label className="label">Description *</label>
              <textarea className="textarea-field" rows={4} placeholder="Describe what went wrong, when it happens, and its impact..." value={form.description} onChange={set('description')} />
            </div>

            {/* ── File Upload ── */}
            <FileUploadZone onFileParsed={handleFileParsed} />

            <div>
              <label className="label">
                Error Logs / Stack Trace
                
              </label>
              <textarea className="textarea-field" rows={5} placeholder="Paste the full stack trace or error log here..." value={form.error_logs} onChange={set('error_logs')} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">
                  Source File
                  {attachedFiles.some(f => f.type === 'source') && <span className="ml-2 text-green-400 font-normal normal-case tracking-normal text-[10px]">✓ name auto-filled</span>}
                </label>
                <input className="input-field" placeholder="UserService.java" value={form.filename} onChange={set('filename')} />
              </div>
              <div>
                <label className="label">Line Number</label>
                <input className="input-field" type="number" placeholder="45" value={form.line_number} onChange={set('line_number')} />
              </div>
            </div>

            <div>
              <label className="label">Additional Context</label>
              <textarea className="textarea-field" rows={2} placeholder="Any extra context (environment, recent changes, etc.)" value={form.additional_context} onChange={set('additional_context')} />
            </div>

            {error && <div className="bg-red-500/10 border border-red-500/25 rounded-lg p-3 text-xs text-red-400">{error}</div>}

            <button onClick={handleSubmit} disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
              {loading ? (
                <><svg className="w-4 h-4 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>Analyzing…</>
              ) : (
                <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                  Run BugBot Analysis
                  {attachedFiles.length > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-surface text-[10px] font-bold">+{attachedFiles.length} file{attachedFiles.length > 1 ? 's' : ''}</span>}
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── Results ── */}
        <div className="xl:col-span-3">
          {!result && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-center py-24 text-slate-600">
              <div className="text-6xl mb-4 opacity-30">🐛</div>
              <p className="text-sm">Fill in the form and click <span className="text-accent-cyan font-medium">Run BugBot Analysis</span></p>
              <p className="text-xs mt-1 text-slate-700">All 4 agents will run in sequence</p>
            </div>
          )}
          {loading && (
            <div className="space-y-4">
              {['Triage & Prioritization','Knowledge Retrieval','Code Context Linking','Fix Recommendation'].map((label, i) => (
                <div key={label} className="card p-5 animate-pulse" style={{ animationDelay: `${i*150}ms` }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-surface-3"/>
                    <div className="flex-1"><div className="h-3 bg-surface-3 rounded w-40 mb-2"/><div className="h-2 bg-surface-3 rounded w-24"/></div>
                    <svg className="w-4 h-4 text-accent-cyan animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  </div>
                  <div className="mt-3 text-xs text-slate-600 font-medium">{label}…</div>
                </div>
              ))}
            </div>
          )}
          {result && (
            <div className="space-y-5">
              <div className="flex items-center justify-between px-4 py-2.5 bg-surface-2 rounded-lg border border-surface-3 text-xs">
                <span className="font-mono text-slate-400">{result.bug_id}</span>
                <span className="text-slate-600">Analysis completed in <span className="text-accent-cyan font-mono">{result.analysis_time_ms}ms</span></span>
              </div>
              <TriageCard triage={result.triage}/>
              <SimilarBugsCard bugs={result.similar_bugs}/>
              <CodeContextCard context={result.code_context}/>
              <FixCard fix={result.fix_recommendation}/>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}