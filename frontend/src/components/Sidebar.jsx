import { NavLink } from 'react-router-dom'

const NAV = [
  { to: '/',        label: 'Dashboard',    icon: 'grid' },
  { to: '/analyze', label: 'Analyze Bug',  icon: 'zap'  },
  { to: '/bugs',    label: 'Bug Registry', icon: 'list' },
  { to: '/jira',    label: 'Jira',         icon: 'jira' },
]

function Icon({ name }) {
  if (name === 'grid') return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
  if (name === 'zap')  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
  if (name === 'list') return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3" cy="6" r="1.2" fill="currentColor"/><circle cx="3" cy="12" r="1.2" fill="currentColor"/><circle cx="3" cy="18" r="1.2" fill="currentColor"/></svg>
  if (name === 'jira') return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.75 0C5.637 0 .667 4.97.667 11.083c0 3.292 1.448 6.25 3.75 8.292L11.75 24l7.333-4.625c2.302-2.042 3.75-5 3.75-8.292C22.833 4.97 17.863 0 11.75 0zm0 15.917c-2.666 0-4.833-2.167-4.833-4.834 0-2.666 2.167-4.833 4.833-4.833s4.833 2.167 4.833 4.833c0 2.667-2.167 4.834-4.833 4.834z"/>
    </svg>
  )
  return null
}

function BugLogo() {
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8" fill="none">
      <circle cx="18" cy="18" r="18" fill="#00d4ff" fillOpacity="0.12"/>
      <ellipse cx="18" cy="20" rx="7" ry="9" fill="#00d4ff" fillOpacity="0.8"/>
      <circle cx="18" cy="13" r="4.5" fill="#00d4ff"/>
      <line x1="14" y1="15" x2="8" y2="12" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="22" y1="15" x2="28" y2="12" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="12" y1="21" x2="6" y2="20" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="24" y1="21" x2="30" y2="20" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="12" y1="26" x2="7" y2="28" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="24" y1="26" x2="29" y2="28" stroke="#00d4ff" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="15.5" cy="12.5" r="1" fill="#0d1117"/>
      <circle cx="20.5" cy="12.5" r="1" fill="#0d1117"/>
    </svg>
  )
}

export default function Sidebar({ ollamaStatus }) {
  return (
    <aside className="w-56 shrink-0 h-screen sticky top-0 flex flex-col bg-surface-1 border-r border-surface-3">
      <div className="px-5 py-5 border-b border-surface-3">
        <div className="flex items-center gap-3">
          <BugLogo />
          <div>
            <div className="font-bold text-slate-100 text-sm tracking-tight">BugBot</div>
            <div className="text-xs text-slate-500 font-mono">v1.0.0</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ` +
              (isActive
                ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-surface-2')
            }
          >
            <Icon name={icon} />
            {label}
            {label === 'Jira' && (
              <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 uppercase tracking-wider">New</span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-surface-3">
        <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-2 font-semibold">LLM Engine</div>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-mono
          ${ollamaStatus?.available
            ? 'bg-green-500/10 border-green-500/25 text-green-400'
            : 'bg-surface-2 border-surface-3 text-slate-500'}`}>
          <span className={`w-2 h-2 rounded-full shrink-0 ${ollamaStatus?.available ? 'bg-green-400 animate-pulse-slow' : 'bg-slate-600'}`}/>
          {ollamaStatus?.available ? `Ollama · ${ollamaStatus.models?.[0] ?? 'ready'}` : 'Ollama offline'}
        </div>
        {!ollamaStatus?.available && (
          <p className="text-[10px] text-slate-600 mt-1.5">
            Run: <span className="font-mono text-slate-500">ollama serve</span>
          </p>
        )}
      </div>
    </aside>
  )
}
