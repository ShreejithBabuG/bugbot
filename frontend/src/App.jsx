import { Routes, Route } from 'react-router-dom'
import { useOllamaStatus } from './hooks/useData'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import BugAnalyzer from './components/BugAnalyzer'
import BugRegistry from './components/BugRegistry'
import JiraSync from './components/JiraSync'

export default function App() {
  const { status: ollamaStatus } = useOllamaStatus()
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar ollamaStatus={ollamaStatus} />
      <main className="flex-1 overflow-y-auto min-h-screen">
        <Routes>
          <Route path="/"        element={<Dashboard />} />
          <Route path="/analyze" element={<BugAnalyzer />} />
          <Route path="/bugs"    element={<BugRegistry />} />
          <Route path="/jira"    element={<JiraSync />} />
        </Routes>
      </main>
    </div>
  )
}
