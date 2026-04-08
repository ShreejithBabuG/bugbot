import { useState, useEffect, useCallback } from 'react'
import { getBugStats, getOllamaStatus, getIndexStats, listBugs } from '../services/api'

export function useBugStats() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await getBugStats()
      setStats(data)
    } catch { /* silent */ } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])
  return { stats, loading, refresh }
}

export function useOllamaStatus() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  const check = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getOllamaStatus()
      setStatus(data)
    } catch { setStatus({ available: false }) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { check() }, [check])
  return { status, loading, check }
}

export function useBugs(params) {
  const [bugs, setBugs] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const data = await listBugs(params)
      setBugs(data)
    } catch { /* silent */ } finally {
      setLoading(false)
    }
  }, [JSON.stringify(params)])

  useEffect(() => { refresh() }, [refresh])
  return { bugs, loading, refresh }
}
